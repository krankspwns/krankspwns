using System;
using System.Linq;
using static MuseumWorld;

partial class MuseumMatch {
    static void FloorChecks(){
        var m=new MuseumMatch("cat",()=>100000,new Random(35));
        var v=m.Step(-1);
        m.Step(Array.IndexOf(v.options,"Enter museum"));
        var p=m.players;
        foreach(var q in p)q.role=q.id==1?"thief":"staff";
        p[1].pos=new Point(240,240);p[2].pos=new Point(240.5,240);
        m.Knock(p[1],p[2]);
        foreach(bool ghost in new[]{false,true})
        foreach(bool dark in new[]{false,true})
        foreach(int x in new[]{245,380,550})
        foreach(int ms in new[]{0,9000,17999,18000}){
            m.now=100000+ms;
            m.me.alive=!ghost;
            m.me.pos=new Point(x,240);
            m.sabotageEnd=dark?120000:0;
            var f=(MuseumFloor)m.Render().activity;
            Emit(new{trailCase=ms,ghost,dark,x,prints=f.prints.Select(t=>new{t.at.x,t.at.y,t.opacity})});
        }
        m.me.alive=true;
        m.me.jobs.Clear();
        var transport=new Job(Crates[0],Crates[2]);
        m.me.jobs.Add(transport);
        m.me.jobs.Add(new Job(Stations[1]){done=true});
        m.recovery.Add(new Job(Stations[2]));
        m.pulls[0]=6000;
        m.me.bag=transport;
        var jobs=((MuseumFloor)m.Render().activity).jobs;
        Require(jobs.Length==4&&jobs[0].at.Equals(Crates[0].at)&&jobs[1].at.Equals(Stations[2].at)
            &&jobs[2].at.Equals(Statues[1].at)&&jobs[3].at.Equals(Crates[2].at),"Private and shared markers");
        m.Deliver(m.me);
        Require(((MuseumFloor)m.Render().activity).jobs.Length==2,"Stale transport markers");
        foreach(var site in Stations.Concat(Crates).Concat(Controls).Concat(Statues)){
            foreach(bool close in new[]{false,true}){
                var map=new MuseumFloor.Projection(site.at,close);
                float x=map.left+(float)site.at.x*map.sx,y=map.top+(float)site.at.y*map.sy;
                Require(map.World(x,y).Distance(site.at)<.001,"Map projection");
                if(close)Require(x==MuseumFloor.PlanWidth/2&&y==MuseumFloor.PlanHeight/2,"Inspection center");
            }
        }
    }
}
