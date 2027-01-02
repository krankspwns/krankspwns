#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using J=System.Collections.Generic.Dictionary<string,object>;

// The web's room menu and its dialogs, reachable from every screen: settings, players, invite, restart,
// the carriage event, leaving and how to play.
public sealed partial class PartyTable {
    const string MenuSheet="Menu",EventSheet="Carriage Event",RestartSheet="Restart the journey?",RemoveSheet="Remove Player",GuideSheet="How To Play",PlayerSheet="Traveller";
    Vector2 menuScroll;float menuTall;string menuFor;int guidePage;
    Texture2D qrArt;string qrFor;
    static Rect Whole=>new Rect(-900,-900,2644,2190);
    J Room=>state.localRoom?RoomWeb.Current?.state:null;
    bool Hosting=>state.localRoom&&RoomWeb.Current?.IsHost==true;
    // The frame every dialog shares. True when it was closed.
    bool SheetFrame(Rect box,string title,string note=null){
        Fill(Whole,0x030711,0,.82f);
        Tile(box,0x1c2d42,0x6d6a52,24);
        Bold(new Rect(box.x+26,box.y+12,box.width-90,38),title,23,0xfbe3bd,TextAnchor.MiddleLeft);
        if(note!=null)Words(new Rect(box.x+26,box.y+47,box.width-52,20),note,12,0xb9bfd0,TextAnchor.MiddleLeft);
        var close=new Rect(box.xMax-52,box.y+12,38,38);Glass(close,2);Icon(new Rect(close.x+8,close.y+8,22,22),CROSS);
        if(Press(close)||Event.current.type==EventType.KeyDown&&Event.current.keyCode==KeyCode.Escape){sheet=null;return true;}
        if(menuFor!=title){menuFor=title;menuScroll=Vector2.zero;}
        return false;
    }
    bool MenuSheets(string current){
        switch(current){
            case MenuSheet:DrawMenuSheet();return true;
            case "Settings":DrawSettings();return true;
            case "Players":if(!state.localRoom)return false;DrawPlayers();return true;
            case "Profile":if(!state.localRoom)return false;DrawTraveller();return true;
            case "Invite":DrawInvite();return true;
            case "Leave":DrawLeaving();return true;
            case RestartSheet:DrawRestart();return true;
            case RemoveSheet:DrawRemove();return true;
            case EventSheet:DrawHappening();return true;
            case GuideSheet:DrawRules();return true;
        }
        return false;
    }
    void DrawMenuSheet(){
        var s=Room;
        if(SheetFrame(new Rect(182,62,480,266),s==null?"Last Train":"Room "+s.Text("code")))return;
        string phase=s.Text("phase");bool calm=phase is "lobby" or "finished";
        var tiles=new List<(string name,int icon,int control,Action go)>{("Settings",0,GEAR,()=>ShowSheet("Settings")),("How to play",0,GUIDE,()=>{guidePage=0;ShowSheet(GuideSheet);})};
        if(s!=null){
            tiles.Add(("Players",7+5,0,()=>ShowSheet("Players")));tiles.Add(("Invite",MAIL,0,()=>ShowSheet("Invite")));
            tiles.Add(("Shop",TICKET,0,()=>OpenTrainShop("frame")));
        }
        tiles.Add(("Sound",muted?23:21,0,()=>ShowSheet("Sound")));tiles.Add(("Language",-2,0,()=>ShowSheet("Language")));
        if(Hosting&&!calm){
            tiles.Add((s.Flag("paused")?"Resume":"Pause",30,0,()=>{RoomWeb.Current.Act(s.Flag("paused")?"resume":"pause");sheet=null;}));
            tiles.Add(("Restart",27,0,()=>ShowSheet(RestartSheet)));
        }
        if(s!=null&&(s.List("speeches")?.Count>0||s.List("history")?.Count>0))tiles.Add(("Journey Log",BOOK,0,()=>ShowSheet(s.List("speeches")?.Count>0?SaidSheet:LogSheet)));
        if(CanSwitch())tiles.Add(("Switch game",18,0,OpenSwitch));
        tiles.Add(("Leave",LEAVE,0,()=>ShowSheet("Leave")));
        int cols=Mathf.Min(6,(tiles.Count+1)/2);float w=444f/cols;
        for(int i=0;i<tiles.Count;i++){
            var t=tiles[i];var r=new Rect(200+i%cols*w,122+i/cols*96,w,88);
            if(r.Contains(Event.current.mousePosition))Fill(r,0x2e425a,12);
            float x=r.center.x;
            if(t.control>0){Glass(new Rect(x-24,r.y+4,48,48),2);ControlIcon(new Rect(x-18,r.y+10,36,36),t.control);}
            else if(t.icon==-2){Glass(new Rect(x-24,r.y+4,48,48),2);Bold(new Rect(x-20,r.y+4,40,48),new[]{"EN","简","繁"}[language.index],17,Cream);}
            else{Glass(new Rect(x-24,r.y+4,48,48),2);Icon(new Rect(x-17,r.y+11,34,34),t.icon);}
            Bold(new Rect(r.x+2,r.y+58,r.width-4,22),t.name,13,t.name=="Leave"?0xffa9b0:0xffffff);
            if(Press(r)){t.go();return;}
        }
    }

    // ---- settings ----
    void RoomRule(string key,object value){
        var link=RoomWeb.Current;if(link?.state==null||link.busy)return;
        var all=new J{["extra"]="brave",["blocker"]=false,["discussion"]="chat",["events"]=true,["footsteps"]=true,["observers"]=true,["openFloor"]=true};
        foreach(var kv in link.state.Map("settings")??new J())if(kv.Value!=null)all[kv.Key]=kv.Value;
        all[key]=value;link.Act("settings",all);
    }
    void DrawSettings(){
        if(SheetFrame(new Rect(142,14,560,362),"Settings"))return;
        var view=new Rect(162,62,520,302);
        menuScroll=Dragged(view,menuScroll,menuTall);
        GUI.BeginGroup(view);
        float y=-menuScroll.y;const float W=508;
        void Head(string text,string tag=null){
            Bold(new Rect(2,y,300,26),text,15,0xffe3a0,TextAnchor.MiddleLeft);
            if(tag!=null)Bold(new Rect(W-170,y,166,26),tag,11,0xb9bfd0,TextAnchor.MiddleRight);
            Fill(new Rect(0,y+27,W,1),0x6d6a52,0,.6f);y+=34;
        }
        void Name(string name,string note,float room){
            Bold(new Rect(6,y,room,note==null?34:21),name,14,0xffffff,TextAnchor.MiddleLeft);
            if(note!=null)Words(new Rect(6,y+20,room,17),note,11,0xb9bfd0,TextAnchor.MiddleLeft);
        }
        void Switch(string name,string note,bool on,bool can,Action go){
            Name(name,note,W-90);
            var r=new Rect(W-62,y+5,54,28);
            Fill(r,on?0x2f9e78:0x5a606c,14,can?1:.5f);Fill(new Rect(on?r.xMax-26:r.x+2,r.y+2,24,24),0xffffff,12,can?1:.6f);
            if(can&&Press(new Rect(0,y,W,40)))go();
            y+=46;
        }
        void Picks(string name,string note,string[] names,int at,bool can,Action<int> go){
            Name(name,note,W-8);y+=note==null?32:41;
            float step=(W-4)/names.Length;
            for(int i=0;i<names.Length;i++){
                bool hit=WebButton(new Rect(2+i*step,y,step-6,34),names[i],i==at?0x8a6420:0x29344a,can||i==at?Ice:0x8d93a5,13,i==at?0xffdf9c:0x454d62);
                if(hit&&can&&i!=at)go(i);
            }
            y+=46;
        }
        var s=Room;
        if(s!=null){
            var rules=s.Map("settings")??new J();
            bool calm=s.Text("phase") is "lobby" or "finished",can=Hosting&&calm&&!RoomWeb.Current.busy;
            bool On(string k,bool normal=true)=>rules.ContainsKey(k)&&rules[k]!=null?rules.Flag(k):normal;
            Head("Room Rules",Hosting?calm?"HOST":"Locked until this journey ends":"HOST ONLY");
            if(!Hosting){Words(new Rect(6,y-4,W,20),"Only the host can change these. Everyone sees the same rules.",11,0xb9bfd0,TextAnchor.MiddleLeft);y+=20;}
            bool open=On("openFloor");
            Switch("Open discussion","Voice and text together. Players vote for 2–5 minutes.",open,can,()=>RoomRule("openFloor",!open));
            if(!open){
                Picks("How will everyone talk each round?",null,new[]{"Chat Room","In Person"},rules.Text("discussion")=="in-person"?1:0,can,i=>RoomRule("discussion",i==1?"in-person":"chat"));
                var times=new[]{15,20,30,45};
                Picks("Speaking time",null,times.Select(t=>t+"s").ToArray(),Array.IndexOf(times,rules.Int("speakSeconds",45)),can,i=>RoomRule("speakSeconds",times[i]));
            }
            Picks("Journey Pace",On("quick",false)?"Shorter nights, mornings and votes":"The standard timers",new[]{"Full Journey","Quick Journey"},On("quick",false)?1:0,can,i=>RoomRule("quick",i==1));
            Switch("Carriage Events","A random event on some nights",On("events"),can,()=>RoomRule("events",!On("events")));
            Switch("Footsteps & Carriage Map","Hear who walks past your cabin",On("footsteps"),can,()=>RoomRule("footsteps",!On("footsteps")));
            Switch("Allow Observers","People who join mid-journey can watch",On("observers"),can,()=>RoomRule("observers",!On("observers")));
            Switch("Shuffle Roles Every Journey","A new mix each time",On("autoShuffle",false),can,()=>RoomRule("autoShuffle",!On("autoShuffle",false)));
            if(can&&state.names.Length>=5){
                if(WebButton(new Rect(2,y,248,36),"Choose Roles",0x29344a,Ice,14)){GUI.EndGroup();OpenRoles();return;}
                if(WebButton(new Rect(256,y,248,36),"Shuffle Roles",0x29344a,Ice,14))RoomWeb.Current.Act("shuffleRoles");
                y+=48;
            }
        }
        Head("Display","THIS PHONE");
        ReadLook();
        Name("Colour Scheme",Schemes[scheme].name,280);
        for(int i=0;i<Schemes.Length;i++){
            var r=new Rect(W-5*42+i*42,y+2,34,34);
            int keep=inkScheme;inkScheme=0;
            Fill(new Rect(r.x-2,r.y-2,38,38),i==scheme?0xffffff:0x4c566b,19);Fill(r,Schemes[i].face,17);Fill(new Rect(r.x+10,r.y+10,14,14),Schemes[i].accent,7);
            inkScheme=keep;
            if(Press(r)){scheme=i;SaveLook();}
        }
        y+=48;
        Picks("Text Size",null,new[]{"A","A+","A++"},textStep,true,i=>{textStep=i;SaveLook();});
        Picks("Language",null,new[]{"English","简体中文","繁體中文"},language.index,true,i=>SetLanguage(i,true));
        Switch("Calm Mode","Turns off most animations",reduce,true,()=>{reduce=!reduce;SaveOptions();});
        Head("Sound & Feel");
        Picks("Sound",null,new[]{"Off","Effects","Effects + Music"},muted?0:effectsOnly?1:2,true,i=>{muted=i==0;effectsOnly=i==1;SaveOptions();if(!muted)Tap();});
        Switch("Vibration","A buzz in your last 5 seconds",buzz,true,()=>{buzz=!buzz;SaveLook();if(buzz)Buzz(40);});
        if(WebButton(new Rect(2,y,248,36),"Hide screen",0x29344a,Ice,14)){GUI.EndGroup();sheet=null;CoverTable();return;}
        if(WebButton(new Rect(256,y,248,36),"How to play",0x29344a,Ice,14)){GUI.EndGroup();guidePage=0;ShowSheet(GuideSheet);return;}
        y+=46;
        if(s!=null&&Hosting&&!(s.Text("phase") is "lobby" or "finished")){
            if(WebButton(new Rect(2,y,248,36),"Restart",0x29344a,Ice,14)){GUI.EndGroup();ShowSheet(RestartSheet);return;}
            if(WebButton(new Rect(256,y,248,36),s.Flag("paused")?"Resume":"Pause",0x29344a,Ice,14))RoomWeb.Current.Act(s.Flag("paused")?"resume":"pause");
            y+=46;
        }
        if(WebButton(new Rect(2,y,502,38),"Leave",0x4a2338,0xffc9ce,14,0x8a4658)){GUI.EndGroup();ShowSheet("Leave");return;}
        y+=46;
        menuTall=y+menuScroll.y;
        GUI.EndGroup();
    }

    // ---- who is here ----
    void DrawPlayers(){
        var s=Room;if(s==null){sheet=null;return;}
        var people=s.List("players")?.Where(p=>!p.Flag("departed")).ToArray()??Array.Empty<object>();
        var watching=s.List("observers")??new List<object>();
        bool lobby=s.Text("phase")=="lobby",over=s.Text("phase")=="finished";
        float h=Mathf.Min(354,86+Mathf.Ceil(people.Length/2f)*44+(watching.Count>0?26:0));
        if(SheetFrame(new Rect(87,195-h/2,670,h),"Players"))return;
        float top=195-h/2;
        Bold(new Rect(230,top+17,80,28),people.Length+"/12",13,Mint);Bold(new Rect(500,top+17,190,28),"ROOM "+s.Text("code"),12,0xffffff,TextAnchor.MiddleRight);
        for(int i=0;i<people.Length&&i<12;i++){
            var p=people[i];string id=p.Text("id");int seat=Array.IndexOf(state.trainIds??Array.Empty<string>(),id);
            bool me=id==s.Text("meId"),host=id==s.Text("hostId"),gone=p.Has("alive")&&!p.Flag("alive")&&!lobby&&!over;
            var r=new Rect(101+i%2*324,top+62+i/2*44,318,40);
            Tile(r,me?0x40609a:0x1c3a6b,me?0xffdf9c:0x45679c,9);
            Bold(new Rect(r.x+6,r.y,26,40),(p.Int("seat")>0?p.Int("seat"):i+1).ToString("00"),12);
            if(seat>=0)Portrait(r.x+52,r.y+20,32,seat);
            bool manage=Hosting&&!me;
            Bold(new Rect(r.x+76,r.y,manage?126:146,40),p.Text("name")+(me?" · You":""),14,0xffffff,TextAnchor.MiddleLeft);
            string what=gone?"OUT":host?"Host":p.Flag("bot")||p.Flag("ready")?"Ready":p.Flag("online")||!p.Has("online")?lobby?"Ready":"Aboard":"AWAY";
            Bold(new Rect(r.xMax-(manage?104:82),r.y,manage?60:74,40),what,12,gone?0xff9aa8:host?0xffe3a0:what=="AWAY"?0xc2c8d4:Mint,TextAnchor.MiddleRight);
            if(manage){var more=new Rect(r.xMax-40,r.y+3,36,34);Bold(more,"•••",13);if(Press(more)){viewedSeat=seat;int keep=seat;ShowSheet(RemoveSheet);viewedSeat=keep;return;}}
            if(seat>=0&&Press(r)){int keep=seat;ShowSheet("Profile");viewedSeat=keep;return;}
        }
        if(watching.Count>0)Words(new Rect(101,top+h-30,640,22),"Watching: "+string.Join(", ",watching.Select(p=>p.Text("name"))),12,0xc7d3de,TextAnchor.MiddleLeft);
    }
    object PersonAt(int seat)=>state.trainIds!=null&&seat>=0&&seat<state.trainIds.Length?Room?.List("players")?.Find(p=>p.Text("id")==state.trainIds[seat]):null;
    float turned;
    void DrawTraveller(){
        var s=Room;var p=PersonAt(viewedSeat);if(s==null||p==null){sheet=null;return;}
        bool me=viewedSeat==0;
        if(SheetFrame(new Rect(232,40,380,310),me?"Your Profile":"Traveller"))return;
        // The same live model that stands on the platform. Drag to turn it.
        var stage=new Rect(252,92,150,196);Tile(stage,0x122033,0x3f5f78,14);
        var e=Event.current;int id=GUIUtility.GetControlID("Turn traveller".GetHashCode(),FocusType.Passive);
        if(e.GetTypeForControl(id)==EventType.MouseDown&&stage.Contains(e.mousePosition)){GUIUtility.hotControl=id;e.Use();}
        else if(e.type==EventType.MouseDrag&&GUIUtility.hotControl==id){turned-=e.delta.x*1.6f;e.Use();}
        else if(e.type==EventType.MouseUp&&GUIUtility.hotControl==id){GUIUtility.hotControl=0;e.Use();}
        lookSeat=viewedSeat;lookFrame=Time.frameCount;
        if(lookArt&&lookShown==viewedSeat)GUI.DrawTexture(new Rect(stage.x+4,stage.y+4,142,188),lookArt,ScaleMode.ScaleToFit);else Portrait(stage.center.x,stage.center.y,96,viewedSeat);
        Words(new Rect(stage.x,stage.yMax+4,150,20),"Drag to turn",11,0xb9bfd0);
        float x=420;
        Bold(new Rect(x,92,176,32),p.Text("name"),20,0xffffff,TextAnchor.MiddleLeft);
        string line=(p.Int("seat")>0?"Seat "+p.Int("seat"):"On the platform")+(p.Text("id")==s.Text("hostId")?" · Host":"");
        Words(new Rect(x,122,176,20),line,13,0xc7d3de,TextAnchor.MiddleLeft);
        string frame=p.Text("frame");
        Words(new Rect(x,146,176,20),"Frame",11,0xb9bfd0,TextAnchor.MiddleLeft);Bold(new Rect(x,162,176,22),string.IsNullOrEmpty(frame)?"None":ShopTitle(frame),14,0xffe3a0,TextAnchor.MiddleLeft);
        if(me){
            Words(new Rect(x,188,176,20),"Your Crowns",11,0xb9bfd0,TextAnchor.MiddleLeft);Bold(new Rect(x,204,176,24),Purse+" C",17,0xffe3a0,TextAnchor.MiddleLeft);
            if(WebButton(new Rect(x,242,176,40),"Open Shop",0x8a6420,Ice,14,0xffdf9c)){OpenTrainShop("frame");return;}
        }else if(Hosting&&WebButton(new Rect(x,242,176,40),"Remove player",0x4a2338,0xffc9ce,14,0x8a4658)){int keep=viewedSeat;ShowSheet(RemoveSheet);viewedSeat=keep;return;}
        if(WebButton(new Rect(x,292,176,38),"Players",0x29344a,Ice,14))ShowSheet("Players");
    }
    void DrawRemove(){
        var s=Room;var p=PersonAt(viewedSeat);if(s==null||p==null||!Hosting){sheet=null;return;}
        if(SheetFrame(new Rect(202,76,440,238),"Remove "+p.Text("name")+"?"))return;
        Portrait(250,172,56,viewedSeat);
        bool lobby=s.Text("phase")=="lobby";
        Passage(new Rect(296,140,326,90),Say(lobby?"They leave the room and their seat is freed.":"Their phone is signed out and cannot come back. Their character stays aboard for this journey, doing nothing, so no team is revealed."),13,0xd3dae5);
        if(WebButton(new Rect(222,250,196,44),"Cancel",0x29344a,Ice,15)){ShowSheet("Players");return;}
        if(WebButton(new Rect(426,250,196,44),"Remove",0x8a2f45,Ice,15,0xff9aa8)&&!RoomWeb.Current.busy){RoomWeb.Current.Act("kick",new J{["target"]=p.Text("id"),["targetId"]=p.Text("id")});ShowSheet("Players");}
    }

    // ---- invite ----
    string InviteLink(){var link=RoomWeb.Current;return link?.seat==null?null:RoomLink.Base(link)+"/last-train.html?room="+link.seat.code;}
    string copiedWhat;
    void DrawInvite(){
        var link=RoomWeb.Current;string code=link?.seat?.code,url=InviteLink();if(code==null){sheet=null;return;}
        if(SheetFrame(new Rect(162,42,520,306),"Invite a friend","Point a phone camera at the code to open room "+code+"."))return;
        if(qrFor!=url){
            qrFor=url;if(qrArt)Destroy(qrArt);qrArt=null;var m=RoomQr.Make(url);
            if(m!=null){
                int n=m.GetLength(0);qrArt=new Texture2D(n+8,n+8,TextureFormat.RGBA32,false){filterMode=FilterMode.Point,hideFlags=HideFlags.HideAndDontSave};
                for(int y=0;y<n+8;y++)for(int x=0;x<n+8;x++){int a=x-4,b=n+3-y;qrArt.SetPixel(x,y,a>=0&&b>=0&&a<n&&b<n&&m[a,b]?Color.black:Color.white);}
                qrArt.Apply();
            }
        }
        if(qrArt)GUI.DrawTexture(new Rect(188,118,206,206),qrArt,ScaleMode.StretchToFill,false);
        Words(new Rect(414,116,246,20),"Room code",12,0xb9bfd0);Bold(new Rect(414,134,246,58),code,44,Cream);
        void Copy(float y,string name,string value){
            bool done=copiedWhat==name&&Time.unscaledTime<copiedUntil;
            if(WebButton(new Rect(414,y,246,46),done?"Copied":name,done?0x1f5a4c:0x345582,Ice,15)){GUIUtility.systemCopyBuffer=value;copiedWhat=name;copiedUntil=Time.unscaledTime+1.6f;}
        }
        Copy(206,"Copy Room Code",code);Copy(262,"Copy Invite Link",url);
    }
    void DrawLeaving(){
        bool room=state.localRoom;
        if(SheetFrame(new Rect(202,82,440,226),room?"Leave the train?":"End this practice?"))return;
        string text=!room?"Your progress at this table will be lost.":Room?.Text("phase")=="lobby"?"You can join again with the room code.":"You can come back with the same name and the room code while this journey runs.";
        Passage(new Rect(228,140,388,44),Say(text),14,0xd3dae5);
        if(Hosting)Words(new Rect(228,184,388,24),"You are the host: another player becomes host.",12,0xffe3a0,TextAnchor.MiddleLeft);
        if(WebButton(new Rect(222,244,196,44),"Stay",0x29344a,Ice,15)){sheet=null;return;}
        if(WebButton(new Rect(426,244,196,44),"Leave",0x8a2f45,Ice,15,0xff9aa8)&&!waiting){
            sheet=null;int k=FindChoice("Leave");
            if(room&&k<0)RoomWeb.Current.Act("leave");else LeaveNow(k>=0?k:-3);
        }
    }
    void DrawRestart(){
        var s=Room;if(s==null||!Hosting){sheet=null;return;}
        int here=(s.List("players")?.Count(p=>!p.Flag("departed"))??0)+(s.List("observers")?.Count??0);
        if(SheetFrame(new Rect(172,62,500,266),RestartSheet))return;
        Passage(new Rect(198,110,448,44),Say("This ends the current journey for everyone. Roles, seats and night powers are dealt again."),13,0xd3dae5);
        bool Card(float x,int icon,string name,string note,bool can){
            var r=new Rect(x,160,216,104);bool hit=WebButton(r,"",can?0x29405e:0x232b3a,Ice,14,can?0xffdf9c:0x454d62);
            Icon(new Rect(r.center.x-19,r.y+8,38,38),icon);Bold(new Rect(r.x+6,r.y+48,204,24),name,15,can?0xffffff:0x8d93a5);Words(new Rect(r.x+6,r.y+72,204,20),note,11,0xffe3a0);
            return hit&&can&&!RoomWeb.Current.busy;
        }
        if(Card(200,27,"Deal Again Now","SAME PLAYERS, NEW ROLES",here>=5)){RoomWeb.Current.Act("restart",new J{["to"]="deal"});sheet=null;return;}
        if(Card(428,HOME,"Back To Platform","CHANGE ROLES OR SETTINGS",true)){RoomWeb.Current.Act("restart",new J{["to"]="lobby"});sheet=null;return;}
        if(here<5)Words(new Rect(198,266,448,18),"Dealing again needs at least 5 players. Go back to the platform to wait for more.",11,0xffb3a8);
        if(WebButton(new Rect(200,284,444,34),"Cancel",0x29344a,Ice,14))sheet=null;
    }
    static string EventTitle(string key)=>key switch{"long-tunnel"=>"Long Tunnel","express"=>"Express Stop","fog"=>"Fogged Windows","snack"=>"Midnight Snack","power-cut"=>"Power Cut","sealed"=>"Sealed Ballots","luggage"=>"Lost Luggage","full-moon"=>"Full Moon","quiet"=>"Quiet Carriage",_=>key};
    int EventIcon(string key)=>key switch{"power-cut"=>BOLT,"sealed"=>BALLOT,"luggage"=>LENS,"full-moon"=>DAGGER,"quiet"=>MAIL,"fog"=>FACE,"snack"=>38,_=>30};
    void DrawHappening(){
        var s=Room;var e=s.Map("event");if(e==null){sheet=null;return;}
        if(SheetFrame(new Rect(222,92,400,206),e.Text("name")??"Carriage Event"))return;
        Glass(new Rect(246,160,72,72),3);Icon(new Rect(258,172,48,48),EventIcon(e.Text("key")));
        Bold(new Rect(336,154,264,18),"CARRIAGE EVENT · NIGHT "+s.Int("round"),11,0xf0c878,TextAnchor.MiddleLeft);
        Passage(new Rect(336,176,264,70),Say(e.Text("about")),14,0xe3e8f0);
        if(WebButton(new Rect(336,246,264,38),"Got It",0x8a6420,Ice,14,0xffdf9c))sheet=null;
    }
    // A small chip that names tonight's event. Tap for its rule.
    void EventChip(float right,float y){
        var e=Room?.Map("event");string name=e.Text("name");
        if(Room?.Flag("signalStop")==true){
            string signal="Signal Stop";float sw=BoldWidth(signal,12)+40,sx=right-sw-(name==null?0:BoldWidth(name,12)+60);var q=new Rect(sx,y,sw,28);
            Fill(new Rect(q.x-1,q.y-1,sw+2,30),0x5fb88a,15);Fill(q,0x17352c,14);Icon(new Rect(q.x+5,q.y+3,22,22),BOLT);Bold(new Rect(q.x+29,q.y,sw-36,28),signal,12);
            if(Press(q))ShowSheet(SignalSheet);
        }
        if(name==null)return;
        float w=BoldWidth(name,12)+54;var r=new Rect(right-w,y,w,28);
        Fill(new Rect(r.x-1,r.y-1,w+2,30),0xb98a4a,15);Fill(r,0x1c2233,14);
        Icon(new Rect(r.x+5,r.y+3,22,22),EventIcon(e.Text("key")));Bold(new Rect(r.x+29,r.y,w-50,28),name,12);Bold(new Rect(r.xMax-22,r.y,18,28),"i",13,0xffe3a0);
        if(Press(r))ShowSheet(EventSheet);
    }

    // ---- how to play ----
    static readonly string[] GuideTitles={"One train. Two secret teams.","How a journey goes","At night","Talk and vote","The roles","Extra rules"};
    static readonly (string name,string text)[] ExtraRules={
        ("Medicine","One heal and one poison for the whole game, one per night. Heal answers the original attack. Poison gets past protection and locked doors."),
        ("Too much help","If Brave protects and Medic heals the same person on the same night, they die from an overdose."),
        ("Instant results","Inspector learns GOOD or BAD, Witness learns the original target (even if saved). Both see it straight away."),
        ("Spent powers","A confirmed once-only power is spent even if blocked. Missing your turn skips without spending it. A blocked Medic spends nothing."),
        ("Trainee promotion","If Inspector or Medic is out, the Trainee takes the job next night (Inspector first if both are lost), with only the medicine left."),
        ("Five-player backup","With 5 players there is one Crew member. If they are out on the first night, a random Passenger still aboard secretly takes their job next night, with any medicine already used, and loses their own power."),
        ("Dawn ties","Night deaths happen together. If the last Saboteur and the last good group fall together, good wins."),
        ("Carriage events","Some nights one public event changes the rules: Power Cut, Long Tunnel, Sealed Ballots and more. The host can turn events off."),
        ("Ghosts","Out players watch quietly. They can climb the Ghost Climb to see a role, and make a guess before the journey ends for +5 C each."),
        ("Ghost whisper","Once per journey, an out player can send one word, about someone or no one, to a traveller still aboard. It arrives at dawn with their name. Climbing to see a role gives it up."),
        ("Vote bets","Ghosts and observers can bet 5 or 10 C on who leaves this round, or on nobody. A right bet pays back double."),
        ("Side quests","Everyone gets a private goal each journey, shown on their role card, worth +10 C. All quests are revealed at the end."),
        ("Quick Journey","The host can pick a quick journey: shorter nights, mornings and votes, and speaking turns of at most 20 seconds."),
        ("Observers","People who join mid-journey watch what is public and take a seat next journey."),
        ("Fair timing","Night windows never shorten, so nobody learns who acted from the timing. Missing votes count as Skip; leaving never kills a character.")};
    static readonly (string name,string text,int icon)[] GuideSteps={("Board","Meet tonight’s roles and get your secret ticket. Seats are shuffled; your seat is your speaking order.",TICKET),
        ("Night","Two 45-second phases (30 on a Quick Journey). Everyone with a power uses it at the same time, in secret.",DAGGER),("Morning","See who is out, and read your private reports.",BOOK),
        ("Lounge","One at a time, in seat order, share what you know, or what you want them to believe.",MIC),("Vote","Vote someone off the train, or Skip. Then the next night falls.",BALLOT)};
    static readonly (string text,int icon)[] GuideTalk={("Up to 45 seconds each, in seat order. The host can choose 15–45.",30),("Chat Room: type or record one message. In Person: speak aloud.",MIC),("Pin a suspect: everyone sees the count, never who pinned.",LENS),
        ("Most votes leaves the train. Skip is an abstention.",BALLOT),("A tie gets one re-vote. Another tie is decided at random.",27),("The removed player’s team is revealed. Their role stays secret.",MASK),
        ("Too much help is deadly: if Brave protects someone and Medic heals them on the same night, that player dies from overdose.",KIT)};
    void DrawRules(){
        if(SheetFrame(new Rect(92,10,660,370),GuideTitles[guidePage]))return;
        var view=new Rect(116,64,614,258);
        menuScroll=Dragged(view,menuScroll,menuTall);
        GUI.BeginGroup(view);float y=-menuScroll.y;const float W=604;
        void Row(int icon,string name,string text){
            string body=Say(text);if(!inter)inter=Resources.Load<Font>("Legacy/Inter");Passage(new Rect(0,-900,10,10),"",12,0);
            float high=Mathf.Max(name==null?34:46,Tall(body,13,W-66)+(name==null?14:30));
            Fill(new Rect(0,y,W,high),0x16273b,10);if(icon>=0){Icon(new Rect(10,y+high/2-17,34,34),icon);}
            if(name!=null)Bold(new Rect(56,y+5,W-66,20),name,14,0xffe3a0,TextAnchor.MiddleLeft);
            Passage(new Rect(56,y+(name==null?7:25),W-66,high),body,13,0xe3e8f0);y+=high+6;
        }
        if(guidePage==0){
            Row(12,"Own phone","5–12 players, one phone each");Row(TICKET,"Secret role","Only you see your ticket");Row(DAGGER,"Nights and days","Secret moves, then talk");
            Row(SHIELD,"GOOD TEAM · Passengers + Crew","Find every Saboteur. Keep at least one Passenger and one Crew member alive.");
            Row(MASK,"BAD TEAM · Saboteurs","Get all Passengers OR all Crew out. You know your teammates.");
            Row(DAGGER,"SABOTEURS ABOARD","5 players: 1    ·    6–9 players: 2    ·    10–12 players: 3");
        }else if(guidePage==1){foreach(var g in GuideSteps)Row(g.icon,g.name,g.text);Words(new Rect(0,y,W,24),"Repeat until one team wins.",13,0xffe3a0);y+=28;}
        else if(guidePage==2){
            Bold(new Rect(0,y,W,22),"PHASE 1 · MOVES",12,0xffe3a0,TextAnchor.MiddleLeft);y+=26;
            foreach(var (t,i) in new[]{("Saboteurs attack",DAGGER),("Blocker blocks a power",CROSS),("Forger disguises a teammate",MASK),("Framer frames a good traveller",BRUSH),("Silencer gags someone",5),("Smuggler hides the attack",MASK)})Row(i,null,t);
            Bold(new Rect(0,y,W,22),"PHASE 2 · RESPONSES",12,0xffe3a0,TextAnchor.MiddleLeft);y+=26;
            foreach(var (t,i) in new[]{("Medic heals or poisons",KIT),("Inspector checks GOOD or BAD",LENS),("Witness watches or glimpses",SCOPE),("Conductor checks who walked",TICKET),("Signalman may call a Signal Stop",BOLT)})Row(i,null,t);
            Row(DAGGER,null,"Saboteurs vote at cabin doors and take turns attacking. Ties are random. No pick means no attack.");
        }else if(guidePage==3)foreach(var g in GuideTalk)Row(g.icon,null,g.text);
        else if(guidePage==4)foreach(var kv in RoleFacts){
            var r=new Rect(0,y,W,64);Fill(r,0x16273b,10);PaintRole(kv.Key,new Rect(8,y+8,48,48));
            Bold(new Rect(66,y+5,250,20),RoleTitle(kv.Key),14,BadRole(kv.Key)?0xff8f9f:PassengerRole(kv.Key)?0x8fd3ff:0x8fe8b0,TextAnchor.MiddleLeft);
            Bold(new Rect(320,y+5,276,20),kv.Value.when+" · "+kv.Value.uses,11,0xf2ce86,TextAnchor.MiddleRight);
            Passage(new Rect(66,y+27,W-76,34),Say(kv.Value.what),12,0xe3e8f0);y+=70;
        }else foreach(var (name,text) in ExtraRules)Row(-1,name,text);
        menuTall=y+menuScroll.y;GUI.EndGroup();
        for(int i=0;i<6;i++){var d=new Rect(372+i*17,346,10,10);Fill(d,i==guidePage?0xffdf9c:0x54617a,5);if(Press(new Rect(d.x-3,336,17,30))){guidePage=i;menuScroll=Vector2.zero;}}
        if(guidePage>0&&WebButton(new Rect(116,332,150,38),"Back",0x29344a,Ice,14)){guidePage--;menuScroll=Vector2.zero;}
        if(WebButton(new Rect(580,332,150,38),guidePage<5?"Next":"Done",0x8a6420,Ice,14,0xffdf9c)){if(guidePage<5){guidePage++;menuScroll=Vector2.zero;}else sheet=null;}
    }
}
#endif
