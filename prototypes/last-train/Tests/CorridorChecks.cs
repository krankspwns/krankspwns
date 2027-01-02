using System;
using System.Linq;
using System.Text.Json;

sealed partial class TrainJourney {
    public static void CorridorChecks(){
        var m=new TrainJourney("cat",new Random(91));
        long time=0;m.now=()=>time;
        PartyTable.View v=null;
        void Check(bool ok){if(!ok)throw new Exception("Corridor "+time+" "+v.phase);}
        void Click(string name){
            int i=Array.IndexOf(v.options,name);
            if(i<0)throw new Exception(name+" missing from "+string.Join(",",v.options));
            v=m.Step(i);
        }
        void StartRole(string role){
            m.Start(role);v=m.Step(-1);Click("Walk every visit");
        }
        void Trace(string op,int dir=0){
            Console.WriteLine(JsonSerializer.Serialize(new{patrol=true,op,dir,time,
                at=m.walking?m.door+1:0,hidden=m.concealed,remaining=m.walking?m.until-time:m.remaining}));
        }
        StartRole("inspector");Click("Walk corridor");Trace("out");
        Click("Step left");Trace("step",-1);Check(v.map.Length==8);
        Check(v.activity is TrainPatrol p&&p.door==7&&p.budget==1&&p.bays.Length==7&&p.bays.Any(b=>b.offset==1&&b.seat==0));
        time=199;Click("Step right");Check(m.door==7);
        Click("Hide");Trace("hide");
        Check(((TrainPatrol)v.activity).hidden);
        time=200;Click("Step right");Trace("step",1);
        time=2700;Click("Return home");Trace("return");
        time=13000;Click("Walk corridor");Trace("out");Click("Step right");Trace("step",1);
        time=25300;Click("Enter cabin");Check(m.phase=="moves"&&!m.walking&&!v.options.Contains("Walk corridor"));
        Click("Continue");Check(!v.options.Contains("Check Ollie"));Click("Walk corridor");
        Check(m.until==time+15000);
        Click("Step right");Click("Enter cabin");Check(m.phase=="morning");
        void Empty(string role){
            StartRole(role);
            m.roles[1]="guard";m.night.moves[1].power="guard";m.night.moves[1].target=3;
            time+=350;Click("Walk corridor");Click("Step right");
            Check(v.detail.Contains("Figure")&&!v.detail.Contains("Guard"));
            var aisle=(TrainPatrol)v.activity;Check(aisle.Danger&&aisle.figures.Any(f=>f.offset==0&&f.ally==null)&&aisle.figures.All(f=>Math.Abs(f.offset)<=3));
            Click("Enter cabin");Check(m.inside&&!v.options.Contains("Step left"));
            Check(v.activity is TrainPatrol room&&room.inside&&room.empty&&room.figures.Length==0&&!room.Danger);
            Click("Leave cabin");Click("Enter cabin");
        }
        Empty("inspector");Click("Dust for traces");
        Check(m.phase=="responses"&&m.night.moves[0].power=="check"&&m.night.moves[0].target==1&&!v.options.Contains("Walk corridor"));
        Empty("saboteur");Click("Plant bomb");
        Check(m.planted&&m.committed&&m.proposed==1&&!v.options.Contains("Change target"));
        StartRole("saboteur");Click("Walk corridor");Click("Step right");Click("Enter cabin");
        Check(m.committed&&!m.planted);
        StartRole("steward");Click("Walk corridor");Click("Step right");Click("Enter cabin");Click("Pill Ollie");
        Check(m.night.moves[0].power=="pill"&&m.phase=="responses");
        StartRole("passenger");Check(!v.options.Contains("Walk corridor"));
        m.Begin();v=m.Step(-1);Click("Walk corridor");Click("Step left");
        Check(!v.options.Contains("Enter cabin")&&!v.options.Contains("Mark door"));
        Click("Return home");StartRole("saboteur");m.Begin();v=m.Step(-1);
        Click("Walk corridor");Click("Step left");Click("Hide");Check(!v.options.Contains("Mark door"));
        Click("Show yourself");Click("Mark door");Check(m.proposed==7&&!m.committed);
    }
}
