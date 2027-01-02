using System;
using System.Linq;
using static MuseumWorld;

partial class MuseumMatch {
    static void FloorChecks(){
        Require(Rooms.Select(room=>MuseumFloor.Exhibit(room.name)).SequenceEqual(new[]{4,0,2,3,5,7}),"Wrong exhibit");
        foreach(bool delivery in new[]{false,true}){
            float t=delivery?.3f:.6f;
            float radius=delivery?16:9,amplitude=delivery?2:.72f;
            Require(Math.Abs(MuseumFloor.Radius(delivery,t*1.570796f,false)-radius-amplitude)<.001,"Pulse peak");
            Require(Math.Abs(MuseumFloor.Radius(delivery,t*4.712389f,false)-radius+amplitude)<.001,"Pulse minimum");
            Require(MuseumFloor.Radius(delivery,t,true)==radius,"Motion off");
        }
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
            foreach(bool close in new[]{false,true}){
                var plan=new MuseumFloor.Projection(f.center,close);
                var center=f.LightUV(plan,plan.X(f.center),plan.Y(f.center));
                var edge=f.LightUV(plan,plan.X(f.center)+f.vision*plan.sx,plan.Y(f.center)-f.vision*plan.sy);
                Require(center==(.5f,.5f)&&Math.Abs(edge.u-1)<.0001&&Math.Abs(edge.v-1)<.0001,"Sight projection");
            }
            Require(f.TrailAlpha(-1,0)==0&&f.TrailAlpha(f.prints.Length,0)==0,"Invalid print");
            for(int i=0;i<f.prints.Length;i++){
                Require(Math.Abs(f.TrailAlpha(i,0)-.8f*(1-ms/18000f))<.00001,"First-person fade");
                Require(f.TrailAlpha(i,18)==0,"Print expiration between samples");
                Require(Math.Abs(f.TrailAlpha(i,.1f)-.8f*Math.Max(0,1-(ms+100)/18000f))<.00001,"Subframe fade");
            }
            Emit(new{trailCase=ms,ghost,dark,x,f.vision,prints=f.prints.Select(t=>new{t.at.x,t.at.y,t.opacity})});
        }
        m.sabotageEnd=m.now+1000;
        Require(m.Vision(p[1])==260&&m.Vision(m.me)==110,"Blackout roles");
        m.world.closed=Doors[0];
        Require(m.Vision(m.me)==260,"Door dimmed sight");
        m.world.closed=null;m.sabotageEnd=m.now;
        Require(m.Vision(m.me)==260,"Sight did not recover");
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
        Require(jobs.Select(j=>MuseumFloor.Badge(j.symbol)).SequenceEqual(new[]{9,8,10,11}),"Job badges");
        m.Deliver(m.me);
        Require(((MuseumFloor)m.Render().activity).jobs.Length==2,"Stale transport markers");
        foreach(var site in Stations.Concat(Crates).Concat(Controls).Concat(Statues)){
            foreach(bool close in new[]{false,true}){
                var map=new MuseumFloor.Projection(site.at,close);
                float x=map.left+(float)site.at.x*map.sx,y=map.top+(float)site.at.y*map.sy;
                Require(map.World(x,y).Distance(site.at)<.001,"Map projection");
                if(close)Require(map.left<=0&&map.top<=0&&map.left+Width>=MuseumFloor.PlanWidth&&map.top+Height>=MuseumFloor.PlanHeight,"Inspection edges");
            }
        }
    }
}
