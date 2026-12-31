using System;
using System.Linq;
using static MuseumWorld;

partial class MuseumTasks {
    public int Rotation(int i)=>answers[i];
}

partial class MuseumMatch {
    static void RepairChecks(){
        long time=10000;
        var m=new MuseumMatch("fox",()=>time,new Random(27));
        PartyTable.View v=null;
        void Click(string name){
            int i=Array.IndexOf(v.options,name);
            Require(i>=0,"Missing "+name+" in "+v.detail);
            v=m.Step(i);
        }
        void Start(){
            m.Start();m.phase="live";
            foreach(var p in m.players){p.think=long.MaxValue;p.role=p.id==0?"thief":"staff";}
            v=m.Step(-2);
        }
        for(int d=-1;d<Doors.Length;d++)foreach(int side in new[]{-1,1}){
            Start();
            var door=d<0?null:Doors[d];
            var center=door==null?Stations[3].at:door.at.Offset(door.w/2,door.h/2);
            var origin=door==null?center:door.w>door.h?center.Offset(side*door.w/2,0):center.Offset(0,side*door.h/2);
            m.me.pos=origin;
            m.players[1].pos=center;
            long start=time;
            Click(door==null?"Lights out":"Lock "+door.name);
            Require(!v.options.Contains("Lights out")&&v.secret.Contains("35s")&&!v.detail.Contains("35s"),"Cooldown privacy");
            var repair=m.Repair();
            var point=repair.site.at;
            var snapped=m.players[1].pos;
            m.me.role="staff";m.players[1].role="thief";v=m.Step(-2);
            Require(!v.secret.Contains("sabotage"),"Staff cooldown leak");
            Click(door==null?"Restore power":"Restore door");
            Require(v.detail.Contains(door==null?"20s left to repair":"12s left to repair"),"Repair timer");
            if(door==null)foreach(var color in m.puzzle.WireSolution())Click(color);
            else{
                int[] solution={0,0,2,0,0,3};
                for(int i=0;i<6;i++)for(int j=0;j<3&&m.puzzle.Rotation(i)!=solution[i];j++)v=m.Step(i);
            }
            int delay=door==null?6000:4500;
            time+=delay-1;v=m.Step(-2);Require(!v.options.Contains("Finish"),"Early finish");
            time++;v=m.Step(-2);Click("Finish");
            Require(m.sabotageEnd==0&&m.world.closed==null&&m.Done==0,"Repair credit");
            Emit(new{repairCase=true,start,d,delay,origin=new{origin.x,origin.y},point=new{point.x,point.y},
                snapped=new{snapped.x,snapped.y},repair.repairUntil,m.sabotageReady});
            m.me.role="thief";m.players[1].role="staff";
            time=start+34999;Require(!m.Step(-2).options.Contains("Lights out"),"Early sabotage");
            time++;Require(m.Step(-2).options.Contains("Lights out"),"Cooldown stuck");
        }
        Start();m.me.pos=Stations[3].at;Click("Lights out");Click("Restore power");
        time+=20000;v=m.Step(-2);
        Require(m.puzzle==null&&v.detail.Contains("outage ended"),"Natural expiry");
        Start();m.me.pos=Stations[3].at;Click("Lights out");Click("Restore power");
        foreach(var color in m.puzzle.WireSolution())Click(color);
        time+=6000;v=m.Step(-2);
        time+=29000;m.now=time;m.Sabotage(Doors[0]);Click("Finish");
        Require(m.world.closed==Doors[0]&&m.puzzle==null&&m.sabotageEnd==time+12000,"Stale repair");
    }
}
