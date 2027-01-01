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
        if(Finished&&!MenuCovers){paint.Base();MenuIcon(link.id==(string)lobby["hostId"]&&!link.failed?80:10,10,40,28);}
        if(!run&&menuOpen)MenuDrawer(false);
        if(optionsOpen&&SettingsSheet())return;
        if(partyOpen)PartySheet();
        if(quitAsk&&QuitAsk())return;
        if(guideOpen)Guide();
        if(guideWas&&!guideOpen&&run)pausedControls=false; // closing the guide returns to the match, as on the web
        guideWas=guideOpen;
    }

    // The web's menu button (vault.html header #menu): three bars, the middle one gold.
    void MenuIcon(float x,float y,float w,float h){
        if(Press("lob_invite","",x,y,w,h))menuOpen=true;
        float k=h/30,cx=x+w/2,cy=y+h/2,left=cx-10*k,bar=2.6f*k;
        paint.Put("white",left,cy-7*k-bar/2,20*k,bar,Pale);
        paint.Put("white",left,cy-bar/2,17*k,bar,Hex(0xffcf60));
        paint.Put("white",left,cy+7*k-bar/2,13*k,bar,Pale);
    }
    // Any press in the drawer closes it, as the web's drawer does; in a match that returns to play.
    void CloseMenu(){menuOpen=false;if(menuRun)pausedControls=false;}
    void MenuDrawer(bool run){
        menuRun=run;paint.Top();drawn=1000;var b=paint.Bleed;paint.Put("white",b.x,b.y,b.width,b.height,Hex(0x081228,.53f)); // #drawer::backdrop
        bool room=link!=null,live=run&&localRunner!=null&&!Yes(localRunner,"out");
        float w=Min(300,paint.W*.9f),x=paint.W-w-8,y=8,h=paint.H-16,left=x+16,inner=w-32,at=y+14,tall=42,gap=8;
        if(Hit(b.x,b.y,x-b.x,b.height)){CloseMenu();return;} // a press beside the drawer closes it
        paint.Solid(x,y,w,h,22,Hex(0x0c1730));paint.Sheet("panel",x,y,w,h,22);
        paint.Text("VAULT RUSH",left,at+20,21,Hex(0xffdf8c),0,2);
        float close=x+w-16-40;
        if(Press("lob_roomCode","×",close,at,40,40,20)){CloseMenu();return;}
        if(run)VoiceControls(close-8,at+5,30,true,false); // the mouse is free here, so voice can be reached on desktop
        at+=52;
        if(live){paint.Text("Match in progress · Play continues",left,at+6,12,Hex(0x9decdc),0,0);at+=22;}
        var word=new Color(1,.96f,.84f);
        // The web's rows: an icon, then the word.
        void Row(string icon,string text,float top){paint.Put(icon,left+16,top+tall/2-10,20,20);paint.Text(text,left+46,top+tall/2,14,word,0);}
        if(live){
            // The camera button: Camera, then 1P or 3P (arcade.css #cameraMode).
            if(Press("lob_invite","",left,at,inner,tall)){firstPerson=!firstPerson;CloseMenu();return;}
            Row("ic_camera","Camera",at);paint.Text(firstPerson?"1P":"3P",left+inner-16,at+tall/2,14,Hex(0x8dfff1),2);
            at+=tall+gap;
        }
        bool settings=Press("lob_invite","",left,at,inner,tall);Row("ic_settings","Settings",at);
        if(settings){menuOpen=false;optionsOpen=true;return;}
        at+=tall+gap;
        if(GuideReady){
            bool guide=Press("lob_invite","",left,at,inner,tall);Row("ic_guide","How to play",at);
            if(guide){menuOpen=false;guideOpen=true;return;}
            at+=tall+gap;
        }
        if(room&&(run||Finished)){
            bool people=Press("lob_invite","",left,at,inner,tall);Row("ic_players","Players",at);
            if(people){menuOpen=false;partyOpen=true;profileId=null;return;}
        }
        // Leave room sits at the foot, in red (arcade.css #drawer #leave).
        if(room){
            bool go=Press("lob_start","",left,y+h-14-tall,inner,tall,15,false,Hex(0xff8a96));Row("ic_leave","Leave room",y+h-14-tall);
            if(go){menuOpen=false;quitAsk=true;}
        }
    }
    // A sheet opened from the menu closes back to the game during a match, as the web's dialogs do.
    void MenuBack(){optionsOpen=partyOpen=quitAsk=false;profileId=null;if(menuRun)pausedControls=false;}

    // ---- Settings (vault.html #options) ----
    // True when the map switch has started loading the next scene, so nothing more is drawn.
    bool SettingsSheet(){
        paint.Top();drawn=1100;var b=paint.Bleed;paint.Put("white",b.x,b.y,b.width,b.height,Hex(0x060c1d,.62f));
        bool map=!menuRun; // switching the map reloads the scene, so it waits until the match is over
        float row=29,w=Min(420,paint.W-40),h=14+32+(map?9:8)*row+8+38+12,x=(paint.W-w)/2,y=Max(8,(paint.H-h)/2),left=x+18,inner=w-36,at=y+14;
        paint.Solid(x,y,w,h,24,Hex(0x0c1730));paint.Sheet("panel",x,y,w,h,24);
        paint.Text("Settings",left,at+14,19,Hex(0xffdf8c),0,2);at+=32;
        if(OptionSwitch("Camera shake, tilt and strong flashes",!VaultOptions.Gentle,left,at,inner,row)){VaultOptions.Gentle=!VaultOptions.Gentle;VaultOptions.Save();}
        at+=row;
        if(OptionSwitch("Vibration",VaultOptions.Buzz,left,at,inner,row)){VaultOptions.Buzz=!VaultOptions.Buzz;VaultOptions.Save();}
        at+=row;
        if(OptionSwitch("Sound effects",sound.effects,left,at,inner,row)){sound.effects=!sound.effects;sound.Keep();}
        at+=row;
        if(OptionSwitch("Music",sound.music,left,at,inner,row)){sound.music=!sound.music;sound.Keep();}
        at+=row;
        if(OptionSwitch("Performance monitor",VaultOptions.Monitor,left,at,inner,row)){VaultOptions.Monitor=!VaultOptions.Monitor;VaultOptions.Save();}
        at+=row;
        int g=System.Array.IndexOf(VaultOptions.GraphicsChoices,VaultOptions.Graphics);
        if(OptionChoice("Graphics",VaultOptions.GraphicsNames[Max(0,g)],left,at,inner,row)){
            VaultOptions.Graphics=VaultOptions.GraphicsChoices[(g+1)%VaultOptions.GraphicsChoices.Length];VaultOptions.Save();ApplyGraphics();
        }
        at+=row;
        if(map){
            paint.Put("white",left,at+row-1,inner,1,Hex(0xffffff,.12f));paint.Text("Map",left,at+row/2,12.5f,White,0,0);
            if(MapButton(left+inner-180,at+3,180,row-6))return true; // the web's Map select, as the Map · Classic / HD button
            at+=row;
        }
        int k=System.Array.IndexOf(VaultOptions.GlassChoices,VaultOptions.Glass);
        if(OptionChoice("Action buttons",VaultOptions.GlassNames[Max(0,k)],left,at,inner,row)){
            VaultOptions.Glass=VaultOptions.GlassChoices[(k+1)%VaultOptions.GlassChoices.Length];VaultOptions.Save();
        }
        at+=row;
        // Look speed: the web's slider, 50 to 180 in steps of 10, with its number shown.
        paint.Put("white",left,at+row-1,inner,1,Hex(0xffffff,.12f));paint.Text("Look speed",left,at+row/2,12.5f,White,0,0);
        float r=left+inner;
        if(Press("lob_invite","+",r-38,at+3,38,row-6,16,VaultOptions.Look>=180)){VaultOptions.Look=Min(180,VaultOptions.Look+10);VaultOptions.Save();}
        paint.Text(VaultOptions.Look.ToString(),r-38-26,at+row/2,13,White);
        if(Press("lob_invite","−",r-38-52-38,at+3,38,row-6,16,VaultOptions.Look<=50)){VaultOptions.Look=Max(50,VaultOptions.Look-10);VaultOptions.Save();}
        at+=row+8;
        if(Press("lob_start","Done",left,at,inner,38,17))MenuBack();
        return false;
    }
    // A checkbox row: the label, and a switch at the end that is gold when ticked. The whole row takes the press.
    bool OptionSwitch(string label,bool on,float x,float y,float w,float row){
        paint.Put("white",x,y+row-1,w,1,Hex(0xffffff,.12f));paint.Text(label,x,y+row/2,12.5f,White,0,0);
        float s=19,tw=36,bx=x+w-tw,by=y+(row-s)/2;var track=on?Hex(0xffbe56):Hex(0x3a4763);
        paint.Put("disc",bx,by,s,s,track);paint.Put("disc",bx+tw-s,by,s,s,track);paint.Put("white",bx+s/2,by,tw-s,s,track);
        paint.Put("disc",on?bx+tw-s+2.5f:bx+2.5f,by+2.5f,s-5,s-5,on?Color.white:Hex(0xa9bfe0));
        return Hit(x,y,w,row);
    }
    // A choice row: the label, and a button showing the choice that steps to the next one.
    bool OptionChoice(string label,string value,float x,float y,float w,float row){
        paint.Put("white",x,y+row-1,w,1,Hex(0xffffff,.12f));paint.Text(label,x,y+row/2,12.5f,White,0,0);
        return Press("note",value+"  ↔",x+w-180,y+3,180,row-6,12);
    }

    // ---- Players during a run and its results (play.js:878-884) ----
    // A short list; a row opens the player's card, the lobby's own (RoomLobby.cs Profile).
    void PartySheet(){
        if(lobby==null||link==null){partyOpen=false;return;}
        // On Top, over anything the match or results put on Over. The player's card opens on the same layer, so the
        // list's words step aside while it is up, as a later layer's art can't cover an earlier text.
        paint.Top();drawn=1200;var b=paint.Bleed;paint.Put("white",b.x,b.y,b.width,b.height,Hex(0x060c1d,.62f));
        var people=lobby["players"] is JArray all?all.Where(q=>!Yes(q,"departed")).ToList():new List<JToken>();
        if(profileId!=null&&!people.Any(q=>(string)q["id"]==profileId))profileId=null;
        bool team=Yes(lobby,"team");
        int rows=Max(1,(people.Count+1)/2);
        float w=Min(560,paint.W-40),room=paint.H-28-16-40-14,line=Clamp((room-(rows-1)*6)/rows,26,40),h=16+40+rows*(line+6)-6+14;
        float x=(paint.W-w)/2,y=(paint.H-h)/2,left=x+16,inner=w-32,col=(inner-10)/2,face=line-10;
        paint.Solid(x,y,w,h,24,Hex(0x0c1730));paint.Sheet("panel",x,y,w,h,24);
        bool words=profileId==null;
        if(words)paint.Text("Players · "+Count(people.Count)+"/12",left,y+30,19,Hex(0xffdf8c),0,2);
        inert=profileId!=null;
        if(Press("lob_roomCode","×",x+w-16-36,y+14,36,32,20)){MenuBack();inert=false;return;}
        for(int i=0;i<people.Count;i++){
            var q=people[i];string id=(string)q["id"],name=Name(q,"name");bool own=id==link.id;
            float cx=left+(i%2)*(col+10),cy=y+56+(i/2)*(line+6);
            var tint=team?Num(q,"side")==0?Jade:Coral:Hex(0xffdb8b);
            paint.Put("white",cx,cy,col,line,team?new Color(tint.r,tint.g,tint.b,.1f):Hex(0xffffff,.05f));
            paint.Face(Name(q,"av"),cx+5,cy+5,face);
            string role=team?Num(q,"side")==0?"Jade":"Coral":id==(string)lobby["hostId"]?"Host":Yes(q,"bot")?"Bot":"Player";
            float big=Min(13,line*.34f),tx=cx+face+12;
            if(words){
                paint.Text(Fit(name+(own?" (You)":""),col-face-20,big),tx,cy+line*.36f,big,White,0);
                paint.Text(role,tx,cy+line*.7f,Min(10.5f,line*.27f),tint,0,0);
            }
            if(Hit(cx,cy,col,line))profileId=id;
        }
        inert=false;
        if(profileId!=null)Profile(people.First(q=>(string)q["id"]==profileId));
    }

    // ---- Leave (play.js:896) ----
    // True when the room has been left and the scene is reloading.
    bool QuitAsk(){
        paint.Front();drawn=1300;var b=paint.Bleed;paint.Put("white",b.x,b.y,b.width,b.height,Hex(0x060c1d,.62f));
        float w=Min(340,paint.W-40),h=150,x=(paint.W-w)/2,y=(paint.H-h)/2;
        paint.Solid(x,y,w,h,24,Hex(0x0c1730));paint.Sheet("panel",x,y,w,h,24);
        string body=menuRun?"Your seat and any gold in your sack will be lost.":"You can come back with the room code.";
        paint.Text("Leave Vault Rush?",x+w/2,y+26,17,Hex(0xffdf8c),1,2);
        if(paint.Width(body,11.5f,0)<=w-32)paint.Text(body,x+w/2,y+60,11.5f,Hex(0xc8def6),1,0);
        else{
            int cut=body.LastIndexOf(' ',body.Length/2+6);if(cut<0)cut=body.Length/2;
            paint.Text(body[..cut],x+w/2,y+53,11.5f,Hex(0xc8def6),1,0);paint.Text(body[(cut+1)..],x+w/2,y+69,11.5f,Hex(0xc8def6),1,0);
        }
        float half=(w-42)/2;
        if(Press("note","Stay",x+16,y+h-56,half,40,14))MenuBack();
        if(Press("lob_start","Leave",x+26+half,y+h-56,half,40,15)){quitAsk=false;Leave(true);return true;}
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
