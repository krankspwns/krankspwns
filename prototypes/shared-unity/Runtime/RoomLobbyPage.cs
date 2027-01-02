#if UNITY_5_3_OR_NEWER
using System;
using System.Linq;
using UnityEngine;

// The web's entrance, measured from public/room-finder.css: it fills the whole window, with the
// room list in a panel under the header. A browser draws it at the web's own size.
public sealed partial class PartyTable {
    bool wholePage,quickAsk;
    Texture2D dashes;
    // How many screen pixels one web pixel takes here.
    static float PageUnit(Rect area){
        float fit=Mathf.Min(area.width/844,area.height/390);
        return GuiTone.Plain&&Screen.dpi>0?Mathf.Min(fit,Screen.dpi/96):fit;
    }
    void Stamp(Rect r,string key){var t=Art("Lobby/"+key);if(t&&Event.current.type==EventType.Repaint)GUI.DrawTexture(r,t,ScaleMode.StretchToFill);}
    // A round or pill-shaped button that is already a picture.
    bool StampButton(Rect r,string key,float spill=0){
        Stamp(new Rect(r.x-spill,r.y-spill,r.width+2*spill,r.height+2*spill),key);
        if(r.Contains(Event.current.mousePosition))Fill(r,0xffffff,r.height/2,.07f);
        if(!GUI.Button(r,GUIContent.none,GUIStyle.none))return false;
        Tap();return true;
    }
    // The whole window, in the 844 by 390 screen's own units.
    static Rect Window(){
        Rect area=Screen.safeArea;if(area.width<1||area.height<1)area=new Rect(0,0,Screen.width,Screen.height);
        float s=Mathf.Min(area.width/844,area.height/390);
        return new Rect(422-area.center.x/s,195-(Screen.height-area.center.y)/s,Screen.width/s,Screen.height/s);
    }
    // Any piece of the web page's background, lined up with the rest of it.
    bool PagePart(Rect r){
        var page=Art("Lobby/page-"+(state.train?"train":"crown"));if(!page)return false;
        if(Event.current.type!=EventType.Repaint)return true;
        var all=Window();float w=1,h=1;
        if(state.train){float shape=all.width/all.height*page.height/page.width;if(shape>1)h=1/shape;else w=shape;} // cover, not stretch
        float U(float x)=>.5f+((x-all.x)/all.width-.5f)*w;float V(float y)=>.5f+((y-all.y)/all.height-.5f)*h;
        GUI.DrawTextureWithTexCoords(r,page,Rect.MinMaxRect(U(r.x),1-V(r.yMax),U(r.xMax),1-V(r.y)));
        return true;
    }
    // Sixteen faint card suits that drift up the page, turning once on the way (state.js).
    void FloatingSuits(Rect all){
        if(Event.current.type!=EventType.Repaint||reduce)return;
        var turn=GUI.matrix;var was=GUI.color;GUI.color=Paint(0xc9a96a,.07f);
        float unit=all.height/Mathf.Max(390,Screen.dpi>0&&GuiTone.Plain?Screen.height/(Screen.dpi/96):390);
        for(int i=0;i<16;i++){
            float R(int k)=>Mathf.Repeat(Mathf.Sin(i*12.9898f+k*78.233f)*43758.5453f,1);
            var t=Art("Lobby/suit-"+i%4);if(!t)break;
            float size=(28+R(1)*56)*unit,go=Mathf.Repeat(Time.time/(26+R(2)*30)+R(3),1);
            var mid=new Vector3(all.x+all.width*(i*6.4f+R(4)*4)/100+size*.35f,all.yMax+80*unit-size*.5f-1.2f*all.height*go,0);
            GUI.matrix=turn*Matrix4x4.TRS(mid,Quaternion.Euler(0,0,360*go),Vector3.one);
            GUI.DrawTexture(new Rect(-size*.64f,-size*.64f,size*1.28f,size*1.28f),t);
        }
        GUI.matrix=turn;GUI.color=was;
    }
    bool Pill(Rect r,string text,int face,int ink,int edge=-1){
        bool over=r.Contains(Event.current.mousePosition);float round=r.height/2;
        if(edge>=0){Fill(r,edge,round);Fill(new Rect(r.x+1,r.y+1,r.width-2,r.height-2),face,round-1);}
        else Fill(r,face,round);
        if(over)Fill(r,0xffffff,round,.08f);
        Words(r,text,14,ink);
        if(!GUI.Button(r,GUIContent.none,GUIStyle.none))return false;
        Tap();return true;
    }
    void Dashed(Rect r,float round){
        if(Event.current.type!=EventType.Repaint)return;
        if(!dashes){
            dashes=new Texture2D(6,1,TextureFormat.RGBA32,false){wrapMode=TextureWrapMode.Repeat,filterMode=FilterMode.Point};
            for(int i=0;i<6;i++)dashes.SetPixel(i,0,new Color(1,1,1,i<4?1:0));dashes.Apply();
        }
        var was=GUI.color;GUI.color=Paint(0xaebed1,.24f);
        float w=r.width-2*round,h=r.height-2*round;
        foreach(float y in new[]{r.y,r.yMax-1})GUI.DrawTextureWithTexCoords(new Rect(r.x+round,y,w,1),dashes,new Rect(0,0,w/6,1));
        var turn=GUI.matrix;
        foreach(float x in new[]{r.x,r.xMax-1}){
            GUI.matrix=turn*Matrix4x4.TRS(new Vector3(x+1,r.y+round,0),Quaternion.Euler(0,0,90),Vector3.one);
            GUI.DrawTextureWithTexCoords(new Rect(0,0,h,1),dashes,new Rect(0,0,h/6,1));
        }
        GUI.matrix=turn;
        for(int c=0;c<4;c++)for(int i=0;i<4;i++){
            float a=(c*90+10+i*23)*Mathf.Deg2Rad,cx=c is 0 or 1?r.xMax-round:r.x+round,cy=c is 1 or 2?r.yMax-round:r.y+round;
            GUI.DrawTexture(new Rect(cx+(round-.5f)*Mathf.Sin(a)-.6f,cy-(round-.5f)*Mathf.Cos(a)-.6f,1.4f,1.4f),Texture2D.whiteTexture);
        }
        GUI.color=was;
    }
    bool PageHeader(float x0,float across,float W,float mid,bool tall){
        bool train=state.train;float dx=train?10:x0;
        bool back=train?StampButton(new Rect(10,mid-20,42,40),"t-back"):WebButton(new Rect(dx,mid-21,42,42),"←",0x1b2236,Cream,20,0x8a7244);
        if(back){
            if(FindChoice("Practice")>=0)Send(FindChoice("Practice"));else if(train&&FindChoice("Settings")>=0)Send(FindChoice("Settings"));else ShowSheet("Leave");
            return true;
        }
        float next=train?160:dx+243;
        if(train){
            if(CanGuide&&StampButton(new Rect(58,mid-20,42,40),"t-guide")){ShowSheet("How To Play");return true;}
            if(StampButton(new Rect(106,mid-20,42,40),"t-gear")){ShowSheet("Settings");return true;}
        }else{
            var guide=new Rect(dx+50,mid-18,125.3f,36);
            if(language.index==0?StampButton(guide,"guide"):WebButton(guide,"How to play",0x222839,Ice,12)){ShowSheet("How To Play");return true;}
            if(Face("Settings",new Rect(dx+183.3f,mid-18,36,36))){ShowSheet("Settings");return true;}
            next=dx+229;
        }
        // The website has no practice matches, so this one pill is ours.
        if(FindChoice("Practice")>=0&&WebButton(new Rect(next,mid-18,88,36),"Practice",0x222839,Ice,12)&&!waiting){Send(FindChoice("Practice"));return true;}
        float right=train?W-10:dx+across;
        var sound=train?new Rect(right-223.4f,mid-20,59,40):new Rect(right-176.7f,mid-18,57,36);
        if(muted?WebButton(sound,"Off"):train?StampButton(sound,"sound"):Face("Sound",sound)){ShowSheet("Sound");return true;}
        if(Face("EN",train?new Rect(right-158.4f,mid-20,58.4f,40):new Rect(right-111.7f,mid-18,57.7f,36))){ShowSheet("Language");return true;}
        float d=train?44:tall?48:46;var me=new Rect(W-(train?10:tall?12:8)-d,train?mid-22:10,d,d);
        if(RoundFace(me)){ShowSheet("Profile");return true;}
        return false;
    }
    // The player's own portrait in the header: round, with a thin gold rim.
    bool RoundFace(Rect r){
        Fill(r,0x8d7442,r.height/2);Fill(new Rect(r.x+1,r.y+1,r.width-2,r.height-2),0x111326,r.height/2-1);
        float s=r.width*.76f;var face=new Rect(r.center.x-s/2,r.center.y-s/2,s,s);
        string who=state.actors!=null&&state.actors.Length>0?state.actors[0]:"cat";
        var art=Art("People/"+who)??Art("People/cat");
        if(art&&Event.current.type==EventType.Repaint)GUI.DrawTexture(face,art,ScaleMode.ScaleToFit,true,0,Color.white,0,s/2);
        if(!GUI.Button(r,GUIContent.none,GUIStyle.none))return false;
        Tap();return true;
    }
    void RoomPicker(){
        var old=GUI.matrix;
        Rect area=Screen.safeArea;if(area.width<1||area.height<1)area=new Rect(0,0,Screen.width,Screen.height);
        float u=PageUnit(area),W=area.width/u,H=area.height/u;bool train=state.train,tall=H>520;
        wholePage=true;
        try{
            GUI.matrix=Matrix4x4.TRS(new Vector3(area.x,Screen.height-area.yMax,0),Quaternion.identity,Vector3.one*u);
            var page=Art("Lobby/page-"+(train?"train":"crown"));
            var whole=new Rect(-area.x/u,-(Screen.height-area.yMax)/u,Screen.width/u,Screen.height/u);
            if(page&&Event.current.type==EventType.Repaint)GUI.DrawTexture(whole,page,train?ScaleMode.ScaleAndCrop:ScaleMode.StretchToFill);
            if(!train)FloatingSuits(whole);
            float across=train?W-20:Mathf.Min(W-28,948),x0=(W-across)/2,pad=train?13:tall?15:10;
            if(PageHeader(x0,across,W,train?tall?40:31.8f:tall?41:33,tall))return;
            float y0=train?tall?80:63.5f:tall?90:62,deep=tall?Mathf.Clamp(.58f*H,360,580):H-(train?73.2f:78);
            var panel=new Rect(x0,y0,across,deep);
            Fill(panel,0x2b6d7b,22);
            var wash=Art("Lobby/panel");if(wash&&Event.current.type==EventType.Repaint)GUI.DrawTexture(new Rect(panel.x+1,panel.y+1,panel.width-2,panel.height-2),wash,ScaleMode.StretchToFill,true,0,Color.white,0,21);
            float x=x0+pad,wide=across-2*pad,y=y0+(tall?15:10);
            // Lettering: 3.4% of the heading, from 23 to 34 pixels.
            float font=Mathf.Clamp(.034f*wide,23,34),k=font/27.1f,name=(train?134.3f:170.5f)*k,line=font*1.08f,inner=line+(train?27:22);
            Stamp(new Rect(x-1.5f*k-10*k,y-10*k,(train?154:190)*k,49*k),train?"logo-train":"logo-crown");
            int n=foundRooms?.Count??0;
            Words(new Rect(x-2,y+line+(train?5:3),240,18),"Available rooms · "+n,13,0x56ead3,TextAnchor.MiddleLeft);
            float middle=y+inner/2;
            if(StampButton(new Rect(x+name+(train?7:7),middle-20,40,40),"refresh",4))foundAt=-99;
            float tools=Mathf.Min(.49f*wide,500),each=(tools-14)/3,bx=x+wide-tools;
            var me=new Rect(bx-56,middle-23,46,46);
            string who=state.actors!=null&&state.actors.Length>0?state.actors[0]:"cat";
            var art=Art("People/"+who)??Art("People/cat");
            if(art&&Event.current.type==EventType.Repaint)GUI.DrawTexture(me,art,ScaleMode.ScaleToFit,true,0,Color.white,0,23);
            Stamp(new Rect(me.x+28,me.y+28,32,32),"swap");
            if(GUI.Button(new Rect(me.x,me.y,56,56),GUIContent.none,GUIStyle.none)){Tap();ShowSheet("Profile");return;}
            if(Pill(new Rect(bx,middle-22,each,44),"Join by code",0x10263f,Color24,0x8cacc8)&&!waiting){quickAsk=false;Send(FindChoice("Join room"));return;}
            if(Pill(new Rect(bx+each+7,middle-22,each,44),"Create Room",0xf5faff,0x09253f)&&!waiting){quickAsk=false;Send(FindChoice("Create room"));return;}
            if(Pill(new Rect(bx+2*each+14,middle-22,each,44),"Quick Join",0x275abd,Color24)&&!waiting){
                // The web asks for a name first, then takes the first open room.
                int ask=Array.FindIndex(state.options,o=>o.StartsWith("Name: "));
                if(ask>=0){quickAsk=true;Send(ask);}else{quickEntry=true;foundAt=-99;}
                return;
            }
            float top=y+inner+9;
            RoomDirectory(new Rect(x,top,wide,panel.yMax-(tall?15:10)-top),u);
        }finally{GUI.matrix=old;}
    }
    const int Color24=0xffffff;
}
#endif
