using System;
using System.Linq;
using static MuseumWorld;

partial class MuseumTasks {
    public string[] WireSolution()=>target.Select(i=>Colors[i]).ToArray();
}
partial class MuseumMatch {
    static void InteractionChecks(){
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
        Click("Enter museum");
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
        Click("Begin vote");Click("Finn");Click("Continue");
        Require(m.phase=="finished"&&m.reason.Contains("caught"),"Witness vote");
        Click("Play again");Click("Enter museum");
        hero=m.me;hero.role="staff";m.players[1].role="thief";
        foreach(var p in m.players.Skip(2))p.pos=Rooms[3].at.Offset(100,110);
        m.Knock(m.players[1],hero);v=m.Step(-2);
        Require(!v.map.Any(tile=>tile.label=="Finn")&&!v.options.Any(a=>a.Contains("Report")),"Ghost privacy");
    }
}
