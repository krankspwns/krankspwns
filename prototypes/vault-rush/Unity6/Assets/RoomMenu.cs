using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using UnityEngine;
using static UnityEngine.Mathf;

// The web's game menu and what it opens: the drawer (vault.html:59-66, play.js:878-896), the Settings sheet
// (vault.html:96-107, play.js:897-933), the Players list for a run or its results, the Leave ask (play.js:896) and
// the performance monitor (vault.html:16-18, play.js:907-919, live.js:91-95). During a run the drawer is the pause
// menu (pausedControls); before and after it, the header's menu button opens it.
public partial class Encounter
{
    bool menuOpen,optionsOpen,partyOpen,quitAsk,menuRun,menuWasRun,guideWas;
    // Anything of the menu's open, the guide too: the screens under it take no presses (inert), as under the web's
    // modal dialogs. Menus hands presses back on before it draws, so the menu's own sheets and the guide take them.
    bool MenuCovers=>menuOpen||optionsOpen||partyOpen||quitAsk||guideOpen;

    // Drawn last each frame, after the match, lobby or results.
    void Menus(float mid,bool run){
        inert=false;menuRun=run;
        if(run!=menuWasRun){menuWasRun=run;menuOpen=false;} // the web closes the drawer when a run starts or ends
        if(run&&!pausedControls){optionsOpen=partyOpen=quitAsk=false;if(guideWas&&guideOpen)CloseGuide();}
        if(!run&&!Finished)partyOpen=false; // Players is in the menu during a run and its results only
        if(link==null)quitAsk=false;
        if(!run&&!guideOpen&&Input.GetKeyDown(KeyCode.Escape)&&!accountOpen){
            if(quitAsk)quitAsk=false;else if(optionsOpen)optionsOpen=false;
            else if(partyOpen){if(profileId!=null)profileId=null;else partyOpen=false;}else menuOpen=false;
        }
        if(run)PerfPill();
        if(Finished&&!MenuCovers){ // the web's results header: voice on the left, the menu where the podium ends
            paint.Base();float d=(paint.H<=440*paint.Css?34:42)*paint.Css;if(!link.failed)VoiceControls(14,8*paint.Css,d,false,false);
            MenuIcon(paint.W*.53f-d,8*paint.Css,d,d,false,11);
        }
        if(!run&&menuOpen)MenuDrawer(false);
        if(optionsOpen&&SettingsSheet())return;
        if(partyOpen)PartySheet();
        if(quitAsk&&QuitAsk())return;
        if(guideOpen)Guide();
        if(guideWas&&!guideOpen&&run)pausedControls=false; // closing the guide returns to the match, as on the web
        guideWas=guideOpen;
    }

    // The web's menu button (vault.html header #menu): three bars, the middle one gold.
    // The header's round button, 42 web pixels across, and where the next thing to its left ends.
    void HeaderMenu(){float d=46*paint.Css;MenuIcon(paint.W*.97f-d,HeaderMid-d/2,d,d,true);}
    // The middle of the web's header: a little higher on a phone.
    float HeaderMid=>(paint.H/paint.Css<=500?30:33)*paint.Css;
    float HeaderLeft=>paint.W*.97f-55*paint.Css;
    void MenuIcon(float x,float y,float w,float h,bool ring=false,float round=60){
        if(WebButton("",x,y,w,h,new[]{Hex(0x303c56),Hex(0x101c35)},Hex(ring?0x1b2a47:round<60?0x6f8bb5:0xd9b063),0,White,round))menuOpen=true;
        if(ring)for(int i=0;i<100;i++){ // the web's broken gold rim (arcade.css conic-gradient)
            if(!(i<27||i is 30 or 31||i>=50&&i<77||i is 80 or 81))continue;
            float a=(26+(i+.5f)*3.6f)*Deg2Rad,r=h*.465f;paint.Mid("disc",x+w/2+r*Sin(a),y+h/2-r*Cos(a),h*.045f,h*.045f,Hex(0xffd873));
        }
        float k=h/(ring?46:42),cx=x+w/2,cy=y+h/2,left=cx-10*k,bar=2.8f*k;
        paint.Put("white",left,cy-7*k-bar/2,20*k,bar,Pale);
        paint.Put("white",left,cy-bar/2,17*k,bar,Hex(0xffcf60));
        paint.Put("white",left,cy+7*k-bar/2,13*k,bar,Pale);
    }
    // Any press in the drawer closes it, as the web's drawer does; in a match that returns to play.
    void CloseMenu(){menuOpen=false;if(menuRun)pausedControls=false;}
    // ---- The web's sheets (style.css, arcade.css), sized in web pixels ----
    static readonly Color[] BlueRow={Hex(0x405781),Hex(0x253958),Hex(0x1a2b4c)},GoldRow={Hex(0xfff3a8),Hex(0xffd65c),Hex(0xffb930),Hex(0xffc649),Hex(0xee8c21)},
        RedRow={Hex(0x682c48),Hex(0x411e39)},VioletRow={Hex(0x6459ee),Hex(0x4b43d6)},PaperDark={Hex(0x223e72),Hex(0x0f2145),Hex(0x07132e)};
    // Covers the screen behind a dialog.
    // Unity blends in linear light, so these are a little stronger than the web's numbers to look the same.
    void Veil(Color c){var b=paint.Bleed;paint.Put("white",b.x,b.y,b.width,b.height,c);}
    // A web button: round corners, a fine edge and a colour that runs down it.
    bool WebButton(string word,float x,float y,float w,float h,Color[] skin,Color edge,float size,Color ink,float round=12){
        bool hit=Hit(x,y,w,h);float k=paint.Css;
        bool held=Input.GetMouseButton(0)&&hot==drawn-1;if(held)y+=2*k;
        paint.Shade(x,y,w,h,round*k,edge);paint.Shade(x+k,y+k,w-2*k,h-2*k,(round-1)*k,skin);
        if(word!="")paint.Text(word,x+w/2,y+h/2,size,ink);
        return hit;
    }
    // A dialog's navy card. Returns its left edge, top edge and inner width.
    (float x,float y,float w) Dialog(float w,float h,float round,Color edge,params Color[] skin){
        float k=paint.Css,x=(paint.W-w)/2,y=(paint.H-h)/2;
        paint.Shade(x,y,w,h,round*k,edge);paint.Shade(x+k,y+k,w-2*k,h-2*k,(round-1)*k,skin);return(x,y,w);
    }
    // The web's ask box: a title, a line or two, and two buttons. 1 is the gold answer, 0 the other.
    int AskBox(string title,string body,string stay,string go){
        float k=paint.Css,w=Min(520*k,paint.W-40),inner=w-44*k,face=14*k;
        var lines=new List<string>{body};
        if(paint.Width(body,face,0)>inner){int cut=body.LastIndexOf(' ',body.Length/2+6);if(cut<0)cut=body.Length/2;lines=new List<string>{body[..cut],body[(cut+1)..]};}
        float h=(22+33+10+22*lines.Count+14+44+22)*k;
        var(x,y,_)=Dialog(w,h,20,Hex(0x4a5a78),Hex(0x1f2c46),Hex(0x131b2e));
        float left=x+22*k;
        paint.Text(Fit(title,inner,21*k),left,y+38*k,21*k,Hex(0xffdc89),0);
        for(int i=0;i<lines.Count;i++)paint.Text(lines[i],left,y+(76+22*i)*k,face,White,0,0);
        float half=(inner-7*k)/2,at=y+h-66*k;
        if(WebButton(stay,left,at,half,44*k,BlueRow,Hex(0x829ac1),13*k,White))return 0;
        if(WebButton(go,left+half+7*k,at,half,44*k,GoldRow,Hex(0xffcf6c),13*k,Hex(0x492209)))return 1;
        return -1;
    }
    void MenuDrawer(bool run){
        menuRun=run;paint.Top();drawn=1000;var b=paint.Bleed;Veil(Hex(0x081228,.76f)); // #drawer::backdrop
        bool room=link!=null,live=run&&localRunner!=null&&!Yes(localRunner,"out");
        float k=paint.Css,right=Max(18*k,b.xMax-paint.W),w=Min(b.width*.9f,310*k+Max(0,b.xMax-paint.W)),x=b.xMax-w;
        float vh=b.height/k,tall=Clamp(vh*.12f,41,54)*k,gap=Clamp(vh*.022f,6,14)*k,left=x+18*k,inner=b.xMax-right-left,at=b.y+Max(12*k,-b.y);
        if(Hit(b.x,b.y,x-b.x,b.height)){CloseMenu();return;} // a press beside the drawer closes it
        paint.Shade(x-2*k,b.y,w+40*k,b.height,23*k,Hex(0xeccc83));
        paint.Shade(x,b.y,w+40*k,b.height,22*k,Hex(0x2a4a7a),Hex(0x1d3560),Hex(0x12203f),Hex(0x0c1731),Hex(0x080f24));
        paint.Text("VAULT RUSH",left,at+20*k,21*k,Hex(0xffdc89),0,3);
        float close=b.xMax-right-40*k;
        if(WebButton("×",close,at,40*k,40*k,BlueRow,Hex(0x829ac1),21*k,White,20)){CloseMenu();return;}
        if(run)VoiceControls(close-8*k,at+5*k,30*k,true,false); // the mouse is free here, so voice can be reached on desktop
        at+=40*k+gap;
        if(live){paint.Text("Match in progress · Play continues",left,at+9*k,12*k,Hex(0x9decdc),0,0);at+=18*k+gap;}
        // The web's rows: an icon, then the word.
        bool Row(string icon,string text,float top,Color[] skin,Color edge,Color mark,Color ink){
            bool hit=WebButton("",left,top,inner,tall,skin,edge,0,ink);
            paint.Put(icon,left+15*k,top+tall/2-11*k,22*k,22*k,mark);paint.Text(text,left+50*k,top+tall/2,13.5f*k,ink,0);return hit;
        }
        bool Plain(string icon,string text)=>Row(icon,text,at,BlueRow,Hex(0x829ac1),Hex(0xffda87),White);
        if(live){
            // The camera button: Camera, then 1P or 3P (arcade.css #cameraMode).
            bool camera=Plain("ic_camera","Camera");paint.Text(firstPerson?"1P":"3P",left+inner-14*k,at+tall/2,13.5f*k,Hex(0x8dfff1),2);
            if(camera){firstPerson=!firstPerson;CloseMenu();return;}
            at+=tall+gap;
        }
        if(Plain("ic_settings","Settings")){menuOpen=false;optionsOpen=true;return;}
        at+=tall+gap;
        if(GuideReady){if(Plain("ic_guide","How to play")){menuOpen=false;guideOpen=true;return;}at+=tall+gap;}
        if(room&&(run||Finished)){
            bool people=WebButton("",left,at,inner,tall,BlueRow,Hex(0x829ac1),0,White);paint.Text("Players",left+15*k,at+tall/2,13.5f*k,White,0);
            if(people){menuOpen=false;partyOpen=true;profileId=null;return;}
        }
        // Leave room sits at the foot, in red (arcade.css #drawer #leave).
        if(room&&Row("ic_leave","Leave room",Min(b.yMax-12*k,paint.H-4)-tall,RedRow,Hex(0xff8f89),Hex(0xffa197),Hex(0xffdbcb))){menuOpen=false;quitAsk=true;}
    }
    // A sheet opened from the menu closes back to the game during a match, as the web's dialogs do.
    void MenuBack(){optionsOpen=partyOpen=quitAsk=false;profileId=null;if(menuRun)pausedControls=false;}

    // ---- Settings (vault.html #options) ----
    static readonly Color SheetInk=Hex(0x233361);
    // True when the map switch has started loading the next scene, so nothing more is drawn.
    bool SettingsSheet(){
        paint.Top();drawn=1100;Veil(Hex(0x080828,.9f));
        bool map=!menuRun; // switching the map reloads the scene, so it waits until the match is over
        int count=map?9:8;
        // The web scrolls on a short screen. Here the rows close up so everything fits.
        float k=paint.Css,pad=Min(22*k,paint.H*.035f),head=Min(36*k,paint.H*.085f),done=Min(44*k,paint.H*.11f),foot=Min(14*k,paint.H*.02f);
        float row=Min(46*k,(paint.H-12-2*pad-head-done-foot)/count),face=Min(14*k,row*.46f);
        float w=Min(520*k,paint.W-40),h=2*pad+head+count*row+foot+done;
        var(x,y,_)=Dialog(w,h,22,White,Hex(0xe6ebfc));
        float left=x+22*k,inner=w-44*k,end=left+inner,at=y+pad;
        paint.Text("Settings",left,at+head*.42f,Min(21*k,head*.62f),SheetInk,0);at+=head;
        void Line(string label){paint.Put("white",left,at+row-k,inner,k,Hex(0xd5ddf3));paint.Text(label,left,at+row/2,face,SheetInk,0,0);}
        // A checkbox row. The whole row takes the press.
        bool Tick(string label,bool on){
            Line(label);float s=Min(24*k,row*.62f),bx=end-s,by=at+(row-s)/2;
            paint.Shade(bx,by,s,s,4*k,on?Hex(0xf0a63c):Hex(0x76777f));paint.Shade(bx+k,by+k,s-2*k,s-2*k,3*k,on?Hex(0xffbe56):Color.white);
            if(on){paint.Mid("white",bx+s*.34f,by+s*.58f,s*.34f,s*.13f,Hex(0x2b2115),45);paint.Mid("white",bx+s*.6f,by+s*.48f,s*.58f,s*.13f,Hex(0x2b2115),-52);}
            bool hit=Hit(left,at,inner,row);at+=row;return hit;
        }
        // A drop-down's look: the choice on white with an arrow. A press steps to the next one.
        bool Choose(string label,string value){
            Line(label);float tall=Min(38*k,row-4*k),wide=paint.Width(value,face,0)+36*k,bx=end-wide,by=at+(row-tall)/2;
            paint.Shade(bx,by,wide,tall,10*k,Hex(0xd5ddf3));paint.Shade(bx+k,by+k,wide-2*k,tall-2*k,9*k,Color.white);
            paint.Text(value,bx+10*k,by+tall/2,face,SheetInk,0,0);
            float ax=end-13*k,ay=by+tall/2;paint.Mid("white",ax-2.4f*k,ay,7*k,1.7f*k,SheetInk,45);paint.Mid("white",ax+2.1f*k,ay,7*k,1.7f*k,SheetInk,-45);
            bool hit=Hit(bx,by,wide,tall);at+=row;return hit;
        }
        if(Tick("Camera shake, tilt and strong flashes",!VaultOptions.Gentle)){VaultOptions.Gentle=!VaultOptions.Gentle;VaultOptions.Save();}
        if(Tick("Vibration",VaultOptions.Buzz)){VaultOptions.Buzz=!VaultOptions.Buzz;VaultOptions.Save();}
        if(Tick("Sound effects",sound.effects)){sound.effects=!sound.effects;sound.Keep();}
        if(Tick("Music",sound.music)){sound.music=!sound.music;sound.Keep();}
        if(Tick("Performance monitor",VaultOptions.Monitor)){VaultOptions.Monitor=!VaultOptions.Monitor;VaultOptions.Save();}
        int g=System.Array.IndexOf(VaultOptions.GraphicsChoices,VaultOptions.Graphics);
        if(Choose("Graphics",VaultOptions.GraphicsNames[Max(0,g)])){
            VaultOptions.Graphics=VaultOptions.GraphicsChoices[(g+1)%VaultOptions.GraphicsChoices.Length];VaultOptions.Save();ApplyGraphics();
        }
        if(map&&Choose("Map",HdOn?"HD":"Classic")&&!MapForced&&Refined){SwitchMap(!HdOn);return true;}
        int q=System.Array.IndexOf(VaultOptions.GlassChoices,VaultOptions.Glass);
        if(Choose("Action buttons",VaultOptions.GlassNames[Max(0,q)])){
            VaultOptions.Glass=VaultOptions.GlassChoices[(q+1)%VaultOptions.GlassChoices.Length];VaultOptions.Save();
        }
        // Look speed: the web's slider, 50 to 180 in steps of 10. Drag it, or press anywhere along it.
        paint.Put("white",left,at+row-k,inner,k,Hex(0xd5ddf3));paint.Text("Look speed",left,at+row/2,face,SheetInk,0,0);
        float knob=Min(16*k,row*.5f),track=inner*.44f,tx=end-track,mid=at+row/2,part=Clamp01((VaultOptions.Look-50)/130f),kx=tx+knob/2+(track-knob)*part;
        paint.Shade(tx,mid-4*k,track,8*k,4*k,Hex(0x3b3b3b));paint.Shade(tx,mid-4*k,kx-tx,8*k,4*k,Hex(0xffbe56));paint.Mid("disc",kx,mid,knob,knob,Hex(0xffbe56));
        int me=drawn++;var mouse=ScreenUI(Input.mousePosition);
        if(Input.GetMouseButtonDown(0)&&new Rect(tx-knob/2,at,track+knob,row).Contains(mouse))hot=me;
        if(hot==me){
            int speed=50+10*RoundToInt(Clamp01((mouse.x-tx-knob/2)/(track-knob))*13);
            if(speed!=VaultOptions.Look){VaultOptions.Look=speed;VaultOptions.Save();}
            if(!Input.GetMouseButton(0))hot=-1;
        }
        at+=row+foot;
        if(WebButton("Done",left,at,inner,done,VioletRow,Hex(0x574df0),Min(13*k,done*.34f),White,22))MenuBack();
        return false;
    }

    // ---- Players during a run and its results (play.js:878-884) ----
    // A short list; a row opens the player's card, the lobby's own (RoomLobby.cs Profile).
    void PartySheet(){
        if(lobby==null||link==null){partyOpen=false;return;}
        // On Top, over anything the match or results put on Over. The player's card opens on the same layer, so the
        // list's words step aside while it is up, as a later layer's art can't cover an earlier text.
        paint.Top();drawn=1200;Veil(Hex(0x080828,.9f));float k=paint.Css;
        var people=lobby["players"] is JArray all?all.Where(q=>!Yes(q,"departed")).ToList():new List<JToken>();
        if(profileId!=null&&!people.Any(q=>(string)q["id"]==profileId))profileId=null;
        bool team=Yes(lobby,"team");
        int rows=Max(1,(people.Count+1)/2);
        float w=Min(680*k,paint.W-40),pad=14*k,head=52*k,room=paint.H-28-2*pad-head,line=Clamp((room-(rows-1)*6*k)/rows,22,48*k),h=2*pad+head+rows*(line+6*k)-6*k;
        var(x,y,_)=Dialog(w,h,22,Hex(0x6282c0),PaperDark);
        float left=x+pad,inner=w-2*pad,col=(inner-6*k)/2,face=line-8*k;
        bool words=profileId==null;
        if(words)paint.Text("Players · "+Count(people.Count)+"/12",left,y+pad+20*k,20*k,Hex(0xeef5ff),0);
        inert=profileId!=null;
        if(WebButton("×",x+w-pad-40*k,y+pad,40*k,40*k,new[]{Hex(0xffeb9d),Hex(0xffbb42)},Hex(0xffe9a8),21*k,Hex(0x402406),20)){MenuBack();inert=false;return;}
        for(int i=0;i<people.Count;i++){
            var q=people[i];string id=(string)q["id"],name=Name(q,"name");bool own=id==link.id;
            float cx=left+(i%2)*(col+6*k),cy=y+pad+head+(i/2)*(line+6*k);
            var tint=team?Num(q,"side")==0?Jade:Coral:Hex(0xffdb8b);
            paint.Shade(cx,cy,col,line,10*k,team?tint:Hex(0x6282c0));paint.Shade(cx+k,cy+k,col-2*k,line-2*k,9*k,Hex(0x2b518e),Hex(0x11244a));
            paint.Face(Name(q,"av"),cx+4*k,cy+4*k,face);
            string role=team?Num(q,"side")==0?"Jade":"Coral":id==(string)lobby["hostId"]?"Host":Yes(q,"bot")?"Bot":"Player";
            float big=Min(13.5f*k,line*.36f),tx=cx+face+12*k;
            if(words){
                paint.Text(Fit(name+(own?" (You)":""),col-face-20,big),tx,cy+line*.36f,big,White,0);
                paint.Text(role,tx,cy+line*.7f,Min(11*k,line*.27f),team?tint:White,0,0);
            }
            if(Hit(cx,cy,col,line))profileId=id;
        }
        inert=false;
        if(profileId!=null)Profile(people.First(q=>(string)q["id"]==profileId));
    }

    // ---- Leave (play.js:896) ----
    // True when the room has been left and the scene is reloading.
    bool QuitAsk(){
        paint.Front();drawn=1300;Veil(Hex(0x080828,.9f));
        int pick=AskBox("Leave Vault Rush?",menuRun?"Your seat and any gold in your sack will be lost.":"You can come back with the room code.","Stay","Leave");
        if(pick==0)MenuBack();
        if(pick==1){quitAsk=false;Leave(true);return true;}
        return false;
    }

    // ---- Performance monitor (live.js status, arcade.css #performance) ----
    float fpsSmooth=60,fpsShown,fpsAt=-9,packetAt,perfGapAt=-9;int seenPackets=-1,perfGap;
    void PerfPill(){
        float now=Time.unscaledTime,dt=Time.unscaledDeltaTime;
        if(dt>0)fpsSmooth=Lerp(fpsSmooth,1/dt,Min(1,dt*4));
        if(now-fpsAt>=.5f){fpsAt=now;fpsShown=Round(fpsSmooth);}
        // A long wait between packets shows as a Gap for three seconds, as live.js keeps lastGap and gapAt.
        int packets=link.packets;
        if(packets!=seenPackets){
            if(seenPackets>=0){int g=link.gap;if(g>=100&&(g>perfGap||now-perfGapAt>=3)){perfGap=g;perfGapAt=now;}}
            seenPackets=packets;packetAt=now;
        }
        if(!VaultOptions.Monitor||now-bannerAt<3||pausedControls)return; // hidden while a banner is up (arcade.css)
        bool measured=link.ping>0||link.packets>=60;
        string quality=Application.internetReachability==NetworkReachability.NotReachable?"Offline"
            :link.status!="Live"?link.status=="Reconnecting"?"Reconnecting":link.server!=null?"Connecting":"HTTP"
            :now-packetAt>.4f?"Unstable":now-perfGapAt<3?"Gap "+perfGap+" ms":!measured?"Measuring":link.ping<60?"Good":link.ping<140?"Fair":"High ping";
        var signal=quality=="Good"?Hex(0x70ffd1):quality=="Fair"||quality=="Measuring"?Hex(0xffdb82):Hex(0xff9d96);
        string fps=(fpsShown>0?fpsShown.ToString():"–")+" FPS",ping=measured?link.ping+" ms":"– ms",server=link.server??"";
        const float size=10.5f,gap=6,pad=8;
        float wf=paint.Width(fps,size),wp=paint.Width(ping,size),ws=server==""?0:paint.Width(server,size)+gap,wq=paint.Width(quality,size);
        float wide=pad*2+wf+gap+wp+gap+ws+wq,x=paint.W/2-wide/2,y=82,tall=20; // below the Gold Rush timer
        paint.Base();paint.Pill("note",x,y,wide,tall,.95f);
        float at=x+pad;
        paint.Text(fps,at,y+tall/2,size,Hex(0xffdf96),0);at+=wf+gap;
        paint.Text(ping,at,y+tall/2,size,Hex(0xe4f7ff),0);at+=wp+gap;
        if(server!=""){paint.Put("white",at,y+4,1,tall-8,Hex(0xffffff,.26f));paint.Text(server,at+gap,y+tall/2,size,Hex(0xe4f7ff),0);at+=ws+gap;}
        paint.Text(quality,at,y+tall/2,size,signal,0);
    }
}
