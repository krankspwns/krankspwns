#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using UnityEngine;

// Coordinates use the web landscape viewport. Preserve the existing IMGUI
// editor, leave confirmation, privacy cover and activity layers above it.
public sealed partial class PartyTable {
    const int Cream=0xffe1a0,Ice=0xf4f6ff,Mint=0x75f6d0,Soft=0xc6cedf,Navy=0x101829;
    static Color Paint(int rgb,float alpha=1){
        var c=new Color(((rgb>>16)&255)/255f,((rgb>>8)&255)/255f,(rgb&255)/255f,alpha);
        return QualitySettings.activeColorSpace==ColorSpace.Linear?c.linear:c;
    }
    static void Fill(Rect r,int rgb,float radius=0,float alpha=1){
        if(Event.current.type!=EventType.Repaint)return;
        GUI.DrawTexture(r,Texture2D.whiteTexture,ScaleMode.StretchToFill,true,0,Paint(rgb,alpha),0,radius);
    }
    static void Tile(Rect r,int color=0x192032,int edge=0x394155,float radius=11,float opacity=1){
        Fill(new Rect(r.x,r.y+3,r.width,r.height),0x030612,radius,.48f);
        Fill(r,edge,radius,opacity);
        Fill(new Rect(r.x+1,r.y+1,r.width-2,r.height-2),color,Mathf.Max(0,radius-1),opacity);
    }
    readonly Dictionary<string,Texture2D> legacyArt=new();
    Texture2D Art(string key){
        if(!legacyArt.TryGetValue(key,out var t))legacyArt[key]=t=Resources.Load<Texture2D>("Legacy/"+key);
        return t;
    }
    Font inter,displayFace;
    GUIStyle webText;
    void Words(Rect r,string text,int size=13,int ink=Ice,TextAnchor align=TextAnchor.MiddleCenter,bool title=false){
        if(Event.current.type!=EventType.Repaint||string.IsNullOrEmpty(text))return;
        if(!inter)inter=Resources.Load<Font>("Legacy/Inter");
        if(!displayFace)displayFace=Resources.Load<Font>("Legacy/Lilita");
        webText??=new GUIStyle{richText=false,wordWrap=false,clipping=TextClipping.Clip};
        webText.font=title?displayFace:inter;
        for(int j=0;j<text.Length;j++)if(text[j]>0x2fff){webText.font=tableFont;break;}
        webText.alignment=align;webText.fontSize=size;
        webText.normal.textColor=Paint(ink);
        var content=new GUIContent(text);
        float w=webText.CalcSize(content).x;
        if(w>r.width-4)webText.fontSize=Mathf.Max(Mathf.Min(10,size),Mathf.FloorToInt(size*(r.width-4)/w));
        GUI.Label(r,content,webText);
    }
    void Badge(Rect r,int n,bool actions=false){
        var a=Art(actions?"action-icons":"controls");int cols=actions?4:3;
        if(a)GUI.DrawTextureWithTexCoords(r,a,new Rect(n%cols/(float)cols,1-(n/cols+1)/3f,1f/cols,1f/3));
    }
    bool WebButton(Rect r,string text,int face=0x283043,int ink=Ice,int size=13,int edge=0x454d62){
        bool over=r.Contains(Event.current.mousePosition);
        Tile(r,over?0x38547b:face,edge,Mathf.Min(13,r.height*.36f));
        Words(r,text,size,over?Ice:ink);
        if(!GUI.Button(r,GUIContent.none,GUIStyle.none))return false;
        Tap();return true;
    }
    int FindChoice(string name)=>Array.IndexOf(state.options,name);
    bool Choice(Rect r,string action,string text=null,int color=0x29354c,int ink=Ice,int size=13){
        int index=FindChoice(action);
        if(index<0||!WebButton(r,text??action,color,ink,size)||waiting)return false;
        Send(index);return true;
    }
    void Portrait(float x,float y,float size,int seat){
        var r=new Rect(x-size/2,y-size/2,size,size);
        Tile(r,0x232d46,seat==0?0xe2bd6c:0x48516a,size/2);
        var keys=state.actors;
        var image=Art("People/"+(keys!=null&&seat<keys.Length?keys[seat]:"cat"))??Art("People/cat");
        if(image)GUI.DrawTexture(new Rect(r.x+2,r.y+2,size-4,size-4),image,ScaleMode.ScaleToFit,true,0,Color.white,0,size/2);
    }
    void Backdrop(string asset=null){
        var t=asset==null?null:Art(asset);
        if(t)GUI.DrawTexture(new Rect(0,0,844,390),t,ScaleMode.ScaleAndCrop);
        else{
            Fill(new Rect(0,0,844,390),0x070d1b);
            for(int i=0;i<26;i++)Fill(new Rect(0,i*15,844,15),0x2b2e3d,0,.82f*(1-i/26f));
        }
    }
    string openTools;
    string LegacyKey=>state.game+"/"+state.phase;
    bool Toolbar(){
        if(WebButton(new Rect(14,12,43,40),"",0x1b2236,Cream,13,0x8a7244)){
            if(FindChoice("Practice")>=0)Send(FindChoice("Practice"));
            else if(FindChoice("Leave")>=0)Send(FindChoice("Leave"));
            else if(FindChoice("Settings")>=0)Send(FindChoice("Settings"));
            else openTools=LegacyKey;
            return true;
        }
        Badge(new Rect(22,19,26,26),0);
        if(CanGuide){
            if(WebButton(new Rect(65,14,127,36),"     How to play")){OpenGuide();return true;}
            Badge(new Rect(72,20,24,24),1);
        }
        if(WebButton(new Rect(200,14,38,36),"")){openTools=LegacyKey;return true;}
        Badge(new Rect(206,19,26,26),2);
        if(WebButton(new Rect(659,14,56,36),"")){muted=!muted;SaveOptions();}
        Badge(new Rect(670,21,23,22),muted?3:0,true);
        Words(new Rect(693,20,18,21),"⌄",11,Cream);
        if(WebButton(new Rect(723,14,56,36),language.Pick("EN","简体","繁體")))SetLanguage(language.Next.index,true);
        if(WebButton(new Rect(788,13,44,39),"Hide",0x252d41,Ice,11)){CoverTable();return true;}
        return false;
    }
    void Logo(){
        string a=state.train?"LAST":"CROWN",b=state.train?"TRAIN":"CLASH";
        float w=state.train?59:91;
        Words(new Rect(26,71,w,38),a,28,Ice,TextAnchor.MiddleLeft,true);
        Words(new Rect(27+w,71,93,38),b,28,0xffc758,TextAnchor.MiddleLeft,true);
    }
    void RoomPicker(){
        Backdrop(state.train?"platform":null);
        if(state.train)Fill(new Rect(0,0,844,390),0x081122,0,.7f);
        if(Toolbar())return;
        Tile(new Rect(12,65,820,310),0x122745,0x28627d,18);
        Logo();
        Words(new Rect(25,103,240,21),"Join with a room code",13,Mint,TextAnchor.MiddleLeft);
        Portrait(408,95,46,0);
        if(Choice(new Rect(447,78,125,44),"Join room","Join by code",0x192c48))return;
        if(Choice(new Rect(582,78,124,44),"Create room","Create Room",0xf6f8ff,Navy))return;
        Choice(new Rect(716,78,102,44),"Practice","Practice",0x2357b8);
        Tile(new Rect(25,137,794,221),0x101e36,0x294268,14);
        Words(new Rect(60,218,724,35),"Create a room or join by code",16);
        Words(new Rect(60,249,724,25),RoomWeb.Current?.error,14,Soft);
        foreach(var option in state.options)if(option.StartsWith("Name: "))Choice(new Rect(316,281,212,40),option);
    }
    // Keep the existing interaction handlers on secondary tables. The
    // central view stays transparent whenever a moving 3D set is active.
    void FrameTable(){
        if(state.arcade||state.fitting>0||state.game!="last-train"&&state.game!="crown-clash")return;
        float extra=Mathf.Max(0,(Screen.width/Display().scale-1280)*.5f);
        if(state.train&&state.map==null&&state.phase!="Departure"&&state.phase!="Climb"){
            string name=(state.phase??"").ToLowerInvariant();
            var image=Art(name.Contains("lounge")||name.Contains("vote")||name.Contains("discussion")?"lounge-room":
                name.Contains("night")||name.Contains("cabin")||name.Contains("moves")?"cabin":"Station");
            if(image){
                foreach(var r in new[]{new Rect(-extra,0,extra,800),new Rect(1280,0,extra,800)}){
                    if(r.width<1)continue;
                    GUI.DrawTexture(r,image,ScaleMode.ScaleAndCrop);Fill(r,0x061125,0,.56f);
                }
            }
        }else{
            Fill(new Rect(-extra,0,extra,800),0x090e1b);Fill(new Rect(1280,0,extra,800),0x090e1b);
        }
    }
    partial void DrawCrownLegacy(ref bool used);
    partial void DrawTrainLegacy(ref bool used);
    bool LegacyScreen(){
        if(language.index!=0||state.arcade||state.fitting>0||state.draft!=null||privateOpen||state.options==null)return false;
        if(openTools!=LegacyKey)openTools=null;
        if(openTools!=null)return false;
        Rect area=Screen.safeArea;if(area.width<1||area.height<1)area=new Rect(0,0,Screen.width,Screen.height);
        if(area.width/area.height<1.48f)return false;
        var old=GUI.matrix;
        float scale=Mathf.Min(area.width/844,area.height/390);
        GUI.matrix=Matrix4x4.identity;
        bool used=false;
        try{
            GUI.matrix=Matrix4x4.TRS(new Vector3(area.center.x-422*scale,Screen.height-area.center.y-195*scale,0),Quaternion.identity,Vector3.one*scale);
            if(FindChoice("Create room")>=0&&FindChoice("Join room")>=0&&FindChoice("Enter rejoin code")<0){RoomPicker();used=true;}
            else if(state.game=="crown-clash")DrawCrownLegacy(ref used);
            else if(state.game=="last-train")DrawTrainLegacy(ref used);
            if(used){
                float w=Screen.width/scale,h=Screen.height/scale;
                if(w>844){Fill(new Rect(-w,-h,w,2*h),0x080c17);Fill(new Rect(844,-h,w,2*h),0x080c17);}
                if(h>390){Fill(new Rect(-w,-h,2*w,h),0x080c17);Fill(new Rect(-w,390,2*w,h),0x080c17);}
            }
            return used;
        }finally{GUI.matrix=old;}
    }
}
#endif
