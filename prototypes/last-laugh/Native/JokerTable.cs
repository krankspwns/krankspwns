using UnityEngine;

// Included only in the Last Laugh and arcade players.
public sealed partial class PartyTable {
    static readonly Color Ruby=new Color(.58f,.09f,.25f);
    static readonly Color Velvet=new Color(.18f,.07f,.18f);
    static readonly Color Pearl=new Color(1,.97f,.88f);

    static void CardFrame(Rect r,Color border,Color fill){
        Box(new Rect(r.x+2,r.y+4,r.width,r.height),Color.black);
        Box(r,border);
        Box(new Rect(r.x+3,r.y+3,r.width-6,r.height-6),fill);
    }
    static void Back(Rect r,string number,bool hover){
        CardFrame(r,hover?Pearl:Gold,Ruby);
        Box(new Rect(r.x+7,r.y+7,r.width-14,r.height-14),Velvet);
        var old=GUI.matrix;
        GUIUtility.RotateAroundPivot(45,r.center);
        float size=r.width*.56f;
        var square=new Rect(r.center.x-size/2,r.center.y-size/2,size,size);
        Box(square,Gold);
        Box(new Rect(square.x+2,square.y+2,size-4,size-4),Ruby);
        GUI.matrix=old;
        Label(r,number,19,Pearl);
    }
    float SeatX(int seat,int seats)=>640+(seat-(seats-1)*.5f)*1.95f*SeatScale*800/7.1f;
    void DrawTransfer(float time){
        if(reduce||time>=.85f||state.sourceSeat<0||state.targetSeat<0)return;
        float x0=SeatX(state.sourceSeat,state.names.Length);
        float x1=SeatX(state.targetSeat,state.names.Length);
        if(time<.42f){
            float u=Mathf.SmoothStep(0,1,time/.42f);
            float x=Mathf.Lerp(x0,x1,u);
            float y=190-85*4*u*(1-u);
            Back(new Rect(x-23,y,46,62),"?",false);
        }
    }
    void DrawPairFlight(JokerBook book,float age,bool received,bool final){
        if(state.pairRank==null||book.owner<0||book.owner!=state.targetSeat)return;
        float x=received?901:SeatX(book.owner,state.names.Length);
        float y=received?636:200;
        for(int k=0;k<2;k++){
            float u=book.Flight(age,k,received,reduce);
            if(u<0)continue;
            float side=k==0?-1:1;
            float cx=Mathf.Lerp(x+side*36,304+side*24,u);
            float cy=Mathf.Lerp(y,final?550:530,u)-280*u*(1-u);
            float w=Mathf.Lerp(64,44,u);
            DrawFace(new Rect(cx-w/2,cy-w*.7f,w,w*1.4f),book.landed[k],Gold,Pearl,true,Mathf.Clamp01((1-u)*6));
            if(k==0)Label(new Rect(x-90,y-86,180,36),"PAIR!",22,Gold);
        }
    }
    string JokerText(string en,string zh,string tw)=>language.Pick(en,zh,tw);
    string JokerSeat(int seat)=>seat==0&&language.index!=0?"你":state.names[seat];
    string JokerAction(bool taking)=>taking?JokerText("Taking","正在抽牌","正在抽牌"):JokerText("Taken from","被抽牌","被抽牌");
    void DrawJokerCircle(JokerCircle circle){
        int seats=circle.counts.Length;
        Box(new Rect(31,314,546,465),Velvet);
        var (sx,sy)=JokerCircle.Spot(circle.source,seats);
        var (tx,ty)=JokerCircle.Spot(circle.taker,seats);
        Vector2 from=new Vector2(sx,sy),delta=new Vector2(tx-sx,ty-sy);
        float stop=Mathf.Min(54/Mathf.Abs(delta.normalized.x),39/Mathf.Abs(delta.normalized.y));
        var original=GUI.matrix;
        GUIUtility.RotateAroundPivot(Mathf.Atan2(delta.y,delta.x)*Mathf.Rad2Deg,from);
        float length=delta.magnitude-stop;
        Box(new Rect(sx,sy-2,length,4),Gold);
        for(int i=0;i<10;i++)Box(new Rect(sx+length-i,sy-i,2,2*i+1),Gold);
        GUI.matrix=original;
        Box(new Rect(201,486,206,118),Ink);
        Label(new Rect(201,493,206,28),JokerText("PAIRS DOWN","已放下的对子","已放下的對子"),16,Gold);
        Label(new Rect(201,520,206,44),circle.total+" / 26",30,Pearl);
        if(Button(new Rect(213,563,182,36),JokerText("View pairs","查看对子","查看對子")))circle.book.page=0;
        for(int i=0;i<seats;i++){
            var (x,y)=JokerCircle.Spot(i,seats);
            int count=circle.counts[i],place=circle.places[i];
            bool taking=i==circle.taker,giving=i==circle.source;
            Color edge=taking?Gold:giving?new Color(1,.51f,.61f):place>0?new Color(.45f,.94f,.77f):Pearl;
            CardFrame(new Rect(x-51,y-37,102,74),edge,giving?Ruby:Ink);
            Label(new Rect(x-50,y-36,100,23),state.names[i],16,edge);
            if(place>0)Label(new Rect(x-50,y-13,100,23),JokerText("Safe #","安全过关 #","安全過關 #")+place,15,edge);
            else{
                int fan=Mathf.Min(count,7);
                for(int k=0;k<fan;k++){
                    float left=x-39+k*5,top=y-9+Mathf.Abs(k-(fan-1)*.5f);
                    Box(new Rect(left,top,12,16),Pearl);
                    Box(new Rect(left+1,top+1,10,14),Ruby);
                }
                Label(new Rect(x+4,y-13,43,23),count.ToString(),16,Pearl);
            }
            Label(new Rect(x-50,y+10,100,23),taking||giving?JokerAction(taking):
                circle.pairs[i]+JokerText(circle.pairs[i]==1?" pair":" pairs"," 对"," 對"),14,edge);
        }
    }
    void DrawJokerBook(JokerBook book){
        Box(new Rect(31,314,546,465),Velvet);
        int pages=book.recent?book.EventPages:book.Pages;
        Label(new Rect(42,317,335,43),book.recent?JokerText("LAST 60 DRAWS","最近 60 次抽牌","最近 60 次抽牌"):JokerText("PAIRS DOWN    /    ","已放下    /    ","已放下    /    ")+book.total+JokerText(" of 26"," / 26"," / 26"),19,Gold);
        if(Button(new Rect(380,319,182,40),book.recent?JokerText("All pairs","全部对子","全部對子"):JokerText("Recent pairs","最近对子","最近對子"))){book.Toggle();return;}
        if(book.recent&&book.events.Length==0)Label(new Rect(54,450,500,60),JokerText("No pairs from recent draws","最近的抽牌没有配成对子","最近的抽牌沒有配成對子"),19,Pearl);
        else if(book.total==0)Label(new Rect(54,450,500,60),JokerText("No pairs yet","暂无对子","暫無對子"),20,Pearl);
        for(int i=0;i<JokerBook.PerPage;i++){
            int index=book.page*JokerBook.PerPage+i;
            float y=363+i*70;
            if(book.recent){
                if(index>=book.events.Length)break;
                var item=book.events[index];
                Box(new Rect(42,y,524,66),Ink);
                Label(new Rect(48,y,106,66),language.index==0?"Turn "+item.turn:"第 "+item.turn+" 回合",16,Gold);
                Label(new Rect(156,y,282,66),JokerSeat(item.seat)+JokerText(" laid down a pair"," 放下了一对"," 放下了一對"),18,Pearl);
                for(int k=0;k<2;k++){
                    var tile=new Rect(451+46*k,y+6,42,52);
                    CardFrame(tile,Gold,Pearl);Label(tile,item.rank,19,Ruby);
                }
                continue;
            }
            if(index>=book.rows.Count)break;
            var row=book.rows[index];
            Box(new Rect(42,y,524,66),Ink);
            Label(new Rect(42,y,99,66),state.names[row.seat],17,row.seat==0?Gold:Pearl);
            for(int j=0;j<row.cards.Length;j++)
                for(int k=0;k<2;k++)
                    DrawFace(new Rect(141+j*85+k*37,y+4,36,55),row.cards[j][k],Ruby,Pearl,true);
        }
        if(book.page>0&&Button(new Rect(43,721,105,46),JokerText("Back","上页","上頁")))book.page--;
        Label(new Rect(151,721,90,46),(book.page+1)+" / "+pages,18,Pearl);
        if(book.page+1<pages&&Button(new Rect(244,721,105,46),JokerText("Next","下页","下頁")))book.page++;
        if(Button(new Rect(361,721,203,46),JokerText("Close pairs","关闭对子","關閉對子"),true))book.Close();
    }
    void DrawJokerFinal(JokerFinal result,float age){
        Box(new Rect(18,305,1244,483),Ink);
        if(result.book.page>=0)DrawJokerBook(result.book);
        else{
            Box(new Rect(31,314,546,465),Velvet);
            Label(new Rect(40,321,528,40),language.Pick("GAME OVER","本局结束","本局結束"),21,Gold);
            float turn=reduce?1:Mathf.SmoothStep(0,1,age/.65f);
            float width=168*Mathf.Abs(Mathf.Cos(turn*Mathf.PI));
            var card=new Rect(304-width/2,375,width,225);
            if(width>24){
                if(turn<.5f)Back(card,"?",false);
                else DrawFace(card,"JK",Gold,Pearl);
            }
            Label(new Rect(40,611,528,56),state.active==0?
                language.Pick("You’re stuck with the Joker!","鬼牌在你手中！","鬼牌在你手中！"):
                state.names[state.active]+language.Pick(" is stuck with the Joker!"," 拿到了鬼牌！"," 拿到了鬼牌！"),24,Gold);
            Label(new Rect(40,664,528,37),state.active==0?
                language.Pick("Better luck next round.","祝你下局好运。","祝你下局好運。"):
                language.Pick("Everyone else got out safely.","其他玩家都安全过关。","其他玩家都安全過關。"),18,Pearl);
            if(Button(new Rect(156,715,296,50),language.Pick("View all pairs","查看所有对子","查看所有對子")))result.book.page=0;
        }
        Label(new Rect(606,316,311,43),language.Pick("FINISH ORDER","出完牌顺序","出完牌順序"),19,Gold);
        Label(new Rect(922,316,287,43),language.Pick("JOKERS HELD","持鬼牌次数","持鬼牌次數"),19,Gold);
        for(int i=0;i<result.order.Length;i++){
            int seat=result.order[i];
            float y=364+i*31;
            Box(new Rect(605,y,620,29),seat==state.active?Ruby:Velvet);
            Label(new Rect(611,y,84,29),seat==state.active?"JK":"#"+(i+1),17,Pearl);
            Label(new Rect(696,y,212,29),state.names[seat],17,seat==0?Gold:Pearl);
            Label(new Rect(922,y,287,29),result.losses[seat].ToString(),17,Pearl);
        }
        for(int i=0;i<state.options.Length;i++){
            string label=state.options[i] switch{
                "Seats"=>language.Pick("Table setup","牌桌设置","牌桌設定"),
                "Deal again"=>language.Pick("Deal again","再发一局","再發一局")+
                    (result.nextCount>0?"   ("+result.nextCount+")":""),
                "Draw history"=>language.Pick("Draw history","抽牌记录","抽牌紀錄"),
                "Rearrange"=>language.Pick("Edit seats","调整座位","調整座位"),
                _=>state.options[i]
            };
            if(Button(new Rect(604+i%2*317,679+i/2*51,307,44),label,i==1)&&!waiting)Send(i);
        }
    }
    int jokerWatchPage;
    void DrawPrivateDraw(JokerLocalTable table){
        if(!table.last.HasValue)return;
        var last=table.last.Value;
        Box(new Rect(590,717,430,66),Velvet);
        DrawFace(new Rect(599,720,41,58),last.card,Gold,Pearl,true);
        Label(new Rect(648,719,365,24),JokerText("ONLY YOU CAN SEE THIS","仅你可见","僅你可見"),14,Gold);
        string other=state.names[last.other];
        Label(new Rect(648,742,365,34),last.received?
            JokerText("You took this card from ","你从 ","你從 ")+other+JokerText(""," 抽到了这张牌"," 抽到了這張牌"):
            other+JokerText(" took this card from you"," 从你手中抽走了这张牌"," 從你手中抽走了這張牌"),17,Pearl);
    }
    void DrawSafeHands(JokerLocalTable table){
        var watch=table.watch;
        int pages=(watch.Length+JokerLocalTable.Rows-1)/JokerLocalTable.Rows;
        jokerWatchPage=Mathf.Clamp(jokerWatchPage,0,pages-1);
        Label(new Rect(590,313,650,39),JokerText("Safe #","安全过关 #","安全過關 #")+table.places[0]+"    /    "+watch.Length+JokerText(" players left"," 人仍在场"," 人仍在場"),22,Gold);
        Label(new Rect(590,351,650,29),JokerText("Only safe players can watch. Keep these cards private.","仅已过关玩家可旁观。请勿透露手牌。","僅已過關玩家可旁觀。請勿透露手牌。"),16,Pearl);
        for(int row=0;row<JokerLocalTable.Rows;row++){
            int index=jokerWatchPage*JokerLocalTable.Rows+row;
            if(index>=watch.Length)break;
            var (seat,hand)=watch[index];
            float y=385+row*109;
            Box(new Rect(590,y,652,102),seat==table.source?Ruby:Velvet);
            Label(new Rect(592,y+8,121,36),state.names[seat],18,seat==table.taker?Gold:Pearl);
            Label(new Rect(592,y+43,121,46),seat==table.taker||seat==table.source?JokerAction(seat==table.taker):
                hand.Length+JokerText(hand.Length==1?" card":" cards"," 张"," 張"),15,Gold);
            float pitch=Mathf.Min(65,521f/hand.Length);
            for(int i=0;i<hand.Length;i++)
                DrawFace(new Rect(716+i*pitch,y+8,pitch-4,83),hand[i],Gold,Pearl,true);
        }
        if(pages>1){
            if(jokerWatchPage>0&&Button(new Rect(1027,725,69,47),JokerText("Prev","上页","上頁")))jokerWatchPage--;
            Label(new Rect(1096,725,75,47),(jokerWatchPage+1)+" / "+pages,16,Pearl);
            if(jokerWatchPage+1<pages&&Button(new Rect(1171,725,71,47),JokerText("Next","下页","下頁")))jokerWatchPage++;
        }
    }
    int jokerControl;
    JokerMove heldJoker;
    bool pressedSlidingCard;
    Rect JokerSlot(int i,int count,bool seating){
        if(seating){
            var center=JokerMove.SeatCenter(i,count);
            return new Rect(center.x-88,center.y-41,176,82);
        }
        float pitch=Mathf.Min(96,636f/count);
        return new Rect(915+(i-count*.5f)*pitch+3,598-(state.selected==i?14:0),pitch-6,111);
    }
    static int? JokerContact(out bool interrupted){
        interrupted=Input.touchCount>1;
        if(Input.touchCount!=1)return null;
        var touch=Input.GetTouch(0);
        interrupted=touch.phase==TouchPhase.Canceled;
        return touch.fingerId;
    }
    void ReleaseJoker(){
        if(GUIUtility.hotControl==jokerControl)GUIUtility.hotControl=0;
        heldJoker.Cancel();heldJoker=null;jokerControl=0;
    }
    Rect HandSlot(int index,int count,JokerSlide slide,float progress){
        var rect=JokerSlot(index,count,false);
        if(progress<1)rect.x+=(slide.Slot(index,progress)-index)*(rect.width+6);
        return rect;
    }
    int JokerPointer(JokerMove move,bool seating,JokerSlide slide=null,float progress=1,bool picking=false){
        if(move==null||waiting)return -1;
        int id=GUIUtility.GetControlID(FocusType.Passive);
        var e=Event.current;
        var p=e.mousePosition;
        int hit=-1;
        // Later cards are painted on top while two cards cross.
        for(int k=move.first;k<move.count;k++){
            int i=seating?k:move.count-1-k;
            var r=picking?PickSlot(i,move.count):seating?JokerSlot(i,move.count,true):HandSlot(i,move.count,slide,progress);
            if(!picking&&!seating&&progress>=1){r.xMin-=3;r.xMax+=3;}
            if(r.Contains(p)){hit=i;break;}
        }
        var contact=JokerContact(out bool interrupted);
        if(e.type==EventType.MouseDown&&e.button==0&&GUIUtility.hotControl==0&&!interrupted&&move.Begin(hit,p.x,p.y,contact)){
            pressedSlidingCard=progress<1;
            heldJoker=move;
            GUIUtility.hotControl=jokerControl=id;
            e.Use();
        }else if(heldJoker==move&&GUIUtility.hotControl==jokerControl){
            if(!move.Retain(contact,interrupted)){
                ReleaseJoker();
                if(e.isMouse)e.Use();
                return -1;
            }
            if(e.button==0&&(e.type==EventType.MouseDrag||e.type==EventType.MouseUp)){
                move.Track(p.x,p.y);
                if(e.type==EventType.MouseUp){
                    GUIUtility.hotControl=jokerControl=0;heldJoker=null;
                    if(picking){
                        if(move.FinishPick(hit))Send(hit);
                        e.Use();
                        return -1;
                    }
                    // Keep a stationary tap on the card pressed even if it slides away.
                    if(pressedSlidingCard&&!move.dragging)hit=move.from;
                    bool tap=!move.dragging&&hit==move.from;
                    if(move.Drop(hit))Send(JokerMove.Commit);
                    else if(tap)Send(seating?System.Array.IndexOf(state.options,state.names[hit]):state.handActions[hit]);
                }
                e.Use();
            }else if(e.type==EventType.Ignore||e.type==EventType.KeyDown&&e.keyCode==KeyCode.Escape){
                ReleaseJoker();
            }
        }
        return move.dragging?hit:-1;
    }
    void JokerGhost(JokerMove move,bool seating){
        if(move==null||!move.dragging||Event.current.type!=EventType.Repaint)return;
        var p=Event.current.mousePosition;
        var r=JokerSlot(move.from,move.count,seating);
        r.center=p;
        if(seating){
            CardFrame(r,Gold,Ruby);
            Label(r,state.names[move.from],23,Pearl);
        }else DrawFace(r,state.cards[move.from],Gold,Pearl);
    }
    void DrawJokerSeats(JokerMove seats){
        int hit=JokerPointer(seats,true);
        Box(new Rect(18,69,1244,715),Ink);
        Label(new Rect(360,250,560,47),language.Pick("CLOCKWISE","顺时针","順時針"),25,Gold);
        Label(new Rect(365,299,550,51),seats.count+language.Pick(" seats"," 个座位"," 個座位"),32,Pearl);
        Label(new Rect(361,359,558,70),state.selected<0?
            language.Pick("Drag a player to another seat or tap two names.","拖动玩家换座，或依次点选两人。","拖動玩家換座，或依次點選兩人。"):
            language.Pick("Swap seats with ","选择另一人与其换座  /  ","選擇另一人與其換座  /  ")+state.names[state.selected],19,Pearl);
        Label(new Rect(364,431,552,46),language.Pick("Previous seat    /    ","上一座位  /  ","上一座位  /  ")+state.names[seats.count-1],18,Gold);
        for(int i=0;i<seats.count;i++){
            var slot=JokerSlot(i,seats.count,true);
            bool mark=i==hit||i==state.selected;
            CardFrame(slot,mark?Gold:i==0?Pearl:Ruby,mark?Ruby:Velvet);
            string seat=language.Pick("Seat ","座位 ","座位 ")+seats.SeatNumber(i);
            if(seats.held!=null&&seats.held[i]>0)seat+="   JK ×"+seats.held[i];
            Label(new Rect(slot.x,slot.y+5,slot.width,29),seat,16,Gold);
            Label(new Rect(slot.x,slot.y+32,slot.width,42),state.names[i],22,Pearl);
        }
        int controls=state.options.Length-seats.count;
        float step=controls==1?345:1180f/controls;
        for(int i=0;i<controls;i++){
            string title=state.options[i] switch {
                "Deal"=>language.Pick("Deal","发牌","發牌"),
                "Shuffle"=>language.Pick("Shuffle seats","随机排座","隨機排座"),
                "Add bot"=>language.Pick("Add bot","添加电脑","新增電腦"),
                "Remove bot"=>language.Pick("Remove bot","移除电脑","移除電腦"),
                "Back"=>seats.rematch?language.Pick("Standings","本局排名","本局排名"):language.Pick("Back","返回","返回"),
                _=>language.Pick("Cancel","取消","取消")
            };
            if(Button(new Rect(646+(i-controls*.5f)*step,678,step-12,68),title,i==0)&&!waiting)Send(i);
        }
        JokerGhost(seats,true);
    }
    float settledJokerAt=float.NegativeInfinity;
    partial void SampleJokerTime(ref float age);
    static Rect PickSlot(int i,int count){
        float pitch=Mathf.Min(90,636f/count);
        return new Rect(915+(i-count*.5f)*pitch+3,387,pitch-6,107);
    }
    void DrawPrivateFlight(JokerLocalTable table,JokerFlight flight){
        var last=table.last.Value;
        var from=last.received?PickSlot(table.startSlot,table.startCount):
            JokerSlot(table.startSlot,table.startCount,false);
        var to=last.received?
            (table.arrival>=0?JokerSlot(table.arrival,state.cards.Length,false):new Rect(599,720,41,58)):
            new Rect(SeatX(last.other,state.names.Length)-23,161,46,62);
        float u=flight.progress;
        Vector2 center=Vector2.Lerp(from.center,to.center,u);
        center.y-=48*4*u*(1-u);
        float w=Mathf.Lerp(from.width,to.width,u)*flight.width*flight.scale;
        float h=Mathf.Lerp(from.height,to.height,u)*flight.scale;
        if(w<16){Box(new Rect(center.x-2,center.y-h/2,4,h),Gold);return;}
        var rect=new Rect(center.x-w/2,center.y-h/2,w,h);
        if(flight.face)DrawFace(rect,last.card,Gold,Pearl,true);
        else Back(rect,"?",false);
    }
    partial void DrawCardTable(ref bool handled){
        var move=state.activity as JokerMove??(state.activity as JokerLocalTable)?.move;
        var pick=(state.activity as JokerCircle)?.pick;
        if(heldJoker!=null&&((move!=heldJoker&&pick!=heldJoker)||privateOpen||waiting||GUIUtility.hotControl!=jokerControl||
            (!Input.GetMouseButton(0)&&!Input.GetMouseButtonUp(0)&&Input.touchCount==0)))
            ReleaseJoker();
        if(state.game!="last-laugh"||privateOpen)return;
        if(state.activity is JokerMove seating){handled=true;DrawJokerSeats(seating);return;}
        if(state.drawNotice==null)return;
        float t=Time.time-changed;
        SampleJokerTime(ref t);
        var table=state.activity as JokerLocalTable;
        bool involved=table!=null&&table.last.HasValue;
        // A tap on the hand completes the flight before hit testing the new order.
        if(involved&&Event.current.type==EventType.MouseDown&&Event.current.mousePosition.y>=570)
            settledJokerAt=changed;
        var flight=involved?new JokerFlight(t,table.last.Value.received,reduce||settledJokerAt==changed):default;
        if(!involved)DrawTransfer(t);
        if(state.activity is JokerFinal result){
            handled=true;
            DrawJokerFinal(result,t);
            DrawPairFlight(result.book,t,false,true);
            return;
        }
        if(!(state.activity is JokerCircle circle)){
            Label(new Rect(45,66,1190,30),state.drawNotice,18,Gold);
            return;
        }
        handled=true;
        Box(new Rect(18,305,1244,483),Ink);
        if(circle.book.page>=0)DrawJokerBook(circle.book);
        else DrawJokerCircle(circle);
        DrawJokerPlay(circle,move,t,flight);
        if(flight.active)DrawPrivateFlight(table,flight);
        DrawPairFlight(circle.book,t,involved&&table.last.Value.received,false);
    }
    void DrawJokerPlay(JokerCircle circle,JokerMove move,float t,JokerFlight flight){
        bool flying=flight.active;
        int arriving=-1;
        if(circle is JokerLocalTable local){
            if(flying)arriving=local.arrival;
            else DrawPrivateDraw(local);
            if(local.watch!=null){DrawSafeHands(local);return;}
        }
        jokerWatchPage=0;
        string title,notice,hint;
        if(circle is JokerLocalTable practice){
            (title,notice,hint)=practice.TurnCopy(state,language.index);
        }else{
            string taking=circle.taker==0?"Draw from "+state.names[circle.source]:
                state.names[circle.taker]+" draws from "+state.names[circle.source];
            title="Turn "+(state.drawNumber+1)+"   /   "+taking;
            notice=state.drawNotice;
            hint=state.detail;
            if(state.hiddenCount==0&&hint.StartsWith(notice))hint=hint.Substring(notice.Length).Trim(' ','•');
        }
        Label(new Rect(584,313,660,51),title,23,Gold);
        Box(new Rect(589,368,652,148),Velvet);
        if(state.hiddenCount>0){
            int count=state.hiddenCount;
            JokerPointer(circle.pick,false,picking:true);
            for(int i=0;i<count;i++){
                var r=PickSlot(i,count);
                bool hot=r.Contains(Event.current.mousePosition);
                var draw=r;
                if(hot&&!reduce)draw.y-=8;
                Back(draw,(i+1).ToString(),hot);
            }
        }else if(circle is JokerLocalTable pick&&pick.HoldPickRow(flight)){
            // Display only. These slots must never send an action on the next turn.
            for(int i=0;i<pick.startCount;i++){
                if(i==pick.startSlot)continue;
                var slot=PickSlot(i,pick.startCount);
                Back(slot,(i+1).ToString(),false);
                Box(slot,new Color(.07f,.03f,.09f,.56f));
            }
        }else{
            Label(new Rect(597,378,636,67),notice,20,Gold);
            Label(new Rect(597,441,636,52),state.cards.Length==0?
                JokerText("You’re out safely. Watch who gets the Joker.","你已安全过关，看看谁会留下鬼牌。","你已安全過關，看看誰會留下鬼牌。"):JokerText("Waiting for the next draw","等待下一次抽牌","等待下一次抽牌"),18,Pearl);
        }
        Label(new Rect(591,519,648,60),hint,17,Pearl);
        int n=state.cards.Length;
        if(n==0)return;
        var slide=(circle as JokerLocalTable)?.slide;
        float progress=slide?.Progress(reduce)??1;
        int hit=JokerPointer(move,false,slide,progress);
        for(int i=0;i<n;i++){
            if(i==arriving)continue;
            string code=state.cards[i];
            bool selected=i==state.selected||i==hit;
            var slot=HandSlot(i,n,slide,progress);
            float x=slot.x;
            var r=slot;
            if(!reduce&&state.drawNumber==0&&slide==null){
                float u=Mathf.SmoothStep(0,1,(t-i*.032f)/.26f);
                r.x=Mathf.Lerp(915-r.width/2,x,u);
                r.y+=42*(1-u);
            }
            DrawFace(r,code,selected?Gold:Ruby,selected?Color.Lerp(Pearl,Gold,.28f):Pearl);

        }
        if(move==null)return;
        if(state.selected>0&&Button(new Rect(1024,725,58,47),"<")&&!waiting&&move.Nudge(state.selected,-1))Send(JokerMove.Commit);
        if(Button(new Rect(1088,725,93,47),JokerText("Shuffle","打乱","打亂"))&&!waiting)Send(state.shuffleAction);
        if(state.selected>=0&&state.selected<n-1&&Button(new Rect(1187,725,58,47),">")&&!waiting&&move.Nudge(state.selected,1))Send(JokerMove.Commit);
        JokerGhost(move,false);
    }
}
