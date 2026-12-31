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
        }else if(state.pairRank!=null){
            float u=(time-.42f)/.43f;
            for(int side=-1;side<=1;side+=2){
                float dx=side*Mathf.Lerp(62,23,Mathf.SmoothStep(0,1,u));
                var r=new Rect(x1+dx-20,182-72*u,40,56);
                CardFrame(r,Gold,Pearl);
                Label(r,state.pairRank,21,Ruby);
            }
            Label(new Rect(x1-90,194,180,50),"PAIR!",24,Gold);
        }
    }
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
        Label(new Rect(201,493,206,28),"PAIRS DOWN",16,Gold);
        Label(new Rect(201,520,206,44),circle.total+" / 26",30,Pearl);
        if(Button(new Rect(213,563,182,36),"View pairs"))circle.book.page=0;
        for(int i=0;i<seats;i++){
            var (x,y)=JokerCircle.Spot(i,seats);
            int count=circle.counts[i],place=circle.places[i];
            bool taking=i==circle.taker,giving=i==circle.source;
            Color edge=taking?Gold:giving?new Color(1,.51f,.61f):place>0?new Color(.45f,.94f,.77f):Pearl;
            CardFrame(new Rect(x-51,y-37,102,74),edge,giving?Ruby:Ink);
            Label(new Rect(x-50,y-36,100,23),state.names[i],16,edge);
            if(place>0)Label(new Rect(x-50,y-13,100,23),"Safe #"+place,15,edge);
            else{
                int fan=Mathf.Min(count,7);
                for(int k=0;k<fan;k++){
                    float left=x-39+k*5,top=y-9+Mathf.Abs(k-(fan-1)*.5f);
                    Box(new Rect(left,top,12,16),Pearl);
                    Box(new Rect(left+1,top+1,10,14),Ruby);
                }
                Label(new Rect(x+4,y-13,43,23),count.ToString(),16,Pearl);
            }
            Label(new Rect(x-50,y+10,100,23),taking?"Taking":giving?"Taken from":
                circle.pairs[i]+(circle.pairs[i]==1?" pair":" pairs"),14,edge);
        }
    }
    void DrawJokerBook(JokerBook book){
        Box(new Rect(31,314,546,465),Velvet);
        Label(new Rect(42,317,524,43),"PAIRS DOWN    /    "+book.total+" of 26",21,Gold);
        if(book.total==0)Label(new Rect(54,450,500,60),"No pairs yet",20,Pearl);
        for(int i=0;i<JokerBook.PerPage;i++){
            int index=book.page*JokerBook.PerPage+i;
            if(index>=book.rows.Count)break;
            var row=book.rows[index];
            float y=363+i*70;
            Box(new Rect(42,y,524,66),Ink);
            Label(new Rect(42,y,99,66),state.names[row.seat],17,row.seat==0?Gold:Pearl);
            for(int j=0;j<row.cards.Length;j++)
                for(int k=0;k<2;k++)
                    DrawFace(new Rect(141+j*85+k*37,y+4,36,55),row.cards[j][k],Ruby,Pearl,true);
        }
        if(book.page>0&&Button(new Rect(43,721,105,46),"Back"))book.page--;
        Label(new Rect(151,721,90,46),(book.page+1)+" / "+book.Pages,18,Pearl);
        if(book.page+1<book.Pages&&Button(new Rect(244,721,105,46),"Next"))book.page++;
        if(Button(new Rect(361,721,203,46),"Close pairs",true))book.page=-1;
    }
    void DrawJokerFinal(JokerFinal result,float age){
        Box(new Rect(18,305,1244,483),Ink);
        if(result.book.page>=0)DrawJokerBook(result.book);
        else{
            Box(new Rect(31,314,546,465),Velvet);
            Label(new Rect(40,321,528,40),"GAME OVER",21,Gold);
            float turn=reduce?1:Mathf.SmoothStep(0,1,age/.65f);
            float width=168*Mathf.Abs(Mathf.Cos(turn*Mathf.PI));
            var card=new Rect(304-width/2,375,width,225);
            if(width>24){
                if(turn<.5f)Back(card,"?",false);
                else DrawFace(card,"JK",Gold,Pearl);
            }
            Label(new Rect(40,611,528,56),state.active==0?"You’re stuck with the Joker!":
                state.names[state.active]+" is stuck with the Joker!",24,Gold);
            Label(new Rect(40,664,528,37),state.active==0?"Better luck next round.":"Everyone else got out safely.",18,Pearl);
            if(Button(new Rect(156,715,296,50),"View all pairs"))result.book.page=0;
        }
        Label(new Rect(606,316,311,43),"FINISH ORDER",19,Gold);
        Label(new Rect(922,316,287,43),"JOKERS HELD",19,Gold);
        for(int i=0;i<result.order.Length;i++){
            int seat=result.order[i];
            float y=364+i*31;
            Box(new Rect(605,y,620,29),seat==state.active?Ruby:Velvet);
            Label(new Rect(611,y,84,29),seat==state.active?"JK":"#"+(i+1),17,Pearl);
            Label(new Rect(696,y,212,29),state.names[seat],17,seat==0?Gold:Pearl);
            Label(new Rect(922,y,287,29),result.losses[seat].ToString(),17,Pearl);
        }
        for(int i=0;i<state.options.Length;i++)
            if(Button(new Rect(604+i%2*317,679+i/2*51,307,44),state.options[i],i==1)&&!waiting)Send(i);
    }
    int jokerWatchPage;
    void DrawPrivateDraw(JokerLocalTable table){
        if(!table.last.HasValue)return;
        var last=table.last.Value;
        Box(new Rect(590,717,430,66),Velvet);
        DrawFace(new Rect(599,720,41,58),last.card,Gold,Pearl,true);
        Label(new Rect(648,719,365,24),"ONLY YOU CAN SEE THIS",14,Gold);
        string other=state.names[last.other];
        Label(new Rect(648,742,365,34),last.received?"You took this card from "+other:
            other+" took this card from you",17,Pearl);
    }
    void DrawSafeHands(JokerLocalTable table){
        var watch=table.watch;
        int pages=(watch.Length+JokerLocalTable.Rows-1)/JokerLocalTable.Rows;
        jokerWatchPage=Mathf.Clamp(jokerWatchPage,0,pages-1);
        Label(new Rect(590,313,650,39),"Safe #"+table.places[0]+"    /    "+watch.Length+" players left",22,Gold);
        Label(new Rect(590,351,650,29),"Only safe players can watch. Keep these cards private.",16,Pearl);
        for(int row=0;row<JokerLocalTable.Rows;row++){
            int index=jokerWatchPage*JokerLocalTable.Rows+row;
            if(index>=watch.Length)break;
            var (seat,hand)=watch[index];
            float y=385+row*109;
            Box(new Rect(590,y,652,102),seat==table.source?Ruby:Velvet);
            Label(new Rect(592,y+8,121,36),state.names[seat],18,seat==table.taker?Gold:Pearl);
            Label(new Rect(592,y+43,121,46),seat==table.taker?"Taking":seat==table.source?"Taken from":
                hand.Length+(hand.Length==1?" card":" cards"),15,Gold);
            float pitch=Mathf.Min(65,521f/hand.Length);
            for(int i=0;i<hand.Length;i++)
                DrawFace(new Rect(716+i*pitch,y+8,pitch-4,83),hand[i],Gold,Pearl,true);
        }
        if(pages>1){
            if(jokerWatchPage>0&&Button(new Rect(1027,725,69,47),"Prev"))jokerWatchPage--;
            Label(new Rect(1096,725,75,47),(jokerWatchPage+1)+" / "+pages,16,Pearl);
            if(jokerWatchPage+1<pages&&Button(new Rect(1171,725,71,47),"Next"))jokerWatchPage++;
        }
    }
    partial void DrawCardTable(ref bool handled){
        if(state.game!="last-laugh"||state.drawNotice==null||privateOpen)return;
        float t=Time.time-changed;
        DrawTransfer(t);
        if(state.activity is JokerFinal result){handled=true;DrawJokerFinal(result,t);return;}
        if(!(state.activity is JokerCircle circle)){
            Label(new Rect(45,66,1190,30),state.drawNotice,18,Gold);
            return;
        }
        handled=true;
        Box(new Rect(18,305,1244,483),Ink);
        if(circle.book.page>=0)DrawJokerBook(circle.book);
        else DrawJokerCircle(circle);
        if(circle is JokerLocalTable local){
            DrawPrivateDraw(local);
            if(local.watch!=null){DrawSafeHands(local);return;}
        }
        jokerWatchPage=0;
        string taking=circle.taker==0?"Draw from "+state.names[circle.source]:
            state.names[circle.taker]+" draws from "+state.names[circle.source];
        Label(new Rect(584,313,660,51),"Turn "+(state.drawNumber+1)+"   /   "+taking,23,Gold);
        Box(new Rect(589,368,652,148),Velvet);
        if(state.hiddenCount>0){
            int count=state.hiddenCount;
            float pitch=Mathf.Min(90,636f/count);
            for(int i=0;i<count;i++){
                var r=new Rect(915+(i-count*.5f)*pitch+3,387,pitch-6,107);
                bool hot=r.Contains(Event.current.mousePosition);
                var draw=r;
                if(hot&&!reduce)draw.y-=8;
                Back(draw,(i+1).ToString(),hot);
                if(GUI.Button(r,GUIContent.none,GUIStyle.none)&&!waiting)Send(i);
            }
        }else{
            Label(new Rect(597,378,636,67),state.drawNotice,20,Gold);
            Label(new Rect(597,441,636,52),state.cards.Length==0?
                "You’re out safely. Watch who gets the Joker.":"Waiting for the next draw",18,Pearl);
        }
        string hint=state.detail;
        if(state.hiddenCount==0&&hint.StartsWith(state.drawNotice))
            hint=hint.Substring(state.drawNotice.Length).Trim(' ','•');
        Label(new Rect(591,519,648,60),hint,17,Pearl);
        int n=state.cards.Length;
        if(n==0)return;
        float spacing=Mathf.Min(96,636f/n);
        for(int i=0;i<n;i++){
            string code=state.cards[i];
            bool selected=i==state.selected;
            float x=915+(i-n*.5f)*spacing+3,y=598-(selected?14:0);
            var slot=new Rect(x,y,spacing-6,111);
            var r=slot;
            if(!reduce&&state.drawNumber==0){
                float u=Mathf.SmoothStep(0,1,(t-i*.032f)/.26f);
                r.x=Mathf.Lerp(915-r.width/2,x,u);
                r.y+=42*(1-u);
            }
            DrawFace(r,code,selected?Gold:Ruby,selected?Color.Lerp(Pearl,Gold,.28f):Pearl);
            if(state.handActions!=null&&GUI.Button(slot,GUIContent.none,GUIStyle.none)&&!waiting)
                Send(state.handActions[i]);
        }
        if(state.shuffleAction>=0&&Button(new Rect(1027,725,215,47),"Shuffle my hand")&&!waiting)
            Send(state.shuffleAction);
    }
}
