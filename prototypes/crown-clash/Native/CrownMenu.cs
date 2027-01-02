#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using J=System.Collections.Generic.Dictionary<string,object>;

// The web table's dialogs (src/settings.js, src/players.js): settings, players, renaming, the session scoreboard,
// the invite code, everyone's calls, row tips and the small pages around them.
public sealed partial class PartyTable {
    const int CUT=11,GEARS=0,TALK=1,SENDS=2,PEOPLE=3,BOOKS=4,PENCIL=5,TICKS=6,TIMER=7,EYE=8,ZAP=9,CUP=10,PALM=12,DEALT=13,FULLGLASS=18,NOGLASS=19,BESTWIN=20,BESTCALL=21,CLEANEST=22,THUMB=23,SWAPS=24;
    static readonly Rect CrownAll=new(-900,-900,2644,2190);
    Vector2 crownScroll;float crownTall;string crownFor;
    bool colourDeck,spoken=true,deckRead;
    J Table=>state.localRoom?RoomWeb.Current?.state:null;
    bool TableHost=>state.localRoom&&RoomWeb.Current?.IsHost==true;
    bool DrinkMode=>Table.Map("settings").Flag("drink");
    void ReadDeck(){
        ReadLook();inkScheme=scheme;
        if(deckRead)return;deckRead=true;
        colourDeck=PlayerPrefs.GetInt("crown.deck4",0)==1;spoken=PlayerPrefs.GetInt("crown.spoken",1)==1;
    }
    // The colour-blind deck gives each suit its own colour.
    int SuitInk(char suit,int red,int dark)=>colourDeck&&suit=='D'?0x1f5fd6:colourDeck&&suit=='C'?0x12803a:suit=='D'||suit=='H'||suit=='J'?red:dark;
    void CrownIcon(Rect r,int cell,float alpha=1){
        var art=CrownArt("Social/icons");if(!art||Event.current.type!=EventType.Repaint)return;
        var old=GUI.color;GUI.color=new Color(1,1,1,alpha);
        GUI.DrawTextureWithTexCoords(r,art,new Rect(cell%5/5f,1-(cell/5+1)/5f,.2f,.2f));GUI.color=old;
    }
    void Emote(string key,Rect r){var art=CrownArt("Social/emo-"+key);if(art&&Event.current.type==EventType.Repaint)GUI.DrawTexture(r,art,ScaleMode.ScaleToFit);}
    void Pane(Rect r,int face,int edge,float radius,float alpha=1){Fill(r,edge,radius,alpha);Fill(new Rect(r.x+1,r.y+1,r.width-2,r.height-2),face,radius-1,alpha);}
    bool Hit(Rect r){if(!GUI.Button(r,GUIContent.none,GUIStyle.none))return false;Tap();return true;}
    bool GoldButton(Rect r,string text,int size=14)=>WebButton(r,text,0xdcc080,0x1a1407,size,0xf0dca6);
    string OwnName=>state.names[0]=="You"?"You":state.names[0]+" (You)";
    // The web's button pictures carry English words, so other languages get a plain button with its icon drawn beside it.
    void BesideWord(int icon,Rect r){if(language.index!=0)CrownIcon(new Rect(r.x+9,r.center.y-9,18,18),icon);}
    void OpenGroup(Rect view){GUI.BeginGroup(view);groupAt=view.position;}
    void ShutGroup(){GUI.EndGroup();groupAt=Vector2.zero;}
    // A dialog with a title bar. True when it was closed.
    bool CrownFrame(Rect box,string title,int icon,int face=0x141c36,int edge=0xc9a96a,int ink=0xfff3d6){
        Fill(CrownAll,0x030611,0,.8f);
        Pane(box,face,edge,18);
        CrownIcon(new Rect(box.x+16,box.y+13,24,24),icon);
        Bold(new Rect(box.x+49,box.y+8,box.width-120,34),title,17,ink,TextAnchor.MiddleLeft);
        var close=new Rect(box.xMax-52,box.y+8,37,34);
        bool light=ink<0x808080;
        Pane(close,light?0xffffff:0x26304c,light?0xe9dcb9:0x46506e,9);
        Words(close,"×",20,0xff6b62);
        Fill(new Rect(box.x+1,box.y+50,box.width-2,1),light?0xc9d2ef:0x36415f);
        if(crownFor!=title){crownFor=title;crownScroll=Vector2.zero;}
        if(Hit(close)||Event.current.type==EventType.KeyDown&&Event.current.keyCode==KeyCode.Escape){sheet=null;return true;}
        return false;
    }
    partial void DrawOwnSheet(string current,ref bool drawn){
        if(state.game!="crown-clash")return;
        drawn=true;
        switch(current){
            case "Shop":DrawShop();return;
            case "Settings":CrownSettings();return;
            case "Players":if(Table==null)PracticePlayers();else CrownPlayers();return;
            case "Manage player":ManagePlayer();return;
            case "Scoreboard":CrownScores();return;
            case "Invite":CrownInvite();return;
            case "Chat":CrownChat();return;
            case "Reactions":ReactionTray();return;
            case "How To Play":CrownGuide();return;
            case "Leave":CrownLeaving();return;
            case "New Round":FreshRound();return;
            case "Language":CrownLanguages();return;
            case "Sound":CrownSounds();return;
            case "Profile":CrownPerson();return;
            case "Calls":EveryCall();return;
            case "Consumables":if(CrownFrame(new Rect(155,36,534,318),"Consumables",DEALT))return;GiftTray();return;
        }
        if(current.StartsWith("Row ")){RowTip(current[4]-'0');return;}
        drawn=false;
    }

    // ---- settings: the web's light panel ----
    void CrownSettings(){
        const int Page=0xe3e8fb,Ink=0x26356b,Dim=0x6a76a3,Violet=0x5046dc;
        ReadDeck();
        int keep=inkScheme;inkScheme=0; // this panel is the same in every colour scheme
        try{
            var box=new Rect(42,6,760,378);
            if(CrownFrame(box,"Settings",GEARS,Page,0xf4f6ff,Ink))return;
            var view=new Rect(58,58,728,272);
            crownScroll=Dragged(view,crownScroll,crownTall);
            bool leave=false;
            OpenGroup(view);
            float y=-crownScroll.y+4,left=14;const float W=728;
            void Card(float tall,int icon,string title,string tag){
                Fill(new Rect(0,y,W,tall),0xffffff,14);Fill(new Rect(left,y+13,30,30),0xe8f1fd,8);CrownIcon(new Rect(left+5,y+18,20,20),icon);
                Bold(new Rect(left+40,y+12,400,32),title,15,Ink,TextAnchor.MiddleLeft);
                if(tag!=null)Bold(new Rect(W-214,y+12,190,32),tag,11,Dim,TextAnchor.MiddleRight);
                y+=54;
            }
            void Name(string name,string hint){Bold(new Rect(left,y,560,20),name,14,Ink,TextAnchor.MiddleLeft);if(hint!=null)Words(new Rect(left,y+19,610,18),hint,12,Dim,TextAnchor.MiddleLeft);}
            void Seg(string name,string hint,string[] names,int at,int cols,float cell,bool can,Action<int> go){
                Name(name,hint);y+=hint==null?25:42;
                int rows=(names.Length+cols-1)/cols;Fill(new Rect(left,y,cols*cell,rows*36),0xeef1fc,10);
                for(int i=0;i<names.Length;i++){
                    var r=new Rect(left+i%cols*cell,y+i/cols*36,cell,36);
                    if(i==at)Fill(r,Violet,10,can?1:.6f);
                    Bold(r,names[i],13,i==at?0xffffff:can?Ink:0x9aa4c6);
                    if(Hit(r)&&can&&i!=at)go(i);
                }
                y+=rows*36+18;
            }
            void Switch(string name,string hint,bool on,bool can,Action go){
                Name(name,hint);
                var r=new Rect(W-64,y+3,50,30);
                Fill(r,on?Violet:0xc8cfe6,15,can?1:.55f);Fill(new Rect(on?r.xMax-26:r.x+4,r.y+4,22,22),0xffffff,11);
                if(Hit(new Rect(left,y,W-28,42))&&can)go();
                y+=56;
            }
            var s=Table;var link=RoomWeb.Current;
            if(s!=null){
                var rules=s.Map("settings")??new J();bool can=TableHost&&!link.busy,host=TableHost;
                void Rule(string key,object value){if(can)link.Act("settings",new J{[key]=value});}
                int[] timers={0,30,45,60,90,120},windows={7,10,15,20,25,30};double[] times={.5,1,2,3};
                double mult=rules.TryGetValue("mult",out var m)&&m is double d?d:1;
                Card(host?582:606,TIMER,"Game rules",host?null:"Host only");
                if(!host){Words(new Rect(left,y-6,600,20),"Only the host can change these.",12,Dim,TextAnchor.MiddleLeft);y+=24;}
                Seg("Arranging timer","Time to arrange cards each round (from the next deal)",timers.Select(v=>v==0?"None":v+"s").ToArray(),Array.IndexOf(timers,rules.Int("timer")),3,100,host,i=>Rule("timer",timers[i]));
                Seg("Guessing time","How long everyone has to call the losers",windows.Select(v=>v+"s").ToArray(),Array.IndexOf(windows,rules.Int("predSec",15)),3,78,host,i=>Rule("predSec",windows[i]));
                Seg("Penalty multiplier","Multiplies every penalty from the next scored row (a fraction is rounded up)",new[]{"×0.5","×1","×2","×3"},Array.IndexOf(times,mult),4,104,host,i=>Rule("mult",times[i]));
                Switch("Drink mode","Penalty points become drinks. After each row the losers drink, and the next row waits until they have all finished.",rules.Flag("drink"),host,()=>Rule("drink",!rules.Flag("drink")));
                bool chat=!rules.Has("chat")||rules.Flag("chat");
                Switch("Chat","Let players type and join voice chat",chat,host,()=>Rule("chat",!chat));
                Switch("Jokers","Wild cards that become the best card",rules.Flag("jokers"),host,()=>Rule("jokers",!rules.Flag("jokers")));
                y=-crownScroll.y+4+(host?582:606)+14;
            }
            float top=y;
            Card(316,EYE,"Look & accessibility","This phone");
            Name("Colour scheme",CrownSchemes[scheme].name);y+=44;
            for(int i=0;i<5;i++){
                var r=new Rect(left+2+i*56,y,40,40);
                if(i==scheme)Fill(new Rect(r.x-4,r.y-4,48,48),CrownGold[i][0],24);
                Fill(r,CrownSchemes[i].face,20);int at=i;
                for(int k=0;k<20;k++){float half=k<7?3+k:(19-k)*.75f+.6f;Fill(new Rect(r.center.x-half,r.y+10+k,half,1.2f),CrownGold[at][1]);Fill(new Rect(r.center.x,r.y+10+k,half,1.2f),CrownGold[at][0]);}
                if(Hit(r)){scheme=i;SaveLook();}
            }
            y+=56;
            Seg("Text size",null,new[]{"A","A+","A++"},textStep,3,46,true,i=>{textStep=i;SaveLook();});
            Switch("Colour-blind deck","Four suit colours: spades black, hearts red, diamonds blue, clubs green",colourDeck,true,()=>{colourDeck=!colourDeck;SaveDeck();});
            Switch("Calm mode","Turns off the avatar movement",reduce,true,()=>{reduce=!reduce;SaveOptions();});
            y=top+330;top=y;
            Card(286,ZAP,"Sound & feel","This phone");
            Switch("Sound","Card, attack and reaction sounds",!muted,true,()=>{muted=!muted;SaveOptions();if(!muted)Tap();});
            Switch("Vibration","Buzz when you lose a row and in the last seconds of the timer",buzz,true,()=>{buzz=!buzz;SaveLook();if(buzz)Buzz(40);});
            Switch("Spoken reactions","GG, EZ, GL, WP, Faster leh, Ai yo, Steady lah and Oof are spoken out loud",spoken,true,()=>{spoken=!spoken;SaveDeck();});
            Seg("Language",null,new[]{"English","简体中文","繁體中文"},language.index,3,104,true,i=>SetLanguage(i,true));
            y=top+300;
            bool Plate(float x,string text){bool hit=WebButton(new Rect(x,y,236,38),text,0xffffff,Ink,13,0xc9d2ef);return hit;}
            if(link!=null&&s!=null&&Plate(0,"Refresh game state")){link.Refresh();Toast("Updated");}
            if(Plate(s!=null?246:0,"Hide screen")){leave=true;sheet=null;CoverTable();}
            y+=46;
            crownTall=y+crownScroll.y;
            ShutGroup();
            if(leave)return;
            Fill(new Rect(43,334,758,1),0xc9d2ef);
            if(WebButton(new Rect(box.xMax-92,342,76,34),"Close",Violet,0xffffff,14,0x6b62ef))sheet=null;
        }finally{if(inkScheme==0)inkScheme=keep;}
    }
    void SaveDeck(){PlayerPrefs.SetInt("crown.deck4",colourDeck?1:0);PlayerPrefs.SetInt("crown.spoken",spoken?1:0);PlayerPrefs.Save();}

    // ---- players ----
    string renameId,renameText,renameError,manageId;float kickAsk;
    int SeatFor(string id){for(int i=0;i<(state.names?.Length??0);i++)if(PersonId(i)==id)return i;return -1;}
    void PersonFace(float x,float y,float size,object p){
        string who=p.Text("avatar");
        Likeness(new Rect(x-size/2,y-size/2,size,size),Art("People/"+who)?who:"cat",p.Text("bd"),p.Text("acc"),p.Text("id")==Table.Text("meId"));
    }
    float Tag(float x,float y,string text,int face,int ink,int edge=-1){
        float w=BoldWidth(text,11)+16;Pane(new Rect(x,y,w,20),face,edge<0?face:edge,10);Bold(new Rect(x,y,w,20),text,11,ink);return x+w+5;
    }
    string StatusOf(object p,out int face,out int ink){
        face=0x2b3b63;ink=0xbad6ff;
        if(p.Flag("spectator")){face=0x3b3f55;ink=0xd3d6e6;return "Observing";}
        if(Table.Text("phase")=="lobby"){face=0x3a3b45;ink=0xe8d3a2;return "Joined";}
        if(p.Flag("ready")){face=0x1f5a44;ink=0x9ff0c0;return "Ready";}
        return "Arranging "+(p.List("board")?.Count(c=>c.Text("c")!=null&&c.Text("c")!="")??0)+"/7";
    }
    void CrownPlayers(){
        var s=Table;var people=s.List("players").Where(p=>!p.Flag("departed")).ToArray();
        int rows=(people.Length+1)/2;float h=Mathf.Min(378,150+rows*92);
        var box=new Rect(73,195-h/2,698,h);
        if(CrownFrame(box,"Players ("+people.Length+")",PEOPLE,0x0e2149,0x4a78c8))return;
        string me=s.Text("meId");bool host=TableHost;
        var view=new Rect(box.x+14,box.y+56,670,h-112);
        float tall=rows*92+30;crownScroll=Dragged(view,crownScroll,tall);
        string open=null;
        OpenGroup(view);
        for(int i=0;i<people.Length;i++){
            var p=people[i];string id=p.Text("id");bool mine=id==me;
            var r=new Rect(2+i%2*335,4+i/2*92-crownScroll.y,328,86);if(r.yMax<0||r.y>view.height)continue;
            Pane(r,mine?0x1d4687:0x15346a,0x5d8ad6,12,p.Flag("released")?.6f:1);
            PersonFace(r.x+29,r.y+40,42,p);
            float x=r.x+56;
            if(renameId==id){
                verbatim=true;renameText=Field(new Rect(x,r.y+6,172,32),renameText,CrownSocial.NameMax,"");verbatim=false;
                bool enter=Event.current.type==EventType.KeyDown&&Event.current.character=='\n';
                if(Hit(new Rect(x+176,r.y+6,32,32))||enter)SaveName(people);
                Fill(new Rect(x+178,r.y+8,28,28),0x2f9e5f,8);CrownIcon(new Rect(x+184,r.y+14,16,16),TICKS);
                if(Hit(new Rect(x+212,r.y+6,32,32)))renameId=null;
                Fill(new Rect(x+214,r.y+8,28,28),0x3a4a72,8);CrownIcon(new Rect(x+220,r.y+14,16,16),CUT);
                if(renameError!=null)Words(new Rect(x,r.y+38,240,16),renameError,11,0xffaaa2,TextAnchor.MiddleLeft);
            }else{
                string name=p.Text("name");verbatim=true;float w=Mathf.Min(150,BoldWidth(name,14));Bold(new Rect(x,r.y+5,w+2,24),name,14,0xffffff,TextAnchor.MiddleLeft);verbatim=false;
                float after=x+w+5;
                if(mine){float yw=BoldWidth("(You)",13);Bold(new Rect(after,r.y+5,yw+2,24),"(You)",13,0xffffff,TextAnchor.MiddleLeft);after+=yw+5;}
                if(CrownSocial.CanRename(me,host?me:null,id,p.Flag("member"))&&!p.Flag("bot")){
                    CrownIcon(new Rect(after+3,r.y+9,15,15),PENCIL);
                    if(Hit(new Rect(after-3,r.y+1,30,30))){renameId=id;renameText=name;renameError=null;}
                    after+=27;
                }
                if(id==s.Text("hostId")||p.Flag("isHost"))Tag(after,r.y+7,"HOST",0x3a3b45,0xe8d3a2,0xa98e58);
                float cx=Tag(x,r.y+31,StatusOf(p,out int face,out int ink),face,ink);
                if(host&&!mine&&p.Has("online"))cx=Tag(cx,r.y+31,p.Flag("online")?"Online":"Offline · "+p.Int("seenAgo")+"s",p.Flag("online")?0x1b5b58:0x55333f,p.Flag("online")?0x8ff0dc:0xffb7b0);
                Tag(cx,r.y+31,p.Int("wp")+" C",0x3f3a2c,0xffd56b,0xa98e58);
            }
            if(p.Flag("released"))Words(new Rect(x,r.y+56,262,20),"Inactive · join with the name “"+p.Text("name")+"” to take this seat back",10,0xffd9a0,TextAnchor.MiddleLeft);
            else Belongings(x,r.y+56,p);
            if(host&&!mine){
                var more=new Rect(r.xMax-42,r.y+22,38,42);Bold(more,"•••",14);
                if(Hit(more))open=id;
            }else if(renameId!=id&&Hit(new Rect(r.x,r.y+18,54,46))){int seat=SeatFor(id);if(seat>=0){ShowSheet("Profile");viewedSeat=seat;ShutGroup();return;}}
        }
        Words(new Rect(0,rows*92+4-crownScroll.y,670,22),host?"Players who lost their connection show as offline. Kicked players can rejoin with the room code.":"Only the host can remove players.",12,0xb9c8ea);
        ShutGroup();
        if(open!=null){manageId=open;kickAsk=0;ShowSheet("Manage player");return;}
        Fill(new Rect(box.x+1,box.yMax-52,box.width-2,1),0x3a5fa6);
        if(WebButton(new Rect(box.x+14,box.yMax-44,136,36),"      Scoreboard",0x29406e,Ice,13,0x5d7fbe)){ShowSheet("Scoreboard");return;}
        CrownIcon(new Rect(box.x+26,box.yMax-35,18,18),CUP);
        if(GoldButton(new Rect(box.xMax-88,box.yMax-43,74,34),"Close"))sheet=null;
    }
    // Shop items a player owns, as small pictures.
    void Belongings(float x,float y,object p){
        var bag=p.Map("inv");string who=p.Text("avatar");if(!Art("People/"+who))who="cat";int n=0;
        Rect Next()=>new(x+n++*29,y,25,25);
        foreach(string k in bag.Strings("av"))if(n<8)Likeness(Next(),Art("People/"+k)?k:"cat",null,null);
        foreach(string k in bag.Strings("acc"))if(n<8)Likeness(Next(),who,null,k);
        foreach(string k in bag.Strings("bd"))if(n<8)Likeness(Next(),who,k,null);
        foreach(var g in bag.Map("gifts")??new J())if(n<8){var r=Next();GiftArt(g.Key,r);Bold(new Rect(r.x+6,r.y+13,24,13),"×"+g.Value,9,0xffffff);}
        if(n==0)Words(new Rect(x,y,200,22),"No shop items yet",11,0xa9b8dc,TextAnchor.MiddleLeft);
    }
    void SaveName(object[] people){
        string name=CrownSocial.CleanName(renameText);
        string wrong=CrownSocial.NameError(name,renameId,people.Select(p=>(p.Text("id"),p.Text("name"))));
        if(wrong!=null){renameError=CrownSocial.Text(wrong,language.index);return;}
        if(RoomWeb.Current.Act("rename",new J{["target"]=renameId,["name"]=name}))renameId=null;
    }
    void ManagePlayer(){
        var p=Table.List("players")?.Find(q=>q.Text("id")==manageId);
        if(p==null||!TableHost){sheet=null;return;}
        var box=new Rect(232,62,380,266);
        if(CrownFrame(box,p.Text("name"),PEOPLE,0x0e2149,0x4a78c8))return;
        PersonFace(292,160,76,p);
        bool off=p.Flag("released");var link=RoomWeb.Current;
        if(WebButton(new Rect(350,122,244,40),"View player",0x29406e,Ice,14,0x5d7fbe)){int seat=SeatFor(manageId);if(seat>=0){ShowSheet("Profile");viewedSeat=seat;}return;}
        if(!p.Flag("bot")&&WebButton(new Rect(350,168,244,40),off?"Set Active":"Set Inactive",0x29406e,Ice,14,0x5d7fbe)&&!link.busy){link.Act("release",new J{["target"]=manageId,["on"]=!off});ShowSheet("Players");return;}
        bool sure=Time.unscaledTime-kickAsk<4;
        if(WebButton(new Rect(350,214,244,40),sure?"Tap again to kick":"Kick",sure?0xb8323c:0x5a2638,0xffd5d2,14,0xa04a55)&&!link.busy){
            if(!sure)kickAsk=Time.unscaledTime;else{CrownPlay("kick");link.Act("kick",new J{["target"]=manageId,["targetId"]=manageId});ShowSheet("Players");return;}
        }
        Passage(new Rect(252,264,340,40),off?"Only the player can use this seat again":"Set Inactive keeps their seat, cards and points.",12,0xb9c8ea);
    }
    void PracticePlayers(){
        int n=state.names.Length,rows=(n+1)/2;float h=Mathf.Min(372,76+rows*48);
        var box=new Rect(133,195-h/2,578,h);
        if(CrownFrame(box,"Players ("+n+")",PEOPLE,0x0e2149,0x4a78c8))return;
        for(int i=0;i<n;i++){
            var r=new Rect(box.x+16+i%2*275,box.y+62+i/2*48,269,43);
            Pane(r,i==0?0x1d4687:0x15346a,0x5d8ad6,11);Portrait(r.x+25,r.y+21.5f,34,i);
            Bold(new Rect(r.x+50,r.y,130,43),state.names[i],14,0xffffff,TextAnchor.MiddleLeft);Tag(r.xMax-62,r.y+12,i==0?"You":"Bot",0x3a3b45,0xe8d3a2);
        }
    }
    void CrownPerson(){
        var s=Table;int seat=Mathf.Clamp(viewedSeat,0,Mathf.Max(0,(state.names?.Length??1)-1));
        var box=new Rect(222,48,400,294);
        if(CrownFrame(box,seat==0?"Your player":"Player",PEOPLE))return;
        Portrait(312,170,118,seat);
        string name=state.names!=null&&seat<state.names.Length?state.names[seat]:"Player";
        verbatim=true;Bold(new Rect(242,238,140,30),name,18);verbatim=false;
        string id=PersonId(seat);var p=s?.List("players")?.Find(q=>q.Text("id")==id);
        float x=404;
        if(p!=null){
            var t=p.Map("sess");
            void Line(float y,string what,string value){Words(new Rect(x,y,110,24),what,13,0xb9bfd0,TextAnchor.MiddleLeft);Bold(new Rect(x+104,y,92,24),value,14,0xffe3a0,TextAnchor.MiddleRight);}
            Line(112,"Crowns",p.Int("wp")+" C");Line(138,"Wins",p.Int("wins").ToString());Line(164,"Calls",t.Int("hits")+"/"+t.Int("calls"));Line(190,DrinkMode?"Drinks":"Penalty",t.Int("pen").ToString());
            string title=CrownTitle(p.Text("title")??"");if(title.Length>0)Bold(new Rect(x,214,196,22),title,13,0x9ff0c0,TextAnchor.MiddleLeft);
            if(seat==0){if(GoldButton(new Rect(x,244,196,40),"Change character")){OpenShop("av");return;}}
            else if(GiftCount()>0&&GoldButton(new Rect(x,244,196,40),"Throw something")){giftPick=null;ShowSheet("Consumables");return;}
            if(WebButton(new Rect(x,290,196,36),"Players",0x29344a,Ice,14))ShowSheet("Players");
            return;
        }
        foreach(var opt in state.options)if(opt.StartsWith("Name: ")&&Choice(new Rect(x,244,196,40),opt)){sheet=null;return;}
        if(state.localRoom==false&&state.names?.Length>1&&WebButton(new Rect(x,290,196,36),"Players",0x29344a,Ice,14))ShowSheet("Players");
    }

    // ---- the session so far ----
    struct Score{public int seat,wins,pen,hits,calls,rounds,rank;public int crowns;public object person;public string name;}
    void CrownScores(){
        var s=Table;var list=new List<Score>();int rounds=0;
        if(s!=null)foreach(var p in s.List("players").Where(p=>!p.Flag("departed"))){
            var t=p.Map("sess");list.Add(new Score{person=p,name=p.Text("name"),wins=p.Int("wins"),pen=t.Int("pen"),hits=t.Int("hits"),calls=t.Int("calls"),rounds=t.Int("rounds"),crowns=p.Int("wp")});
        }else if(state.activity is CrownCallSheet done&&done.board!=null){
            rounds=done.board.deals;
            foreach(var e in done.board.order)list.Add(new Score{seat=e.seat,name=state.names[e.seat],wins=e.wins,pen=e.points,hits=e.hits,calls=e.calls,rounds=rounds,crowns=-1});
        }else{sheet=null;return;}
        rounds=list.Max(e=>Mathf.Max(e.rounds,e.wins));
        list=list.OrderByDescending(e=>e.wins).ThenBy(e=>e.pen).ThenByDescending(e=>e.hits).ThenBy(e=>e.name,StringComparer.OrdinalIgnoreCase).ToList();
        for(int i=0;i<list.Count;i++){var e=list[i];e.rank=i>0&&list[i-1].wins==e.wins&&list[i-1].pen==e.pen?list[i-1].rank:i+1;list[i]=e;}
        Fill(CrownAll,0x030611,0,.8f);
        var box=new Rect(172,6,500,378);Glow(new Vector2(422,40),260,0xffc04a,.10f);Pane(box,0x181d38,0xc9a96a,20);
        Words(new Rect(172,12,500,16),"C R O W N   C L A S H",10,0xe8d3a2);
        Words(new Rect(172,25,500,34),"Session Scoreboard",24,0xffe6a6,TextAnchor.MiddleCenter,true);
        {string played=Say(rounds==1?"1 round played":rounds+" rounds played"),line=s!=null?Say("Room")+" "+s.Text("code")+" · "+played:played;verbatim=true;Words(new Rect(172,57,500,18),line,12,0xc9c6c0);verbatim=false;}
        float y=82;var awards=new List<(string name,int icon,int ink,List<Score> who,string value)>();
        if(rounds==0){Words(new Rect(172,y,500,24),"Finish a round to fill the scoreboard.",13,0xf4ead2);y+=32;}
        else{
            List<Score> Top(Func<Score,bool> ok,Func<Score,double> score){var c=list.Where(e=>e.rounds>0&&ok(e)).ToList();if(c.Count==0)return null;double best=c.Max(score);var all=c.Where(e=>score(e)==best).ToList();return all.Count>2?null:all;}
            var a=Top(e=>e.wins>0,e=>e.wins);if(a!=null)awards.Add(("Most Wins",BESTWIN,0xffcf40,a,"×"+a[0].wins));
            a=Top(e=>e.hits>0,e=>e.hits*100-e.calls);if(a!=null)awards.Add(("Best Caller",BESTCALL,0x5ad7ff,a,a[0].hits+"/"+a[0].calls));
            a=list.Count(e=>e.rounds>0)>1?Top(e=>true,e=>-e.pen/(double)e.rounds):null;if(a!=null)awards.Add(("Fewest Penalties",CLEANEST,0x6fdf9f,a,a[0].pen.ToString()));
            float w=(468-8*(awards.Count-1))/Mathf.Max(1,awards.Count);
            for(int i=0;i<awards.Count;i++){
                var t=awards[i];var r=new Rect(188+i*(w+8),y,w,56);Fill(r,t.ink,12,.55f);Fill(new Rect(r.x+1,r.y+1,r.width-2,r.height-2),0x1f2440,11,.96f);
                CrownIcon(new Rect(r.x+7,r.y+13,30,30),t.icon);
                Bold(new Rect(r.x+41,r.y+4,w-46,16),t.name,10,t.ink,TextAnchor.MiddleLeft);verbatim=true;Bold(new Rect(r.x+41,r.y+19,w-46,18),string.Join(" & ",t.who.Select(e=>e.name)),13,0xffffff,TextAnchor.MiddleLeft);verbatim=false;
                Words(new Rect(r.x+41,r.y+36,w-46,15),t.value,11,0xd6d3cb,TextAnchor.MiddleLeft);
            }
            y+=62;
        }
        bool purse=list[0].crowns>=0;float[] cols=purse?new[]{440f,500,562,616}:new[]{500f,562,616,0};
        string[] heads={"Wins",DrinkMode?"Drinks":"Penalty","Calls","C"};
        Bold(new Rect(248,y,120,18),"Player",10,0x9a9fb4,TextAnchor.MiddleLeft);for(int i=0;i<(purse?4:3);i++)Bold(new Rect(cols[i]-4,y,58,18),heads[i],10,0x9a9fb4);
        y+=20;
        var view=new Rect(184,y,476,328-y);float row=list.Count>7?30:38,tall=list.Count*row;
        crownFor="Scoreboard";crownScroll=Dragged(view,crownScroll,tall);
        int[] medal={0xffcf40,0xcfd6e6,0xd99a63};
        OpenGroup(view);
        for(int i=0;i<list.Count;i++){
            var e=list[i];var r=new Rect(0,i*row-crownScroll.y,476,row-4);bool mine=s!=null?e.person.Text("id")==s.Text("meId"):e.seat==0,top=e.rank<=3&&rounds>0;
            Pane(r,e.rank==1&&rounds>0?0x3a3530:0x23283f,mine?0xe8c05a:0x2b304a,10);
            Fill(new Rect(7,r.center.y-10,20,20),top?medal[e.rank-1]:0x3a3f58,10);Bold(new Rect(7,r.center.y-10,20,20),e.rank.ToString(),11,top?0x1a1407:0xffffff);
            if(s!=null)PersonFace(45,r.center.y,row-10,e.person);else Portrait(45,r.center.y,row-10,e.seat);
            verbatim=true;Bold(new Rect(64,r.y,purse?180:240,r.height),e.name,14,0xffffff,TextAnchor.MiddleLeft);verbatim=false;
            string[] v={e.wins.ToString(),e.pen.ToString(),e.hits+"/"+e.calls,e.crowns.ToString()};
            for(int k=0;k<(purse?4:3);k++)Bold(new Rect(cols[k]-4-view.x,r.y,58,r.height),v[k],14,k==3?0xffd56b:0xffffff);
        }
        ShutGroup();
        // The picture's own message, above the dialog it came from.
        if(notes.Count>0&&Time.unscaledTime-notes[^1].at<3.3f){string said=notes[^1].text;float w=Mathf.Min(470,BoldWidth(Say(said),13)+32);var r=new Rect(422-w/2,302,w,30);Pane(r,0x151c35,0xc9a96a,15);Bold(r,said,13,0xffe9b8);}
        storyList=list;storyAwards=awards;storyRounds=rounds;
        if(rounds>0){var share=new Rect(222,340,262,36);if(WebButton(share,"Share to Instagram Story",0xc13584,0xffffff,13,0xf58529))storyWanted=true;}
        if(GoldButton(rounds>0?new Rect(494,340,128,36):new Rect(372,340,100,36),"Close")||Event.current.type==EventType.KeyDown&&Event.current.keyCode==KeyCode.Escape)sheet=null;
    }

    // ---- invite ----
    Texture2D codeArt;string codeFor,copiedLine;
    void CrownInvite(){
        var link=RoomWeb.Current;string code=link?.seat?.code;if(code==null){sheet=null;return;}
        string url=RoomLink.Base(link)+"/reckoning.html?room="+code;
        if(CrownFrame(new Rect(162,34,520,322),"Scan to join",PEOPLE))return;
        if(codeFor!=url){
            codeFor=url;if(codeArt)Destroy(codeArt);codeArt=null;var m=RoomQr.Make(url);
            if(m!=null){
                int n=m.GetLength(0);codeArt=new Texture2D(n+8,n+8,TextureFormat.RGBA32,false){filterMode=FilterMode.Point,hideFlags=HideFlags.HideAndDontSave};
                for(int y=0;y<n+8;y++)for(int x=0;x<n+8;x++){int a=x-4,b=n+3-y;codeArt.SetPixel(x,y,a>=0&&b>=0&&a<n&&b<n&&m[a,b]?Color.black:Color.white);}
                codeArt.Apply();
            }
        }
        if(codeArt)GUI.DrawTexture(new Rect(184,100,216,216),codeArt,ScaleMode.StretchToFill,false);
        Passage(new Rect(180,320,240,32),"Point a phone camera at the code to open the room.",11,0xc9c6c0);
        Words(new Rect(424,100,236,20),"Room code",12,0xb9bfd0);
        float w=0;foreach(char c in code)w+=Wide(c.ToString(),46)+5;GoldWords(new Rect(542-w/2,118,240,66),code,46,5);
        void Copy(float y,string name,string value){
            bool done=copiedLine==name&&Time.unscaledTime<copiedUntil;
            if(WebButton(new Rect(424,y,236,46),done?"Copied!":name,done?0x1f5a4c:0x345b91,Ice,15)){GUIUtility.systemCopyBuffer=value;copiedLine=name;copiedUntil=Time.unscaledTime+1.6f;}
        }
        Copy(204,"Copy Code",code);Copy(260,"Copy Link",url);
    }
    void CrownLeaving(){
        bool room=state.localRoom;
        if(CrownFrame(new Rect(222,86,400,218),room?"Leave this room?":"End this practice?",PALM))return;
        Passage(new Rect(246,148,352,40),room?"You can rejoin later with the room code.":"Your progress at this table will be lost.",14,0xf4ead2);
        if(TableHost)Passage(new Rect(246,184,352,40),"You are the host: the host role passes to another player.",13,0xffd98a);
        if(WebButton(new Rect(242,244,174,42),"Cancel",0x29344a,Ice,15)){sheet=null;return;}
        if(WebButton(new Rect(428,244,174,42),"Leave",0x9c2f3d,0xffffff,15,0xd0606a)&&!waiting){
            sheet=null;int k=FindChoice("Leave");
            if(room&&k<0)RoomWeb.Current.Act("leave");else LeaveNow(k>=0?k:-3);
        }
    }
    void FreshRound(){
        if(CrownFrame(new Rect(222,96,400,198),"New Round",DEALT))return;
        Passage(new Rect(246,158,352,40),"Replace the current deal for everyone?",14,0xf4ead2);
        if(WebButton(new Rect(242,234,174,42),"Cancel",0x29344a,Ice,15)){sheet=null;return;}
        if(WebButton(new Rect(428,234,174,42),"New Round",0x345b91,0xffffff,15,0x6f93c9)&&TableHost&&!RoomWeb.Current.busy){sheet=null;RoomWeb.Current.Act("deal");}
    }
    void CrownLanguages(){
        if(CrownFrame(new Rect(252,70,340,250),"Language",BOOKS))return;
        for(int i=0;i<3;i++){
            bool on=i==language.index;
            if(WebButton(new Rect(272,136+i*56,300,46),new[]{"English","简体中文","繁體中文"}[i],on?0xdcc080:0x29344a,on?0x1a1407:Ice,16,on?0xf0dca6:0x454d62)){sheet=null;SetLanguage(i,true);return;}
        }
    }
    void CrownSounds(){
        bool voice=false;
#if PARTY_VOICE
        voice=VoiceControls;
#endif
        float h=voice?300:214;var box=new Rect(192,195-h/2,460,h);
        if(CrownFrame(box,"Sound",ZAP))return;
        bool On(int i,string text,bool on)=>WebButton(new Rect(box.x+18+i%2*216,box.y+64+i/2*54,208,46),text,on?0x345b91:0x29344a,Ice,14,on?0x6f93c9:0x454d62);
        if(On(0,muted?"Sound off":"Sound on",!muted)){muted=!muted;SaveOptions();if(!muted)Tap();}
        if(On(1,spoken?"Voices on":"Voices off",spoken)){ReadDeck();spoken=!spoken;SaveDeck();}
        if(On(2,reduce?"Calm mode on":"Calm mode off",!reduce)){reduce=!reduce;SaveOptions();}
        if(On(3,buzz?"Vibration on":"Vibration off",buzz)){buzz=!buzz;SaveLook();if(buzz)Buzz(40);}
#if PARTY_VOICE
        if(voice){var was=GUI.matrix;GUI.matrix=was*Matrix4x4.Translate(new Vector3(280,box.y+170,0));DrawVoice();GUI.matrix=was;}
#endif
    }
    static readonly string[] RowTips={
        "One card. The LOWEST card loses (Ace is the highest). Every Ace anyone holds doubles the penalty.",
        "One card. The HIGHEST card loses, so a low card is safe (2 is the lowest). Every 2 anyone holds doubles the penalty.",
        "Two cards added up: A = 1, J/Q/K = 0.5, other cards = their number. Closest to 10.5 wins, going over loses. An exact 10.5 doubles the penalty.",
        "Three cards make a hand. The WEAKEST hand loses: Nothing < Pair < Straight < Flush < Three Of A Kind < Straight Flush < Royal Flush."};
    static readonly string[] RowSparks={"Ace sparkles: the best card here. It doubles the penalty.","A 2 sparkles: the best card here. It doubles the penalty.","An exact 10.5 sparkles. It doubles the penalty.",
        "Any pattern sparkles, and the stronger it is, the fancier the effect. A flush or better raises the penalty."};
    void RowTip(int row){
        row=Mathf.Clamp(row,1,4);
        if(CrownFrame(new Rect(192,60,460,270),"Row "+row,BOOKS))return;
        Bold(new Rect(216,118,412,26),RowRules[row-1],17,0xe8d3a2,TextAnchor.MiddleLeft);
        float y=148,h=Tall(RowTips[row-1],13,412);Passage(new Rect(216,y,412,h),RowTips[row-1],13,0xf4ead2);y+=h+8;
        h=Tall(RowSparks[row-1],12,412);Passage(new Rect(216,y,412,h),RowSparks[row-1],12,0xffd98a);y+=h+6;
        if(Table==null||Table.Map("settings").Flag("jokers"))Passage(new Rect(216,y,412,30),"★ A joker becomes the best card for the row it is in.",12,0xd0b3ff);
        if(WebButton(new Rect(212,284,150,36),"How to play",0x29344a,Ice,13)){ShowSheet("How To Play");return;}
        if(GoldButton(new Rect(512,284,120,36),"Got it"))sheet=null;
    }

    // ---- everyone's cards and calls on one page ----
    void EveryCall(){
        var names=new List<(int seat,string[] cards,int[] picks,int[] marks)>();
        int shown=0;var ties=new bool[4];var lost=new int[4];
        var s=Table;
        if(s!=null){
            var people=s.List("players").Where(p=>!p.Flag("spectator")&&!p.Flag("departed")).ToList();var results=s.List("rowResults")??new List<object>();
            shown=results.Count;
            foreach(var p in people){
                string id=p.Text("id");var calls=s.Map("allCalls").List(id);var picks=new int[4];var marks=new int[4];
                for(int r=0;r<4;r++){
                    string pick=calls!=null&&r<calls.Count?calls[r] as string:null;picks[r]=pick==null||pick=="-"?-1:SeatFor(pick);
                    var got=results.Find(q=>q.Int("row")==r);
                    if(got==null)continue;
                    bool tie=got.Flag("tie");ties[r]=tie;
                    marks[r]=(picks[r]<0||tie?0:got.Strings("losers").Contains(pick)?1:2)|(!tie&&got.Strings("losers").Contains(id)?4:0);
                }
                names.Add((SeatFor(id),p.List("board")?.Select(c=>c.Flag("up")&&c.Text("c")!="?"?c.Text("c"):null).ToArray()??new string[7],picks,marks));
            }
        }else{
            var calls=state.activity as CrownCallSheet??(state.activity as CrownShowdown)?.sheet;var b=TableRow();
            if(calls==null){sheet=null;return;}
            shown=calls.rows;
            for(int i=0;i<calls.Count;i++){
                var picks=new int[4];var marks=new int[4];var cards=new string[7];
                for(int r=0;r<4;r++){picks[r]=calls.Target(i,r);var got=calls.Result(i,r,true);marks[r]=got==CrownCallSheet.Outcome.Hit?1:got==CrownCallSheet.Outcome.Miss?2:0;ties[r]|=got==CrownCallSheet.Outcome.Tie;}
                if(b?.faces!=null)for(int k=0;k<7;k++)cards[k]=b.faces[7*i+k]==""?null:b.faces[7*i+k];
                names.Add((calls.Seat(i),cards,picks,marks));
            }
        }
        if(names.Count==0){sheet=null;return;}
        if(CrownFrame(new Rect(12,6,820,378),"Whole table",DEALT))return;
        float[] at={150,262,374,556},wide={104,104,174,262};
        bool faces=names.Any(n=>n.cards.Any(c=>c!=null));
        for(int r=0;r<4;r++)Bold(new Rect(at[r],58,wide[r],20),"Row "+(r+1)+(ties[r]?" · Tie":""),12,r<shown?0xe8d3a2:0x8d93a5);
        var view=new Rect(20,80,804,296);float row=names.Count>6?48:54;crownScroll=Dragged(view,crownScroll,names.Count*row);
        OpenGroup(view);
        for(int i=0;i<names.Count;i++){
            var n=names[i];var r=new Rect(0,i*row-crownScroll.y,804,row-4);if(r.yMax<0||r.y>296)continue;
            Pane(r,n.seat==0?0x2c3350:0x1d2540,0x36415f,10);
            if(n.seat>=0){Portrait(24,r.center.y,34,n.seat);verbatim=true;Bold(new Rect(46,r.y,78,r.height),state.names[n.seat],13,0xffffff,TextAnchor.MiddleLeft);verbatim=false;}
            for(int q=0;q<4;q++){
                float x=at[q]-20;bool loser=(n.marks[q]&4)!=0;int first=CrownArena.Start(q),count=CrownArena.Rows[q];
                if(loser)Fill(new Rect(x,r.y+3,wide[q],r.height-6),0xa33a3a,8,.45f);
                float cx=x+6;
                if(faces)for(int k=0;k<count;k++){var c=new Rect(cx,r.center.y-20,28,40);deckStyle=n.seat>=0?DeckOf(n.seat):null;if(first+k<n.cards.Length&&n.cards[first+k]!=null)FeltCard(c,n.cards[first+k]);else CardBack(c);deckStyle=null;cx+=31;}
                int mark=n.marks[q]&3;var pick=new Rect(cx+4,r.center.y-15,30,30);
                if(n.picks[q]>=0){Fill(new Rect(pick.x-2,pick.y-2,34,34),mark==1?0x6fcf97:mark==2?0xff6b62:0x55617f,17);Portrait(pick.center.x,pick.center.y,30,n.picks[q]);if(mark>0)Bold(new Rect(pick.xMax+2,pick.y,18,30),mark==1?"✓":"✗",14,mark==1?0x9ff0c0:0xff9b94);}
                else Words(new Rect(cx+2,r.y,44,r.height),"Skip",11,0x8d93a5);
            }
        }
        ShutGroup();
    }

    // ---- practice rules, before the first deal ----
    void PracticeSetup(){
        CrownSurface("Room");if(Toolbar())return;
        Tile(new Rect(14,60,816,319),0x232838,0x343c51,14);
        Words(new Rect(32,72,500,34),"Practice table",24,0xffe6a6,TextAnchor.MiddleLeft,true);
        Words(new Rect(32,104,500,20),"Play against bots. Nothing here changes your Crowns.",13,Soft,TextAnchor.MiddleLeft);
        int n=state.names.Length;
        for(int i=0;i<n;i++)Portrait(50+i*Mathf.Min(46,390f/n),152,36,i);
        bool Row(int i,string name,string value,string less,string more){
            var r=new Rect(32+i%2*394,184+i/2*50,384,44);Pane(r,0x303547,0x474b57,10);Bold(new Rect(r.x+14,r.y,180,44),name,14,Ice,TextAnchor.MiddleLeft);
            if(less!=null&&Choice(new Rect(r.xMax-176,r.y+5,40,34),less,"−",0x3d4a66,Ice,18))return true;
            Bold(new Rect(r.xMax-134,r.y,88,44),value,15,0xffe3a0);
            return Choice(new Rect(r.xMax-44,r.y+5,38,34),more,less!=null?"+":"›",0x3d4a66,Ice,18);
        }
        string pace=state.options.FirstOrDefault(o=>o.StartsWith("Arrange "))??"",calls=state.options.FirstOrDefault(o=>o.StartsWith("Calls "))??"";
        if(Row(0,"Players",n.ToString(),"Fewer players","More players"))return;
        if(Row(1,"Jokers",state.detail.Contains("Jokers on")?"On":"Off",null,"Toggle jokers"))return;
        if(Row(2,"Arranging timer",pace=="Arrange untimed"?"None":pace.Replace("Arrange ",""),null,pace))return;
        if(Row(3,"Guessing time",calls.Replace("Calls ",""),null,calls))return;
        int x=state.detail.IndexOf('×');
        if(Row(4,"Penalty multiplier",x<0?"×1":state.detail.Substring(x).Trim(),null,"Change penalty"))return;
        if(FindChoice("Online room")>=0&&Choice(new Rect(426,284,384,44),"Online room",null,0x345b91,Ice,15))return;
        int deal=FindChoice("Deal new hand");
        if(deal>=0&&GoldButton(new Rect(32,334,778,40),"Deal new hand",16)&&!waiting)Send(deal);
    }
}
#endif
