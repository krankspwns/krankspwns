using System;
using System.Linq;
using static MuseumWorld;

partial class MuseumTasks {
    public string[] WireSolution()=>target.SelectMany(i=>new[]{"Left "+Colors[i],"Right "+Colors[i]}).ToArray();
}
partial class MuseumMatch {
    static void CheckCooldowns(){
        long t=100000;
        var m=new MuseumMatch("cat",()=>t,new Random(77));
        m.me.role="thief";
        foreach(var p in m.players.Skip(1))p.role="staff";
        m.phase="live";m.Meeting(m.me,null);m.Vote();
        foreach(var p in m.players)m.sealedVotes[p.id]=Skip;
        m.PollBallots();
        t+=8000;
        var view=m.Step(-2);
        var f=(MuseumFloor)view.activity;
        Require(f.attackWait==15&&f.coolingTarget==m.players[1].name,"Meeting return grace");
        Require(new MuseumText(2).Cooldown("Knock out Gallery",15)=="擊倒 Gallery · 15 秒","Literal cooldown guest");
        foreach(var p in m.players)p.think=long.MaxValue;
        m.attack=t+16000;
        t+=15999;
        view=m.Step(-2);
        Require(((MuseumFloor)view.activity).attackWait==1&&!view.options.Any(x=>x.StartsWith("Knock out ")),"Team delay");
        t++;
        view=m.Step(-2);
        Require(((MuseumFloor)view.activity).attackWait==0&&view.options.Contains("Knock out "+m.players[1].name),"Attack expiry");
        MuseumFloor Read()=>(MuseumFloor)m.Step(-2).activity;
        m.me.attack=t+30000;
        m.me.bag=new Job(Crates[1],Crates[5]);
        Require(Read().coolingTarget==null,"Carrying hides target");
        m.me.bag=null;
        m.me.cameraReady=t+33000;
        Require(Read().cameraWait==0,"Remote camera");
        m.me.pos=Controls[1].at;
        m.me.camera=t+25000;
        Require(Read().cameraWait==0,"Active camera");
        t+=25000;
        Require(Read().cameraWait==8&&!m.labels.Contains("CCTV"),"Camera recharge");
        t+=8000;
        Require(Read().cameraWait==0&&m.labels.Contains("CCTV"),"Camera expiry");
    }
    static void InteractionChecks(){
        CheckCooldowns();
        long t=0;
        var m=new MuseumMatch("cat",()=>t,new Random(71));
        var v=m.Step(-1);
        void Click(string text){
            int i=Array.IndexOf(v.options,text);
            Require(i>=0,"Missing "+text+" in "+v.phase+" / "+string.Join(",",v.options));
            v=m.Step(i);
        }
        Click("Practice tasks");Click("Wires");Click("Choose task");
        Require(m.phase=="briefing"&&!m.practice,"Practice return");
        Click("Disable medic");Require(!m.players.Any(q=>q.role=="medic"),"Medic disabled");
        Click("Enable medic");Require(m.players.Count(q=>q.role=="medic")==1,"Medic enabled");
        Require(m.discussionSeconds==60,"Default discussion length");
        Click("45s discussion");Click("Enter museum");
        var hero=m.me;
        hero.role="medic";
        foreach(var q in m.players.Skip(1)){q.think=100000;q.role=q.id==1?"thief":"staff";q.attack=100000;}
        hero.pos=new Point(240,240);
        var plan=(MuseumFloor)v.activity;
        plan.target=new Point(300,240);v=m.Step(-2);
        Require(hero.path.Last().x==300,"Exact floor destination");
        plan=(MuseumFloor)v.activity;plan.dx=plan.dy=1;
        t+=100;v=m.Step(-2);
        Require(hero.path==null&&Math.Abs(hero.pos.Distance(new Point(240,240))-10.5)<.001,"Diagonal speed and route cancel");
        var stopped=hero.pos;t+=100;v=m.Step(-2);Require(hero.pos.Distance(stopped)==0,"Key release");
        hero.pos=new Point(175,190);((MuseumFloor)v.activity).dx=1;t+=100;v=m.Step(-2);
        Require(hero.pos.x==175,"Walk through obstacle");
        hero.pos=new Point(515,260);m.world.closed=Doors[0];m.sabotageEnd=t+200;
        ((MuseumFloor)v.activity).dx=1;t+=100;v=m.Step(-2);Require(hero.pos.x==515,"Closed door");
        m.ClearSabotage();
        hero.jobs[0]=new Job(Stations[2]);
        hero.pos=Stations[2].at;
        v=m.Step(-2);
        Require(((MuseumFloor)v.activity).use==Array.IndexOf(v.options,"Fix Alarm / Vault"),"Nearby job shortcut");
        Click("Fix Alarm / Vault");
        foreach(var c in m.puzzle.WireSolution())Click(c);
        t+=6000;v=m.Step(-2);Click("Finish");
        Require(hero.jobs[0].done&&m.Done==1&&m.publicDone==0,"Task or progress disclosure");
        hero.pos=Crates[0].at;v=m.Step(-2);Click("Move exhibit / Lobby");
        hero.pos=Crates[2].at;v=m.Step(-2);Click("Deliver");
        Require(m.Done==2&&hero.bag==null,"Delivery");
        foreach(var p in m.players)p.pos=p.id<3?hero.pos:hero.pos.Offset(70,0);
        var thief=m.players[1];var victim=m.players[2];
        m.Knock(thief,victim);v=m.Step(-2);Click("Revive Lex");
        Require(victim.alive&&hero.rescued&&m.bodies.Count==0,"Rescue");
        m.Knock(thief,victim);v=m.Step(-2);
        Require(!v.options.Contains("Revive Lex"),"Repeat rescue");
        Click("Report Lex");Require(m.publicDone==2,"Meeting count");
        Require(m.deadline==t+45000&&v.draft==""&&v.countCodePoints,"Discussion settings");
        var roster=(MuseumDiscussion)v.activity;
        Require(roster.call.victim=="Lex"&&roster.call.done==2&&roster.seconds==45,"Meeting report snapshot");
        Require(!roster.ghosts&&!roster.present[2]&&roster.looks.SequenceEqual(m.players.Select(p=>p.look)),"Meeting roster");
        Require(!v.options.Contains("Suspect Lex")&&roster.lines.Length==4,"Discussion eligibility");
        v.draft="  Cafe\u0301\u202eLobby  ";v=m.Step(-2);
        Click("Send message");Require(v.detail.Contains("Café Lobby")&&v.draft=="","Normalized message");
        v.draft="second";Click("Send message");Require(v.draft=="second"&&!m.chat.Last().Contains("second"),"Cooldown");
        t+=1000;v.draft=string.Concat(Enumerable.Repeat("🗝",280));Click("Send message");
        Require(v.draft==""&&m.chat.Last().EndsWith("🗝"),"Unicode limit");
        t+=1000;v.draft=new string('a',281);Click("Send message");Require(v.draft.Length==281,"Oversize rejection");
        t+=1000;v.draft="my unsent note";Click("Suspect Finn");
        Require(v.draft=="my unsent note"&&((MuseumDiscussion)v.activity).lines[0].EndsWith("I suspect Finn"),"Quick suspect destroyed draft");
        Require(!roster.lines.Any(line=>line.Contains("Café")),"Snapshot mutated");
        t=m.lastMeeting+9999;v=m.Step(-2);Require(!v.options.Contains("Begin vote"),"Early vote");
        t++;v=m.Step(-2);Click("Begin vote");
        Require(v.draft==null&&!v.options.Contains("Lex")&&!v.detail.Contains("Café"),"Voting leak");
        Click("Finn");Click("Skip");Click("Finn");
        Require(m.sealedVotes.Count==0&&!v.options.Contains("Seal vote / Skip"),"Draft counted");
        Click("Seal vote / Finn");
        Require(!v.options.Any()&&m.sealedVotes.Count==1&&m.phase=="voting","Sealed twice");
        t+=649;v=m.Step(-2);Require(!v.detail.Contains(" voted "),"Early reveal");
        t++;v=m.Step(-2);Require(m.phase=="verdict"&&v.detail.Contains("You voted Finn"),"Vote reveal");
        t=m.deadline;v=m.Step(-2);
        Require(v.champions.Contains(2)&&!v.champions.Contains(1),"Eliminated teammate lost the win");
        Click("All roles");Require(((MuseumFinale)v.activity).roles[0]=="Medic","Medic reveal");
        Click("Meeting history");
        Require(v.detail.Contains("Café Lobby")&&v.detail.Contains("voted"),"Meeting record");
        Require(m.phase=="finished"&&m.reason.Contains("caught"),"Witness vote");
        var finale=(MuseumFinale)v.activity;
        foreach(int code in new[]{1,2}){
            var labels=new MuseumText(code);
            string translated=finale.Detail(code,v.detail);
            Require(translated==labels.FinaleDetail(finale,v.detail)&&finale.Detail(0,v.detail)==v.detail,"History language switching");
            Require(translated.Contains("Café Lobby")&&translated.Contains("I suspect Finn")&&
                translated.Contains("Lex")&&translated.Contains("Finn")&&!translated.Contains(" voted ")&&
                !translated.Contains("my unsent note")&&!translated.Contains("second"),"History copy or draft leak");
            Require(translated.Contains(labels.Word("Thief"))&&!translated.Contains(labels.Word("Medic")),"History disclosed role");
            Require(labels.FinaleTitle(finale,v.phase).Contains("1 / 1"),"Lost meeting number");
            Require(new MuseumText(0).FinaleDetail(finale,v.detail)==v.detail,"English history changed");
        }
        Click("Play again");Click("Enter museum");
        Require(m.history.Count==0&&v.draft==null,"Replay chat leak");
        hero=m.me;hero.role="staff";m.players[1].role="thief";
        foreach(var p in m.players.Skip(2))p.pos=Rooms[3].at.Offset(100,110);
        m.Knock(m.players[1],hero);v=m.Step(-2);
        Require(!v.map.Any(tile=>tile.label=="Finn")&&!v.options.Any(a=>a.Contains("Report")),"Ghost privacy");
        Click("Ghost chat");v.draft="ghost secret";Click("Send message");
        Require(v.detail.Contains("ghost secret")&&m.chat.Count==0,"Ghost channel");
        Require(v.activity is MuseumDiscussion g&&g.ghosts&&!g.present[0]&&g.lines.Length==1,"Wrong ghost roster");
        v.draft="hidden draft";
        Click("Close chat");Require(v.map!=null&&v.draft==null&&!v.detail.Contains("ghost secret"),"Close chat");
        Click("Ghost chat");Require(v.draft=="hidden draft","Reopened ghost draft");
        Click("Close chat");
        m.Meeting(m.players[1],null);v=m.Step(-2);
        Require(!v.detail.Contains("ghost secret")&&v.draft==null,"Ghost discussion leak");
        Click("Ghost chat");Require(v.draft==""&&v.detail.Contains("ghost secret"),"Ghost draft crossed meeting");
        t=m.deadline;v=m.Step(-2);
        Require(v.draft==null&&v.activity is MuseumBallots board&&!board.eligible&&!v.options.Contains("Skip"),"Ghost vote");
        t+=650;v=m.Step(-2);
        Require(!m.history.Last().result.messages.Any(x=>x.Contains("ghost secret")),"Ghost entered translated history");
        Require(m.phase=="verdict"&&!m.history.Last().text.Contains("ghost secret")&&!v.detail.Contains("You voted"),"Private history leak");
    }
}
