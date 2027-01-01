#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
// The web version's card table, in its own 844 by 390 layout: fanned cards in real hands, tilted seat
// panels, row progress, who called whom, and the podium.
public sealed partial class PartyTable {
    Texture2D Web(string key)=>Art("Crown/"+key);
    void Pic(string key,Rect r,float alpha=1){
        var t=Web(key);
        if(!t||Event.current.type!=EventType.Repaint)return;
        var old=GUI.color;GUI.color=new Color(1,1,1,alpha);
        GUI.DrawTexture(r,t,ScaleMode.StretchToFill);GUI.color=old;
    }
    // Draws turned about a point, at any screen scale.
    void Turned(float degrees,Vector2 about,Action draw,float squash=1){
        var old=GUI.matrix;
        GUI.matrix=old*Matrix4x4.TRS(about,Quaternion.Euler(0,0,degrees),new Vector3(squash,1,1))*Matrix4x4.Translate(-about);
        try{draw();}finally{GUI.matrix=old;}
    }
    float Wide(string text,int size){
        if(!inter)inter=Resources.Load<Font>("Legacy/Inter");
        webText??=new GUIStyle{richText=false,wordWrap=false,clipping=TextClipping.Clip};
        webText.font=inter;foreach(char c in text)if(c>0x2fff){webText.font=tableFont;break;}
        webText.fontSize=size;
        return webText.CalcSize(new GUIContent(text)).x;
    }
    // Gold lettering, darker on the left and lighter on the right.
    void GoldWords(Rect r,string text,int size,float gap){
        if(string.IsNullOrEmpty(text)||Event.current.type!=EventType.Repaint)return;
        float all=0;foreach(char c in text)all+=Wide(c.ToString(),size)+gap;
        float x=r.x;
        foreach(char c in text){
            float w=Wide(c.ToString(),size),u=Mathf.Clamp01((x+w/2-r.x)/Mathf.Max(1,all));
            int Mix(int a,int b)=>Mathf.RoundToInt(Mathf.Lerp(a,b,u));
            Words(new Rect(x-4,r.y,w+12,r.height),c.ToString(),size,Mix(0xb3,0xec)<<16|Mix(0x95,0xd9)<<8|Mix(0x5a,0xaa),TextAnchor.MiddleLeft);
            x+=w+gap;
        }
    }
    static string PersonId(int seat){
        var s=RoomWeb.Current?.state;
        var all=s?.List("players");
        if(all==null)return null;
        string me=s.Text("meId");
        if(seat==0)return me;
        int i=0;
        foreach(var p in all)if(p.Text("id")!=me&&!p.Flag("departed")&&++i==seat)return p.Text("id");
        return null;
    }
    int SeatOf(string id){
        for(int i=0;i<state.names.Length;i++)if(PersonId(i)==id)return i;
        return -1;
    }
    // Who called this player to lose the row. Only after the calls are public.
    List<int> Callers(int seat,int row){
        var found=new List<int>();
        var calls=RoomWeb.Current?.state?.Map("allCalls");
        string id=PersonId(seat);
        if(calls==null||id==null)return found;
        for(int i=0;i<state.names.Length;i++){
            var mine=calls.List(PersonId(i)??"");
            if(mine!=null&&row<mine.Count&&mine[row] as string==id)found.Add(i);
        }
        return found;
    }
    void CallersRow(float x,float y,List<int> who,float size=16){
        for(int i=0;i<Mathf.Min(3,who.Count);i++)Portrait(x+size*.5f+i*size*.72f,y,size,who[i]);
        if(who.Count>3)Words(new Rect(x+size*2.5f,y-7,22,14),"+"+(who.Count-3),9);
    }
    // One dot per row: lost, safe, being played, or still to come.
    void Pips(float x,float y,int losses,int row,bool settled=false){
        for(int r=0;r<4;r++){
            var dot=new Rect(x+r*8,y,5,5);
            bool past=r<row||settled&&r==row;
            if(r==row&&!settled)Fill(new Rect(dot.x-2,dot.y-2,9,9),0xe8d3a2,4.5f,.28f);
            Fill(dot,past?(losses>>r&1)!=0?0xff6b5e:0x6fcf97:r==row?0xffe3a0:0xffffff,2.5f,r>row?.18f:1);
        }
    }
    void CardBack(Rect r){
        Fill(new Rect(r.x,r.y+2,r.width,r.height),0,4,.42f);
        Pic("Back",r);
    }
    // A hand of cards, fanned the way the web table holds them. Returns half the width they cover.
    float Fan(float x,float y,float w,int n,bool own,Func<int,string> face,Func<int,float> flip,Action<Rect> over=null){
        float step=own?w+(n==2?3:4):w*(n==2?.94f:.86f),lean=own?n==3?9:7:12,h=w*(own?1.43f:1.41f);
        for(int k=0;k<n;k++){
            float u=n>1?(k-(n-1)*.5f)/((n-1)*.5f):0,f=Mathf.Clamp01(flip(k));
            string code=face(k);
            bool up=!string.IsNullOrEmpty(code)&&(own||f>=.5f);
            float turn=!own&&f>0&&f<1?Mathf.Abs(Mathf.Cos(Mathf.PI*f)):1,pop=!own&&f>0&&f<1?Mathf.Sin(Mathf.PI*f):0;
            var r=new Rect(x+u*(n-1)*.5f*step-w/2,y-h/2+(n==3?(Mathf.Abs(u)-.65f)*(own?9.5f:5):0)-pop*6,w,h);
            Turned(u*lean,r.center,()=>{
                if(up){FeltCard(r,code);over?.Invoke(r);}else CardBack(r);
                if(own&&f<=0)Dashes(new Rect(r.x-4,r.y-4,r.width+8,r.height+8));
            },Mathf.Max(.04f,turn));
        }
        return (n-1)*.5f*step+w*.5f;
    }
    void Dashes(Rect r){
        for(float a=6;a<r.width-6;a+=11){Fill(new Rect(r.x+a,r.y,6.5f,1.6f),0xe8d3a2,.8f,.8f);Fill(new Rect(r.x+a,r.yMax-1.6f,6.5f,1.6f),0xe8d3a2,.8f,.8f);}
        for(float a=6;a<r.height-6;a+=11){Fill(new Rect(r.x,r.y+a,1.6f,6.5f),0xe8d3a2,.8f,.8f);Fill(new Rect(r.xMax-1.6f,r.y+a,1.6f,6.5f),0xe8d3a2,.8f,.8f);}
    }
    void FeltCard(Rect r,string code){
        var (rank,suit)=CardArt.Decode(code,false);
        Fill(new Rect(r.x,r.y+3,r.width,r.height),0,5,.42f);
        Fill(r,0xcfd2d6,5);Fill(new Rect(r.x+.8f,r.y+.8f,r.width-1.6f,r.height-1.6f),0xf7f8f6,4.4f);
        int color=suit=='D'||suit=='H'||suit=='J'?0xc43347:0x161a27;
        var t=Mark(suit);
        int size=Mathf.RoundToInt(Mathf.Clamp(r.width*.27f,9,17));
        void Corner(){
            Words(new Rect(r.x+1,r.y+2,size*1.9f,size*1.2f),rank,size,color);
            if(!t)return;
            var old=GUI.color;GUI.color=Paint(color);
            float pip=size*.62f;GUI.DrawTexture(new Rect(r.x+1+size*.95f-pip/2,r.y+2+size*1.25f,pip,pip),t);GUI.color=old;
        }
        Corner();
        if(t){
            var old=GUI.color;GUI.color=Paint(color);float pip=r.width*.4f;
            GUI.DrawTexture(new Rect(r.center.x-pip/2,r.center.y-pip/2,pip,pip),t);GUI.color=old;
        }
        if(r.width>30)Turned(180,r.center,Corner);
    }
    void Hands(float x,float y,float half,float w,bool own,string art){
        var t=Web(art);
        if(!t||Event.current.type!=EventType.Repaint)return;
        float hw=own?56:w*.64f,hh=own?61:hw*1.2f;
        for(int side=-1;side<=1;side+=2)
            GUI.DrawTextureWithTexCoords(new Rect(x+side*(half+(own?5:0))-hw/2,y-hh/2,hw,hh),t,new Rect(side<0?1:0,0,side,1));
    }
    bool myRows;
    static readonly string[] RowRules={"Lowest Card Loses","Highest Card Loses","Closest To 10.5 (Over Loses)","Weakest Pattern Loses"};
    void TableTop(int row,int shown){
        if(Press("Exit",new Rect(21,19,24,24))){if(state.localRoom)ShowSheet("Leave");else openTools=LegacyKey;}
        string rule=RowRules[row];
        float w=Wide(rule,12)+50;
        var chip=new Rect(53,19,w,24);
        Fill(chip,0xc9a96a,12,.5f);Fill(new Rect(54,20,w-2,22),0x15251f,11);
        Pic("Info",new Rect(61,24.5f,13,13));
        Words(new Rect(76,19,14,24),(row+1).ToString(),12,0xe8d3a2);
        Words(new Rect(91,19,w-38,24),rule,12,0xf4ead2,TextAnchor.MiddleLeft);
        if(GUI.Button(chip,GUIContent.none,GUIStyle.none)){Tap();ShowSheet("Row "+(row+1));}
        for(int r=0;r<4;r++){
            var d=new Rect(chip.xMax+8+r*29,19,24,24);
            if(r==row){Fill(new Rect(d.x-3,d.y-3,30,30),0xe8d3a2,15,.2f);Fill(d,0xffffff,12);Fill(new Rect(d.x+2,d.y+2,20,20),0x2c5a48,10);}
            else Fill(d,r<row?0xdcc080:0x27493c,12);
            Words(d,(r+1).ToString(),12,r<row?0x1a1407:r==row?0xffffff:0xa9bdb2);
        }
        if(WebButton(new Rect(713,19,110,24),"      Classic view",0x1c4537,Ice,11,0x3b6354))openTools=LegacyKey;
        Pic("Rows",new Rect(723,24,14,14));
    }
    bool Press(string art,Rect r){Pic(art,r);if(!GUI.Button(r,GUIContent.none,GUIStyle.none))return false;Tap();return true;}
    bool ToolButton(Rect r,string art,string text){
        bool over=r.Contains(Event.current.mousePosition);
        Fill(r,0x3a3c4c,9,.9f);Fill(new Rect(r.x+1,r.y+1,r.width-2,r.height-2),over?0x2b3b58:0x0d1020,8);
        Pic(art,new Rect(r.x+6,r.y+3,27,27));
        Words(new Rect(r.x+34,r.y,r.width-37,r.height),text,11,Ice);
        if(!GUI.Button(r,GUIContent.none,GUIStyle.none))return false;
        Tap();return true;
    }
    void WebFelt(RevealPacket b){
        if(Web("Felt"))GUI.DrawTexture(new Rect(0,0,844,390),Web("Felt"),ScaleMode.StretchToFill);else Backdrop();
        float now=Time.unscaledTime;
        var g=Opening();
        var stageNow=g?.At(now)??GuestStrike.Stage.Done;
        bool practice=!state.localRoom;
        // A scored row stays on the table until its verdict has been read. In practice it waits for you.
        bool showing=g!=null&&(stageNow<GuestStrike.Stage.Next||practice||b.row==4);
        int row=showing?g.Row:Mathf.Min(3,b.row),n=CrownArena.Rows[row],first=CrownArena.Start(row);
        bool settled=showing&&now>=g.Verdict;
        double lag=!showing||reduce||now>=Mathf.Min(g.start,g.Verdict)?double.PositiveInfinity:(now-g.born)*1000;
        int[] risk=Array.Empty<int>();
        int best=-1;
        if(showing&&stageNow==GuestStrike.Stage.Reveal&&!reduce){
            foreach(var s in g.plan.steps)if(s.t<=lag)risk=s.los;
            if(g.plan.order.Length>0&&lag>=g.plan.At(g.plan.order[0])+CrownArena.Flip/2)best=g.plan.order[0];
        }
        figures.Clear();
        int others=b.seats.Count(s=>s!=0),opened=0,placed=0;
        for(int j=0;j<b.seats.Length;j++){
            int seat=b.seats[j],up=0;
            for(int k=0;k<n;k++)if(!string.IsNullOrEmpty(b.faces[7*j+first+k]))up++;
            if(up==n)opened++;
            int at=7*j+first;
            string Shown(int k)=>b.faces[at+k];
            float Flip(int k)=>!showing?b.Flip(at+k,now,reduce):!g.plan.Has(seat)?1:
                Mathf.Clamp01((float)((lag-g.plan.At(seat))/CrownArena.Flip));
            bool loser=showing&&Array.IndexOf(g.hits,seat)>=0;
            // Nobody learns the result from the score chips before the verdict.
            int points=b.points[j]-(loser&&!settled?g.packet.penalty:0),losses=b.losses[j]&(loser&&!settled?~(1<<row):-1);
            float since=!loser?-1:settled?now-g.Verdict+1:stageNow==GuestStrike.Stage.Attack?now-g.start-g.table.Contact(seat):-1;
            Action<Rect> scar=since>=0?r=>Scar(g,r,since):(Action<Rect>)null;
            bool open=showing?Flip(0)>=.5f:up==n;
            string word=!showing?open?"OPENED":"HIDDEN":!settled?"•  •  •":g.score.tie?"TIE":loser?"× LOST":"SAFE";
            int tone=settled&&!g.score.tie?loser?0xff6b5e:0x6fcf97:!showing&&open?0x6fcf97:0xffffff;
            var who=showing?g.Callers(seat):Callers(seat,row);
            if(seat==0){OwnHand(b,j,row,n,first,open,Shown,Flip,points,losses,who,showing,settled,best==0,Array.IndexOf(risk,0)>=0,word,tone,scar);continue;}
            var place=CrownSeats.Opponent(placed++,others,row);
            float panel=place.panel,card=place.card,tall=place.tall,u=place.lean,x=place.x,y=place.top;
            bool two=place.two;
            if(two)figures[seat]=(x-panel/2+18,y+17,25,true);else figures[seat]=(x,y+64,64,false);
            int cuff=placed%6;
            Turned(u*(two?1:3),new Vector2(x,y+tall/2),()=>{
                bool edge=Array.IndexOf(risk,seat)>=0||settled&&!g.score.tie;
                int rim=edge&&!(settled&&!loser)?0xff6b5e:settled&&!g.score.tie?0x6fcf97:0x2d5f4c;
                Fill(new Rect(x-panel/2,y,panel,tall),rim,16,edge?.85f:.55f);
                Fill(new Rect(x-panel/2+1,y+1,panel-2,tall-2),settled&&loser?0x3c1a1d:0x0f3529,15,edge?1:.86f);
                if(points>0){
                    var chip=new Rect(x+panel/2-28,y+6,22,15);
                    Fill(chip,0xb8272b,7.5f);Words(chip,"×"+points,10,0xffffff);
                }
                if(two){
                    Portrait(x-panel/2+18,y+17,25,seat);
                    Words(new Rect(x-panel/2+33,y+5,panel-62,15),state.names[seat],11,0xf4ead2,TextAnchor.MiddleLeft);
                    Pips(x-panel/2+36,y+21,losses,row,settled);
                }else{
                    Traveller(seat,x,y+64,64);
                    Words(new Rect(x-panel/2+4,y+63,panel-8,15),state.names[seat],11,0xf4ead2);
                    Pips(x-14.5f,y+78,losses,row,settled);
                }
                float cy=place.cardY;
                if(best==seat)for(int q=3;q>0;q--)Fill(new Rect(x-card*n*.5f-q*4,cy-card*.72f-q*4,card*n+q*8,card*1.44f+q*8),0xffd76a,8+q*3,.16f);
                bool holding=!showing&&up<n||Flip(n-1)<.55f;
                float half=(n-1)*.5f*card*(n==2?.94f:.86f)+card*.5f;
                if(holding)Hands(x,cy+card*.12f,half-(n==1?1:-1),card,false,"opp-back-"+cuff);
                Fan(x,cy,card,n,false,Shown,Flip,scar);
                if(holding)Hands(x,cy+card*.12f,half-(n==1?1:-1),card,false,"opp-front");
                float side=who.Count>0?-(who.Count>2?22:14):0;
                var foot=new Rect(x-22+side,y+tall-(two?15:19),44,14);
                Fill(foot,tone,5,tone==0xffffff?.1f:.22f);
                Words(foot,word,8,tone==0x6fcf97?0x9ff0c0:tone==0xff6b5e?0xff9b94:0xb9c9c0);
                var total=showing&&open?CrownArena.Value(g.score,seat):null;
                if(total!=null&&!two){
                    string text=total.Value.text;
                    float wide=Mathf.Min(panel,Wide(text,10)+14);
                    Fill(new Rect(x-wide/2,y+tall+3,wide,16),total.Value.cls=="bad"?0x7c2228:total.Value.cls=="top"?0x8a6a22:0x0a241b,8,.95f);
                    Words(new Rect(x-wide/2,y+tall+3,wide,16),text,10,0xffffff);
                }
                CallersRow(foot.xMax+3,foot.center.y,who);
            });
        }
        if(showing&&stageNow==GuestStrike.Stage.Attack){TableStrike(g,now);if(state.localRoom)CrownRail();return;}
        // Left: the host's row control and the two views.
        Fill(new Rect(20,294,217,82),0x4c4a46,12);Fill(new Rect(21.5f,295.5f,214,79),0x131426,11);
        int lead=practice?-1:FindChoice("Reveal next");
        var control=new Rect(25.6f,299,206,34);
        if(showing&&stageNow==GuestStrike.Stage.Reveal){
            if(WebButton(control,"Skip",0x0d1020,0xe8d3a2,12,0xa08850)){g.SkipReveal(now);return;}
        }else if(practice&&settled&&now>=g.Verdict+GuestStrike.Card){
            Pic("Open",control);
            Words(new Rect(25.6f,299,206,33),row==3?"FINAL BOARD":"OPEN ROW "+(row+2)+" FOR EVERYONE",12,0xffffff);
            if(GUI.Button(control,GUIContent.none,GUIStyle.none)&&!waiting){Tap();Send(0);return;}
        }else if(showing)LoserPlate(g,control);
        else if(lead>=0){
            Pic("Open",new Rect(25.6f,299,206,34));
            Words(new Rect(25.6f,299,206,33),"OPEN ROW "+(row+1)+" FOR EVERYONE",12,0xffffff);
            if(GUI.Button(new Rect(25.6f,299,206,34),GUIContent.none,GUIStyle.none)&&!waiting){Tap();Send(lead);return;}
        }else Words(new Rect(26,301,206,30),FindChoice("Reveal my row")>=0?"•  Flip up or wait for host":"•  Waiting for the host",12,0xe8d3a2);
        if(ToolButton(new Rect(25.6f,337,101,33),"Mine","My 4 rows"))myRows=!myRows;
        if(FindChoice("Table predictions")>=0&&ToolButton(new Rect(130.6f,337,101,33),"Whole","Whole table")&&!waiting){Send(FindChoice("Table predictions"));return;}
        // Right: the penalty as it builds, or how many have opened.
        if(showing&&stageNow==GuestStrike.Stage.Reveal&&!reduce){
            string[] Cards(int seat){int j=Array.IndexOf(b.seats,seat);return Enumerable.Range(0,n).Select(k=>b.faces[7*j+first+k]).ToArray();}
            var lit=CrownArena.Spotlight(g.plan).FindLast(s=>s.start<=lag);
            PenaltyPanel(g,lag,Cards(lit.start>0?lit.pid:b.seats[0]),row);
        }else{
        var pot=new Rect(534,317,232,52);
        Fill(pot,0xc9a96a,26,.45f);Fill(new Rect(pot.x+1,pot.y+1,pot.width-2,pot.height-2),0x124332,25);
        Pic("Crest",new Rect(pot.center.x-49,pot.y+16,18,20));
        Words(new Rect(pot.center.x-28,pot.y,104,52),showing?!settled?"Opening row "+(row+1):g.score.tie?"No penalty":"Penalty ×"+g.packet.penalty:opened+"/"+b.seats.Length+" Opened",13,showing?0xe8d3a2:0x8fe0ae,TextAnchor.MiddleLeft);
        }
        TableTop(row,opened);
        if(myRows)MyRows(b);
        if(!showing)LateBanner(true);
        if(stageNow==GuestStrike.Stage.Verdict)VerdictCard(g,now);
        else if(stageNow==GuestStrike.Stage.Next&&!practice)NextCard(g,now);
        if(state.localRoom)CrownRail();
    }
    void OwnHand(RevealPacket b,int j,int row,int n,int first,bool open,Func<int,string> shown,Func<int,float> flip,int points,int losses,List<int> who,
        bool showing,bool settled,bool best,bool risk,string word,int tone,Action<Rect> scar){
        float w=CrownArena.HandWidth(row,838,384,true,true),h=w*1.43f,x=421.5f,y=331-h/2-(n==3?4:0);
        string Mine(int k)=>shown(k) is string s&&s.Length>0?s:MyFace(first+k);
        float half=(n-1)*.5f*(w+(n==2?3:4))+w*.5f;
        Hands(x,317,half,w,true,"hand-back");
        if(best)for(int q=3;q>0;q--)Fill(new Rect(x-half-q*5,y-h/2-q*5,half*2+q*10,h+q*10),0xffd76a,10+q*4,.16f);
        if(risk)for(int q=2;q>0;q--)Fill(new Rect(x-half-q*4,y-h/2-q*4,half*2+q*8,h+q*8),0xff6b5e,10+q*3,.2f);
        Fan(x,y,w,n,true,Mine,flip,scar);
        Hands(x,317,half,w,true,"hand-front");
        Traveller(0,286,371,82);figures[0]=(286,371,82,false);
        int flipUp=showing?-1:FindChoice("Reveal my row");
        float wide=38+32+8+(points>0?28:0)+(who.Count>0?Mathf.Min(3,who.Count)*12+10:0)+(showing&&!settled?38:showing||open||flipUp<0?64:28+72)+14;
        var bar=new Rect(422-wide/2,345,wide,34);
        Fill(bar,0x0c2b21,17,.92f);
        float at=bar.x+14;
        Words(new Rect(at-2,bar.y,36,34),"You",14,0xf4ead2,TextAnchor.MiddleLeft);at+=32;
        if(points>0){Fill(new Rect(at,bar.y+10,23,15),0xb8272b,7.5f);Words(new Rect(at,bar.y+10,23,15),"×"+points,10,0xffffff);at+=28;}
        Pips(at,bar.y+14.5f,losses,row,settled);at+=36;
        if(!open&&flipUp>=0){Fill(new Rect(at,bar.y+7.5f,23,19),0,9,.35f);Pic("Eye",new Rect(at+5,bar.y+10.5f,13,13));at+=28;}
        if(who.Count>0){CallersRow(at,bar.y+17,who);at+=Mathf.Min(3,who.Count)*12+10;}
        if(showing||open)Words(new Rect(at,bar.y,60,34),word,10,tone==0x6fcf97?0x9ff0c0:tone==0xff6b5e?0xff9b94:0xb9c9c0);
        else if(flipUp>=0&&WebButton(new Rect(at,bar.y+4,66,26),"Flip up",0x26463b,Ice,12,0x52705f)&&!waiting)Send(flipUp);
    }
    // All seven of your own cards, over the table.
    void MyRows(RevealPacket b){
        var box=new Rect(222,66,400,210);
        Tile(box,0x141a2c,0xa08850,16);
        Words(new Rect(240,72,280,30),"My 4 rows",16,Cream,TextAnchor.MiddleLeft);
        if(WebButton(new Rect(584,74,28,26),"×",0x2a3041,Ice,17)){myRows=false;return;}
        for(int r=0;r<4;r++){
            int n=CrownArena.Rows[r],first=CrownArena.Start(r);
            float x=240+r%2*190,y=108+r/2*82;
            Words(new Rect(x,y,60,16),"Row "+(r+1),12,r==b.row?Cream:Ice,TextAnchor.MiddleLeft);
            Words(new Rect(x,y+16,66,14),r==b.row?"Now":r<b.row?"Done":"Later",10,Soft,TextAnchor.MiddleLeft);
            for(int k=0;k<n;k++){
                var c=new Rect(x+64+k*39,y,36,51);
                string face=b.own!=null?b.own[first+k]:MyFace(first+k);
                if(face!=null)FeltCard(c,face);else CardBack(c);
            }
        }
    }
    // "Everyone is ready": who kept the table waiting. Large for a moment, then a small pill that
    // leaves the players in view.
    void LateBanner(bool table){
        var link=RoomWeb.Current;
        var ready=link?.state?.Map("allReady");
        if(ready==null)return;
        float age=(link.ServerNow()-ready.Long("at"))*.001f,left=8-age;
        if(left<=0||age<-2)return;
        var ids=ready.Flag("timer")?ready.Strings("ids"):new[]{ready.Text("id")};
        int seat=ids.Length>0&&ids[0]!=null?SeatOf(ids[0]):-1;
        string name=seat>=0?state.names[seat]:ready.Text("name");
        if(string.IsNullOrEmpty(name))return;
        if(ids.Length>1)name+=" +"+(ids.Length-1);
        bool big=age<2.6f;
        Rect r;
        if(big){
            float slide=reduce?0:Mathf.Pow(1-Mathf.Clamp01(age/.35f),3)*-70;
            float w=Mathf.Clamp(Wide(name,26)+366,420,560);
            r=new Rect(422-w/2,4+slide,w,64);
            Pic("Banner",r);
            Words(new Rect(r.x+16,r.y,232,61),ready.Flag("timer")?"TIME'S UP  ·  NOT READY":"EVERYONE IS READY  ·  LAST TO BE READY",10,0xe8d3a2,TextAnchor.MiddleLeft);
            float at=r.x+258;
            if(seat>=0)Portrait(at+20,r.y+31,42,seat);
            Words(new Rect(at+46,r.y,r.xMax-at-82,61),name,26,0xffffff,TextAnchor.MiddleLeft);
            Words(new Rect(r.xMax-36,r.y,28,61),Mathf.CeilToInt(left)+"s",12,Cream);
        }else{
            float w=Wide(name,13)+142;
            r=table?new Rect(Mathf.Min(700-w,470),16,w,30):new Rect(422-w/2,351,w,30);
            Pic("Banner",r);
            Words(new Rect(r.x+10,r.y,80,29),ready.Flag("timer")?"NOT READY":"LAST READY",9,0xe8d3a2,TextAnchor.MiddleLeft);
            if(seat>=0)Portrait(r.x+84,r.y+14.5f,21,seat);
            Words(new Rect(r.x+98,r.y,w-126,29),name,13,0xffffff,TextAnchor.MiddleLeft);
            Words(new Rect(r.xMax-28,r.y,24,29),Mathf.CeilToInt(left)+"s",10,Cream);
        }
        Fill(new Rect(r.x+5,r.yMax-3.5f,(r.width-10)*Mathf.Clamp01(left/8),2.5f),0xffe3a0,1.2f);
    }
    void WebPodium(RevealPacket b){
        if(Web("Hall"))GUI.DrawTexture(new Rect(0,0,844,390),Web("Hall"),ScaleMode.StretchToFill);else Backdrop();
        var s=RoomWeb.Current?.state;
        var people=s?.List("players");
        bool Again(int seat)=>people?.Find(p=>p.Text("id")==PersonId(seat)).Flag("nextReady")==true;
        int ready=b.seats.Count(Again);
        Words(new Rect(40,27,260,22),"Another Round?",14,0xf4ead2,TextAnchor.MiddleLeft);
        string tally=ready+"/"+b.seats.Length+" Ready";
        Words(new Rect(40,47,90,18),tally,12,0x8fe0ae,TextAnchor.MiddleLeft);
        Words(new Rect(46+Wide(tally,12),47,230,18),"·  Deals When Everyone Is Ready",12,Soft,TextAnchor.MiddleLeft);
        float step=Mathf.Min(30,150f/b.seats.Length);
        for(int i=0;i<b.seats.Length;i++){
            float x=430+(i-(b.seats.Length-1)*.5f)*step;
            bool set=Again(b.seats[i]);
            if(set)Fill(new Rect(x-15,32,30,30),0x6fcf97,15);
            Portrait(x,47,26,b.seats[i]);
            if(!set)Fill(new Rect(x-13,34,26,26),0x22283a,13,.55f);
        }
        if(WebButton(new Rect(515,31,32,31),"•••",0x282d3e,Cream,11))openTools=LegacyKey;
        Choice(new Rect(553,31,82,31),"Deal again","Deal now",0x282d3e,Ice,11);
        int again=FindChoice("Ready again");
        if(again>=0){if(Press("Again",new Rect(651,20,113,48))&&!waiting){Send(again);return;}}
        else Choice(new Rect(655,25,105,38),"Cancel ready","Ready  ✓",0x3f9c6b,0xffffff,14);
        Pic("Trophy",new Rect(27,88,22,22));
        Words(new Rect(54,82,130,34),"Hall of Fame",18,0xf4ead2,TextAnchor.MiddleLeft);
        Words(new Rect(178,83,300,32),"ROUND "+Mathf.Max(1,s.Int("round"))+"  ·  LOWEST PENALTY WINS",10,0xe8d3a2,TextAnchor.MiddleLeft);
        if(Choice(new Rect(696,83,121,32),"Session standings","      Scoreboard",0x282d3e))return;
        if(FindChoice("Session standings")>=0)Pic("Trophy",new Rect(709,91,15,15));
        var rank=Enumerable.Range(0,b.seats.Length).OrderBy(i=>b.points[i]).ToArray();
        int place=1;
        string[] metal={"Gold","Silver","Bronze"};
        for(int k=0;k<Mathf.Min(3,rank.Length);k++){
            int j=rank[k],seat=b.seats[j];
            if(k>0&&b.points[j]!=b.points[rank[k-1]])place=k+1;
            float x=k==0?422:k==1?248:596,top=place==1?318.4f:place==2?331:342,size=place==1?102:84;
            var block=new Rect(x-84,top,168,370.5f-top);
            Pic(metal[place-1],block);
            Words(new Rect(x-84,top,168,370-top),place.ToString(),19,0x1a1407);
            float foot=top-60;
            if(place==1&&!reduce)for(int q=0;q<5;q++){
                float glint=Mathf.Max(0,Mathf.Sin(Time.unscaledTime*1.7f+q*2.1f));
                Fill(new Rect(x-70+q*33,foot-96+q*37%60,3,3),0xffe9ae,1.5f,glint*.9f);
            }
            Traveller(seat,x,foot,size);
            Words(new Rect(x-83,top-59,166,17),state.names[seat]+(seat==0?" (You)":""),14,seat==0?0xe8d3a2:0xf4ead2);
            Words(new Rect(x-83,top-41,166,15),b.points[j]+" Pts",12,0xe8d3a2);
            int wins=people?.Find(p=>p.Text("id")==PersonId(seat)).Int("wins")??0;
            if(place==1){
                Fill(new Rect(x-34,top-23,33,17),0xffd35a,8.5f);Words(new Rect(x-34,top-23,33,17),"WIN",10,0x1a1407);
                Fill(new Rect(x+3,top-23,36,17),0x4b4232,8.5f);Pic("Trophy",new Rect(x+8,top-20,11,11));Words(new Rect(x+19,top-23,18,17),"×"+wins,10,0xe8d3a2);
            }
        }
        if(rank.Length>3){
            string rest=string.Join("     ",rank.Skip(3).Select(j=>state.names[b.seats[j]]+"  "+b.points[j]));
            Words(new Rect(36,126,520,18),rest,11,Soft,TextAnchor.MiddleLeft);
        }
        LateBanner(true);
        CrownRail();
    }
    // Your locked hand, with every card face down.
    void LockedCards(){
        var card=new Rect(14,201,816,185);
        Fill(new Rect(card.x-2,card.y-2,card.width+4,card.height+4),0x6fcf97,16,.25f);
        Fill(card,0x6fcf97,14);Fill(new Rect(card.x+1.5f,card.y+1.5f,card.width-3,card.height-3),0x1b2f3a,13);
        Portrait(46,226,34,0);
        Words(new Rect(71,209,260,20),state.names[0]+" (You)",16,Ice,TextAnchor.MiddleLeft);
        Fill(new Rect(71,230,76,20),0x6fcf97,10);Words(new Rect(71,230,76,20),"✓  READY",11,0x06251a);
        Choice(new Rect(606,211,168,34),"Unlock hand","Unready (move cards)",0xf59a3a,0x2b1300,12);
        Fill(new Rect(29,256,746,43),0x4e9a74,10);Fill(new Rect(30,257,744,41),0x24493f,9);
        string wait=state.detail??"";
        int cut=wait.IndexOf('\n');if(cut>=0)wait=wait.Substring(0,cut);
        Pic("Tick",new Rect(303,265,26,26));
        Words(new Rect(338,258,300,21),"You're ready",15,0xc9f7da,TextAnchor.MiddleLeft);
        Words(new Rect(338,277,400,17),wait,12,0xa9dcbf,TextAnchor.MiddleLeft);
        float x=205;
        for(int r=0;r<4;r++){
            int n=CrownArena.Rows[r];
            float w=n*46+(n-1)*6;
            Fill(new Rect(x+w/2-8,303,16,16),0xdcc080,8);
            Words(new Rect(x+w/2-8,303,16,16),(r+1).ToString(),11,0x1a1407);
            for(int k=0;k<n;k++)CardBack(new Rect(x+k*52,321,44,61));
            x+=w+20;
        }
    }
}
#endif
