using System;
using System.Collections.Generic;
using static MuseumWorld;

partial class MuseumMatch {
    static void RouteChecks(){
        var m=new MuseumMatch("fox",()=>0,new Random(294));
        var walker=new Player{pos=new Point(200,200)};
        walker.path=new Queue<Point>(new[]{new Point(206,200)});
        Require(!AtRouteEnd(walker),"Reroute at six units");
        walker.Walk(1);
        Require(AtRouteEnd(walker),"Reroute below six units");
        for(int k=0;k<126;k++){
            m.Start();m.phase="live";
            var p=m.players[1];
            int to=k%Stations.Length,from=(to+1+k/12)%Stations.Length;
            p.role="staff";p.pos=Stations[from].at;p.think=0;
            bool carry=k>=96;
            int pickup=k%6,destination=(pickup+1+(k-96)/6)%6;
            p.plan=carry?new Job(Crates[pickup],Crates[destination]):new Job(Stations[to]);p.jobs.Clear();p.jobs.Add(p.plan);
            var job=p.plan;
            var samples=new List<object>();
            long started=0;
            for(m.now=10000;m.now<180000&&!job.done;){
                m.Think(p);
                bool working=p.working!=null;
                if(working&&started==0)started=m.now;
                if(!carry&&!working&&started!=0&&!job.done){
                    Require(p.plan==null&&p.working==null,"Stale challenge retained");
                    samples.Add(new{m.now,p.pos.x,p.pos.y,working,job.done,carrying=p.bag!=null});
                    if(k>=84)break;
                    p.plan=job;
                    m.now+=650;p.Walk(650);
                    continue;
                }
                samples.Add(new{m.now,p.pos.x,p.pos.y,working,job.done,carrying=p.bag!=null});
                long delta=k<48?650:650+(k%4)*37;
                if(working&&started==m.now){
                    if(k>=84)delta=90001;
                    else if(k>=72)delta=90000;
                    else if(k>=60)delta=MuseumTasks.BotDuration(job.site.kind)-1;
                }
                m.now+=delta;p.Walk(delta);
            }
            if(carry)Require(job.done,"Delivery stalled "+k);
            else Require(started!=0&&job.done==(k<84),"Task timeout "+k);
            if(!job.done){
                Require(p.plan==null&&p.working==null,"Stale challenge retained");
                p.plan=job;
                m.now+=650;p.Walk(650);m.Think(p);
                Require(p.working==job&&!job.done,"Failed to reopen expired challenge");
            }
            Emit(new{routeCase=k,from,to,samples,carry,pickup,destination});
        }
    }
}
