using System;
using System.Linq;
using static MuseumWorld;

partial class MuseumMatch {
    static void GuideChecks(){
        var station=Stations[0].at;
        var sample=new MuseumFloor{center=station.Offset(130,0),jobs=new[]{
            (station,"!"),(station,"!"),(station,"II"),(station,"↗"),(station,"Deliver")}};
        Require(sample.Marker(0,0,false,out var jobMarker)&&!jobMarker.near&&jobMarker.title==Stations[0].name&&
            jobMarker.tint==0xe7ca82&&jobMarker.pulse==1&&jobMarker.beam==.11f,"Station marker");
        Require(!sample.Marker(1,0,false,out _),"Duplicate marker");
        sample.center=station.Offset(129,0);
        Require(sample.Marker(2,.42*Math.PI/2,false,out var statue)&&statue.near&&statue.tint==0xb9b0e6&&statue.pulse==1.12f,"Statue pulse");
        Require(sample.Marker(3,1,true,out var crate)&&crate.pulse==1&&crate.beam==.11f&&crate.tint==0x9cf0c3,"Still crate");
        Require(sample.Marker(4,.3*Math.PI/2,false,out var drop)&&drop.delivery&&drop.beam==0&&drop.pulse==1.06f,"Delivery ring");
        sample.vision=110;
        Require(!sample.Marker(0,0,false,out _),"Blackout marker");
        sample.vision=260;sample.feed=Array.Empty<MuseumFloor.Guest>();
        Require(!sample.Marker(4,0,false,out _),"Camera marker");
        sample.feed=null;sample.grip=new MuseumGrip();
        Require(!sample.Marker(0,0,false,out _),"Statue console marker");
        var marks=new MuseumFloor.Chevron[90];
        var bend=new MuseumFloor{guidePath=new[]{new Point(0,0),new Point(20,0),new Point(20,35)}};
        Require(bend.Bearing(0,out double bearing,out int meters)&&bearing==Math.PI/2&&meters==6,"Right turn and distance");
        Require(bend.Bearing(Math.PI,out bearing,out _)&&bearing==-Math.PI/2,"Left after turning around");
        Require(bend.Bearing(4.5*Math.PI,out bearing,out _)&&Math.Abs(bearing)<1e-10,"Wrapped heading");
        Require(bend.Chevrons(marks,9,true)==5&&marks[2].at.Distance(new Point(20,6))<.001&&
            marks[2].heading==Math.PI&&marks[2].alpha==.8f,"Still chevrons at bend");
        bend.feed=Array.Empty<MuseumFloor.Guest>();
        Require(!bend.Bearing(0,out _,out _)&&bend.Chevrons(marks,0,false)==0,"Camera route leak");
        bend.feed=null;bend.grip=new MuseumGrip();
        Require(!bend.Bearing(0,out _,out _)&&bend.Chevrons(marks,0,false)==0,"Statue route leak");
        var m=new MuseumMatch("cat",()=>100000,new Random(47));
        var v=m.Step(-1);
        m.Step(Array.IndexOf(v.options,"Enter museum"));
        var p=m.me;
        foreach(var q in m.players)q.role=q.id==1?"thief":"staff";
        p.jobs.Clear();p.pos=Stations[0].at;
        var far=new Job(Stations[2]);
        var shared=new Job(Stations[1]);
        p.jobs.Add(far);m.recovery.Add(shared);
        MuseumFloor Read()=>(MuseumFloor)m.Render().activity;
        MuseumFloor Pick(Spot spot){
            var f=Read();
            f.requestGuide=Array.FindIndex(f.choices,c=>c.site==spot);
            Require(f.requestGuide>=0,"Missing guide destination");
            return (MuseumFloor)m.Step(-2).activity;
        }
        Require(Read().guidePath.Last().Equals(shared.site.at),"Nearest recovery");
        var selected=Pick(far.site);
        Require(selected.manual&&selected.guidePath.Last().Equals(far.site.at)&&p.path==null,"Guide moved player");
        for(int door=-1;door<Doors.Length;door++){
            m.world.closed=door<0?null:Doors[door];
            for(int start=0;start<Stations.Length;start++){
                if(start==2)continue;
                p.pos=Stations[start].at;
                var f=Read();
                Require(f.manual&&f.guidePath.Length>0,"Lost manual route");
                double seconds=1+start*.135+door*.25;
                int count=f.Chevrons(marks,seconds,false);
                Require(f.Bearing(0,out double angle,out int distance),"Missing compass");
                Emit(new{guideCase=start,door,seconds,angle,distance,arrows=marks.Take(count).Select(c=>new{c.at.x,c.at.y,c.heading,c.alpha}),points=f.guidePath.Select(q=>new{q.x,q.y})});
            }
        }
        m.world.closed=null;p.pos=Stations[0].at;
        Require(!Pick(null).manual,"Automatic mode");
        var room=Pick(Rooms[1]);
        Require(room.guidePath.Last().Equals(Rooms[1].at.Offset(240,220)),"Room center");
        p.pos=room.guidePath.Last().Offset(-29,0);
        Require(!Read().manual,"Room arrival");
        var stale=Read();
        stale.requestGuide=Array.FindIndex(stale.choices,c=>c.site==shared.site);
        shared.done=true;
        Require(!((MuseumFloor)m.Step(-2).activity).manual,"Completed job redirected selection");
        p.bag=new Job(Crates[0],Crates[3]);
        Require(Read().guidePath.Last().Equals(Crates[3].at),"Deliver first");
        p.bag=null;p.pos=far.site.at.Offset(-25,0);
        Require(Read().guidePath.Length==0&&!Read().Bearing(0,out _,out _)&&Read().Chevrons(marks,0,false)==0,"Hide nearby route");
        p.pos=far.site.at.Offset(-26,0);
        Require(Read().guidePath.Length>0,"Show at boundary");
        var active=Read();
        Require(active.Marker(0,0,true,out var near)&&near.title==far.site.name&&near.near,"Missing current station");
        far.done=true;
        Require(!Read().jobs.Any(j=>j.at.Equals(far.site.at)),"Completed marker remained");
        Require(Read().guidePath.Last().Equals(Statues[0].at),"Staff statue fallback");
        p.role="thief";
        Require(Read().guidePath.Length==0,"Thief statue fallback");
        Require(MuseumFloor.DashOffset(.2,false)==5&&MuseumFloor.DashOffset(.2,true)==0,"Route motion");
    }
}
