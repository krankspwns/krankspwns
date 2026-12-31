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
        grip.pull=.79f;time+=550;m.Step(-2);
        Require(m.Helpers(0)==0,"Weak pull");
        grip.pull=.80f;time+=550;m.Step(-2);
        Require(m.Helpers(0)==1,"Strong pull");
        grip.Release();time+=1500;m.Step(-2);
        Require(m.Helpers(0)==0,"Pointer release");
        m.Meeting(m.me,null);
        Require(m.grip==null&&m.players.All(p=>p.hold<0),"Meeting interrupted handle");
        m.phase="live";
        var job=new Job(Stations[2]);m.recovery.Add(job);m.me.pos=job.site.at;
        m.Open(job);job.done=true;
        v=m.Step(0);
        Require(m.puzzle==null&&v.detail.Contains("Another player finished"),"Shared job completed twice");
        m.Open(m.me.jobs[0]);m.players[2].working=m.players[2].jobs[0];
        m.Meeting(m.me,null);
        Require(m.puzzle==null&&m.players.All(p=>p.working==null),"Meeting retained puzzle");
    }
}
