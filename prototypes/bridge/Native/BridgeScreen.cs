#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using UnityEngine;

// Hidden Alliance in the web's look: the oval table, the painted court cards and the midnight panels.
// BridgeChoice still owns every pick, so keys, taps and confirmation behave as before.
public sealed partial class PartyTable {
    const int Felt=0x0f3b2c,SuitRed=0xb3202e;
    void Suit(Rect r,char suit,int ink){
        if(Event.current.type!=EventType.Repaint)return;
        var old=GUI.color;GUI.color=Paint(ink);
        GUI.DrawTexture(r,Mark(suit),ScaleMode.ScaleToFit);GUI.color=old;
    }
    static bool IsCall(string s)=>s!=null&&Regex.IsMatch(s,"^[1-7](NT|N|[SHDC])$");
    static int SuitInk(char s,bool paper=false)=>s=='H'||s=='D'?paper?SuitRed:0xff8089:paper?0x1a2138:0xf1efff;
    // "4S" as a number beside its suit. Anything else is written out.
    void CallText(Rect r,string call,int size,int ink){
        if(!IsCall(call)||call[1]=='N'){Words(r,IsCall(call)?call[0]+" NT":call,size,ink);return;}
        float w=size*1.5f,x=r.center.x-w*.5f;
        Words(new Rect(x-4,r.y,size*.8f+4,r.height),call.Substring(0,1),size,ink);
        Suit(new Rect(x+size*.62f,r.center.y-size*.42f,size*.84f,size*.84f),call[1],ink==Cream||ink==Ice||ink==Champagne?SuitInk(call[1]):ink);
    }
    static string Rank(string card)=>card[1]=='T'?"10":card[1].ToString();
    // Codes are suit first, as the rules keep them: "ST" is the ten of spades.
    void ClubCard(Rect r,string code,bool gold=false,bool dim=false,bool called=false){
        if(Event.current.type!=EventType.Repaint||string.IsNullOrEmpty(code)||code.Length<2)return;
        float u=r.width/58;
        Fill(new Rect(r.x+1,r.y+3*u,r.width,r.height),0x03040a,6*u,.5f);
        if(gold||called)Fill(new Rect(r.x-3,r.y-3,r.width+6,r.height+6),gold?0xffd77a:0xc99eed,8*u);
        Fill(r,0xc9ab6a,6*u);
        Fill(new Rect(r.x+1,r.y+1,r.width-2,r.height-2),0xfbf3dd,5*u);
        char suit=code[0];int ink=SuitInk(suit,true);
        int row="KQJ".IndexOf(code[1]);
        var courts=row>=0?Art("Club/courts"):null;
        if(courts){
            float h=r.height-18*u,w=h*2/3;
            var at=new Rect(Mathf.Min(r.center.x-w*.5f+5*u,r.xMax-w-3*u),r.y+r.height-h-4*u,w,h);
            GUI.DrawTextureWithTexCoords(at,courts,new Rect("SHDC".IndexOf(suit)*.25f,1-(row+1)/3f,.25f,1f/3));
        }else{
            float s=(code[1]=='A'?30:24)*u;
            Suit(new Rect(r.center.x-s*.5f+3*u,r.center.y-s*.5f+6*u,s,s),suit,ink);
        }
        int size=Mathf.RoundToInt(19*u);
        Fill(new Rect(r.x+2*u,r.y+2*u,(code[1]=='T'?23:18)*u,34*u),0xfbf3dd,4*u,courts?.88f:0);
        Words(new Rect(r.x+(code[1]=='T'?0:1)*u,r.y+1*u,(code[1]=='T'?27:19)*u,22*u),Rank(code),size,ink);
        Suit(new Rect(r.x+5*u,r.y+22*u,11*u,11*u),suit,ink);
        if(dim)Fill(r,0x101122,6*u,.5f);
    }
    bool ClubPress(BridgeChoice choice,Rect r,string key,string label,bool on=false,bool enabled=true,int face=0x262943,int size=16){
        bool over=enabled&&GUI.enabled&&r.Contains(Event.current.mousePosition);
        Tile(r,on?Champagne:over?0x3a3f66:face,on?0xffe7b0:0x55567e,Mathf.Min(11,r.height*.3f),enabled?1:.45f);
        int ink=!enabled?0x777a96:on?0x2b2008:Ice;
        if(label.Length==1&&"SHDC".Contains(label)){
            float s=size+4;
            Suit(new Rect(r.center.x-s*.5f,r.center.y-s*.5f,s,s),label[0],!enabled?0x777a96:on?SuitInk(label[0],true):SuitInk(label[0]));
        }else Words(r,label,size,ink);
        return enabled&&GUI.enabled&&!waiting&&BridgePress(choice,r,label,on,true,key);
    }
    // You sit at the bottom and play runs clockwise.
    static readonly Vector2[] Chairs={new(292,262),new(76,166),new(292,84),new(508,166)};
    int Chair(int seat)=>((seat-state.practiceSeat)%4+4)%4;
    static Vector2 Slot(int chair)=>new Vector2(292,172)+chair switch{0=>new Vector2(0,33),1=>new Vector2(-62,0),2=>new Vector2(0,-33),_=>new Vector2(62,0)};
    void Plate(BridgeTable table,int seat){
        var c=Chairs[Chair(seat)];
        bool turn=seat==state.active,won=seat==table.winner;
        var r=new Rect(c.x-64,c.y-20,128,40);
        if(turn||won)Fill(new Rect(r.x-2,r.y-2,r.width+4,r.height+4),won?0xffe7b0:0xd8b657,15,.9f);
        Fill(r,turn?0x303321:0x071f1b,13,.94f);
        Portrait(r.x+21,r.center.y,32,seat);
        string role=seat==table.declarer?seat==table.partner?"Solo":"Declarer":table.partner>=0&&seat==table.partner?"Partner":null;
        Words(new Rect(r.x+40,r.y+3,86,18),state.names[seat],13,turn?Cream:Ice,TextAnchor.MiddleLeft);
        string line=table.auction!=null?table.scores[seat]+(seat==table.dealer?" pts · Dealer":" pts"):table.tricks[seat]+(table.tricks[seat]==1?" trick":" tricks")+" · "+table.scores[seat]+" pts";
        Words(new Rect(r.x+40,r.y+19,86,16),line,10,0xeadbb6,TextAnchor.MiddleLeft);
        if(role!=null){
            var tag=new Rect(r.center.x-30,r.yMax-3,60,14);
            if(Chair(seat)==0)tag.y=r.y-11;
            Fill(tag,Champagne,7);Words(tag,role,10,0x2b2008);
        }
    }
    void AuctionGrid(BridgeTable table,Rect r,bool heads){
        float w=r.width/4,row=21;
        Fill(r,0x071713,12,.72f);
        for(int i=0;i<4;i++){
            if(heads)Portrait(r.x+w*i+15,r.y+14,20,i);
            Words(new Rect(r.x+w*i+(heads?24:0),r.y+3,w-(heads?26:0),22),state.names[i],12,i==table.dealer?Champagne:0xcbd6d0);
        }
        Fill(new Rect(r.x+8,r.y+27,r.width-16,1),0xe5cf95,0,.35f);
        for(int i=0;i<table.auction.Length;i++){
            string bid=table.auction[i];if(bid==null)continue;
            var cell=new Rect(r.x+w*(i%4)+4,r.y+31+row*(i/4),w-8,row-2);
            if(bid=="..."){Fill(cell,Champagne,6,.9f);Words(cell,"…",14,0x2b2008);continue;}
            if(i==table.highCell)Fill(cell,0xedcf8b,6,.25f);
            CallText(cell,bid,bid=="Pass"?12:15,bid=="Pass"?0xa9b8b0:Cream);
        }
    }
    partial void DrawClubTable(ref bool used){
        if(state.game!="bridge")return;
        switch(state.activity){
            case BridgeTable table:used=true;ClubPlay(table);break;
            case BridgeResults result:used=true;ClubResults(result);break;
            case BridgeReview book:used=true;ClubWall();if(!ClubBar())ClubReview(book,null);break;
        }
    }
    string DealOf{get{var m=Regex.Match(state.title??"",@"(\d+) of (\d+)");return m.Success?"Deal "+m.Groups[1].Value+" of "+m.Groups[2].Value:"";}}
    void ClubPlay(BridgeTable table){
        var choice=table.choice;
        ClubWall();
        if(ClubBar())return;
        Words(new Rect(346,10,306,20),table.winner>=0?"Collecting the trick":table.status,16,choice!=null?Champagne:Ice);
        Words(new Rect(346,31,306,16),DealOf,11,Mist);
        // A private page covers the table. Keep the public clock above it.
        var past=choice?.past;
        if(privateOpen){
            if(openBridgeReview!=null){
                if(openBridgeReview==past){ClubReview(past,table);return;}
                privateOpen=false;openBridgeReview=null;
            }else{ClubPrivate();return;}
        }else openBridgeReview=null;
        bool calling=choice?.phase=="calling";
        float extra=Wing;
        if(extra>0){
            wholePage=true;
            Fill(new Rect(-extra,0,extra,390),0x101122);
            Fill(new Rect(844,0,extra,390),0x101122);
        }
        var felt=new Rect(12-extra,62,(calling?352:560)+2*extra,224);
        Tile(felt,0x35261d,0xa37939,16);
        var art=Art("Club/table");
        if(art)GUI.DrawTexture(new Rect(felt.x+5,felt.y+5,felt.width-10,felt.height-10),art,ScaleMode.StretchToFill);
        else Fill(new Rect(felt.x+5,felt.y+5,felt.width-10,felt.height-10),Felt,12);
        long time=table.clock();
        if(calling)AuctionGrid(table,new Rect(38,108,300,122),true);
        else{
            if(table.auction!=null)AuctionGrid(table,new Rect(150,110,284,120),false);
            for(int i=0;i<4;i++)Plate(table,i);
            TrickCards(table,time);
            Bubbles(table,time);
        }
        var original=GUI.matrix;
        GUI.matrix=original*Matrix4x4.Translate(new Vector3(extra,0,0));
        try{
        if(calling)CallPanel(table,choice);
        else{
            Tile(new Rect(584,62,248,224),0x191b31,Rim,16);
            if(choice?.phase=="bidding")BidPanel(table,choice);
            else if(table.auction!=null)WaitPanel(table);
            else PlayPanel(table,choice);
        }
        }finally{GUI.matrix=original;}
        HandCards(table,choice,time);
    }
    void TrickCards(BridgeTable table,long time){
        int win=Array.FindIndex(table.cards,p=>p.seat==table.winner);
        float t=reduce||table.winner<0?0:BridgeFlight.Ease(time-table.collectedAt,.35f,0,.2f,BridgeCollection.Duration);
        float gather=Mathf.Min(1,t/.34f),travel=Mathf.Max(0,2*t-1);
        for(int k=0;k<table.cards.Length;k++){
            int i=(k+win+1)%table.cards.Length;
            var play=table.cards[i];
            int chair=Chair(play.seat);
            var at=Slot(chair);float size=1;
            float p=table.flights[i].Progress(time,reduce);
            if(p<1){at=Vector2.Lerp(Chairs[chair],at,p);size=.55f+.45f*p;}
            if(table.winner>=0&&!reduce){
                at=Vector2.Lerp(at,new Vector2(292+2*i,172+2*i),gather);
                at=Vector2.Lerp(at,Chairs[Chair(table.winner)],travel);size=1-.72f*travel;
            }
            if(travel>=.98f)continue;
            float w=42*size,h=63*size;
            ClubCard(new Rect(at.x-w*.5f,at.y-h*.5f,w,h),play.card,play.seat==table.winner);
        }
    }
    void Bubbles(BridgeTable table,long time){
        for(int j=table.bubbles.Length-1;j>=0;j--){
            var b=table.bubbles[j];var f=b.Frame(time,reduce);
            if(f.alpha<.25f)continue;
            int row=0;for(int k=j+1;k<table.bubbles.Length;k++)if(table.bubbles[k].seat==b.seat)row++;
            if(row>=2)continue;
            int chair=Chair(b.seat);var c=Chairs[chair];
            bool contract=b.text.StartsWith("Contract ");
            string text=contract?b.text.Substring(9):b.text;
            float w=(IsCall(text)?contract?112:58:text=="Pass"?66:136)*f.scale,h=27*f.scale;
            // Beside the plates above and below, where the played cards stay clear.
            bool side=chair%2==0;
            float x=side?c.x+72:Mathf.Clamp(c.x-w*.5f,16,568-w),y=side?c.y+(chair==2?1:-1)*(row*30)-f.lift*.2f:c.y-40-row*30-f.lift*.35f;
            var r=new Rect(x,y-h*.5f,w,h);
            Tile(r,text=="Pass"?0x2a2c4a:text=="Wins the trick!"?0x1f6b48:0xf7e6b8,text=="Pass"?Rim:0xffe7b0,h*.5f);
            int ink=text=="Pass"||text=="Wins the trick!"?Ice:0x2b2008,size=Mathf.RoundToInt(13*f.scale);
            if(!IsCall(text))Words(r,text,size,ink);
            else if(contract){Words(new Rect(r.x+6,r.y,62,r.height),"Contract",size,ink);BubbleCall(new Rect(r.x+64,r.y,r.width-68,r.height),text,size+2);}
            else BubbleCall(r,text,size+3);
        }
    }
    void BubbleCall(Rect r,string call,int size){
        if(call[1]=='N'){Words(r,call[0]+" NT",size,0x2b2008);return;}
        Words(new Rect(r.center.x-size,r.y,size,r.height),call.Substring(0,1),size,0x2b2008);
        Suit(new Rect(r.center.x,r.center.y-size*.42f,size*.84f,size*.84f),call[1],SuitInk(call[1],true));
    }
    void PanelHead(string title,string note=null){
        Words(new Rect(598,68,220,22),title,15,Champagne,TextAnchor.MiddleLeft);
        if(note!=null)Words(new Rect(598,68,220,22),note,11,Mist,TextAnchor.MiddleRight);
    }
    // Points shown above the auction come from the phase line, which the rules already share.
    string HandPoints{get{var m=Regex.Match(state.phase??"",@"(\d+) points");return m.Success?m.Groups[1].Value+" points in hand":null;}}
    void WaitPanel(BridgeTable table){
        PanelHead("Auction",HandPoints);
        string high=table.highCell<0?null:table.auction[table.highCell];
        if(high==null)Words(new Rect(598,120,220,40),"No contract yet",16,Mist);
        else{
            CallText(new Rect(598,106,220,50),high,38,Cream);
            Words(new Rect(598,158,220,22),state.names[table.HighSeat],14,Mist);
        }
        SideButtons(table);
    }
    void SideButtons(BridgeTable table){
        bool book=table.choice?.past!=null,note=!string.IsNullOrEmpty(state.secret);
        float w=book&&note?107:220;
        if(note&&WebButton(new Rect(598,248,w,30),"Private card",Velvet,Ice,12,0xbb8298)&&!waiting){privateScroll=Vector2.zero;openBridgeReview=null;privateOpen=true;}
        if(book&&WebButton(new Rect(note?711:598,248,w,30),"Past deals",0x262943,Ice,12,Rim)&&!waiting){openBridgeReview=table.choice.past;privateOpen=true;}
    }
    void BidPanel(BridgeTable table,BridgeChoice choice){
        PanelHead("Your turn to bid",HandPoints);
        for(int n=1;n<=7;n++)
            if(ClubPress(choice,new Rect(598+(n-1)*31.7f,94,29,34),"n"+n,n.ToString(),choice.level==n,choice.CanBid(n)))choice.Level(n);
        for(int i=0;i<5;i++){
            string op=choice.level.ToString()+BridgeChoice.Denoms[i];
            if(ClubPress(choice,new Rect(598+i*44.5f,134,42,36),"s"+i,i==4?"NT":BridgeChoice.Denoms[i].ToString(),choice.pick==op,choice.Allows(op),size:i==4?13:17))choice.Select(op);
        }
        bool pass=choice.pick=="P";
        int index=choice.index;
        var go=new Rect(598,176,150,40);
        string label=index<0?"Choose number and suit":pass?"Confirm pass":"";
        if(ClubPress(choice,go,"confirm",label,index>=0,index>=0,size:index<0?11:15)){Send(index);return;}
        if(index>=0&&!pass){
            Words(new Rect(go.x+14,go.y,58,go.height),"Bid",15,0x2b2008);
            string call=choice.pick;
            if(call[1]=='N')Words(new Rect(go.x+70,go.y,64,go.height),call[0]+" NT",17,0x2b2008);
            else BubbleCall(new Rect(go.x+66,go.y,60,go.height),call,19);
        }
        if(ClubPress(choice,new Rect(754,176,64,40),"pass","Pass",false,choice.Allows("P")||FindChoice("Pass")>=0,Velvet,14)){Send(FindChoice("Pass"));return;}
        if(choice.level>0)Words(new Rect(598,220,220,24),"Your team needs "+(choice.level+6)+" tricks.",12,Champagne);
        SideButtons(table);
    }
    void CallPanel(BridgeTable table,BridgeChoice choice){
        Tile(new Rect(374,62,458,224),0x191b31,Rim,16);
        Words(new Rect(388,67,280,22),"Call a partner card",15,Champagne,TextAnchor.MiddleLeft);
        for(int row=0;row<4;row++){
            float y=93+row*36;
            char suit=BridgeChoice.Suits[row];
            Suit(new Rect(388,y+8,18,18),suit,SuitInk(suit));
            for(int col=0;col<13;col++){
                string code=BridgeChoice.Call(row,col);
                var r=new Rect(414+col*31.5f,y,29,33);
                if(ClubPress(choice,r,code,Rank(code),choice.pick==code,choice.Allows(code),size:14))choice.Select(code);
                if(Array.IndexOf(table.hand,code)>=0)Fill(new Rect(r.x+5,r.yMax-6,r.width-10,3),choice.pick==code?0x2b2008:Champagne,1.5f);
            }
        }
        int index=choice.index;
        bool own=index>=0&&Array.IndexOf(table.hand,choice.pick)>=0;
        Para(new Rect(388,239,290,42),index<0?"Underlined cards are yours. Call one to play solo.":own?"Your card. You will play solo.":"The holder becomes your secret partner.",12,Mist,TextAnchor.MiddleLeft);
        var go=new Rect(686,240,134,40);
        if(ClubPress(choice,go,"call",index<0?"Choose a card":"",index>=0,index>=0,size:13)){Send(index);return;}
        if(index>=0){
            Words(new Rect(go.x+8,go.y,56,go.height),"Call",15,0x2b2008);
            Words(new Rect(go.x+62,go.y,30,go.height),Rank(choice.pick),18,0x2b2008);
            Suit(new Rect(go.x+93,go.y+12,16,16),choice.pick[0],SuitInk(choice.pick[0],true));
        }
    }
    void Team(float y,string name,int? won,int goal,int tint,int face){
        Tile(new Rect(598,y,220,38),face,tint,10);
        Words(new Rect(607,y+2,110,18),name,12,Ice,TextAnchor.MiddleLeft);
        Words(new Rect(690,y+2,120,18),won.HasValue?won>=goal?"Target reached":won+" / "+goal:"Goal "+goal,12,tint,TextAnchor.MiddleRight);
        float pitch=204f/goal;
        for(int i=0;i<goal;i++)Fill(new Rect(606+i*pitch,y+25,pitch-2,6),i<won.GetValueOrDefault()?tint:0x0c0d1c,3);
    }
    void PlayPanel(BridgeTable table,BridgeChoice choice){
        // "4S    /    Kai called 10H    /    Partner hidden"
        var parts=Regex.Split(state.phase??"",@"\s+/\s+");
        string contract=parts[0].Trim();
        CallText(new Rect(594,64,70,36),contract,26,Cream);
        string by=table.declarer>=0?state.names[table.declarer]:"";
        Words(new Rect(664,66,82,17),by,13,Ice,TextAnchor.MiddleLeft);
        Words(new Rect(664,82,90,15),parts.Length>2&&table.partner>=0&&table.partner!=table.declarer?"+ "+state.names[table.partner]:table.partner>=0?"Solo":"Partner hidden",11,Mist,TextAnchor.MiddleLeft);
        var called=Regex.Match(parts.Length>1?parts[1]:"",@"called (10|[2-9JQKA])([SHDC])$");
        if(called.Success){
            Words(new Rect(748,65,70,13),"Called card",9,Mist);
            Fill(new Rect(758,79,50,20),0xfbf3dd,6);
            Words(new Rect(760,79,27,20),called.Groups[1].Value,14,SuitInk(called.Groups[2].Value[0],true));
            Suit(new Rect(788,83,12,12),called.Groups[2].Value[0],SuitInk(called.Groups[2].Value[0],true));
        }
        Team(104,"Declarer team",table.declarerWon,table.target,0xe7bfd2,0x332741);
        Team(146,"Defenders",table.defendersWon,14-table.target,0x8fc4ff,0x1b304c);
        string trump=Regex.Split(table.caption??"",@"\s+/\s+").ElementAtOrDefault(1);
        Words(new Rect(598,186,110,18),trump,11,Champagne,TextAnchor.MiddleLeft);
        Words(new Rect(708,186,110,18),table.remaining+(table.remaining==1?" trick left":" tricks left"),11,Mist,TextAnchor.MiddleRight);
        if(choice?.phase=="playing"){
            int index=choice.index;
            var go=new Rect(598,206,220,37);
            string hint=state.handActions.Contains(-1)?table.cards.Length>0?"Follow the led suit.":"Trumps cannot lead until broken.":"Tap a bright card twice to play it.";
            if(ClubPress(choice,go,"play",index<0?hint:"",index>=0,index>=0,size:12)){Send(index);return;}
            if(index>=0){
                Words(new Rect(go.x+46,go.y,58,go.height),"Play",16,0x2b2008);
                Words(new Rect(go.x+108,go.y,30,go.height),Rank(choice.pick),19,0x2b2008);
                Suit(new Rect(go.x+140,go.y+10,17,17),choice.pick[0],SuitInk(choice.pick[0],true));
            }
        }else Words(new Rect(598,206,220,37),table.winner>=0?state.names[table.winner]+" won":table.status,14,Ice);
        SideButtons(table);
    }
    void HandCards(BridgeTable table,BridgeChoice choice,long time){
        int n=table.hand.Length;
        if(n==0)return;
        float pitch=Mathf.Min(63+Wing/6,(820f+2*Wing-58)/Mathf.Max(1,n-1)),left=422-(pitch*(n-1)+58)*.5f;
        for(int i=0;i<n;i++){
            string code=table.hand[i];
            int action=state.handActions==null||i>=state.handActions.Length?-1:state.handActions[i];
            var r=new Rect(left+i*pitch,298,58,86);
            if(table.auction!=null){
                float a=BridgeFlight.Deal(time-table.dealtAt,i,reduce);
                if(a<=0)continue;
                if(a<1)r.y+=34*(1-a);
            }
            bool picked=choice?.phase=="playing"&&choice.pick==code;
            if(picked)r.y-=8;
            bool mine=choice?.phase=="playing";
            ClubCard(r,code,picked,mine&&action<0,i==table.calledSlot);
            if(action>=0&&choice!=null&&GUI.enabled&&!waiting&&BridgePress(choice,r,code,hand:true)){
                int go=choice.Tap(code);
                if(go==action){Send(action);return;}
            }
        }
    }
    void ClubPrivate(){
        var box=new Rect(92,70,660,306);
        Tile(box,0x30273e,0xc4a3db,18);
        Title(new Rect(box.x+24,box.y+12,400,34),"Private card",22);
        string text=state.PrivateText(language.index);
        // Long auctions need to scroll.
        if(!inter)inter=Resources.Load<Font>("Legacy/Inter");
        var style=new GUIStyle{font=text.Any(c=>c>0x2fff)?tableFont:inter,fontSize=15,wordWrap=true,richText=false};
        style.normal.textColor=TextInk(Ice);
        var view=new Rect(box.x+24,box.y+54,box.width-48,186);
        float h=Mathf.Max(view.height,style.CalcHeight(new GUIContent(text),view.width-20)+8);
        privateScroll=GUI.BeginScrollView(view,privateScroll,new Rect(0,0,view.width-20,h));
        GUI.Label(new Rect(0,0,view.width-20,h),text,style);
        GUI.EndScrollView();
        if(WebButton(new Rect(box.center.x-110,box.yMax-54,220,42),"Close",Champagne,0x2b2008,16,0xffe7b0))privateOpen=false;
    }
    void ClubResults(BridgeResults result){
        var deal=result.deal;
        ClubWall();
        if(ClubBar())return;
        Words(new Rect(346,10,306,38),"Deal "+deal.number,14,Mist);
        var leaders=result.order.Where(result.Winner).Select(i=>state.names[i]).ToArray();
        string outcome=result.final?leaders.Length>1?"Joint champions":"Champion":deal.contract==null?"All passed":deal.success?"Contract made":"Defenders win";
        Tile(new Rect(60,66,724,246),0x191b31,Rim,18);
        bool call=!result.final&&deal.contract!=null;
        if(call)CallText(new Rect(76,70,64,38),deal.contract,26,Cream);
        Title(new Rect(call?144:80,70,250,38),outcome,24,Champagne);
        Words(new Rect(390,70,378,38),string.Join(" + ",leaders),17,Ice,TextAnchor.MiddleRight);
        void Cells(float y,int ink,int size,string place,string role,string tricks,string gain,string total){
            Words(new Rect(72,y,32,36),place,size,ink);
            if(!result.final){Words(new Rect(320,y,150,36),role,size,ink);Words(new Rect(470,y,90,36),tricks,size,ink);Words(new Rect(560,y,100,36),gain,size,ink);}
            Words(new Rect(662,y,106,36),total,size,ink);
        }
        Cells(101,Mist,11,"","Role","Tricks","This deal","Total");
        for(int j=0;j<4;j++){
            int i=result.order[j];float y=132+j*43;
            bool won=result.Winner(i);
            Tile(new Rect(72,y,700,38),won?0x4a3b22:i==state.practiceSeat?0x2c3f68:0x25263e,won?Champagne:Rim,11);
            Portrait(128,y+19,30,i);
            Words(new Rect(150,y,170,38),state.names[i],15,won?Cream:Ice,TextAnchor.MiddleLeft);
            Cells(y+1,won?Cream:Ice,15,result.rank[i].ToString(),deal.roles[i],deal.tricks[i].ToString(),"+"+deal.delta[i],result.scores[i].ToString());
        }
        Words(new Rect(62,326,94,44),"Review a deal",12,Mist,TextAnchor.MiddleLeft);
        for(int n=1;n<=deal.number;n++)
            if(WebButton(new Rect(158+(n-1)*41,330,36,36),n.ToString(),0x262943,Ice,14,Rim)&&!waiting){Send(result.ReviewAction(n));return;}
        // The rules put their own buttons before the reviews.
        int count=result.final?2:1;
        float w=count==2?138:284;
        for(int k=0;k<count&&k<state.options.Length;k++)
            if(WebButton(new Rect(500+k*146,326,w,44),state.options[k],state.options[k]=="Leave room"?Velvet:k==count-1?Champagne:0x262943,k==count-1&&state.options[k]!="Leave room"?0x2b2008:Ice,16,k==count-1?0xffe7b0:Rim)&&!waiting){if(state.options[k]=="Leave room")ShowSheet("Leave");else Send(k);return;}
    }
    void ClubReview(BridgeReview book,BridgeTable live){
        var record=book.Current;
        Tile(new Rect(12,62,820,268),0x191b31,Rim,16);
        Words(new Rect(26,66,792,22),"Deal "+record.number+" of "+book.Count,14,Champagne,TextAnchor.MiddleLeft);
        Words(new Rect(180,66,638,22),Regex.Replace(record.summary,@"\s+/\s+","  ·  "),12,Mist,TextAnchor.MiddleRight);
        if(book.auction){
            for(int i=0;i<4;i++){Portrait(44+i*198,106,26,i);Words(new Rect(62+i*198,92,150,28),state.names[i],14,i==record.dealer?Champagne:Ice,TextAnchor.MiddleLeft);}
            int from=book.page*BridgeReview.PageSize;
            for(int j=0;j<BridgeReview.PageSize&&from+j<record.bids.Length;j++){
                string bid=record.bids[from+j];if(bid==null)continue;
                var cell=new Rect(26+j%4*198,124+j/4*28,190,25);
                Fill(cell,0x25263e,7);CallText(cell,bid,bid=="Pass"?13:16,bid=="Pass"?Mist:Cream);
            }
        }else for(int i=0;i<4;i++){
            float y=91+i*59;
            Tile(new Rect(22,y,800,55),i==state.practiceSeat?0x2c3f68:0x25263e,Rim,11);
            Portrait(46,y+27,34,i);
            Words(new Rect(68,y+3,130,20),state.names[i],14,i==record.dealer?Champagne:Ice,TextAnchor.MiddleLeft);
            Words(new Rect(68,y+21,130,15),record.roles[i],11,Mist,TextAnchor.MiddleLeft);
            Words(new Rect(68,y+36,130,15),record.tricks[i]+" tricks  +"+record.delta[i],11,Mist,TextAnchor.MiddleLeft);
            for(int j=0;j<record.hands[i].Length;j++)
                MiniCard(new Rect(204+j*47,y+5,43,45),record.hands[i][j],record.called);
        }
        int pages=book.auction?book.Pages:1;
        bool Nav(Rect r,string text,bool on)=>WebButton(r,text,on?0x262943:0x1a1c30,on?Ice:0x6c6f8c,13,Rim)&&on;
        if(Nav(new Rect(12,338,128,42),"Previous deal",book.index>0))book.Select(book.index-1);
        if(Nav(new Rect(148,338,128,42),"Next deal",book.index+1<book.Count))book.Select(book.index+1);
        if(WebButton(new Rect(284,338,168,42),book.auction?"Original hands":"Bidding history",0x262943,Ice,14,Rim))book.auction=!book.auction;
        if(pages>1){
            if(Nav(new Rect(460,338,84,42),"Earlier bids",book.page>0))book.page--;
            if(Nav(new Rect(550,338,84,42),"Later bids",book.page+1<pages))book.page++;
        }
        if(WebButton(new Rect(642,338,190,42),live==null?"Back":"Return to turn",Champagne,0x2b2008,15,0xffe7b0)&&!waiting){
            if(live==null)Send(0);else{openBridgeReview=null;privateOpen=false;}
        }
    }
    // Past hands are shown as small faces, so all four fit at once.
    void MiniCard(Rect r,string card,string called){
        if(string.IsNullOrEmpty(card)||Event.current.type!=EventType.Repaint)return;
        // Records keep the written form, rank first.
        char suit=card[card.Length-1];string rank=card.Substring(0,card.Length-1);
        if("SHDC".IndexOf(suit)<0||rank.Length==1&&"SHDC".IndexOf(rank[0])>=0){suit=card[0];rank=Rank(card);}
        if(card==called)Fill(new Rect(r.x-2,r.y-2,r.width+4,r.height+4),0xffd77a,8);
        Fill(r,0xfbf3dd,6);
        int ink=SuitInk(suit,true);
        Words(new Rect(r.x,r.y+1,r.width,24),rank=="T"?"10":rank,18,ink);
        Suit(new Rect(r.center.x-7,r.y+26,14,14),suit,ink);
    }
}
#endif
