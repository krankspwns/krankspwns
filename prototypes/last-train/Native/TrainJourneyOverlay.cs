#if UNITY_5_3_OR_NEWER
using System.Linq;
using UnityEngine;
using System.Collections.Generic;
public sealed partial class PartyTable {
    string ballotPick,settledFor;
    // "Attacker · Ari   /   Jun → 08": who leads, what the team chose, and where they are walking now.
    string TeamLine(Dictionary<string,object> s){
        var me=s.Map("me");
        if(me.Text("group")!="saboteur"){
            string hurt=me.Text("patientId"),status=state.journal.Status(0);
            return hurt==null?status:"Attacked · "+s.List("players")?.Find(q=>q.Text("id")==hurt).Text("name")+(string.IsNullOrEmpty(status)?"":"   /   "+status);
        }
        var people=s.List("players");
        string Name(string id)=>people?.Find(q=>q.Text("id")==id).Text("name");
        var lines=new List<string>();
        var choices=me.List("teamChoices");var hall=s.Map("corridor");
        if(hall.Text("lead")!=null&&choices?.Count>1)lines.Add("Attacker · "+Name(hall.Text("lead")));
        if(s.Map("event").Text("key")=="full-moon")lines.Add("Full moon · first 15s only");
        if(choices!=null)foreach(var v in choices){
            var target=people?.Find(q=>q.Text("id")==v.Text("attackId"));
            if(target!=null&&v.Text("attackId")!=null)lines.Add(Name(v.Text("id"))+" → "+target.Int("seat").ToString("00"));
        }
        var team=hall.List("team");
        if(team!=null)foreach(var a in team)lines.Add(Name(a.Text("id"))+" → "+a.Int("seat").ToString("00"));
        return lines.Count>0?string.Join("   /   ",lines):state.journal.Status(0);
    }
    // Keep secondary actions and special role panels in the full controls view.
    string endKey;
    bool JourneyOverlay(){
        string p=state.trainPhase;
        var link=RoomWeb.Current;var s=link?.state;
        if(!state.localRoom||state.phase!=p&&!(p=="night"&&state.phase=="Listen at door")||s==null||s.Text("phase")!=p||s.Flag("paused")||
           state.platformOrder?.Length!=state.names?.Length||(state.activity!=null&&!(state.activity is TrainPatrol))||state.names==null||state.names.Length==0||trainWorldFailed)return false;
        string title=p switch{
            "gathering"=>"To the observation lounge","morning"=>"Walk to choose discussion time",
            "discussion"=>"Observation lounge","voting"=>s.Int("voteAttempt")==2?"Runoff vote":"Who leaves the train?",
            "revoteInfo"=>"Tied vote","voteResult"=>"Ballot results","finished"=>"The Full Cast",
            "settling"=>"Close your eyes.","night"=>"Night "+s.Int("round")+" / "+(state.activity is TrainPatrol?"Corridor":FindChoice("Skip attack")>=0?"Attack":state.options.Any(o=>o.StartsWith("Poison ")||o.StartsWith("Heal "))?"Medic":"Your cabin"),_=>null};
        if(title==null)return false;
        trainLegacyFrame=Time.frameCount;
        bool end=p=="finished",night=p=="night",cabin=p=="settling";
        // Your role opens by itself as you settle in, as on the web. Hide Role puts it away.
        if(cabin&&!waiting&&!string.IsNullOrEmpty(state.secret)&&settledFor!=s.Text("code")+s.Int("match")+"/"+s.Int("round")){
            settledFor=s.Text("code")+s.Int("match")+"/"+s.Int("round");privateScroll=Vector2.zero;privateOpen=true;BookPage(0);
        }
        // Once the flight is over the web turns to the votes.
        long spent=s.Long("duration")*1000-(s.Long("remainingMs")-link.ServerNow()+s.Long("now"));
        if(p=="voteResult"&&spent>=Mathf.Min(11,s.Int("duration")-4)*1000&&VotePage(s,(int)System.Math.Max(0,(s.Long("duration")*1000-spent+999)/1000)))return true;
        // Each screen shows the room at the web version's own shape.
        bool plain=p=="gathering"||p=="revoteInfo"||p=="voteResult";
        Rect area=end?new Rect(10,0,774,283):cabin?new Rect(16,74,406,208):night?new Rect(0,0,844,390):
            plain?new Rect(10,39,824,p=="gathering"?313:341):new Rect(10,54,824,p=="voting"?326:p=="morning"?299:283);
        // A taller window gives its spare height to the room.
        float tallBy=cabin?0:Spill;var seen=area;
        if(end)area.height+=2*tallBy;else area=new Rect(area.x,area.y-tallBy,area.width,area.height+2*tallBy);
        if(!end&&!cabin){area.xMin-=Wing;area.xMax+=Wing;}
        var live=TrainLive(area);
        if(!live)return false;
        wholePage=Spill>0||Wing>0;Fill(FullView,0x0b1420);
        if(!end&&!cabin&&!night)Stamp(FullView,p is "voting" or "revoteInfo" or "voteResult"?"floor-vote":"floor-day");
        if(end){
            Edge(-1);
            var page=new Rect(0,0,784,390+2*tallBy);
            if(endKey!=LegacyKey){endKey=LegacyKey;endScroll=Vector2.zero;}
            endScroll=Dragged(page,endScroll,EndingPages(s,293+2*tallBy,false)+4);
            GUI.BeginGroup(page);GUI.BeginGroup(new Rect(0,-endScroll.y,784,4000));
            EndingPages(s,293+2*tallBy,true);
        }
        if(night)GUI.DrawTexture(area,live,ScaleMode.StretchToFill);else GUI.DrawTexture(area,live,ScaleMode.StretchToFill,true,0,Color.white,0,end?18:cabin?18:11);
        int sec=(int)System.Math.Max(0,(s.Long("remainingMs")-link.ServerNow()+s.Long("now")+999)/1000);
        string time=(sec/60)+":"+(sec%60).ToString("00");
        void Tools(Rect r,string text){if(WebButton(r,text,0x162b3e,Cream,14))openTools=LegacyKey;}
        void Secret(int page){if(string.IsNullOrEmpty(state.secret))return;privateScroll=Vector2.zero;privateOpen=true;BookPage(page);}
        int mail=System.Array.FindIndex(state.options,o=>o.StartsWith("Letters"));
        if(!cabin)Edge(-1);
        if(!night&&!plain){
            if(!end&&!string.IsNullOrEmpty(state.secret)&&RoundButton(new Rect(741,9,40,40),BOOK))Secret(1);
            var x=new Rect(789,9,40,40);
            if(!end&&RailMenu(x))ShowSheet(MenuSheet);
            if(!end&&!cabin){SideIcons(57,false);EventChip(652,15);}
        }else if(plain){if(RailMenu(new Rect(800,3,34,34)))ShowSheet(MenuSheet);EventChip(736,5);SideIcons(50);}
        if(end){
            bool bad=state.trainWinner=="bad";
            var verdict=Resources.Load<Texture2D>("TrainArt/verdict-"+(bad?"bad":"good"));
            if(verdict&&state.trainWinner is "bad" or "good")GUI.DrawTexture(new Rect(20,8,58,52),verdict,ScaleMode.ScaleToFit);else Icon(new Rect(20,6,58,58),bad?MASK:SHIELD);
            Bold(new Rect(86,6,420,36),bad?"The Saboteurs win!":state.trainWinner=="good"?"The good team wins!":"Journey complete",27,bad?0xff9aa8:state.trainWinner=="good"?0x8ff5c4:0xffe3a0,TextAnchor.MiddleLeft,true);
            Bold(new Rect(86,41,420,24),s.Text("winReason")??"",14,0xffffff,TextAnchor.MiddleLeft,true);
            int won=state.trainWinners?.Count(w=>w)??0,step=0;
            for(int i=0;i<state.names.Length;i++)if(StandingAt(i,out var feet,out float tall)&&feet.x<560){
                bool winner=state.trainWinners!=null&&i<state.trainWinners.Length&&state.trainWinners[i];
                string role=s.List("players")?.Find(q=>state.trainIds!=null&&i<state.trainIds.Length&&q.Text("id")==state.trainIds[i]).Text("role");
                string who=i==0?"You":state.names[i].Replace(" OUT",""),what=role==null?"":role is "careful" or "brave"?char.ToUpper(role[0])+role.Substring(1)+" Passenger":role=="porter"?"Night Porter":char.ToUpper(role[0])+role.Substring(1);
                float w=Mathf.Min(118,Mathf.Max(BoldWidth(who,12),BoldWidth(what,10))+18);
                // A crowded roof hangs every other plate one line lower.
                float y=feet.y+5;
                if(winner&&won>5){
                    step=0;
                    for(int k=0;k<state.names.Length;k++)if(k!=i&&state.trainWinners[k]&&StandingAt(k,out var other,out _)&&other.x<feet.x)step++;
                    if(step%2==0)y+=34;
                }
                var r=new Rect(Mathf.Clamp(feet.x-w/2,12,566-w),y,w,30);
                Fill(new Rect(r.x-1,r.y-1,r.width+2,r.height+2),i==0?0xf4c976:0x44607a,8,i==0?1:.7f);Fill(r,0x0b1526,7,.94f);
                Bold(new Rect(r.x+4,r.y+1,r.width-8,16),who,12);Bold(new Rect(r.x+4,r.y+15,r.width-8,13),what,10,0xdfe5ee);
            }
            GUI.BeginGroup(new Rect(0,2*tallBy,784,400));
            bool runs=FindChoice("Start")>=0||FindChoice("Add bot")>=0||link.IsHost;
            if(runs)Tile(new Rect(570,4,203,265),0x0c1423,0x775735);
            else{ // a guest waits for the host
                Tile(new Rect(570,118,203,151),0x0c1423,0x775735,12,.86f);
                Dashed(new Rect(581,147,181,65),9);
                Words(new Rect(585,158,173,22),"The host can start",13,0xd5dbe6);Words(new Rect(585,179,173,22),"another journey.",13,0xd5dbe6);
            }
            Choice(new Rect(581,13,180,43),"Start","         Another Journey",Navy,Cream,15);
            if(FindChoice("Start")>=0)Icon(new Rect(587,18,32,32),18);
            Choice(new Rect(581,61,180,40),"Add bot","Add a bot");
            if(FindChoice("Add bot")>=0)GUI.DrawTexture(new Rect(592,67,28,28),Art("People/robot"),ScaleMode.ScaleToFit);
            Choice(new Rect(581,106,180,40),"Remove bot","− Remove a bot");
            if(link.IsHost){
                float ry=FindChoice("Remove bot")>=0?151:108;
                if(RoleTile(new Rect(581,ry,88,221-ry),2,"Choose"))OpenRoles();
                if(RoleTile(new Rect(673,ry,88,221-ry),27,"Shuffle")&&!waiting&&FindChoice("Shuffle roles")>=0){Send(FindChoice("Shuffle roles"));GUI.EndGroup();GUI.EndGroup();GUI.EndGroup();return true;}
            }
            if(FindChoice("Journey summary")>=0&&WebButton(new Rect(581,226,180,37),"Final Vote",0x162b3e,Cream,14)){GUI.EndGroup();GUI.EndGroup();GUI.EndGroup();ShowSheet(LogSheet);menuFor=LogSheet;menuScroll=new Vector2(0,99999);return true;}
            if(FindChoice("Journey summary")>=0)Icon(new Rect(590,230,29,29),BALLOT);
            GUI.EndGroup();
            GUI.EndGroup();GUI.EndGroup();
            if(endScroll.y<4&&!reduce)Bold(new Rect(330,366+2*tallBy+3*Mathf.Sin(Time.unscaledTime*3),130,20),"▾  The Full Cast",11,0xffe3a0,TextAnchor.MiddleCenter,true);
            if(RailMenu(new Rect(789,9,40,40)))ShowSheet(MenuSheet);
            SideIcons(57);
            return true;
        }
        if(night||cabin){
            if(cabin){
                Tile(new Rect(12,10,713,48),0x14263b);
                Words(new Rect(32,14,240,40),s.Text("code"),19,Cream,TextAnchor.MiddleLeft);
                EventChip(506,20);
                if(WebButton(new Rect(517,15,97,38),"Players"))ShowSheet("Players");
                Choice(new Rect(621,15,86,38),"Pause");
                Tile(new Rect(18,77,277,75),0x101725,0x765528,10,.78f);
                Words(new Rect(27,80,247,38),title,23,Cream,TextAnchor.MiddleLeft,true);
                Words(new Rect(27,116,270,28),"Your secret role is on the ticket below.",12,Ice,TextAnchor.MiddleLeft);
                if(WebButton(new Rect(8,334,828,52),"Show Role",0x162538,Cream,16)&&!waiting&&!string.IsNullOrEmpty(state.secret)){privateScroll=Vector2.zero;BookPage(0);privateOpen=true;}
            }else{
                var patrol=state.activity as TrainPatrol;
                float y=10;
                if(mail>=0&&RoundButton(new Rect(16,y,42,42),MAIL)){Send(mail);return true;}
                if(mail>=0&&state.options[mail]!="Letters")Fill(new Rect(48,y,11,11),0xff875d,5.5f);
                if(WholeButton(new Rect(63,y,42,42),1))ShowSheet(MapSheet);
                if(!string.IsNullOrEmpty(state.secret)){
                    if(RoundButton(new Rect(110,y,42,42),ROLE))Secret(0);
                    if(RoundButton(new Rect(742,y,42,42),BOOK))Secret(1);
                }
                int chat=FindChoice("Team chat");
                if(chat>=0&&WholeButton(new Rect(157,y,42,42),0)){Send(chat);return true;}
                Tile(new Rect(789,y+1,46,40),0x0d1c2b,0x4d6273,13,.86f);
                Bold(new Rect(789,y+1,46,40),sec+"s",15,sec<=5?0xff9182:0xffffff);
                string team=language.index==0?TeamLine(s):state.journal.Status(language.index);
                float under=92;
                if(!string.IsNullOrEmpty(team)){
                    // Long notes take a second line rather than losing their end.
                    team=Short(team.Split('\n')[0],110);string more=null;
                    if(BoldWidth(team,12)>300){
                        int cut=team.LastIndexOf("   /   ",Mathf.Min(team.Length-1,46));
                        if(cut>0){more=team.Substring(cut+7);team=team.Substring(0,cut);}
                    }
                    float w=Mathf.Min(320,Mathf.Max(BoldWidth(team,12),BoldWidth(more,12))+22),h=more==null?26:42;
                    Fill(new Rect(16,60,w,h),0x081423,10,.86f);Bold(new Rect(20,60,w-8,26),team,12,0xffe3a8);
                    if(more!=null){Bold(new Rect(20,77,w-8,22),more,12,0xffe3a8);under=108;}
                }
                // The menu and tonight's event stay in reach all night.
                if(RailMenu(new Rect(697,12,38,38))){ShowSheet(MenuSheet);return true;}
                EventChip(690,16);Watcher(s,300);
                if(s.Map("me").Flag("observer"))Bold(new Rect(122,256,600,36),"The train is dark. Everyone is in their cabin.",19,0xffffff,TextAnchor.MiddleCenter,true);
                Choice(new Rect(16,under,90,30),"Skip attack",null,0x162b3e,Cream,12);
                Choice(new Rect(111,under,82,30),"Smuggle",null,0x162b3e,Cream,12);
                string line=(s.List("players")?.Find(q=>q.Text("id")==s.Text("meId")).Int("seat")??1).ToString("00")+" · "+state.names[0].Replace(" OUT",""),hint="";
                if(patrol!=null&&state.trainCallAt>0){
                    // A cabin visit that the rules have already settled.
                    Tile(new Rect(352,11,140,38),0x0d1c2b,0x715c38,13,.92f);
                    Bold(new Rect(352,11,140,38),"Night "+s.Int("round")+" / "+(state.trainRaid?"Attack":"Visit"),15,0xffffff);
                    line=(patrol.door+1).ToString("00")+" · "+s.List("players")?.Find(q=>q.Int("seat")==patrol.door+1).Text("name");
                    hint="Acting…";
                    float t=(System.DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()-state.trainCallAt)*.001f;
                    if(state.trainRaid&&!reduce&&t>.45f&&t<1.2f)Strike(new Vector2(560,190),(t-.45f)/.75f);
                }else if(patrol!=null){
                    var hall=s.Map("corridor");
                    LoopMap(new Rect(385,20,92,36),patrol.size,patrol.door);
                    long left=System.Math.Max(0,hall.Long("remaining")-(link.ServerNow()-s.Long("now")));
                    string outside="Outside "+(left+999)/1000+"s"+(patrol.hidden?" · Hidden":"")+(patrol.Danger?"  •  Movement nearby":"");
                    float w=BoldWidth(outside,13)+22;
                    Fill(new Rect(431-w/2,65,w,25),patrol.Danger?0x7c2338:0x081423,10,.86f);Bold(new Rect(431-w/2,65,w,25),outside,13);
                    int door=patrol.door+1;
                    var target=s.List("players")?.Find(q=>q.Int("seat")==door);
                    line=door.ToString("00")+" · "+target.Text("name");
                    Edge(1);
                    if(!SignalChoice("Hide",45,237,58,MASK,"Hide",false))SignalChoice("Show",45,237,58,25,"Reveal",false);
                    string act=state.options.FirstOrDefault(a=>a.StartsWith("enter ")||a.StartsWith("mark ")||a.StartsWith("bomb ")||a.StartsWith("dust "));
                    string mode=s.Text("nightRole");
                    bool raid=mode=="saboteur";
                    if(act!=null){
                        string op=act.Split(' ')[0];
                        int icon=op=="bomb"?BOMB:op=="dust"?BRUSH:raid?DAGGER:mode=="inspector"||mode=="conductor"?LENS:mode=="medic"||mode=="steward"?KIT:mode=="porter"?SCOPE:SHIELD;
                        string verb=raid?"Attack":mode=="inspector"?"Check":mode=="guard"?"Guard":mode=="brave"?"Cover":mode=="porter"?"Watch":mode=="medic"||mode=="steward"?"Treat":"Use Skill";
                        SignalChoice(act,738,184,76,icon,op=="bomb"?"Plant Bomb":op=="dust"?"Dust For Traces":op=="mark"?"Mark Target":"Enter & "+verb);
                        hint=op=="bomb"?"Empty · plant to lock vote":op=="dust"?"Empty · dust uses your check":op=="mark"?"Your team sees this mark":"Occupied cabin uses your skill";
                    }else if(patrol.inside)hint=patrol.empty?"The cabin is empty":"Inside the cabin";
                    SignalChoice("Exit cabin",act==null?738:645,act==null?184:206,act==null?76:54,LEAVE,"Leave");
                    // Your own door: the way home.
                    bool own=target!=null&&target.Text("id")==s.Text("meId");
                    SignalChoice("Return",own&&act==null&&!patrol.inside?738:800,own&&act==null&&!patrol.inside?184:300,own&&act==null&&!patrol.inside?76:46,HOME,"Return");
                    if(!patrol.inside)NightStick(new Vector2(78,345),34,nightPush);
                }else{
                    Tile(new Rect(352,11,140,38),0x0d1c2b,0x715c38,13,.92f);
                    Bold(new Rect(352,11,140,38),title,15,0xffffff);
                    Edge(1);
                    if(SignalChoice("Enter hall",764,184,76,LEAVE,"Leave"))return true;
                    hint=FindChoice("Enter hall")>=0?"Leave to visit another cabin":"Look around while you wait";
                    if(FindChoice("Enter hall")<0)line="Cabin "+line.Split(' ')[0];
                    hint=CabinControls()??hint;
                }
                Edge(1);
                if(patrol!=null&&!patrol.inside&&state.platformOrder[0]==patrol.door+1)hint="Your cabin";
                Bold(new Rect(222,336,400,24),line,18,0xffffff,TextAnchor.MiddleCenter,true);
                Bold(new Rect(222,360,400,18),hint,12,0xfff0d2,TextAnchor.MiddleCenter,true);
            }
            Edge(0);
            if(state.phase!=p){DrawListen(s);return true;}
            if(!(state.activity is TrainPatrol)&&state.trainCallAt<=0&&NightExtras())return true;
            if(InCabin)CabinLook();
            return true;
        }
        Bold(plain?new Rect(16,4,585,31):new Rect(16,7,585,41),title,plain?16:18,0xfff0c4,TextAnchor.MiddleLeft);
        Bold(plain?new Rect(738,4,54,31):new Rect(660,7,73,41),time,19,sec<=5?0xff9182:0xffe2a0,TextAnchor.MiddleRight);
        string Who(int i)=>state.names[i].Replace(" OUT","");
        Watcher(s,plain?42:58);
        Edge(1);
        if(p is "morning" or "voting" or "revoteInfo")BetSpot(s,16,p=="revoteInfo"?334:p=="voting"?326:296);
        Edge(0);
        if(p=="morning"&&!s.Flag("openFloor")){ThinkStage(s);}
        else if(p=="morning"){
            int[] tints={0xffbe54,0x57f1d0,0x63b6ff,0xe68ffd};
            var spots=state.trainSpots;
            var zones=s.Map("timeZones");
            var counts=new int[4];var votes=new System.Collections.Generic.List<int>();
            for(int i=0;i<state.names.Length;i++){
                if(state.names[i].EndsWith(" OUT")||state.trainIds==null||i>=state.trainIds.Length)continue;
                int zone=i==0&&floorHere!=null?Quarter(floorHere.Value):zones.Int(state.trainIds[i]);
                if(zone<2)continue;
                counts[zone-2]++;
                if(s.List("players")?.Find(q=>q.Text("id")==state.trainIds[i]).Flag("bot")!=true)votes.Add(zone);
            }
            Rect[] signs={new(114,127,85,40),new(645,127,85,40),new(57,212,86,40),new(701,212,85,40)};
            for(int i=0;i<4;i++){
                bool mine=state.trainMinutes==i+2;
                var q=signs[i];q.y=area.y+(q.center.y-seen.y)/seen.height*area.height-q.height/2;
                Tile(q,mine?0x33405a:0x0b1626,mine?0xffdf9c:0x31425a,11,.95f);
                Fill(new Rect(q.x+10,q.center.y-3.5f,7,7),tints[i],3.5f);
                Bold(new Rect(q.x+19,q.y,q.width-24,q.height),(i+2)+" min"+(counts[i]>0?" · "+counts[i]:""),16,0xffffff);
                // The signs walk you to that quarter.
                if(Press(q)&&floorHere!=null)WalkTo(new Vector2((i%2==1?.77f:.23f),(i>1?.76f:.24f)));
            }
            for(int i=state.names.Length-1;i>=0;i--)if(!state.names[i].EndsWith(" OUT")&&StandingAt(i,out var feet,out _))
                NameTag(new Vector2(feet.x,feet.y+2),i==0?"You":Who(i),11,false,i==0,1,62);
            if(floorHere!=null){Edge(1);Compass(new Rect(21,257,84,84));Edge(0);TapFloor(true);}
            Edge(1);
            var last=s.List("history")?.LastOrDefault();
            var lost=last.List("outs")?.Select(q=>s.List("players")?.Find(t=>t.Text("id")==q.Text("id")).Text("name")).Where(a=>a!=null).ToArray();
            string news=lost?.Length>0?string.Join(" · ",lost.Select(a=>a+" is out")):"Everyone is still aboard.";
            int talk=votes.Count>0?Mathf.RoundToInt(2f*votes.Sum()/votes.Count)*30:120;
            string count=votes.Count>0?"Talk time "+talk/60+":"+(talk%60).ToString("00"):"Walk into a corner";
            float a=BoldWidth(count,14),b=BoldWidth(news,13),at=422-(a+b+12)/2;
            Bold(new Rect(at,356,a+4,28),count,14,0xffe3a0,TextAnchor.MiddleLeft);
            Bold(new Rect(at+a+12,356,b+4,28),news,13,0xd5dde8,TextAnchor.MiddleLeft);
        }else if(p=="voting"||p=="revoteInfo"){
            bool open=p=="voting"&&FindChoice("Skip")>=0;
            var totals=s.Map("totals");
            string voted=s.Map("me").Has("vote")?s.Map("me").Map("vote").Text("targetId"):null;
            if(!open&&p=="voting")state.trainPick=voted!=null&&state.trainIds!=null?System.Array.IndexOf(state.trainIds,voted):-1;
            else if(ballotPick!=null)state.trainPick=System.Array.IndexOf(state.names,ballotPick);
            if(p!="voting")ballotPick=null;
            for(int i=0;i<state.names.Length;i++){
                if(state.names[i].EndsWith(" OUT")||!StandingAt(i,out var feet,out float tall))continue;
                bool barred=state.trainBarred!=null&&i<state.trainBarred.Length&&state.trainBarred[i];
                var tag=NameTag(new Vector2(feet.x,feet.y+6),state.names[i],13,i==0,open&&state.trainPick==i||voted!=null&&state.trainPick==i,barred?.5f:1,state.names.Length>8?72:110);
                if(p=="revoteInfo"&&state.trainIds!=null&&totals.Int(state.trainIds[i])>0){
                    Edge(0);var mark=new Rect(feet.x-15,Mathf.Max(area.y+6,feet.y-tall-32),30,25);
                    Fill(mark,0xffdb88,12);Bold(mark,totals.Int(state.trainIds[i]).ToString(),16,0x191321);
                }
                if(open&&!barred&&FindChoice(state.names[i])>=0&&Press(new Rect(tag.center.x-tall*.36f,feet.y-tall,tall*.72f,tall+34)))ballotPick=state.names[i];
            }
            Edge(1);
            if(p=="revoteInfo"){
                Fill(new Rect(280,331,284,35),0x140f1a,17,.86f);
                Bold(new Rect(280,331,284,35),s.Flag("signalStop")?"Signal Stop: nobody leaves on this tie":"Only tied players enter the runoff",15,0xfff0c4);
            }else if(open){
                int pick=ballotPick==null?-1:FindChoice(ballotPick),twice=ballotPick==null?-1:FindChoice("Double "+ballotPick);
                if(Choice(new Rect(twice>=0?165:220,324,58,44),"Skip",null,0x101c2c,0xffffff,14))ballotPick=null;
                if(WebButton(new Rect(twice>=0?231:286,324,twice>=0?280:339,44),pick>=0?"Vote Out "+ballotPick:"Select a player or skip",pick>=0?0xffda86:0x101c2c,pick>=0?0x211709:0xfff0c4,15)&&pick>=0&&!waiting){Send(pick);ballotPick=null;}
                if(twice>=0&&WebButton(new Rect(519,324,160,44),"Use Double Vote",0x5b2a4f,0xfff0c4,14)&&!waiting){Send(twice);ballotPick=null;}
            }else{
                Fill(new Rect(302,331,240,35),0x140f1a,17,.86f);
                Bold(new Rect(302,331,240,35),s.Map("me").Flag("alive")?"Your vote is sealed":"The train is voting",15,0xfff0c4);
            }
        }else if(p=="discussion"){
            long now=link.ServerNow();
            var messages=s.List("messages")??s.List("speeches");
            string pinned=s.Map("me").Text("suspect");
            if(floorHere!=null&&StandingAt(0,out var spot,out float high))FloorRing(spot,high*.42f);
            for(int i=state.names.Length-1;i>=0;i--){
                if(state.names[i].EndsWith(" OUT")||!StandingAt(i,out var feet,out float tall)||state.trainIds==null)continue;
                string id=state.trainIds[i];
                int flags=s.List("players")?.Find(q=>q.Text("id")==id).Int("pins")??0;
                var tag=NameTag(new Vector2(feet.x,feet.y+2),(i==0?"You":Who(i))+(flags>0?"  ·  "+flags:""),12,i==0,false,1,96,id==pinned);
                // Tap a traveller to pin your suspicion on them, and again to take it back.
                if(i>0&&Press(new Rect(feet.x-tall*.3f,feet.y-tall,tall*.6f,tall+20)))
                    link.Act("suspect",new System.Collections.Generic.Dictionary<string,object>{["targetId"]=id==pinned?null:id});
            }
            if(messages!=null)for(int i=0;i<state.names.Length;i++){
                if(state.trainIds==null||i>=state.trainIds.Length||!StandingAt(i,out var feet,out float tall))continue;
                var said=messages.FindLast(q=>q.Text("id")==state.trainIds[i]);
                if(!s.Flag("openFloor")&&said!=null&&said!=messages[messages.Count-1]&&state.trainIds[i]!=s.Text("speakerId"))continue;
                if(said!=null&&(!said.Has("at")||now-said.Long("at")<6500)&&!string.IsNullOrEmpty(said.Text("text")))Speech(new Vector2(feet.x,feet.y-tall-5),said.Text("text"),who:i==0?"You":Who(i));
            }
            Edge(1);
            BetSpot(s,16,296);
            if(!s.Flag("openFloor")){SpeechBar(s,10);return true;}
            if(WholeButton(new Rect(10,343,38,38),0)){phrase=null;ShowSheet(ChatSheet);}
            float pins=56;
#if PARTY_VOICE
            if(VoicePill(new Rect(56,343,voiceOpen?172:130,38)))pins=voiceOpen?234:192;
#endif
            Bold(new Rect(pins,343,664-pins,38),floorHere!=null?"Drag to walk · Tap a player to pin":"Watching the lounge",13,0xe7d9b4);
            if(FindChoice("End discussion")>=0){
                Choice(new Rect(670,343,164,38),"End discussion","       End discussion",0x6b2b38,0xffffff,14);
                Icon(new Rect(675,346,32,32),BALLOT);
            }
            if(floorHere!=null){
                Compass(new Rect(21,242,84,84));
                bool ready=Time.unscaledTime>=punchReady;
                if(RoundButton(new Rect(767,262,59,59),FIST,true,ready)||Event.current.type==EventType.KeyDown&&Event.current.keyCode==KeyCode.Space)Punch();
                Fill(new Rect(774,312,45,16),0x37152b,8);Bold(new Rect(774,312,45,16),"Punch",11,0xffe6aa);
                Edge(0);TapFloor(false);
            }
        }else{
            Edge(1);
            string note="Cabin doors open";
            if(p=="voteResult"){
                var last=s.List("history")?.LastOrDefault();
                var removed=last.List("outs")?.Select(q=>s.List("players")?.Find(t=>t.Text("id")==q.Text("id")).Text("name")).Where(a=>a!=null).ToArray();
                string side=state.trainExit?.alignment;
                note=removed?.Length>0?side!=null?removed[0]+"  ·  "+(side=="Good"?"GOOD":"BAD"):string.Join(", ",removed)+(removed.Length==1?" leaves":" leave")+" the train":"No one leaves the train";
                int size=side!=null?22:16;
                float w=BoldWidth(note,size)+34;
                if(side!=null)Fill(new Rect(421-w/2,335,w+2,38),side=="Good"?0x57d9a0:0xff7288,10);
                Fill(new Rect(422-w/2,336,w,36),0x140f1a,side!=null?9:14,side!=null?1:.86f);
                Bold(new Rect(422-w/2,336,w,36),note,size,side=="Good"?0x8ff5c4:side!=null?0xff9aa8:0xfff0c4);
            }else Bold(new Rect(14,354,816,30),note,15,0xfff0c4);
        }
        return true;
    }
}
#endif
