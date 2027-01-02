using System;
using System.Linq;
using static MuseumWorld;

partial class MuseumMatch {
    static void StatueChecks(){
        long time=10000;
        var m=new MuseumMatch("fox",()=>time,new Random(41));
        for(int i=0;i<2;i++){
            m.Start();m.phase="live";
            foreach(var p in m.players){p.pos=Statues[i].at;p.role="staff";}
            m.players[2].alive=false;
            m.players[3].alive=false;m.players[3].role="thief";
            m.players[4].pos=Statues[i].at.Offset(48,0);
            void Sample(int elapsed,params int[] seats){
                time+=elapsed;m.now=time;
                foreach(int seat in seats)m.Pull(m.players[seat],i);
                m.UpdateStatues();
                Emit(new{statue=i,time,elapsed,seats,progress=m.pulls[i],helpers=m.Helpers(i)});
            }
            Sample(0,0,3,4);Sample(550,0,1);Sample(949,1);Sample(551,1);
            Sample(1499);Sample(1);
            Require(m.pulls[i]==0,"Expired grips retained progress");
            Sample(1600,0,2);Sample(1200,0,2);
            Require(m.pulls[i]==1000,"Ghost helper or elapsed cap");
            for(int j=0;j<10;j++)Sample(550,0,2);
            Require(m.pulls[i]==6000&&m.Helpers(i)==0,"Statue completion");
        }
        m.Start();m.phase="live";
        foreach(var p in m.players){p.role=p.id==1?"thief":"staff";p.think=long.MaxValue;}
        m.me.pos=Statues[0].at;
        var v=m.Step(-2);
        int slot=Array.FindIndex(v.options,s=>s.StartsWith("Statue /"));
        Require(slot>=0,"Missing statue");
        v=m.Step(slot);
        var grip=((MuseumFloor)v.activity).grip;
        Require(v.options.SequenceEqual(new[]{"Leave statue"})&&v.map==null,"Floor choices behind statue");
        Require(!grip.Drag(.4f,false)&&!grip.Drag(-1,true),"Stray drag");
        Require(grip.Drag(.791f,true)&&grip.pull==.79f,"Range step");
        grip.Keys(true,false);
        Require(!grip.Strong,"Space overrode drag");
        time+=550;m.Step(-2);
        Require(m.Helpers(0)==0,"Weak pull");
        Require(grip.Drag(.799f,false)&&grip.Strong,"Rounded drag threshold");
        time+=590;m.Step(-2);
        Require(grip.next==time+510,"Poll cadence drift");
        Require(m.Helpers(0)==1,"Strong pull");
        grip.Release();time+=1500;m.Step(-2);
        Require(m.Helpers(0)==0,"Pointer release");
        Require(!grip.Drag(.9f,false),"Released pointer retained capture");
        grip.Keys(false,true);Require(grip.Strong,"Right arrow");
        grip.Keys(false,false);Require(grip.pull==0,"Key release");
        grip.Keys(true,false);
        time+=550;v=m.Step(-2);
        Require(grip.helpers==1,"Space hold");
        v=m.Step(0);
        Require(m.grip==null&&!grip.Strong&&v.map.Length>0,"Leave statue");
        time+=1500;v=m.Step(-2);
        Require(!v.detail.Contains("Holding statue"),"Stale hold label");
        v=m.Step(Array.FindIndex(v.options,s=>s.StartsWith("Statue /")));
        Require(m.grip!=null,"Reopen statue");
        m.Meeting(m.me,null);
        Require(m.grip==null&&m.players.All(p=>p.hold<0),"Meeting interrupted handle");
        m.phase="live";
        m.me.pos=m.players[2].pos=Statues[1].at;
        m.players[2].plan=m.jointPlans[1];
        m.players[2].think=time;
        v=m.Step(-2);
        v=m.Step(Array.IndexOf(v.options,"Statue / "+Room(Statues[1].at)));
        var second=((MuseumFloor)v.activity).grip;
        second.Keys(true,false);
        for(int tick=0;tick<75&&m.grip!=null;tick++){
            time+=100;v=m.Step(-2);
        }
        Require(m.grip==null&&m.pulls[1]==6000&&v.map.Length>0,"Cooperative completion");
        Require(!v.options.Contains("Statue / "+Room(Statues[1].at)),"Completed statue still playable");
        var job=new Job(Stations[2]);m.recovery.Add(job);m.me.pos=job.site.at;
        m.Open(job);job.done=true;
        v=m.Step(0);
        Require(m.puzzle==null&&v.detail.Contains("Another player finished"),"Shared job completed twice");
        m.Open(m.me.jobs[0]);m.players[2].working=m.players[2].jobs[0];
        m.Meeting(m.me,null);
        Require(m.puzzle==null&&m.players.All(p=>p.working==null),"Meeting retained puzzle");
    }
}
