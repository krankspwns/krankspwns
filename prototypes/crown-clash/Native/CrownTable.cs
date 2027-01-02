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
    Vector2 groupAt; // where the open scrolling group starts, since a turn is measured from the page
    void Turned(float degrees,Vector2 about,Action draw,float squash=1){
        about+=groupAt;var old=GUI.matrix;
        GUI.matrix=old*Matrix4x4.TRS(about,Quaternion.Euler(0,0,degrees),new Vector3(squash,1,1))*Matrix4x4.Translate(-about);
        try{draw();}finally{GUI.matrix=old;}
    }
    float Wide(string text,int size){
        if(!inter)inter=Resources.Load<Font>("Legacy/Inter");
        webText??=new GUIStyle{richText=false,wordWrap=false,clipping=TextClipping.Clip};
        TextTweak(ref text,ref size);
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
        // CrownWebRoom.Draw rotates the visible array clockwise around this player.
        // Use the same rotation for portraits, equipped gear, profile taps and calls.
        string me=RoomWeb.Current?.seat?.pid??s.Text("meId");
        int start=all.FindIndex(p=>p.Text("id")==me);
        if(seat<0||seat>=all.Count)return null;
        for(int offset=0;offset<all.Count;offset++){
            int index=(Math.Max(0,start)+offset)%all.Count;
            var player=all[index];
            if(index!=start&&player.Flag("departed"))continue;
            if(seat--==0)return player.Text("id");
        }
        return null;
    }
    int SeatOf(string id){
        for(int i=0;i<state.names.Length;i++)if(PersonId(i)==id)return i;
        return -1;
    }
    // Who called this player to lose the row. Only after the calls are public.
    List<int> Callers(int seat,int row){
        var found=new List<int>();
        if(!state.localRoom){
            var all=TableRow()?.calls;
            if(all!=null)for(int i=0;i<all.GetLength(0);i++)if(all[i,row]==seat)found.Add(i);
            return found;
        }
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
    void Pips(float x,float y,int losses,int row){
        for(int r=0;r<4;r++){
            var dot=new Rect(x+r*8,y,5,5);
            if(r==row)Fill(new Rect(dot.x-2,dot.y-2,9,9),0xe8d3a2,4.5f,.28f);
            Fill(dot,r<row?(losses>>r&1)!=0?0xff6b5e:0x6fcf97:r==row?0xffe3a0:0xffffff,2.5f,r>row?.18f:1);
        }
    }
    void CardBack(Rect r){
        Fill(new Rect(r.x,r.y+2,r.width,r.height),0,4,.42f);
        var art=string.IsNullOrEmpty(deckStyle)?null:Art("Shop/card-back-"+deckStyle);
        if(art)GUI.DrawTexture(r,art);else Pic("Back",r);
    }
    // A hand of cards, fanned the way the web table holds them. Returns half the width they cover.
    float Fan(float x,float y,float w,int n,bool own,Func<int,string> face,Func<int,float> flip,float lap=0,Action<Rect> over=null){
        float step=lap>0?w*lap:own?w+(n==2?3:4):w*(n==2?.94f:.86f),lean=own?n==3?9:7:12,h=w*(own?1.43f:1.41f);
        for(int k=0;k<n;k++){
            float u=n>1?(k-(n-1)*.5f)/((n-1)*.5f):0,f=Mathf.Clamp01(flip(k));
            string code=face(k);
            bool up=!string.IsNullOrEmpty(code)&&(own||f>=.5f);
            float turn=!own&&f>0&&f<1?Mathf.Abs(Mathf.Cos(Mathf.PI*f)):1,pop=f>0&&f<1?Mathf.Sin(Mathf.PI*f):0;
            var r=new Rect(x+u*(n-1)*.5f*step-w/2,y-h/2+(n==3?(Mathf.Abs(u)-.65f)*(own?9.5f:5):0)-pop*(own?22:6),w,h);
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
        bool wild=code[0]=='*';
        if(wild)code=code.Substring(1);
        if(code=="JK"){
            Fill(new Rect(r.x,r.y+3,r.width,r.height),0,5,.42f);
            Fill(r,0xb48cf5,5);Fill(new Rect(r.x+1,r.y+1,r.width-2,r.height-2),0xf1e8ff,4.4f);
            Star(new Vector2(r.center.x,r.y+r.height*.42f),r.width*.5f,0x8b4fe0);
            Words(new Rect(r.x,r.yMax-r.height*.28f,r.width,r.height*.2f),"JOKER",Mathf.RoundToInt(Mathf.Clamp(r.width*.19f,6,13)),0x6b2fc0);
            Star(new Vector2(r.x+r.width*.17f,r.y+r.height*.12f),r.width*.2f,0x8b4fe0);
            return;
        }
        var (rank,suit)=CardArt.Decode(code,false);
        Fill(new Rect(r.x,r.y+3,r.width,r.height),0,5,.42f);
        Fill(r,0xcfd2d6,5);Fill(new Rect(r.x+.8f,r.y+.8f,r.width-1.6f,r.height-1.6f),0xf7f8f6,4.4f);
        DeckFace(r);
        int color=SuitInk(suit,0xc43347,0x161a27);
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
        if(wild)Star(new Vector2(r.xMax-r.width*.18f,r.y+r.height*.13f),r.width*.24f,0x8b4fe0);
        if(r.width>30)Turned(180,r.center,Corner);
    }
    void Star(Vector2 c,float size,int color)=>Words(new Rect(c.x-size,c.y-size,size*2,size*2),"★",Mathf.Max(6,Mathf.RoundToInt(size*1.15f)),color);
    void Hands(float x,float y,float half,float w,bool own,string art){
        var t=Web(art);
        if(!t||Event.current.type!=EventType.Repaint)return;
        float hw=own?56:w*.64f,hh=own?61:hw*1.2f;
        for(int side=-1;side<=1;side+=2)
            GUI.DrawTextureWithTexCoords(new Rect(x+side*(half+(own?5:0))-hw/2,y-hh/2,hw,hh),t,new Rect(side<0?0:1,0,-side,1));
    }
    bool myRows;
    static readonly string[] RowRules={"Lowest Card Loses","Highest Card Loses","Closest To 10.5 (Over Loses)","Weakest Pattern Loses"};
    void TableTop(int row,int shown,bool judging=false){
        if(Press("Exit",new Rect(21,19,24,24))){ShowSheet("Leave");}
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
            if(r==row){Fill(new Rect(d.x-3,d.y-3,30,30),0xe8d3a2,15,.2f);Fill(d,0xffffff,12);Fill(new Rect(d.x+2,d.y+2,20,20),judging?0xdcc080:0x2c5a48,10);}
            else Fill(d,r<row?0xdcc080:0x3d6d5a,12,r<row?1:.8f);
            Words(d,(r+1).ToString(),12,r<row||judging&&r==row?0x1a1407:r==row?0xffffff:0xcfe0d7);
        }
        CallsChip(new Rect(chip.xMax+8+4*29+2,19,0,24));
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
    bool callsOpen;
    bool Called(out bool all){
        if(!state.localRoom)return all=TableRow()?.calls!=null;
        var room=RoomWeb.Current?.state;
        var open=room?.Map("allCalls");
        all=open!=null&&open.Count>0;
        return all||room?.List("myPreds")?.Any(x=>x is string)==true;
    }
    void CallsChip(Rect r){
        if(!Called(out bool all))return;
        string text=all?"EVERYONE'S CALLS":"YOUR CALLS";
        r.width=Wide(text,11)+40;
        Fill(r,0xc9a96a,12,.5f);Fill(new Rect(r.x+1,r.y+1,r.width-2,r.height-2),callsOpen?0x3c6450:0x2a4d3e,11);
        Words(new Rect(r.x+12,r.y,r.width-30,r.height),text,11,0xe8d3a2,TextAnchor.MiddleLeft);
        Turned(callsOpen?-90:90,new Vector2(r.xMax-15,r.center.y),()=>Words(new Rect(r.xMax-25,r.y,20,r.height),"›",16,0xe8d3a2));
        if(GUI.Button(r,GUIContent.none,GUIStyle.none)){Tap();callsOpen=!callsOpen;}
    }
    // Your four picks, or everyone's once they are public.
    void CallsSheet(RevealPacket b){
        if(!callsOpen||!Called(out bool all))return;
        var room=RoomWeb.Current?.state;
        var who=all?b.seats:new[]{0};
        float step=Mathf.Min(26,250f/who.Length);
        var box=new Rect(222,48,400,58+who.Length*step);
        Tile(box,0x141a2c,0xa08850,14);
        for(int r=0;r<4;r++)Words(new Rect(330+r*70,54,68,20),"Row "+(r+1),11,r==b.row?Cream:Soft);
        if(WebButton(new Rect(594,52,24,22),"×",0x2a3041,Ice,15)){callsOpen=false;return;}
        for(int i=0;i<who.Length;i++){
            int seat=who[i];float y=80+i*step;
            Portrait(240,y+step/2,Mathf.Min(22,step-1),seat);
            Words(new Rect(255,y,74,step),state.names[seat],12,Ice,TextAnchor.MiddleLeft);
            var open=state.localRoom?null:TableRow().calls;
            var picks=open!=null?null:all?room.Map("allCalls").List(PersonId(seat)??""):room.List("myPreds");
            for(int r=0;r<4;r++){
                string id=open!=null?open[seat,r]<0?"-":"?":picks!=null&&r<picks.Count?picks[r] as string:null;
                int at=open!=null?open[seat,r]:string.IsNullOrEmpty(id)||id=="-"?-1:SeatOf(id);
                Words(new Rect(330+r*70,y,68,step),at<0?id=="-"?"Skip":"—":at==0?"You":state.names[at],12,at<0?Soft:0xf4ead2);
            }
        }
    }
    // How one seat stands while its row is being judged.
    struct RowStanding {public bool up,lost,safe,danger,best,judging;public string word;public int ink;public CrownArena.Label? value;}
    RowStanding Stand(RowShow show,float t,int j,int seat,bool opened){
        var s=new RowStanding{up=opened,word=opened?"OPENED":"HIDDEN",ink=opened?0x9ff0c0:0xb9c9c0};
        if(show==null)return s;
        double lag=t*1000;
        bool mine=show.Lost(j),all=AllLanded(t);
        s.lost=mine&&Landed(seat,t);s.safe=!mine&&all&&show.strike.hits.Length>0;s.judging=!s.lost&&!s.safe;
        if(s.judging&&t<show.turned+.2f)foreach(var span in show.danger[j])if(lag>=span.a&&lag<span.b)s.danger=true;
        double at=show.plan.At(j);
        s.best=show.plan.order.Length>0&&show.plan.order[0]==j&&lag>=at&&lag<at+1100;
        if(double.IsNaN(at)||lag>=at+CrownArena.Flip/2)s.value=CrownArena.Value(show.plan.res,j);
        s.word=s.lost?"✗ LOST":s.safe?"✓ SAFE":"• • •";s.ink=s.lost?0xff9b94:s.safe?0x9ff0c0:0xb9c9c0;
        return s;
    }
    void Foot(Rect r,RowStanding s,float alpha=.75f){
        Fill(r,s.lost?0x6b2026:s.up||s.safe?0x1f5a42:0x2c5546,5,alpha);
        Words(r,s.word,s.judging?10:8,s.ink);
    }
    void ValueChip(float x,float y,float limit,CrownArena.Label? value,int size=10){
        if(value==null)return;
        var v=value.Value;
        float w=Mathf.Min(limit,Wide(v.text,size)+14);
        var r=new Rect(x-w/2,y,w,size+5);
        Fill(r,v.cls=="top"?0xdcc080:v.cls=="bad"?0x8e2c38:0x0a1a14,r.height/2,.9f);
        Words(new Rect(r.x-2,r.y,w+4,r.height),v.text,size,v.cls=="top"?0x1a1407:0xf4ead2);
    }
    // The hand that won the row keeps a gold edge.
    bool Champion(int seat)=>rowShow!=null&&ShowTime>=rowShow.turned&&rowShow.strike.hits.Length>0&&Array.IndexOf(rowShow.strike.leaders,seat)>=0;
    void GoldEdge(float x,float y,float half,float card){
        var r=new Rect(x-half-1.4f,y-card*.715f-1.4f,half*2+2.8f,card*1.43f+2.8f);
        Fill(new Rect(r.x-2,r.y-2,r.width+4,r.height+4),0xffc845,8,.22f);Fill(r,0xffd23f,6);
    }
    void LoadMark(CrownShowdown show){
        if(show==null||crownMark==show.mark)return;
        crownMark=show.mark;
        bool layers=crownMark!=null&&crownMark!="bitten";
        crownDamage=layers?Resources.Load<Texture2D>("Crown/"+crownMark+"-ov"):null;
        crownGlow=layers?Resources.Load<Texture2D>("Crown/"+crownMark+"-gl"):null;
    }
    void Scar(Rect r){
        LoadMark(rowShow?.strike.show);
        if(crownDamage)GUI.DrawTexture(r,crownDamage);
        if(crownGlow){var was=GUI.color;GUI.color=new Color(1,1,1,.55f+.25f*Mathf.Sin(Time.unscaledTime*6));GUI.DrawTexture(r,crownGlow);GUI.color=was;}
        if(crownMark=="bitten"){Fill(new Rect(r.xMax-r.width*.34f,r.y+r.height*.1f,r.width*.5f,r.width*.5f),0x0f3529,r.width*.25f);Fill(new Rect(r.x-r.width*.14f,r.y+r.height*.55f,r.width*.42f,r.width*.42f),0x0f3529,r.width*.21f);}
    }
    // A seat in play is clear at the top and darkens towards the cards, as on the web.
    Texture2D seatShade;
    public static int crownHost=-1;
    void SeatShade(Rect r){
        if(Event.current.type!=EventType.Repaint)return;
        if(!seatShade){
            seatShade=new Texture2D(1,64,TextureFormat.RGBA32,false,true){wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
            for(int i=0;i<64;i++){float down=1-i/63f;seatShade.SetPixel(0,i,new Color(1,1,1,down<.55f?.149f*down/.55f:Mathf.Lerp(.149f,.533f,(down-.55f)/.45f)));}
            seatShade.Apply();
        }
        GUI.DrawTexture(r,seatShade,ScaleMode.StretchToFill,true,0,Paint(0x031e17),0,14);
    }
    void WebFelt(RevealPacket b){
        CrownSheets.Fetch();
        var still=GUI.matrix;
        if(sparks!=null&&rowShow!=null&&!reduce)GUI.matrix=still*sparks.Thrown();
        CrownSurface(TableStyle());
        var show=playingGuest!=null&&rowShow?.strike==playingGuest?rowShow:null;
        float t=show!=null?ShowTime:0;
        int row=show!=null?show.row:Mathf.Min(3,b.row),n=CrownArena.Rows[row],first=CrownArena.Start(row);
        float now=Time.unscaledTime;
        int others=b.seats.Count(s=>s!=0),opened=0,placed=0;
        bool settled=show!=null&&AllLanded(t);
        for(int j=0;j<b.seats.Length;j++){
            int seat=b.seats[j],up=0;
            for(int k=0;k<n;k++)if(!string.IsNullOrEmpty(b.faces[7*j+first+k]))up++;
            if(up==n)opened++;
            int at=7*j+first;
            double turn=show!=null?show.plan.At(j):0;
            int mine=j;
            string Shown(int k)=>show!=null?Played(mine,k,b.faces[at+k],t*1000):b.faces[at+k];
            float Flip(int k)=>show==null?b.Flip(at+k,now,reduce):double.IsNaN(turn)?1:Mathf.Clamp01((float)((t*1000-turn)/CrownArena.Flip));
            var mood=Stand(show,t,j,seat,up==n);
            int points=b.points[j],losses=b.losses[j];
            if(show!=null&&show.Lost(j)&&!mood.lost){points-=show.strike.show.penalty;losses&=~(1<<row);}
            int dots=settled?row+1:row;
            if(seat==0){OwnHand(b,j,row,n,first,up==n,Shown,Flip,mood,points,losses,dots);continue;}
            var f=SeatOnFelt(placed++,others,row);
            float x=f.x,y=f.y,panel=f.panel,tall=f.tall,card=f.card;
            int cuff=placed%6;
            var who=Callers(seat,row);
            Turned(f.turn,new Vector2(x,y+tall/2),()=>{
                if(mood.lost)Fill(new Rect(x-panel/2,y,panel,tall),0x781410,16,.48f);
                else if(mood.danger||mood.safe){
                    Fill(new Rect(x-panel/2,y,panel,tall),mood.lost?0xa33a3a:mood.danger?0xb04a3e:mood.safe?0x3f7d5f:0x1d4a3a,16,.6f);
                    Fill(new Rect(x-panel/2+1,y+1,panel-2,tall-2),mood.lost?0x4a1a1c:mood.danger?0x1a3328:0x113a2d,15,.86f);
                }else SeatShade(new Rect(x-panel/2,y,panel,tall));
                FeltFigure(seat,x,y+64,panel<70?64:72,-f.turn/3*.38f,mood.lost?"lost":mood.safe?"safe":"idle");
                if(points>0){
                    var chip=new Rect(x+panel/2-26,y+5,23,14);
                    Fill(chip,0xb8272b,7);Words(chip,"×"+points,10,0xffffff);
                }
                Words(new Rect(x-panel/2+2,y+63,panel-4,15),state.names[seat],11,0xf4ead2);
                Pips(x-14.5f,y+78,losses,dots);
                float cy=f.cy,step=f.tight?.54f:n==2?.94f:.86f;
                bool holding=up<n||Flip(n-1)<.55f;
                float half=(n-1)*.5f*card*step+card*.5f;
                if(mood.best)Glow(new Vector2(x,cy),half+32,0xffc845,.36f);
                if(Champion(seat))GoldEdge(x,cy,half,card);
                if(holding)Hands(x,cy+card*.12f,half-(n==1?1:-1),card,false,"opp-back-"+cuff);
                deckStyle=DeckOf(seat);Fan(x,cy,card,n,false,Shown,Flip,f.tight?.54f:0,mood.lost?Scar:null);deckStyle=null;
                if(holding)Hands(x,cy+card*.12f,half-(n==1?1:-1),card,false,"opp-front");
                float below=y+tall-(row>1?35:20);
                int fit=panel<80?1:3,calls=Mathf.Min(fit,who.Count);
                float side=calls>0?-(7+calls*4):0;
                var foot=new Rect(x-21+side,below,42,14);
                Foot(foot,mood);
                if(panel<80){if(who.Count>0){Portrait(foot.xMax+8,foot.center.y,14,who[0]);if(who.Count>1)Words(new Rect(foot.xMax+11,below-9,16,12),"+"+(who.Count-1),8,Cream);}}
                else CallersRow(foot.xMax+3,foot.center.y,who,15);
                ValueChip(x,below+16,panel-4,mood.value);
            });
        }
        bool striking=show!=null&&t>=show.turned&&t<show.fought+.3f;
        // Right: how many have opened, or the penalty being built.
        if(show==null){
            var pot=new Rect(534,317,232,52);
            Fill(pot,0xc9a96a,26,.45f);Fill(new Rect(pot.x+1,pot.y+1,pot.width-2,pot.height-2),0x1a4636,25);
            Pic("Crest",new Rect(pot.center.x-52,pot.y+16,18,20));
            Words(new Rect(pot.center.x-28,pot.y,110,52),opened+"/"+b.seats.Length+" Opened",13,0x9ef0bd,TextAnchor.MiddleLeft);
        }else if(t<show.turned||striking)PenaltyBox(b,t);
        else if(!striking){
            var pot=new Rect(534,317,232,52);
            Fill(pot,0xc9a96a,26,.45f);Fill(new Rect(pot.x+1,pot.y+1,pot.width-2,pot.height-2),0x1a4636,25);
            Words(new Rect(pot.x+44,pot.y,78,52),"P E N A L T Y",11,0xe8d3a2);
            Words(new Rect(pot.x+126,pot.y,80,52),show.strike.hits.Length==0?"TIE":"×"+show.strike.show.penalty,24,0xffa35b,TextAnchor.MiddleLeft);
        }
        // Left: the host's row control and the two views.
        if(!striking){
            Fill(new Rect(20,294,217,82),0x4c4a46,12);Fill(new Rect(21.5f,295.5f,214,79),0x131426,11);
            bool last=!state.localRoom&&b.row==4;
            int open=state.localRoom?FindChoice("Reveal next"):0;
            if(show!=null){
                if(t<show.fought){if(WebButton(new Rect(25.6f,299,206,33),"Skip",0x11131f,Cream,12,0x8f7a4e))SkipShow();}
                else if(show.strike.hits.Length==0)Words(new Rect(26,301,206,30),"TIE  ·  No penalty",13,0xe8d3a2);
                else{
                    var plate=new Rect(25.6f,299,206,34);
                    Fill(plate,0x9a4354,9);Fill(new Rect(plate.x+1,plate.y+1,plate.width-2,plate.height-2),0x4a2035,8);
                    Portrait(plate.x+18,plate.center.y,25,show.strike.hits[0]);
                    Words(new Rect(plate.x+36,plate.y+3,90,12),show.strike.hits.Length>1?"LOSERS":"LOSER",9,0xff9b94,TextAnchor.MiddleLeft);
                    Words(new Rect(plate.x+36,plate.y+14,120,18),string.Join(", ",show.strike.hits.Select(i=>state.names[i])),13,0xffffff,TextAnchor.MiddleLeft);
                    var tag=new Rect(plate.xMax-44,plate.y+4,38,26);Fill(tag,0xd63c48,7);Words(tag,"×"+show.strike.show.penalty,15,0xffffff);
                }
            }else if(open>=0){
                Pic("Open",new Rect(25.6f,299,206,34));
                Words(new Rect(25.6f,299,206,33),last?"SEE THE STANDINGS":state.localRoom?"OPEN ROW "+(row+1)+" FOR EVERYONE":"OPEN ROW "+(row+1),12,0xffffff);
                if(GUI.Button(new Rect(25.6f,299,206,34),GUIContent.none,GUIStyle.none)&&!waiting){Tap();Send(open);return;}
            }else Words(new Rect(26,301,206,30),FindChoice("Reveal my row")>=0?"•  Flip up or wait for host":"•  Waiting for the host",12,0xe8d3a2);
            if(!Watching&&ToolButton(new Rect(25.6f,337,101,33),"Mine","My 4 rows"))myRows=!myRows;
            if(ToolButton(Watching?new Rect(78,337,101,33):new Rect(130.6f,337,101,33),"Whole","Whole table")){ShowSheet("Calls");return;}
        }
        GUI.matrix=still;
        if(striking)DrawStrikeScene(b,t);else TableTop(row,opened,show!=null);
        if(show!=null){
            CallPops(b,t);VerdictCard(t);
            if(striking&&t<show.fought&&WebButton(new Rect(16,348,64,33),"Skip",0x0d1020,0xffffff,12,0xa08850))SkipShow();
        }
        if(myRows)MyRows(b);
        if(!striking)CallsSheet(b);
        LateBanner(true);
        if(state.localRoom)CrownRail();
    }
    void OwnHand(RevealPacket b,int j,int row,int n,int first,bool open,Func<int,string> shown,Func<int,float> flip,RowStanding mood,int points,int losses,int dots){
        float w=CrownArena.HandWidth(row,838,384,true,true),h=w*1.43f,x=421.5f,y=331-h/2-(n==3?4:0);
        string Mine(int k)=>shown(k) is string s&&s.Length>0?s:MyFace(first+k);
        float half=(n-1)*.5f*(w+(n==2?3:4))+w*.5f;
        bool holding=!open||flip(n-1)<.5f;
        if(mood.danger||mood.lost){
            var box=new Rect(x-half-24,y-h/2-9,half*2+48,h+18);
            Fill(box,0xff5f55,16,.8f);Fill(new Rect(box.x+2,box.y+2,box.width-4,box.height-4),0x3a2722,14);
        }
        if(mood.best)Glow(new Vector2(x,y),half+38,0xffc845,.36f);
        if(Champion(0))GoldEdge(x,y,half,w);
        if(holding)Hands(x,317,half,w,true,"hand-back");
        deckStyle=DeckOf(0);Fan(x,y,w,n,true,Mine,flip,0,mood.lost?Scar:null);deckStyle=null;
        if(holding)Hands(x,317,half,w,true,"hand-front");
        int flipUp=FindChoice("Reveal my row");
        // As on the web, the card itself is the button. In practice it opens the row, which is the only way to turn it.
        int tapped=flipUp>=0?flipUp:!state.localRoom&&rowShow==null&&state.options.Length>0?0:-1;
        if(!open&&tapped>=0&&!myRows&&!waiting&&GUI.Button(new Rect(x-half-10,y-h/2-10,half*2+20,h+20),GUIContent.none,GUIStyle.none)){Tap();Send(tapped);return;}
        bool judged=mood.judging||mood.lost||mood.safe;
        var who=Callers(0,row);
        float wide=38+32+8+(points>0?28:0)+(who.Count>0?Mathf.Min(3,who.Count)*12+10:0)+(open||flipUp<0?64:28+72)+30;
        var bar=new Rect(422-wide/2,345,wide,34);
        if(row>1&&judged)ValueChip(x,329,180,mood.value,12);
        Fill(bar,0x0c2b21,17,.92f);
        ownStand=Mathf.Min(OwnFigure(row,open),bar.x+2);
        FeltFigure(0,ownStand,370,102,.4f,mood.lost?"lost":mood.safe?"safe":"idle");
        float at=bar.x+34;
        Words(new Rect(at-2,bar.y,36,34),"You",14,0xf4ead2,TextAnchor.MiddleLeft);at+=32;
        if(points>0){Fill(new Rect(at,bar.y+10,23,15),0xb8272b,7.5f);Words(new Rect(at,bar.y+10,23,15),"×"+points,10,0xffffff);at+=28;}
        Pips(at,bar.y+14.5f,losses,dots);at+=36;
        if(!open&&flipUp>=0){Fill(new Rect(at,bar.y+7.5f,23,19),0,9,.35f);Pic("Eye",new Rect(at+5,bar.y+10.5f,13,13));at+=28;}
        if(who.Count>0){CallersRow(at,bar.y+17,who);at+=Mathf.Min(3,who.Count)*12+10;}
        if(judged)Foot(new Rect(at+4,bar.y+9,50,16),mood);
        else if(open)Words(new Rect(at,bar.y,60,34),"OPENED",10,0x9ff0c0);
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
                string face=MyFace(first+k);
                deckStyle=DeckOf(0);if(face!=null)FeltCard(c,face);else CardBack(c);deckStyle=null;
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
        bool big=true;
        Rect r;
        if(big){
            float slide=reduce?0:Mathf.Pow(1-Mathf.Clamp01(age/.35f),3)*-70;
            if(!table){
                // Over the calls it is the smaller card.
                float s=Mathf.Clamp(Wide(name,17)+226,290,420);
                r=new Rect(422-s/2,329-slide,s,47);Pic("Banner",r);
                Words(new Rect(r.x+14,r.y+8,150,15),ready.Flag("timer")?"T I M E ' S   U P":"EVERYONE IS READY",9,0xe8d3a2,TextAnchor.MiddleLeft);
                Words(new Rect(r.x+14,r.y+22,150,15),ready.Flag("timer")?"NOT READY":"LAST TO BE READY",9,0xe8d3a2,TextAnchor.MiddleLeft);
                float px=r.x+176,pw=r.xMax-px-40;Fill(new Rect(px-15,r.y+8,pw+15,31),0xffffff,15.5f,.13f);
                if(seat>=0)Portrait(px,r.y+23.5f,29,seat);
                Words(new Rect(px+17,r.y+8,pw-18,31),name,17,0xffffff,TextAnchor.MiddleLeft);
                Words(new Rect(r.xMax-36,r.y+8,28,31),Mathf.CeilToInt(left)+"s",12,Cream);
                Fill(new Rect(r.x+5,r.yMax-3.5f,(r.width-10)*Mathf.Clamp01(left/8),2.5f),0xffe3a0,1.2f);
                return;
            }
            float w=Mathf.Clamp(Wide(name,34)+366,470,600);
            r=new Rect(422-w/2,4+slide,w,64);
            Pic("Banner",r);
            Words(new Rect(r.x+16,r.y,232,61),ready.Flag("timer")?"TIME'S UP  ·  NOT READY":"EVERYONE IS READY  ·  LAST TO BE READY",10,0xe8d3a2,TextAnchor.MiddleLeft);
            float at=r.x+258;
            if(seat>=0)Portrait(at+20,r.y+31,46,seat);
            Words(new Rect(at+48,r.y,r.xMax-at-84,61),name,34,0xffffff,TextAnchor.MiddleLeft);
            Words(new Rect(r.xMax-36,r.y,28,61),Mathf.CeilToInt(left)+"s",12,Cream);
        }else{
            float w=Wide(name,13)+142;
            r=new Rect(422-w/2,351,w,30);
            Pic("Banner",r);
            Words(new Rect(r.x+10,r.y,80,29),ready.Flag("timer")?"NOT READY":"LAST READY",9,0xe8d3a2,TextAnchor.MiddleLeft);
            if(seat>=0)Portrait(r.x+84,r.y+14.5f,21,seat);
            Words(new Rect(r.x+98,r.y,w-126,29),name,13,0xffffff,TextAnchor.MiddleLeft);
            Words(new Rect(r.xMax-28,r.y,24,29),Mathf.CeilToInt(left)+"s",10,Cream);
        }
        Fill(new Rect(r.x+5,r.yMax-3.5f,(r.width-10)*Mathf.Clamp01(left/8),2.5f),0xffe3a0,1.2f);
    }
    void WebPodium(RevealPacket b){
        HallBack(b.seats.Length);
        var s=RoomWeb.Current?.state;
        var people=s?.List("players");
        bool Again(int seat)=>people?.Find(p=>p.Text("id")==PersonId(seat)).Flag("nextReady")==true;
        int ready=b.seats.Count(Again);
        Words(new Rect(40,27,260,22),"Another Round?",14,0xf4ead2,TextAnchor.MiddleLeft);
        string tally=ready+"/"+b.seats.Length+" Ready";
        Words(new Rect(40,47,90,18),tally,12,0x8fe0ae,TextAnchor.MiddleLeft);
        Words(new Rect(46+Wide(tally,12),47,230,18),"·  Deals When Everyone Is Ready",12,Soft,TextAnchor.MiddleLeft);
        float step=Mathf.Min(30,244f/Mathf.Max(1,b.seats.Length-1));
        for(int i=0;i<b.seats.Length;i++){
            float x=512+(i-(b.seats.Length-1)*.5f)*step;
            bool set=Again(b.seats[i]);
            if(set)Fill(new Rect(x-15,32,30,30),0x6fcf97,15);
            Portrait(x,47,26,b.seats[i]);
            if(!set)Fill(new Rect(x-13,34,26,26),0x3a3b42,13,.58f);
        }
        int again=FindChoice("Ready again");
        if(again>=0){if(Press("Again",new Rect(695,20,113,48))&&!waiting){Send(again);return;}}
        else Choice(new Rect(699,25,105,38),"Cancel ready","Ready  ✓",0x3f9c6b,0xffffff,14);
        Pic("Trophy",new Rect(27,88,22,22));
        Words(new Rect(54,82,130,34),"Hall of Fame",18,0xf4ead2,TextAnchor.MiddleLeft);
        Words(new Rect(178,83,300,32),"ROUND "+Mathf.Max(1,s.Int("round"))+"  ·  LOWEST PENALTY WINS",10,0xe8d3a2,TextAnchor.MiddleLeft);
        if(WebButton(new Rect(696,83,121,32),"      Scoreboard",0x282d3e)){ShowSheet("Scoreboard");return;}
        Pic("Trophy",new Rect(709,91,15,15));
        HallStage(b.seats,b.points,seat=>s.Map("placeWp").Int(PersonId(seat)??""),seat=>people?.Find(p=>p.Text("id")==PersonId(seat)).Int("wins")??0,seat=>{int at=Array.IndexOf(b.seats,seat),n=0;for(int m=b.losses[at];m>0;m&=m-1)n++;return n;});
        LateBanner(true);
        CrownRail();
    }
    // The podium for both a room and practice.
    void HallStage(int[] order,int[] points,Func<int,int> prizeOf,Func<int,int> winsOf,Func<int,int> lostOf){
        var b=(seats:order,points);
        if(order.Length>3){FullHall(order,points,prizeOf,winsOf,lostOf);return;}
        var rank=Enumerable.Range(0,b.seats.Length).OrderBy(i=>b.points[i]).ThenBy(i=>lostOf(order[i])).ThenBy(i=>state.names[order[i]],StringComparer.InvariantCultureIgnoreCase).ToArray();
        int place=1;
        bool draw=b.points.Length>1&&b.points.All(p=>p==b.points[0]);
        if(draw)Words(new Rect(172,112,500,18),"Everyone tied, so nobody earns a round win.",12,0xc9c6c0);
        string[] metal={"Gold","Silver","Bronze"};
        for(int k=0;k<Mathf.Min(3,rank.Length);k++){
            int j=rank[k],seat=b.seats[j];
            if(k>0&&b.points[j]!=b.points[rank[k-1]])place=k+1;
            float x=k==0?422:k==1?248:596,top=place==1?318.4f:place==2?331:342,size=place==1?124:100;
            var block=new Rect(x-84,top,168,370.5f-top);
            Pic(metal[place-1],block);
            Words(new Rect(x-84,top,168,370-top),place.ToString(),19,0x1a1407);
            float foot=top-60;
            if(place==1&&!reduce)for(int q=0;q<5;q++){
                float glint=Mathf.Max(0,Mathf.Sin(Time.unscaledTime*1.7f+q*2.1f));
                Fill(new Rect(x-70+q*33,foot-96+q*37%60,3,3),0xffe9ae,1.5f,glint*.9f);
            }
            FeltFigure(seat,x,foot,size,k==0?0:k==1?.32f:-.32f,place==1?"winner":"idle");
            Words(new Rect(x-83,top-59,166,17),state.names[seat]+(seat==0&&state.names[seat]!="You"?" (You)":""),14,seat==0?0xe8d3a2:0xf4ead2);
            Words(new Rect(x-83,top-41,166,15),b.points[j]+" Pts",12,0xe8d3a2);
            int prize=prizeOf(seat);
            if(prize>0){
                float px=place==1?x+42:x-25;Fill(new Rect(px,top-23,50,17),0x6a5a38,8.5f);Fill(new Rect(px+1,top-22,48,15),0x332f30,7.5f);
                Fill(new Rect(px+4,top-20,11,11),0xffd35a,5.5f);Fill(new Rect(px+5,top-19,9,9),0x4b3a18,4.5f);Words(new Rect(px+2,top-21,15,13),"C",8,0xffd35a);
                Words(new Rect(px+14,top-23,35,17),"+"+prize+" C",10,0xe8d3a2);
            }
            int wins=winsOf(seat);
            if(place==1&&!draw){
                Fill(new Rect(x-34,top-23,33,17),0xffd35a,8.5f);Words(new Rect(x-34,top-23,33,17),"WIN",10,0x1a1407);
                Fill(new Rect(x+3,top-23,36,17),0x4b4232,8.5f);Pic("Trophy",new Rect(x+8,top-20,11,11));Words(new Rect(x+19,top-23,18,17),"×"+wins,10,0xe8d3a2);
            }
        }
    }
    Texture2D beamShape;
    float hallScroll,hallFrom,hallDown;bool hallHeld;
    void HallBack(int count){
        if(count<=3){CrownSurface("Hall");return;}
        CrownSurface("Room");
        Fill(new Rect(14,8,816,390),0x4a4d5c,14,.5f);Fill(new Rect(15,9,814,390),0x1a2136,13,.55f);
        Fill(new Rect(27,19,790,56),0x6a5f4a,13,.7f);Fill(new Rect(28,20,788,54),0x2a2c36,12);
        HallSheen(new Rect(29,21,620,52));
        Fill(new Rect(27,123,403,248),0x4b4a45,16,.8f);Fill(new Rect(28,124,401,246),0x1b2034,15);
        HallBeam(new Rect(134,124,190,246));
        Glow(new Vector2(229,360),190,0xffc655,.07f);
    }
    Texture2D sheenShape;
    // The bar is a little lighter towards its left end.
    void HallSheen(Rect r){
        if(!sheenShape){
            sheenShape=new Texture2D(64,1,TextureFormat.RGBA32,false,true){wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
            for(int i=0;i<64;i++)sheenShape.SetPixel(i,0,new Color(1,1,1,1-i/63f));
            sheenShape.Apply();
        }
        Stamped(sheenShape,r,0xffe8d0,.022f);
    }
    // The web's light: strong at the top, gone at the floor, breathing slowly, with soft bands falling through it.
    void HallBeam(Rect r){
        if(!beamShape){
            beamShape=new Texture2D(128,128,TextureFormat.RGBA32,false,true){wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
            var dots=new Color32[128*128];
            for(int i=0;i<dots.Length;i++){
                float x=Mathf.Abs((i%128+.5f)/64-1),down=1-(i/128+.5f)/128;
                float side=Mathf.Clamp01((.18f+.82f*down-x)*22),fall=down<.75f?Mathf.Lerp(.29f,.045f,down/.75f):Mathf.Lerp(.045f,0,(down-.75f)*4);
                dots[i]=new Color32(255,255,255,(byte)(255*side*fall));
            }
            beamShape.SetPixels32(dots);beamShape.Apply();
        }
        float pulse=reduce?.9f:.825f+.175f*Mathf.Sin(Time.unscaledTime*Mathf.PI/3.2f);
        Stamped(beamShape,r,0xffe8a0,pulse);
        if(reduce)return;
        for(float y=Mathf.Repeat(Time.unscaledTime/1.6f,1)*56-56;y<r.height;y+=56)for(int k=0;k<5;k++){
            float at=y+18+k*2.4f;if(at<0||at>r.height-3)continue;
            float half=r.width/2*(.18f+.82f*at/r.height)-3,glow=1-Mathf.Abs(k-2)/3f;
            Fill(new Rect(r.center.x-half,r.y+at,half*2,2.4f),0xfff5d2,0,.07f*glow*pulse*(1-at/r.height));
        }
    }
    void HallChips(float right,float y,bool win,int wins,int prize){
        if(prize>0){
            right-=52;Fill(new Rect(right,y,52,18),0x8a7340,9);Fill(new Rect(right+1,y+1,50,16),0x30302f,8);
            Fill(new Rect(right+4,y+3.5f,11,11),0xffd35a,5.5f);Fill(new Rect(right+5,y+4.5f,9,9),0x4b3a18,4.5f);Words(new Rect(right+2,y+2,15,14),"C",8,0xffd35a);
            Words(new Rect(right+15,y,36,18),"+"+prize+" C",10,0xe8d3a2);right-=6;
        }
        if(wins>0){right-=36;Fill(new Rect(right,y,36,18),0x8a7340,9);Fill(new Rect(right+1,y+1,34,16),0x3d382f,8);Pic("Trophy",new Rect(right+5,y+3.5f,11,11));Words(new Rect(right+16,y,18,18),"×"+wins,10,0xe8d3a2);right-=6;}
        if(win){right-=34;Fill(new Rect(right,y,34,18),0xffd35a,9);Words(new Rect(right,y,34,18),"WIN",10,0x1a1407);}
    }
    // Four or more: the first three on the podium and everyone else in one list that scrolls.
    void FullHall(int[] order,int[] points,Func<int,int> prizeOf,Func<int,int> winsOf,Func<int,int> lostOf){
        var rank=Enumerable.Range(0,order.Length).OrderBy(i=>points[i]).ThenBy(i=>lostOf(order[i])).ThenBy(i=>state.names[order[i]],StringComparer.InvariantCultureIgnoreCase).ToArray();
        int Place(int j)=>1+points.Count(p=>p<points[j]);
        bool draw=points.All(p=>p==points[0]);
        string[] metal={"Gold","Silver","Bronze"};
        for(int k=0;k<3;k++){
            int j=rank[k],seat=order[j],place=Mathf.Min(3,Place(j));
            float x=k==0?229:k==1?97.5f:360.5f,top=place==1?318.4f:place==2?331:342;
            Pic(metal[place-1],new Rect(x-63,top,126,370.5f-top));
            Words(new Rect(x-63,top,126,370-top),place.ToString(),18,0x1a1407);
            if(k==0&&!reduce)for(int q=0;q<5;q++)Fill(new Rect(x-46+q*23,170+q*37%60,3,3),0xffe9ae,1.5f,.9f*Mathf.Max(0,Mathf.Sin(Time.unscaledTime*1.7f+q*2.1f)));
            FeltFigure(seat,x,top-82,place==1?128:110,k==0?0:k==1?.32f:-.32f,place==1?"winner":"idle");
            Words(new Rect(x-64,top-79,128,17),state.names[seat]+(seat==0&&state.names[seat]!="You"?" (You)":""),14,seat==0?0xe8d3a2:0xf4ead2);
            Words(new Rect(x-64,top-61,128,16),points[j]+(points[j]==1?" Pt":" Pts"),12,0xe8d3a2);
            int prize=prizeOf(seat),wins=place==1&&!draw?winsOf(seat):0;
            if(place==1&&!draw)HallChips(x+(wins>0?38:17),top-43,true,wins,0);
            if(prize>0)HallChips(x+26,place==1&&!draw?top-23:top-43,false,0,prize);
        }
        if(draw)Words(new Rect(28,126,401,18),"Everyone tied, so nobody earns a round win.",11,0xc9c6c0);
        var view=new Rect(443,123,345,248);int rest=order.Length-3;
        float length=rest*57-6f,far=Mathf.Max(0,length-view.height);
        var e=Event.current;
        if(sheet==null){
            if(e.type==EventType.ScrollWheel&&view.Contains(e.mousePosition)){hallScroll+=e.delta.y*9;e.Use();}
            if(e.type==EventType.MouseDown&&view.Contains(e.mousePosition)){hallHeld=true;hallDown=e.mousePosition.y;hallFrom=hallScroll;}
            else if(e.type==EventType.MouseDrag&&hallHeld){hallScroll=hallFrom+hallDown-e.mousePosition.y;e.Use();}
            else if(e.rawType==EventType.MouseUp)hallHeld=false;
        }
        hallScroll=Mathf.Clamp(hallScroll,0,far);
        GUI.BeginGroup(view);quietSeats=true;
        for(int k=3;k<order.Length;k++){
            int j=rank[k],seat=order[j],place=Place(j);float y=(k-3)*57-hallScroll;
            if(y>view.height||y<-51)continue;
            bool top=place==1,own=seat==0;
            Fill(new Rect(0,y,345,51),top?0xe2c98e:own?0xa88f55:0x3b4568,12);Fill(new Rect(1,y+1,343,49),top?0x4d4536:0x272e43,11);
            Fill(new Rect(10,y+12.5f,26,26),top?0xffcf40:place==2?0xc9ced8:place==3?0xd39a62:0x3c4562,13);
            if(top)Pic("Trophy",new Rect(16,y+18.5f,14,14));else Words(new Rect(10,y+12.5f,26,26),place.ToString(),13,place<4?0x1a1407:0xf4ead2);
            FeltFigure(seat,65,y+47,44,.28f,top?"winner":"idle");
            int lost=lostOf(seat);
            Words(new Rect(92,y+(lost<0?0:8),110,lost<0?51:21),state.names[seat]+(own&&state.names[seat]!="You"?" (You)":""),14,own?0xe8d3a2:0xf4ead2,TextAnchor.MiddleLeft);
            if(lost>=0)Words(new Rect(92,y+25,top&&!draw?64:110,17),lost==1?"1 Row Lost":lost+" Rows Lost",11,0xa9b0c4,TextAnchor.MiddleLeft);
            string worth=points[j]+(points[j]==1?" Pt":" Pts");
            Words(new Rect(235,y,100,51),worth,15,0xe8d3a2,TextAnchor.MiddleRight);
            HallChips(327-Wide(worth,15),y+16.5f,top&&!draw,top&&!draw?winsOf(seat):0,prizeOf(seat));
        }
        GUI.EndGroup();quietSeats=false;
        if(far>0)Fill(new Rect(790,123+(248-248*248/length)*hallScroll/far,3,248*248/length),0xddbc6d,1.5f,.6f);
    }
    // Practice ends on the same podium as a room.
    void PracticeHall(CrownCallSheet sheet){
        var rows=sheet.board.latest;
        HallBack(rows.Count());
        Words(new Rect(40,27,260,22),"Another Round?",14,0xf4ead2,TextAnchor.MiddleLeft);
        var clean=rows.Where(r=>!string.IsNullOrEmpty(r.title)).OrderBy(r=>r.points).Select(r=>state.names[r.seat]+" · "+CrownTitle(r.title)).FirstOrDefault();
        Words(new Rect(40,47,330,18),clean??"Practice table",12,0x8fe0ae,TextAnchor.MiddleLeft);
        if(Choice(new Rect(452,29,82,34),"Settings","Settings",0x282d3e,Ice,12))return;
        if(WebButton(new Rect(542,29,126,34),"Everyone's calls",0x282d3e,Ice,12)){ShowSheet("Calls");return;}
        if(Choice(new Rect(676,25,128,42),"Deal again","Deal again",0x3f9c6b,0xffffff,15))return;
        Pic("Trophy",new Rect(27,88,22,22));
        Words(new Rect(54,82,130,34),"Hall of Fame",18,0xf4ead2,TextAnchor.MiddleLeft);
        Words(new Rect(178,83,300,32),"PRACTICE  ·  LOWEST PENALTY WINS",10,0xe8d3a2,TextAnchor.MiddleLeft);
        if(WebButton(new Rect(696,83,121,32),"      Scoreboard",0x282d3e)){ShowSheet("Scoreboard");return;}
        Pic("Trophy",new Rect(709,91,15,15));
        HallStage(rows.Select(r=>r.seat).ToArray(),rows.Select(r=>r.points).ToArray(),seat=>0,seat=>rows.First(r=>r.seat==seat).wins,seat=>-1);
    }
    // Your locked hand, with every card face down.
    void LockedCards(){
        var card=new Rect(14,201,816,185);
        Fill(new Rect(card.x-2,card.y-2,card.width+4,card.height+4),0x6fcf97,16,.25f);
        Fill(card,0x6fcf97,14);Fill(new Rect(card.x+1.5f,card.y+1.5f,card.width-3,card.height-3),0x1b2f3a,13);
        Portrait(46,226,34,0);
        Words(new Rect(71,209,260,20),OwnName,16,Ice,TextAnchor.MiddleLeft);
        float tag=71;
        if(RoomWeb.Current?.IsHost==true){Tile(new Rect(71,231,46,18),0x403a30,0x98774d,9);Words(new Rect(71,231,46,18),"HOST",10,0xe8d3a2);tag=122;}
        Fill(new Rect(tag,230,76,20),0x6fcf97,10);Words(new Rect(tag,230,76,20),"✓  READY",11,0x06251a);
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
