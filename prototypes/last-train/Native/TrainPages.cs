#if UNITY_5_3_OR_NEWER
using System;
using System.Linq;
using System.Collections.Generic;
using UnityEngine;
using J=System.Collections.Generic.Dictionary<string,object>;

// The web's round buttons and what they open: the carriage map and the roles of this journey.
// Also the lounge seats of the vote page and everything that follows the ending's picture.
public sealed partial class PartyTable {
    const string MapSheet="Carriage Map",RolesSheet="Roles This Journey";
    const int GUIDE=1,GEAR=2,NOTES=3,LETTERS=4,SMILE=5,MAP=6,MASKS=7,ENGINE=8;
    Texture2D controlArt,medalArt;
    Vector2 pageScroll,endScroll;
    string openRule;
    int seatedFrame=-10;
#if PARTY_VOICE
    partial void VoiceIcon(Rect r)=>Icon(r,MIC);
#endif
    void ControlIcon(Rect r,int cell){
        controlArt??=Resources.Load<Texture2D>("TrainArt/controls");
        if(controlArt&&Event.current.type==EventType.Repaint)GUI.DrawTextureWithTexCoords(r,controlArt,new Rect(cell%3/3f,1-(cell/3+1)/3f,1/3f,1/3f));
    }
    bool ControlButton(Rect r,int cell){Glass(r,2);ControlIcon(new Rect(r.center.x-15,r.center.y-15,30,30),cell);return Press(r);}
    static string RoleTitle(string role)=>string.IsNullOrEmpty(role)?"":role is "careful" or "brave"?char.ToUpper(role[0])+role.Substring(1)+" Passenger":role=="porter"?"Night Porter":char.ToUpper(role[0])+role.Substring(1);
    static bool BadRole(string role)=>role is "saboteur" or "blocker" or "forger" or "framer" or "silencer" or "smuggler";
    static bool PassengerRole(string role)=>role is "passenger" or "careful" or "brave" or "witness" or "speaker";
    static readonly Dictionary<string,(string when,string uses,string what)> RoleFacts=new(){
        ["passenger"]=("Day","Always","Listen, share and vote. No night power."),["careful"]=("Night · phase 1","Once","Lock your door: stops an attack on you. Listening neighbours may hear it click."),
        ["brave"]=("Night · phase 1","Once","Protect someone from tonight’s attack."),["witness"]=("Night · phase 2","Twice","Watch the attack, or glimpse two faces (one is bad)."),
        ["speaker"]=("Day · vote","Once","Your vote counts twice."),["inspector"]=("Night · phase 2","Every night","Check a player: GOOD or BAD."),
        ["medic"]=("Night · phase 2","1 heal + 1 poison","Heal the attacked player, or poison someone."),["trainee"]=("When Crew falls","Takes over","Becomes Inspector or Medic if one is out."),
        ["conductor"]=("Night · phase 2","Every night","Learn whether a traveller left their cabin tonight."),["porter"]=("Night · phase 1","Every night","Watch a door; learn who came to it."),
        ["guard"]=("Night · phase 1","Every night","Guard someone; take the attack in their place."),["steward"]=("Night · phase 1","Every night","A sleeping pill: no power tonight, but safe from attack."),
        ["signalman"]=("Night · phase 2","Once","Signal Stop: a tie in the next vote removes nobody."),["saboteur"]=("Night · phase 1","Every night","Vote for one attack target."),
        ["blocker"]=("Night · phase 1","Once","Stop one player’s night power."),["forger"]=("Night · phase 1","Once","Make a teammate read GOOD to the Inspector."),
        ["framer"]=("Night · phase 1","Once","Make a good traveller read BAD to the Inspector."),["silencer"]=("Night · phase 1","Once","Gag someone: they skip the next lounge."),
        ["smuggler"]=("Night · phase 1","Once","A silent attack: no footsteps, no walk seen.")};

    partial void DrawTrainPage(string current,ref bool drawn){
        if(current==PowerSheet){drawn=true;DrawPowers();return;}
        if(MenuSheets(current)||TalkSheets(current)||ReadingSheets(current)||ResultSheets(current)||ShopSheets(current)){drawn=true;return;}
        if(current!=MapSheet&&current!=RolesSheet)return;
        drawn=true;
        var s=RoomWeb.Current?.state;
        bool map=current==MapSheet;
        var box=map?new Rect(162,20,520,350):new Rect(97,20,650,350);
        Fill(new Rect(0,0,844,390),0x030711,0,.82f);
        Tile(box,0x1c2d42,0x6d6a52,26);
        Bold(new Rect(box.x+31,box.y+14,360,40),current,26,0xfbe3bd,TextAnchor.MiddleLeft);
        var close=new Rect(box.xMax-54,box.y+14,38,38);Glass(close,2);Icon(new Rect(close.x+8,close.y+8,22,22),CROSS);
        if(Press(close)||Event.current.type==EventType.KeyDown&&Event.current.keyCode==KeyCode.Escape||s==null){sheet=null;return;}
        if(map)CarriageMap(s,box);else JourneyRoles(s,box);
    }
    // Cabins stand around the lounge in seat order. Tapping one turns your private mark.
    void CarriageMap(J s,Rect box){
        Words(new Rect(box.x+31,box.y+53,460,20),"Cabin number = seat number. The corridor loops around the lounge.",12,0xb9bfd0,TextAnchor.MiddleLeft);
        var people=s.List("players")?.Where(p=>p.Int("seat")>0).OrderBy(p=>p.Int("seat")).ToArray();
        if(people==null||people.Length<3)return;
        int n=people.Length,top=(n-1)/2,bottom=n-2-top;
        const float k=1.06f;float w=340*k*1.32f,h=230*k,left=box.center.x-w/2,y0=box.y+78;
        Fill(new Rect(left-1.5f,y0-1.5f,w+3,h+3),0xc99f59,34);Fill(new Rect(left,y0,w,h),0x4b1528,33);
        float X(float x)=>left+x/340*w;float Y(float y)=>y0+y/230*h;
        void Loop(float x,float y,float wide,float high,int ink,int edge){var r=new Rect(X(x),Y(y),wide/340*w,high/230*h);if(edge>0)Fill(new Rect(r.x-1,r.y-1,r.width+2,r.height+2),edge,r.height/2+1);Fill(r,ink,r.height/2);}
        Loop(52,62,236,106,0x3a2018,0);Loop(66,74,208,82,0x5f2034,0);Loop(82,88,176,54,0x3a121f,0x70403a);
        Bold(new Rect(X(82),Y(88),176f/340*w,54f/230*h),"O B S E R V A T I O N   L O U N G E",10,0xcfa75e);
        string me=s.Text("meId");var team=s.Map("me").List("allies");
        for(int i=1;i<=n;i++){
            float x=i<=top?60+220*(i-.5f)/top:i==top+1?314:i==n?26:60+220*(bottom-(i-top-2)-.5f)/bottom,y=i<=top?34:i==top+1||i==n?115:196;
            var p=people[i-1];string id=p.Text("id");int seat=Array.IndexOf(state.trainIds??Array.Empty<string>(),id);
            bool mine=id==me,gone=!p.Flag("alive"),ally=!mine&&team!=null&&team.Any(a=>a.Text("id")==id);
            var note=seat>0?state.notebook?.Person(seat):null;
            int edge=mine?0xffd98a:ally?0xff6b78:note?.mark==TrainNotebook.Mark.Trust?0x57d9a0:note?.mark==TrainNotebook.Mark.Suspect?0xff7288:0x4c4f5c;
            float wide=Mathf.Min(66,n>8?56:66);
            var r=new Rect(X(x)-wide/2,Y(y)-34,wide,68);
            Fill(new Rect(r.x-1.5f,r.y-1.5f,r.width+3,r.height+3),edge,8);Fill(r,mine?0x57481a:0x12192b,7);
            Bold(new Rect(r.x,r.y+1,r.width,14),i.ToString("00"),11,0xffdf96);
            if(seat>=0)Portrait(r.center.x,r.y+30,28,seat);else Fill(new Rect(r.center.x-14,r.y+16,28,28),0x33465c,14);
            if(gone){Fill(new Rect(r.center.x-14,r.y+16,28,28),0x0b1420,14,.62f);Bold(new Rect(r.x,r.y+16,r.width,28),"OUT",11,0xff9aa8);}
            Bold(new Rect(r.x+2,r.y+47,r.width-4,17),Fit(p.Text("name"),r.width-6,10),10,mine?0xffdf96:0xffffff);
            if(mine){Fill(new Rect(r.center.x-15,r.y-11,30,12),0xffcf5c,6);Bold(new Rect(r.center.x-15,r.y-11,30,12),"YOU",8,0x231806);}
            if(note!=null){
                int mark=note.mark==TrainNotebook.Mark.Trust?0x57d9a0:0xff7288;
                if(note.mark!=TrainNotebook.Mark.Unsure){Fill(new Rect(r.xMax-9,r.y-5,15,15),mark,7.5f);Bold(new Rect(r.xMax-9,r.y-5,15,15),note.mark==TrainNotebook.Mark.Trust?"✓":"!",10,0x101522);}
                if(!gone&&Press(r)){note.mark=note.mark==TrainNotebook.Mark.Unsure?TrainNotebook.Mark.Trust:note.mark==TrainNotebook.Mark.Trust?TrainNotebook.Mark.Suspect:TrainNotebook.Mark.Unsure;}
            }
        }
        float at=box.x+33;
        foreach(var(text,ink)in new[]{("Trust",0x57d9a0),("Suspect",0xff7288),("Unsure",0x6f7787)}){Fill(new Rect(at,box.yMax-20,8,8),ink,4);Words(new Rect(at+12,box.yMax-26,60,20),text,10,0xc7d3de,TextAnchor.MiddleLeft);at+=62;}
        Words(new Rect(at,box.yMax-26,box.xMax-at-20,20),"Tap a cabin to change your mark. Only you see this.",10,0xa9b8c8,TextAnchor.MiddleLeft);
    }
    string Fit(string text,float width,int size){
        text=Say(text);
        if(string.IsNullOrEmpty(text)||BoldWidth(text,size)<=width)return text;
        while(text.Length>1&&BoldWidth(text+"…",size)>width)text=text.Substring(0,text.Length-1).TrimEnd();
        return text+"…";
    }
    (string role,int count)[] Mix(J s){
        var mix=s.List("mix");
        if(mix==null||mix.Count==0)return Array.Empty<(string,int)>();
        return mix.Select(m=>(m.Text("role"),Mathf.Max(1,m.Int("count")))).ToArray();
    }
    void JourneyRoles(J s,Rect box){
        var mix=Mix(s);
        Words(new Rect(box.x+31,box.y+53,460,20),mix.Sum(m=>m.count)+" travellers. Who holds which role stays secret.",13,0xb9bfd0,TextAnchor.MiddleLeft);
        var view=new Rect(box.x+30,box.y+80,590,box.height-92);
        var teams=new[]{("PASSENGERS",0x8fd3ff,mix.Where(m=>PassengerRole(m.role)).ToArray()),("CREW",0x8fe8b0,mix.Where(m=>!PassengerRole(m.role)&&!BadRole(m.role)).ToArray()),("SABOTEURS",0xff8f9f,mix.Where(m=>BadRole(m.role)).ToArray())};
        float High(string role)=>openRule==role?166:120;
        float tall=0;
        foreach(var t in teams)if(t.Item3.Length>0){tall+=24;for(int i=0;i<t.Item3.Length;i+=2)tall+=Mathf.Max(High(t.Item3[i].role),i+1<t.Item3.Length?High(t.Item3[i+1].role):0)+8;}
        pageScroll=Dragged(view,pageScroll,tall);
        GUI.BeginGroup(view);float y=-pageScroll.y;
        foreach(var(title,ink,list)in teams){
            if(list.Length==0)continue;
            Fill(new Rect(0,y+5,10,10),ink,5);Bold(new Rect(18,y,120,20),title,12,ink,TextAnchor.MiddleLeft);
            float after=26+BoldWidth(title,12);Fill(new Rect(after,y+3,21,14),0x33445a,7);Bold(new Rect(after,y+3,21,14),list.Sum(m=>m.count).ToString(),10,ink);
            y+=24;
            for(int i=0;i<list.Length;i+=2){
                float row=Mathf.Max(High(list[i].role),i+1<list.Length?High(list[i+1].role):0);
                for(int j=i;j<Mathf.Min(i+2,list.Length);j++){
                    string role=list[j].role;var r=new Rect((j-i)*298,y,290,row);
                    Fill(new Rect(r.x,r.y,r.width,r.height),0x3b4a5c,12);Fill(new Rect(r.x,r.y,30,r.height),ink,12);Fill(new Rect(r.x+4,r.y+1,r.width-5,r.height-2),0x1e2b3a,11);
                    PaintRole(role,new Rect(r.x+13,r.y+11,52,52));
                    string name=RoleTitle(role);Bold(new Rect(r.x+75,r.y+9,205,22),name,15,0xfff3dc,TextAnchor.MiddleLeft);
                    if(list[j].count>1){float cx=r.x+83+BoldWidth(name,15);Fill(new Rect(cx,r.y+11,30,18),0x4a4438,9);Bold(new Rect(cx,r.y+11,30,18),"×"+list[j].count,12,0xf2ce86);}
                    if(RoleFacts.TryGetValue(role,out var fact)){
                        float a=BoldWidth(fact.when,11)+18,b=BoldWidth(fact.uses,11)+18;
                        Fill(new Rect(r.x+75,r.y+32,a,19),0x5b5296,9.5f);Fill(new Rect(r.x+76,r.y+33,a-2,17),0x2a2850,8.5f);Bold(new Rect(r.x+75,r.y+32,a,19),fact.when,11,0xcfc8ff);
                        Fill(new Rect(r.x+79+a,r.y+32,b,19),0x80704e,9.5f);Fill(new Rect(r.x+80+a,r.y+33,b-2,17),0x3a362f,8.5f);Bold(new Rect(r.x+79+a,r.y+32,b,19),fact.uses,11,0xf2ce86);
                        Passage(new Rect(r.x+75,r.y+55,206,34),fact.what,12,0xd3dae5);
                    }
                    bool open=openRule==role;
                    Bold(new Rect(r.x+75,r.y+92,90,20),(open?"▾ ":"▸ ")+"Full rule",11,0xb4acc8,TextAnchor.MiddleLeft);
                    if(Press(new Rect(r.x+70,r.y+88,110,28)))openRule=open?null:role;
                    if(open)Passage(new Rect(r.x+14,r.y+113,268,50),TrainJourney.RoleRule(role),11,0xc7d3de);
                }
                y+=row+8;
            }
        }
        GUI.EndGroup();
    }

    // ---- the vote page's lounge: armchair pairs in rows, as loungeSeats() places them ----
    void LoungeSeats(J s,Rect room){
        seatedFrame=Time.frameCount;
        var people=s.List("players");if(people==null)return;
        const int across=6;int n=people.Count,rows=(n+across-1)/across;
        for(int i=0;i<n;i++){
            var p=people[i];int seat=Array.IndexOf(state.trainIds,p.Text("id"));if(seat<0)continue;
            int row=i/across,col=i%across,count=Mathf.Min(across,n-row*across);
            float depth=rows==1?1:row/(float)(rows-1),foot=rows==1?.80f:row==0?.445f:.885f,half=.066f;
            float slot=count switch{6=>new[]{.16f-half,.16f+half,.5f-half,.5f+half,.84f-half,.84f+half}[col],5=>new[]{.19f-half,.19f+half,.5f,.81f-half,.81f+half}[col],
                4=>new[]{.27f-half,.27f+half,.73f-half,.73f+half}[col],3=>new[]{.33f-half,.33f+half,.75f}[col],2=>new[]{.5f-half,.5f+half}[col],_=>.5f};
            slot=.5f+(slot-.5f)*(.94f+.06f*depth);
            float x=room.x+room.width*slot,y=room.y+room.height*foot,size=68+4*depth;bool gone=!p.Flag("alive");
            var old=GUI.color;if(gone)GUI.color=new Color(.5f,.5f,.55f,.72f);
            Traveller(seat,x,y,size);GUI.color=old;
            Fill(new Rect(x-15,y-size*.74f-15,30,14),0x8a7347,5,.9f);Fill(new Rect(x-14,y-size*.74f-14,28,12),0x1b1a20,4,.94f);
            Bold(new Rect(x-15,y-size*.74f-15,30,14),p.Int("seat").ToString("00"),10,0xffdf96);
            bool mine=seat==0,ally=s.Map("me").List("allies")?.Any(a=>a.Text("id")==p.Text("id"))==true&&!mine;
            bool bad=p.Text("alignment")=="bad"||BadRole(p.Text("role"));
            Fill(new Rect(x-24.5f,y+2,49,23),0x0b0f1b,5,.84f);
            Bold(new Rect(x-25,y+2,50,13),mine?"You":Fit(p.Text("name"),46,9),9,ally?0xff8fa3:mine?0xffe3a0:0xffffff);
            Bold(new Rect(x-25,y+14,50,10),gone?!state.localRoom&&!p.Has("alignment")?"OUT":bad?"OUT · BAD":"OUT · GOOD":"ON BOARD",6,gone&&(state.localRoom||p.Has("alignment"))?bad?0xff9aa8:0x8ff5c4:0xc7d3de);
            if(gone){
                var was=GUI.matrix;GUI.matrix=was*Matrix4x4.TRS(new Vector3(x,y-size*.45f),Quaternion.Euler(0,0,-9),Vector3.one);
                Fill(new Rect(-21,-9,42,18),0xff7288,4);Fill(new Rect(-20,-8,40,16),0x3a1420,3);Bold(new Rect(-21,-9,42,18),"OUT",12,0xff9aa8);GUI.matrix=was;
            }
        }
    }

    // ---- under the ending's picture: the cast, honours, side quests and what really happened each night ----
    float EndingPages(J s,float y,bool paint){
        const float L=10,W=774;
        var people=s.List("players");if(people==null)return y;
        string Who(string id)=>id==s.Text("meId")?"You":people.Find(q=>q.Text("id")==id).Text("name")??"Former traveller";
        void Face(float x,float at,float size,string id){int seat=Array.IndexOf(state.trainIds??Array.Empty<string>(),id);if(seat>=0)Portrait(x,at,size,seat);}
        void Panel(float h,string small,string big){
            if(!paint)return;
            Tile(new Rect(L,y,W,h),0x1a2c42,0x5a5a4c,20);
            Bold(new Rect(L+18,y+11,400,14),small,9,0xf2ce86,TextAnchor.MiddleLeft);Bold(new Rect(L+18,y+24,500,32),big,20,0xfff0d2,TextAnchor.MiddleLeft);
        }
        // The full cast, good team first.
        var sides=new[]{"good","bad"}.Select(side=>(side,list:people.Where(p=>BadRole(p.Text("role"))==(side=="bad")).ToArray())).Where(t=>t.list.Length>0).ToArray();
        const int across=6;
        float high=66;foreach(var t in sides)high+=44+(t.list.Length+across-1)/across*150+8;
        Panel(high,"BEHIND EVERY FACE","The Full Cast");
        if(paint){
            float at=y+62;
            foreach(var(side,list)in sides){
                bool bad=side=="bad";float h=40+(list.Length+across-1)/across*150;int ink=bad?0xff8fa3:0x8ff5c4;
                Tile(new Rect(L+12,at,W-24,h),bad?0x341c2f:0x12342f,bad?0x8a4258:0x2f7a68,14);
                var badge=Resources.Load<Texture2D>("TrainArt/verdict-"+side);if(badge)GUI.DrawTexture(new Rect(L+20,at+4,40,32),badge,ScaleMode.ScaleToFit);
                Bold(new Rect(L+66,at+5,140,28),bad?"BAD TEAM":"GOOD TEAM",14,ink,TextAnchor.MiddleLeft);
                if(state.trainWinner==side){Fill(new Rect(L+W-104,at+9,76,20),ink,10);Bold(new Rect(L+W-104,at+9,76,20),"WINNERS",10,0x0d1b22);}
                for(int i=0;i<list.Length;i++){
                    var p=list[i];float cw=(W-24-16-5*6)/across;var r=new Rect(L+20+i%across*(cw+6),at+38+i/across*150,cw,144);
                    Tile(r,0x0f1a29,state.trainWinner==side?0xcfa75c:bad?0x6a3a4e:0x35516a,12);
                    PaintRole(p.Text("role"),new Rect(r.x+3,r.y+3,cw-6,106));Fill(new Rect(r.x+5,r.y+5,36,36),bad?0xff8fa3:0x57d9a0,18);Face(r.x+23,r.y+23,33,p.Text("id"));
                    Bold(new Rect(r.x+2,r.y+108,cw-4,18),Fit(p.Text("name")+(p.Text("id")==s.Text("meId")?" · You":""),cw-8,13),13,0xffffff);
                    Words(new Rect(r.x+2,r.y+124,cw-4,15),Fit(RoleTitle(p.Text("role")),cw-8,10),10,bad?0xffb0bd:0x8ff5c4);
                }
                at+=h+12;
            }
        }
        y+=high+10;
        // Tonight's honours.
        var awards=s.Map("awards");
        Panel(168,"JOURNEY AWARDS","Tonight’s Honours");
        if(paint){
            medalArt??=Resources.Load<Texture2D>("TrainArt/medals");
            (string key,string name,string about)[] all={("eye","Sharpest Eye","Most votes on Saboteurs"),("liar","Best Liar","The Saboteur who hid best"),("guard","Guardian","Most attacks stopped")};
            for(int i=0;i<3;i++){
                var r=new Rect(L+14+i*249,y+62,245,94);Tile(r,0x12203a,0x48536b,12);
                if(medalArt)GUI.DrawTextureWithTexCoords(new Rect(r.x+8,r.y+12,62,62),medalArt,new Rect(i/3f,0,1/3f,1));
                Bold(new Rect(r.x+78,r.y+8,160,20),all[i].name,14,0xffe3a0,TextAnchor.MiddleLeft);Words(new Rect(r.x+78,r.y+26,162,16),all[i].about,10,0xb9c6d4,TextAnchor.MiddleLeft);
                var won=(awards!=null&&awards.TryGetValue(all[i].key,out var list)?list as List<object>:null)??new List<object>();
                if(won.Count==0)Words(new Rect(r.x+78,r.y+50,160,24),"Nobody this time",11,0x8d98a8,TextAnchor.MiddleLeft);
                for(int k=0;k<won.Count&&k<5;k++)Face(r.x+91+k*29,r.y+60,26,won[k] as string);
                if(won.Count==1)Bold(new Rect(r.x+110,r.y+49,130,22),Who(won[0] as string),12,0xffffff,TextAnchor.MiddleLeft);
            }
        }
        y+=178;
        y=EarnedPages(s,L,y,W,paint);y=StoryPages(s,L,y,W,paint);
        // Side quests.
        var quests=s.Map("quests")?.Where(q=>q.Value!=null&&people.Any(p=>p.Text("id")==q.Key)).OrderByDescending(q=>q.Value.Flag("done")).ToArray();
        if(quests?.Length>0){
            float h=66+(quests.Length+1)/2*50;
            Panel(h,"SIDE QUESTS",quests.Count(q=>q.Value.Flag("done"))+" Of "+quests.Length+" Completed");
            if(paint)for(int i=0;i<quests.Length;i++){
                var q=quests[i].Value;var r=new Rect(L+14+i%2*374,y+60+i/2*50,370,45);bool done=q.Flag("done");
                Tile(r,done?0x17382f:0x152238,done?0x3c8a6b:0x3a475e,10);Face(r.x+24,r.y+22,32,quests[i].Key);
                Bold(new Rect(r.x+47,r.y+4,250,18),Who(quests[i].Key)+" · "+q.Text("name"),12,0xffffff,TextAnchor.MiddleLeft);
                Words(new Rect(r.x+47,r.y+21,265,18),Short(q.Text("goal"),52),10,0xb9c6d4,TextAnchor.MiddleLeft);
                Bold(new Rect(r.xMax-62,r.y,54,45),done?"✓ +"+q.Int("wp")+" C":q.Int("n")+"/"+q.Int("target"),12,done?0x8ff5c4:0xc7d3de,TextAnchor.MiddleRight);
            }
            y+=h+10;
        }
        // Every night, as it really went.
        var log=s.List("nightLog");
        if(log?.Count>0){
            string Full(string id)=>Who(id)+" ("+RoleTitle(people.Find(q=>q.Text("id")==id).Text("role"))+")";
            var nights=log.Select(n=>{
                var lines=new List<(int icon,string text,string a,string b)>();
                string attack=n.Text("attackId");
                lines.Add((DAGGER,attack==null?"The Saboteurs chose no attack.":(n.Flag("bomb")?"A bomb was planted in the cabin of ":"The Saboteurs attacked ")+Full(attack)+".",attack,null));
                void Add(int icon,string key,string before,string after){string id=n.Text(key);if(!string.IsNullOrEmpty(id))lines.Add((icon,before+Full(id)+after,id,null));}
                Add(CROSS,"blockedId","The Blocker blocked ",".");Add(MASK,"disguiseId","The Forger disguised ",".");
                var locks=n.List("locks");
                if(locks?.Count>0)foreach(var l in locks)lines.Add((HOME,Full(l.Text("by"))+" locked their door"+(n.Text("lockId")==l.Text("by")?", which stopped the attack.":"."),l.Text("by"),null));else Add(HOME,"lockId",""," locked their door.");
                Add(SHIELD,"coverId","Brave protected ",".");Add(KIT,"healId","Medic healed ",".");Add(KIT,"poisonId","Medic poisoned ",".");
                foreach(var c in n.List("checks")??new List<object>())lines.Add((LENS,Who(c.Text("by"))+" checked "+Full(c.Text("targetId"))+".",c.Text("by"),c.Text("targetId")));
                foreach(var c in n.List("sights")??new List<object>())lines.Add((SCOPE,Who(c.Text("by"))+(c.Text("type")=="glimpse"?" glimpsed faces in the corridor.":" watched the attack."),c.Text("by"),null));
                Add(MASK,"frameId","The Framer framed ",".");Add(MASK,"gagId","The Silencer gagged ",".");Add(KIT,"sleepId","The Steward gave "," a sleeping pill.");
                string silent=n.Map("silentWalk").Text("by");if(silent!=null)lines.Add((LEAVE,"The attack was smuggled: "+Who(silent)+" walked to "+Who(n.Map("silentWalk").Text("to"))+" without a sound.",silent,null));
                foreach(var g in n.List("guards")??new List<object>())lines.Add((SHIELD,Who(g.Text("by"))+(g.Flag("stopped")?" could not guard tonight.":" guarded "+Full(g.Text("targetId"))+(n.Text("guardTook")==g.Text("by")?" and took the attack.":".")),g.Text("by"),g.Text("targetId")));
                foreach(var g in n.List("posts")??new List<object>())lines.Add((SCOPE,Who(g.Text("by"))+(g.Flag("stopped")?" could not keep watch tonight.":" watched "+Full(g.Text("targetId"))+"’s door."),g.Text("by"),g.Text("targetId")));
                foreach(var g in n.List("manifests")??new List<object>())lines.Add((TICKET,Who(g.Text("by"))+" checked "+Full(g.Text("targetId"))+"’s ticket.",g.Text("by"),g.Text("targetId")));
                string signal=n.Map("signal").Text("by");if(signal!=null)lines.Add((BOLT,Who(signal)+(n.Map("signal").Flag("stopped")?" tried to call a Signal Stop, but was stopped.":" called a Signal Stop."),signal,null));
                var gone=n.List("outs")??new List<object>();
                lines.Add(gone.Count>0?(TICKET,string.Join(" and ",gone.Select(o=>Who(o.Text("id"))))+(gone.Count>1?" were":" was")+" out by morning.",gone[0].Text("id"),gone.Count>1?gone[1].Text("id"):null):(HOME,"Everyone woke up.",null,null));
                // Who walked past whose cabin, and the words ghosts sent at dawn.
                foreach(var step in n.List("footsteps")??(n.Map("footsteps")!=null?new List<object>{n.Map("footsteps")}:new List<object>())){
                    if(!step.Has("route"))continue;
                    string walker=step.Text("kind") switch{"brave"=>" (Brave)","porter"=>" (Night Porter)","guard"=>" (Guard)","steward"=>" (Steward)",_=>""};
                    lines.Add((LEAVE,Who(step.Text("by"))+walker+" walked from cabin "+step.Int("from").ToString("00")+" to cabin "+step.Int("to").ToString("00")+(step.Text("heardBy")!=null?". "+Who(step.Text("heardBy"))+" heard the footsteps.":". Nobody heard them."),step.Text("by"),step.Text("heardBy")));
                }
                foreach(var kv in s.Map("ghostWhispers")??new J())if(kv.Value.Int("delivered",-1)==n.Int("round"))
                    lines.Add((MAIL,Who(kv.Key)+"’s ghost whispered “"+kv.Value.Text("word")+"”"+(kv.Value.Text("aboutId")!=null?" about "+Who(kv.Value.Text("aboutId")):"")+" to "+Who(kv.Value.Text("to"))+" at dawn.",kv.Key,kv.Value.Text("to")));
                return (round:n.Int("round"),lines,happening:n.Text("event"));
            }).ToArray();
            float h=66;foreach(var n in nights)h+=30+n.lines.Count*27;
            Panel(h,"WHAT REALLY HAPPENED","Night Replay");
            if(paint){
                float at=y+60;
                foreach(var(round,lines,happening)in nights){
                    Fill(new Rect(L+16,at+3,74,20),0x3a3560,10);Bold(new Rect(L+16,at+3,74,20),"Night "+round,11,0xcfc8ff);
                    if(happening!=null)Bold(new Rect(L+98,at+3,300,20),EventTitle(happening),12,0xf0c878,TextAnchor.MiddleLeft);at+=28;
                    foreach(var line in lines){
                        Icon(new Rect(L+20,at+1,22,22),line.icon);Words(new Rect(L+50,at,600,24),line.text,12,0xe2e8f0,TextAnchor.MiddleLeft);
                        if(line.a!=null)Face(L+W-54,at+12,23,line.a);if(line.b!=null)Face(L+W-28,at+12,23,line.b);at+=27;
                    }
                    at+=2;
                }
            }
            y+=h+10;
        }
        y=GhostPages(s,L,y,W,paint);y=SaidPages(s,L,y,W,paint);y=LogPages(s,L,y,W,paint);
        if(paint)Choice(new Rect(L,y,W,42),"Leave","Leave the room",0x172a3b,Cream,14);
        return y+48;
    }
}
#endif
