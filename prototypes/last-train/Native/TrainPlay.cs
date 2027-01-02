#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
// The web version's in-game controls: glass and brass icon buttons, name tags that follow each
// traveller, speech bubbles, the corridor map and the walking compass. Sizes are in its 844 by 390 layout.
public sealed partial class PartyTable {
    Texture2D arcadeArt,glassArt;
    readonly Dictionary<string,Texture2D> trainShapes=new();
    Rect trainArea=new Rect(0,0,844,390);
    GUIStyle bubble;
    // Cells of the icon sheet, four across and twelve down.
    const int CHART=-1,FACE=20,MAIL=0,ROLE=2,BOOK=4,MIC=5,LEAVE=6,LENS=7,BRUSH=8,BOMB=9,DAGGER=10,SHIELD=11,SCOPE=12,MASK=13,KIT=14,HOME=19,BOLT=24,TICKET=35,FIST=32,CROSS=44,BALLOT=47;
    void Icon(Rect r,int cell){
        arcadeArt??=Resources.Load<Texture2D>("TrainArt/arcade");
        if(arcadeArt&&Event.current.type==EventType.Repaint)GUI.DrawTextureWithTexCoords(r,arcadeArt,new Rect(cell%4/4f,1-(cell/4+1)/12f,.25f,1/12f));
    }
    // Chat and map buttons are whole; 2 is clear glass, 3 has the brass rim, 4 and 5 are the compass and its cap.
    void Glass(Rect r,int cell,float alpha=1){
        glassArt??=Resources.Load<Texture2D>("TrainArt/glass");
        if(!glassArt||Event.current.type!=EventType.Repaint)return;
        var old=GUI.color;GUI.color=new Color(old.r,old.g,old.b,old.a*alpha);
        float full=cell<4?216f/168:1;
        var c=r.center;var s=r.size*full;
        GUI.DrawTextureWithTexCoords(new Rect(c-s/2,s),glassArt,new Rect(cell%4/4f,1-(cell/4+1)/2f,.25f,.5f));
        GUI.color=old;
    }
    bool Press(Rect r){
        if(!GUI.Button(r,GUIContent.none,GUIStyle.none)||waiting)return false;
        Tap();return true;
    }
    bool RoundButton(Rect r,int icon,bool brass=false,bool on=true){
        Glass(r,brass&&on?3:2,on?1:.55f);
        float s=r.width*.74f;
        var old=GUI.color;if(!on)GUI.color=new Color(1,1,1,.55f);
        if(icon==CHART)Glass(r,1,on?1:.55f);else Icon(new Rect(r.center.x-s/2,r.center.y-s/2,s,s),icon); // the map is drawn on its own glass
        GUI.color=old;
        return Press(r)&&on;
    }
    bool WholeButton(Rect r,int cell){Glass(r,cell);return Press(r);}
    // A round action with its name on a dark label underneath, as in the cabin and corridor.
    bool Signal(float x,float y,float size,int icon,string text,bool brass=true,bool on=true){
        bool hit=RoundButton(new Rect(x-size/2,y,size,size),icon,brass,on);
        float w=BoldWidth(text,14)+18;
        var tag=new Rect(x-w/2,y+size*.87f,w,24);
        Fill(tag,0xdbb26c,12,.53f);Fill(new Rect(tag.x+1,tag.y+1,tag.width-2,tag.height-2),0x081220,11,.86f);
        Bold(tag,text,14,0xffffff);
        return hit;
    }
    bool SignalChoice(string action,float x,float y,float size,int icon,string text,bool brass=true){
        int index=FindChoice(action);
        if(index<0||!Signal(x,y,size,icon,text,brass,!waiting))return false;
        Send(index);return true;
    }
    Texture2D ringArt;
    // A gold ring on the floor under your own traveller.
    void FloorRing(Vector2 at,float half){
        if(Event.current.type!=EventType.Repaint)return;
        if(!ringArt){
            ringArt=new Texture2D(128,128,TextureFormat.RGBA32,true,GuiTone.Plain){wrapMode=TextureWrapMode.Clamp};
            for(int y=0;y<128;y++)for(int x=0;x<128;x++){
                float d=new Vector2(x-63.5f,y-63.5f).magnitude/63.5f;
                ringArt.SetPixel(x,y,new Color(1,.83f,.5f,Mathf.Clamp01(1-Mathf.Abs(d-.9f)/.08f)));
            }
            ringArt.Apply();
        }
        GUI.DrawTexture(new Rect(at.x-half,at.y-half*.3f,half*2,half*.6f),ringArt);
    }
    // Two crossing cuts and a red glow, as the web version marks an attack.
    void Strike(Vector2 at,float u){
        if(Event.current.type!=EventType.Repaint)return;
        float fade=1-u;
        Fill(new Rect(at.x-95,at.y-95,190,190),0xff3b2c,95,.34f*fade);
        var old=GUI.matrix;
        for(int i=0;i<2;i++){
            float w=Mathf.Lerp(40,190,Mathf.Clamp01(u*4-i*.6f));
            GUI.matrix=old*Matrix4x4.TRS(at,Quaternion.Euler(0,0,i==0?48:-48),Vector3.one);
            Fill(new Rect(-w/2,-5,w,10),0xff5340,5,.8f*fade);Fill(new Rect(-w/2,-2,w,4),0xfff3d0,2,fade);
        }
        GUI.matrix=old;
    }
    static string Short(string text,int limit)=>text!=null&&text.Length>limit?text.Substring(0,limit-1).TrimEnd()+"…":text;
    Rect NameTag(Vector2 at,string text,int size=13,bool mine=false,bool chosen=false,float alpha=1,float limit=110,bool suspect=false){
        float w=Mathf.Min(limit,BoldWidth(text,size)+18),h=size+9;
        var r=new Rect(Mathf.Clamp(at.x-w/2,trainArea.x+2,trainArea.xMax-w-2),at.y,w,h);
        if(suspect){Fill(new Rect(r.x-1,r.y-1,r.width+2,r.height+2),0xff8a9a,h/2+1,alpha);Fill(r,0x84233c,h/2);}
        else if(mine&&!chosen){Fill(new Rect(r.x-1.5f,r.y-1.5f,r.width+3,r.height+3),0xf4c976,h/2+1.5f,alpha);Fill(r,0x0b1526,h/2);}
        else Fill(r,chosen?0xffdb88:0x061121,h/2,chosen?1:.82f*alpha);
        var old=GUI.color;GUI.color=new Color(1,1,1,alpha);
        Bold(new Rect(r.x+5,r.y,r.width-10,r.height),text,size,chosen?0x191321:0xffffff);
        GUI.color=old;
        return r;
    }
    // Where a traveller stands on this screen: the floor point, and how tall they look.
    bool StandingAt(int seat,out Vector2 foot,out float tall){
        foot=default;tall=0;
        if(trainWorld==null||!trainWorld.Foot(seat,out var at,out float h))return false;
        foot=new Vector2(trainArea.x+at.x*trainArea.width,trainArea.y+at.y*trainArea.height);
        tall=h*trainArea.height;
        return true;
    }
    readonly List<Rect> talkSpots=new();int spokenFrame=-1;
    // Where a bubble covers the least of the ones already drawn, staying near its speaker.
    Rect FreeSpot(Rect r,float top){
        if(spokenFrame!=Time.frameCount){spokenFrame=Time.frameCount;talkSpots.Clear();}
        var best=r;float least=float.MaxValue;
        foreach(float dy in new[]{0f,-.5f,.5f,-1,1,-1.6f,1.6f,2.2f,-2.2f})foreach(float dx in new[]{0f,-.35f,.35f,-.7f,.7f,-1.05f,1.05f}){
            var at=new Rect(Mathf.Clamp(r.x+dx*r.width,trainArea.x+4,trainArea.xMax-r.width-4),Mathf.Clamp(r.y+dy*(r.height+3),trainArea.y+top,trainArea.yMax-r.height-4),r.width,r.height);
            float cost=Mathf.Abs(at.x-r.x)+1.3f*Mathf.Abs(at.y-r.y);
            foreach(var o in talkSpots)cost+=3*Mathf.Max(0,Mathf.Min(at.xMax,o.xMax)+2-Mathf.Max(at.x,o.x))*Mathf.Max(0,Mathf.Min(at.yMax,o.yMax)+2-Mathf.Max(at.y,o.y));
            if(cost<least){least=cost;best=at;}
        }
        talkSpots.Add(best);return best;
    }
    void Speech(Vector2 head,string text,int letters=64,float wide=166,float high=60,float top=4,string who=null){
        if(string.IsNullOrEmpty(text))return;
        if(Event.current.type!=EventType.Repaint)return;
        if(!inter)inter=Resources.Load<Font>("Legacy/Inter");
        bubble??=new GUIStyle{wordWrap=true,clipping=TextClipping.Clip,alignment=TextAnchor.UpperCenter,fontSize=12};
        text=Say(text);
        bubble.font=inter;foreach(char c in text)if(c>0x2fff){bubble.font=tableFont;break;}
        bubble.normal.textColor=TextInk(0x21192b);
        text=Short(text,letters);
        float w=Mathf.Min(wide,BoldWidth(text,12)+24),h=Mathf.Min(high,bubble.CalcHeight(new GUIContent(text),w-18)+12);
        var r=new Rect(Mathf.Clamp(head.x-w/2,trainArea.x+4,trainArea.xMax-w-4),Mathf.Max(trainArea.y+top,head.y-h),w,h);
        var home=r;r=FreeSpot(r,top);
        if(who!=null&&(r.position-home.position).magnitude>24){ // moved aside, so it says who is talking
            float nw=Mathf.Min(r.width,BoldWidth(who,10)+14);var tag=new Rect(r.center.x-nw/2,r.y-9,nw,14);
            Fill(new Rect(r.x,r.y+3,r.width,r.height),0x000000,14,.35f);Fill(r,0xfff6db,13);Fill(tag,0x0d1727,7);verbatim=true;Bold(tag,who,10,0xffe3a0);verbatim=false;
        }else{Fill(new Rect(r.x,r.y+3,r.width,r.height),0x000000,14,.35f);Fill(r,0xfff6db,13);}
        GUI.Label(new Rect(r.x+9,r.y+6,r.width-18,r.height-10),text,bubble);
    }
    // The ring of cabins, with you as the bright marker.
    void LoopMap(Rect r,int count,float here){
        if(count<1)return;
        Fill(r,0xcc9d5a,r.height/2);Fill(new Rect(r.x+2,r.y+2,r.width-4,r.height-4),0x071224,r.height/2-2);
        // Evenly round the track, from the top left, clockwise.
        Vector2 On(float u){
            float q=r.height/2,line=r.width-r.height,arc=Mathf.PI*q,all=2*(line+arc),d=Mathf.Repeat(u/count*all+(line-line/Mathf.Max(1,Mathf.Round(count/3f)))/2,all);
            if(d<line)return new Vector2(r.x+q+d,r.y);
            d-=line;
            if(d<arc){float a=-Mathf.PI/2+d/q;return new Vector2(r.xMax-q+Mathf.Cos(a)*q,r.center.y+Mathf.Sin(a)*q);}
            d-=arc;
            if(d<line)return new Vector2(r.xMax-q-d,r.yMax);
            d-=line;
            {float a=Mathf.PI/2+d/q;return new Vector2(r.x+q+Mathf.Cos(a)*q,r.center.y+Mathf.Sin(a)*q);}
        }
        for(int i=0;i<count;i++){
            var c=On(i);
            Fill(new Rect(c.x-6,c.y-6,12,12),0xffdf91,6);Fill(new Rect(c.x-5.3f,c.y-5.3f,10.6f,10.6f),0x122138,5.3f);
            Bold(new Rect(c.x-8,c.y-7,16,14),(i+1).ToString(),8);
        }
        var m=On(here);
        Fill(new Rect(m.x-8,m.y-8,16,16),0x6afed4,8,.9f);Fill(new Rect(m.x-6,m.y-6,12,12),0x12604f,6);
        int near=(int)Mathf.Repeat(Mathf.Round(here),count);
        Bold(new Rect(m.x-8,m.y-7,16,14),(near+1).ToString(),8);
    }

    // ---- walking on the lounge floor: the compass, the keyboard, or a tap on the floor ----
    Vector2 floorStick;
    bool floorHeld,floorDirty;
    Vector2? floorHere;
    Vector2 floorTap;bool floorGoing;
    string floorPhase;
    float floorNext,floorSent;
    static readonly int compassHint="Train compass".GetHashCode();
    void Compass(Rect r){
        int id=GUIUtility.GetControlID(compassHint,FocusType.Passive,r);
        var e=Event.current;
        switch(e.GetTypeForControl(id)){
            case EventType.MouseDown:
                if(e.button==0&&Vector2.Distance(e.mousePosition,r.center)<r.width/2){GUIUtility.hotControl=id;floorHeld=true;floorGoing=false;Steer();e.Use();}
                break;
            case EventType.MouseDrag:if(GUIUtility.hotControl==id){Steer();e.Use();}break;
            case EventType.MouseUp:if(GUIUtility.hotControl==id){GUIUtility.hotControl=0;floorHeld=false;floorStick=Vector2.zero;e.Use();}break;
            case EventType.Repaint:
                if(floorHeld&&GUIUtility.hotControl!=id){floorHeld=false;floorStick=Vector2.zero;}
                Glass(r,4);
                var c=floorStick*r.width*.32f;
                Glass(new Rect(r.x+c.x,r.y+c.y,r.width,r.height),5);
                break;
        }
        void Steer(){
            var d=e.mousePosition-r.center;
            floorStick=d/Mathf.Max(r.width*.32f,d.magnitude);
        }
    }
    static bool Known((float x,float y,float angle) p)=>!float.IsNaN(p.x)&&!float.IsNaN(p.y);
    // Moves you on the floor right away and tells the room a few times a second. The room's rules
    // still decide the vote, who is in the way and where a punch throws someone.
    void WalkFloor(float dt){
        string p=state?.trainPhase;
        var link=RoomWeb.Current;var s=link?.state;
        bool dawn=p=="morning";
        bool may=state!=null&&state.localRoom&&state.trainSpots?.Length>0&&state.trainIds?.Length>0&&s!=null&&s.Text("phase")==p&&!s.Flag("paused")&&
            state.trainIds[0]==link.seat?.pid&&(dawn?s.Flag("canChooseTime"):p=="discussion"&&s.Flag("openFloor")&&s.Map("me").Flag("alive")&&Known(state.trainSpots[0]));
        if(!may||p!=floorPhase){floorPhase=p;floorHere=null;floorDirty=floorGoing=false;if(!may){floorStick=Vector2.zero;return;}}
        var spots=state.trainSpots;
        float now=Time.unscaledTime;
        if(floorHere==null){
            if(!Known(spots[0])){
                var ring=TrainLounge.Ring(0,state.names,state.platformOrder);
                floorHere=ring;
            }else floorHere=new Vector2(spots[0].x,spots[0].y);
        }else if(!floorDirty&&now-floorSent>.8f&&Known(spots[0]))floorHere=new Vector2(spots[0].x,spots[0].y);
        var here=floorHere.Value;
        var push=floorStick;
        if(GUIUtility.keyboardControl==0){
            push.x+=(Input.GetKey(KeyCode.D)||Input.GetKey(KeyCode.RightArrow)?1:0)-(Input.GetKey(KeyCode.A)||Input.GetKey(KeyCode.LeftArrow)?1:0);
            push.y+=(Input.GetKey(KeyCode.S)||Input.GetKey(KeyCode.DownArrow)?1:0)-(Input.GetKey(KeyCode.W)||Input.GetKey(KeyCode.UpArrow)?1:0);
        }
        // The floor is 16 by 7.4 steps at dawn. In the talk the carpet is a little shorter than it is wide.
        var step=dawn?new Vector2(5.2f/16,5.2f/7.4f):new Vector2(.36f,.36f/.42f);
        Vector2 next=here;
        if(push.magnitude>.15f){floorGoing=false;next=here+Vector2.Scale(push/Mathf.Max(1,push.magnitude),step)*dt;}
        else if(floorGoing){
            var d=floorTap-here;d.x/=step.x;d.y/=step.y;
            if(d.magnitude<=dt||reduce){next=floorTap;floorGoing=false;}
            else next=here+Vector2.Scale(d.normalized,step)*dt;
        }
        next=new Vector2(Mathf.Clamp01(next.x),Mathf.Clamp01(next.y));
        bool Taken(Vector2 q){
            if(dawn)return false;
            for(int i=1;i<spots.Length;i++)if(Known(spots[i])&&!state.names[i].EndsWith(" OUT")&&new Vector2((spots[i].x-q.x)*12,(spots[i].y-q.y)*4.5f).magnitude<1)return true;
            return false;
        }
        if(Taken(next)){
            if(!Taken(new Vector2(next.x,here.y)))next.y=here.y;
            else if(!Taken(new Vector2(here.x,next.y)))next.x=here.x;
            else{next=here;floorGoing=false;}
        }
        if(next!=here){here=next;floorDirty=true;}
        floorHere=here;
        spots[0]=(here.x,here.y,floorDirty||now-floorSent<1?float.NaN:spots[0].angle);
        if(dawn)state.trainMinutes=Quarter(here);
        if(!floorDirty||now<floorNext||link.busy)return;
        var data=new Dictionary<string,object>{["x"]=(double)here.x,["y"]=(double)here.y};
        if(dawn){int zone=Quarter(here);data["minutes"]=zone>0?(object)zone:null;}
        else{
            var mine=s.Map("spots").Map(link.seat.pid);
            if(mine!=null&&mine.TryGetValue("bump",out var bump))data["bump"]=bump;
        }
        if(!link.Act(dawn?"minutes":"roam",data))return;
        floorDirty=false;floorSent=now;floorNext=now+(dawn?.16f:.23f);
    }
    static int Quarter(Vector2 at){
        float across=(at.x-.5f)*16,down=(at.y-.5f)*7.4f;
        return Mathf.Sqrt(across*across+down*down)<1.5f?0:2+(across>=0?1:0)+(down>=0?2:0);
    }
    void WalkTo(Vector2 to){floorTap=new Vector2(Mathf.Clamp01(to.x),Mathf.Clamp01(to.y));floorGoing=true;}
    // A tap on the floor itself. Call this after every button, so they keep their own taps.
    void TapFloor(bool dawn){
        var e=Event.current;
        if(e.type!=EventType.MouseDown||e.button!=0||!trainArea.Contains(e.mousePosition)||trainWorld==null)return;
        var at=new Vector2((e.mousePosition.x-trainArea.x)/trainArea.width,(e.mousePosition.y-trainArea.y)/trainArea.height);
        if(dawn){
            if(!trainWorld.Floor(at,out var web)||web.z<2.4f)return;
            WalkTo(new Vector2(web.x/16+.5f,(web.z-6.25f)/7.4f+.5f));
        }else{
            var c=TrainLounge.Carpet;
            if(at.y<c.y-.085f)return;
            WalkTo(new Vector2((at.x-c.x)/c.width,(at.y-c.y)/c.height));
        }
        e.Use();
    }
    float punchReady;
    void Punch(){
        var link=RoomWeb.Current;
        if(link?.state==null||floorHere==null||Time.unscaledTime<punchReady)return;
        var spots=state.trainSpots;var here=floorHere.Value;
        bool aiming=floorStick.magnitude>.12f;
        int victim=-1;float reach=.25f;
        for(int i=1;i<spots.Length&&i<state.trainIds.Length;i++){
            if(!Known(spots[i])||state.names[i].EndsWith(" OUT"))continue;
            var d=new Vector2(spots[i].x-here.x,(spots[i].y-here.y)*.42f);
            if(d.magnitude>reach||aiming&&Vector2.Dot(d,floorStick)<.45f*d.magnitude)continue;
            victim=i;reach=d.magnitude;
        }
        float way=victim>0?Mathf.Atan2(spots[victim].x-here.x,(spots[victim].y-here.y)*.42f):aiming?Mathf.Atan2(floorStick.x,floorStick.y):0;
        if(link.Act("punch",new Dictionary<string,object>{["targetId"]=victim>0?state.trainIds[victim]:null,["direction"]=(double)way}))
            punchReady=Time.unscaledTime+(victim>0?3:.9f);
    }
}
#endif
