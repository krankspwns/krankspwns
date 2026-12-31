using System;
using System.Linq;
using static MuseumWorld;

partial class MuseumMatch {
    static void JobTrayChecks(){
        var m=new MuseumMatch("cat",()=>100000,new Random(46));
        m.phase="live";
        foreach(var q in m.players){q.role=q.id==1?"thief":"staff";q.think=long.MaxValue;}
        var p=m.me;
        p.pos=Stations[0].at;
        p.jobs.Clear();
        p.jobs.Add(new Job(Stations[2]));
        p.jobs.Add(new Job(Crates[0],Crates[2]){done=true});
        m.pulls[0]=6000;
        var first=new Job(Stations[2]);
        var second=new Job(Stations[2]);
        m.recovery.Add(first);m.recovery.Add(second);
        MuseumFloor Read()=>(MuseumFloor)m.Render().activity;
        MuseumFloor Pick(int index){
            Read().requestGuide=index;
            return (MuseumFloor)m.Step(-2).activity;
        }
        var menu=Read().choices;
        Require(menu.Length==13&&menu[1].site==Stations[2]&&menu[2].title=="Move Exhibit","Job order");
        Require(menu[3].complete&&!menu[4].complete&&menu[5].title=="Reset Stolen Display","Shared job order");
        Require(menu.Skip(7).Select(d=>d.site).SequenceEqual(Rooms),"Room order");
        Require(menu.Skip(1).Select(d=>d.key).Distinct().Count()==12,"Overlapping job keys");
        Require(!Pick(2).manual&&Read().guidance=="Fix Alarm / Vault","Completed job selected");
        Require(Pick(6).selected==6&&Pick(3).selected==6,"Finished statue changed guide");
        first.done=true;
        var f=Read();
        Require(f.choices[5].complete&&f.selected==6&&f.guidance=="Reset Stolen Display 2 / Vault","Lost second recovery");
        second.done=true;
        Require(!Read().manual&&Read().guidance=="Fix Alarm / Vault","Switched to a different manual job");
        first.done=false;second.done=false;
        p.pos=Stations[2].at;
        int slot=Array.IndexOf(m.Render().options,"Reset display / Vault");
        first.done=true;
        Require(slot>=0&&m.Step(slot).activity is MuseumFloor&&m.puzzle==null,"Stale reset opened another puzzle");
        m.Step(Array.IndexOf(m.Render().options,"Reset display 2 / Vault"));
        Require(m.current==second&&m.puzzle!=null,"Wrong reset opened");
        m.puzzle=null;
        p.role="thief";
        var view=m.Render();
        Require(view.secret.Contains("cover")&&!view.detail.Contains("cover"),"Private job explanation");
    }
}
