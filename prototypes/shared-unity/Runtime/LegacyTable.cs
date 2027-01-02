#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using UnityEngine;

// Coordinates use the web landscape viewport. Preserve the existing IMGUI
// editor, leave confirmation, privacy cover and activity layers above it.
public sealed partial class PartyTable {
    const int Cream=0xffe1a0,Ice=0xf4f6ff,Mint=0x75f6d0,Soft=0xc6cedf,Navy=0x101829;
    static Color Tone(int rgb)=>new Color(((rgb>>16)&255)/255f,((rgb>>8)&255)/255f,(rgb&255)/255f);
    static Color Paint(int rgb,float alpha=1){
        var c=new Color(((rgb>>16)&255)/255f,((rgb>>8)&255)/255f,(rgb&255)/255f,alpha);
        // A built game encodes interface colours on their way to the screen. The editor shows them as they are.
        return QualitySettings.activeColorSpace==ColorSpace.Linear&&!Application.isEditor?c.linear:c;
    }
    // Text keeps its colour as written: IMGUI only converts pictures in linear colour.
    static Color TextInk(int rgb)=>new Color(((rgb>>16)&255)/255f,((rgb>>8)&255)/255f,(rgb&255)/255f);
    // A game may offer its own colour schemes, text sizes and translations.
    static partial void ThemeInk(ref int rgb);
    partial void TextTweak(ref string text,ref int size);
    partial void PortraitRing(int seat,Rect r);
    static void Fill(Rect r,int rgb,float radius=0,float alpha=1){
        if(Event.current.type!=EventType.Repaint)return;
        ThemeInk(ref rgb);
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
    static Font inter;
    Font displayFace;
    GUIStyle webText;
    void Words(Rect r,string text,int size=13,int ink=Ice,TextAnchor align=TextAnchor.MiddleCenter,bool title=false){
        if(Event.current.type!=EventType.Repaint||string.IsNullOrEmpty(text))return;
        TextTweak(ref text,ref size);
        if(!inter)inter=Resources.Load<Font>("Legacy/Inter");
        if(!displayFace)displayFace=Resources.Load<Font>("Legacy/Lilita");
        webText??=new GUIStyle{richText=false,wordWrap=false,clipping=TextClipping.Clip};
        webText.font=title?displayFace:BodyFont(text);
        for(int j=0;j<text.Length;j++)if(text[j]>0x2fff){webText.font=tableFont;break;}
        webText.alignment=align;webText.fontSize=size;
        webText.normal.textColor=TextInk(ink);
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
        var keys=state.actors;
        string who=keys!=null&&seat>=0&&seat<keys.Length?keys[seat]:"cat",border=null,worn=null;
        PortraitLook(seat,r,ref border,ref worn);
        Likeness(r,who,border,worn,seat==0);
        PortraitRing(seat,r);
    }
    // What a player bought and wears, where the game has a shop.
    partial void PortraitLook(int seat,Rect r,ref string border,ref string worn);
    void Likeness(Rect r,string who,string border,string worn,bool mine=false){
        float size=r.width;
        var ring=string.IsNullOrEmpty(border)?null:Art("Shop/bd-"+border);
        if(ring)GUI.DrawTexture(new Rect(r.x-size/6,r.y-size/6,size*4/3,size*4/3),ring);
        // .av: the face fills its circle, with a faint two-pixel rim outside it.
        else if(state.game=="crown-clash" && who is ("phoenix" or "shadowphoenix" or "moonwolf" or "samurai" or "thundertiger" or "goldlion" or "reaper" or "princess" or "fairy" or "witch" or "popstar")){
            // src/styles.css .av.legend:not(.bd), feathered outside the circular portrait.
            for(int d=12;d>0;d-=2)Fill(new Rect(r.x-d,r.y-d,size+2*d,size+2*d),0xb77bff,size/2+d,.075f*(14-d)/12);
        }
        else Fill(new Rect(r.x-2,r.y-2,size+4,size+4),0xffffff,size/2+2,.14f);
        float inset=ring?Mathf.Clamp(size*.075f,1.5f,10):0;
        var face=new Rect(r.x+inset,r.y+inset,size-2*inset,size-2*inset);
        // Sculpted gear belongs to the picture. Drawn gear is laid over it.
        var image=string.IsNullOrEmpty(worn)?null:Art("Shop/worn-"+who+"-"+worn);
        bool dressed=image;
        if(!image)image=Art("People/"+who)??Art("People/cat");
        if(image)GUI.DrawTexture(face,image,ScaleMode.ScaleToFit,true,0,Color.white,0,face.width/2);
        if(!dressed&&!string.IsNullOrEmpty(worn))Gear(face,who,worn);
    }
    Dictionary<string,float[]> gearFit;
    void Gear(Rect face,string who,string key){
        var art=Art("Shop/acc-"+key);
        if(!art)return;
        if(gearFit==null){
            gearFit=new();
            foreach(var line in (Resources.Load<TextAsset>("Legacy/Shop/fit")?.text??"").Split('\n')){
                var p=line.Split(' ');if(p.Length<4)continue;
                float N(int i)=>float.Parse(p[i],System.Globalization.CultureInfo.InvariantCulture);
                gearFit[p[0]]=new[]{N(1),N(2),N(3)};
            }
        }
        if(!gearFit.TryGetValue(who,out var fit))fit=new[]{24f,6f,1f};
        // The web's accFit, on its 48-unit portrait.
        bool top=key=="hat"||key=="crown"||key=="halo"||key=="horns"||key=="flower",frog=who=="frog";
        float scale=top?frog?.73f:.95f:key=="headphones"?1.13f:fit[2];
        float unit=face.width/48,x=face.x+(24+(top?0:fit[1]*.18f))*unit,y=face.y+(top?frog?20:26:fit[0])*unit,s=face.width*scale;
        var old=GUI.matrix;
        GUI.matrix=old*Matrix4x4.TRS(new Vector3(x,y,0),Quaternion.Euler(0,0,fit[1]),Vector3.one);
        GUI.DrawTexture(new Rect(-s*.5f,-s*26/48f,s,s),art);
        GUI.matrix=old;
    }
    void Backdrop(string asset=null){
        var t=asset==null?null:Art(asset);
        if(t)GUI.DrawTexture(new Rect(0,0,844,390),t,ScaleMode.ScaleAndCrop);
        else if(!state.train&&!Club&&PagePart(new Rect(0,0,844,390)))FloatingSuits(Window());
        else{
            Fill(new Rect(0,0,844,390),0x070d1b);
            for(int i=0;i<26;i++)Fill(new Rect(0,i*15,844,15),0x2b2e3d,0,.82f*(1-i/26f));
        }
    }
    string openTools;
    string LegacyKey=>state.game+"/"+state.phase;
    bool Toolbar()=>HeaderTools();
    // Keep the existing interaction handlers on secondary tables. The
    // central view stays transparent whenever a moving 3D set is active.
    void FrameTable(){
        if(state.arcade&&!WebScreens||state.fitting>0||state.game!="last-train"&&state.game!="crown-clash")return;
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
    // Crown Clash and Last Train look the same in the arcade as in their own players. Only the Mac's older local
    // rooms, which another process deals, still need the panel layout.
    static bool panelLayout;
    int webFrame=-100;
    bool WebScreens=>(state.train||state.game=="crown-clash"||Club)&&seat==null&&!panelLayout;
    // The arcade's way back, in the empty margin around the screen. On phones without one, Settings and Leave lead there.
    void GamesButton(float scale){
        float high=(Screen.height/scale-390)*.5f,wide=(Screen.width/scale-844)*.5f;
        Rect r;
        if(high>=42)r=new Rect(12,-high*.5f-17,104,34);
        else if(wide>=78)r=new Rect(-wide+8,12,64,34);
        else return;
        if(!WebButton(r,high>=42?"←  "+language.Pick("Games","游戏","遊戲"):language.Pick("Games","游戏","遊戲"),0x1b2236,Cream,14,0x8a7244)||waiting)return;
        if(FindChoice("Create room")>=0)LeaveNow(-3);else ShowSheet("Leave");
    }
    // On a window taller than the 844 by 390 screen, a page may use the spare height: Edge(-1) pins what follows
    // to the top of the window, Edge(1) to the bottom and Edge(0) keeps it in the middle.
    Matrix4x4 canvas=Matrix4x4.identity;
    float Spill=>state.arcade?0:Mathf.Max(0,-Window().y);
    float Wing=>state.arcade?0:Mathf.Max(0,(Window().width-844)*.5f);
    Rect FullView=>new Rect(-Wing,-Spill,844+2*Wing,390+2*Spill);
    void Edge(int side)=>GUI.matrix=side==0?canvas:canvas*Matrix4x4.Translate(new Vector3(0,side*Spill,0));
    bool LegacyScreen(){
        // Joker Bomb draws every screen of its own (joker-bomb/Native/BombLobby.cs and BombResults.cs).
        if(state.game=="joker-bomb"&&!HomeScreen){sheet=null;return false;}
        bool ours=WebScreens;
        if(ours&&Screen.height>Screen.width){RotatePage();return true;}
        if(state.setup!=null||language.index!=0&&!ours||state.arcade&&!ours||state.fitting>0||privateOpen&&!Club||state.options==null){sheet=null;return false;}
        if(openTools!=LegacyKey)openTools=null;
        if(Club&&!WebScreens)return false;
        if(openTools!=null&&!state.train)return false;
        Rect area=Screen.safeArea;if(area.width<1||area.height<1)area=new Rect(0,0,Screen.width,Screen.height);
        if(sheetKey!=MenuScope&&strayMove==null)sheet=null;
        bool modal=sheet!=null;
        var enabled=GUI.enabled;
        var old=GUI.matrix;
        float scale=Mathf.Min(area.width/844,area.height/390);
        GUI.matrix=Matrix4x4.identity;
        bool used=false;wholePage=false;
        try{
            GUI.matrix=Matrix4x4.TRS(new Vector3(area.center.x-422*scale,Screen.height-area.center.y-195*scale,0),Quaternion.identity,Vector3.one*scale);canvas=GUI.matrix;
            if(state.draft!=null&&!(state.train&&(state.localRoom?state.phase=="discussion":state.editor==null))){
                bool entry=state.editor!=null&&(state.editor.StartsWith("crown-")||state.editor.StartsWith("train-")||Club);
                if(!entry&&!state.train)return false;
                if(entry){sheet=null;EntryForm();return true;}
            }
            if(modal&&Event.current.type!=EventType.Repaint){ShowControls();return true;}
            if(modal)GUI.enabled=false;
            if(FindChoice("Create room")>=0&&FindChoice("Join room")>=0&&FindChoice("Enter rejoin code")<0&&!Club){RoomPicker();used=true;}
            else if(Club)DrawClub(ref used);
            else if(state.game=="crown-clash")DrawCrownLegacy(ref used);
            else if(state.game=="last-train")DrawTrainLegacy(ref used);
            GUI.enabled=enabled;GUI.matrix=canvas;
            if(modal){ShowControls();used=true;}
            if(used){
                webFrame=Time.frameCount;
                float w=Screen.width/scale,h=Screen.height/scale;
                if(wholePage){ // this page already fills the window; a sheet over it dims the rest
                    if(modal){if(w>844){Fill(new Rect(-w,-h,w,3*h),0x030711,0,.78f);Fill(new Rect(844,-h,w,3*h),0x030711,0,.78f);}if(h>390){Fill(new Rect(0,-h,844,h),0x030711,0,.78f);Fill(new Rect(0,390,844,h),0x030711,0,.78f);}}
                }else{
                // Past the 844 by 390 screen the web's own page carries on, without a seam.
                var all=Window();
                void Side(Rect r,bool bare){
                    if(r.width<.5f||r.height<.5f)return;
                    if(Club||!PagePart(r)){if(!bare)Fill(r,0x080c17);}
                    if(modal)Fill(r,0x030711,0,.78f);
                }
                Side(Rect.MinMaxRect(all.x,all.y,0,all.yMax),Club&&clubStage);Side(Rect.MinMaxRect(844,all.y,all.xMax,all.yMax),Club&&clubStage);
                Side(Rect.MinMaxRect(0,all.y,844,0),Club&&clubStage);Side(Rect.MinMaxRect(0,390,844,all.yMax),false);
                }
                if(state.arcade&&!Club&&!modal&&sheet==null)GamesButton(scale);
            }
            return used;
        }finally{GUI.enabled=enabled;GUI.matrix=old;}
    }
}
#endif
