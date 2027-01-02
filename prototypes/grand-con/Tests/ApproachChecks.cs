using System;
using System.Collections.Generic;
using System.Linq;
using static MuseumWorld;

partial class MuseumMatch {
    static void ApproachChecks(){
        var m=new MuseumMatch("cat",()=>100000,new Random(41));
        m.Step(-1);m.phase="live";
        foreach(var p in m.players){p.role=p.id==1?"thief":"staff";p.think=long.MaxValue;}
        var hero=m.me;
        foreach(int range in new[]{40,48,55,58}){
            var target=range==55?Controls[1].at:new Point(240,240);
            foreach(int offset in new[]{0,38,39,40,47,48,55,56,58,59})
            foreach(int distance in new[]{-40,0,1,39,40,41}){
                hero.pos=target.Offset(offset,0);
                hero.path=new Queue<Point>(new[]{hero.pos.Offset(distance/2d,0),hero.pos.Offset(distance,0)});
                Emit(new{approach=range,offset,distance,allowed=m.CanInteract(target,range)});
            }
        }
        hero.pos=new Point(270,240);
        hero.path=new Queue<Point>(new[]{new Point(270,260),new Point(290,240)});
        Require(m.CanInteract(new Point(240,240)),"Cut a corner in remaining walk distance");
        hero.path=null;
        hero.jobs.Clear();
        var crate=new Job(Crates[1],Crates[2]);
        hero.jobs.Add(crate);hero.jobs.Add(new Job(Stations[0]));
        string Primary(){
            var view=m.Render();
            int i=((MuseumFloor)view.activity).use;
            return i<0?null:view.options[i];
        }
        hero.pos=Controls[1].at;Require(Primary()=="CCTV","Camera shortcut");
        hero.pos=Stations[0].at;hero.bag=crate;
        Require(Primary()==null&&!m.Render().options.Any(s=>s.Contains("Unlock Display")),"Personal job while carrying");
        hero.pos=Crates[2].at;Require(Primary()=="Deliver","Delivery shortcut");
        hero.pos=Stations[2].at;m.recovery.Add(new Job(Stations[2]));
        Require(Primary()=="Reset display / Vault","Recovery during delivery");
        hero.bag=null;hero.attack=0;hero.role="thief";m.players[1].role="staff";
        hero.pos=Crates[1].at;Require(Primary()=="Move exhibit / Gallery","Job before theft");
        crate.done=true;Require(Primary()=="Steal in Gallery","Theft shortcut");
        m.players[1].pos=hero.pos;
        Require(Primary()=="Knock out Finn","Attack before theft");
        m.Knock(hero,m.players[1]);
        Require(Primary()=="Report Finn","Report before theft");
    }
}
