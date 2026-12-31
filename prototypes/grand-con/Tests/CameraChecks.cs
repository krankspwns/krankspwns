using System;
using System.Linq;
using static MuseumWorld;

partial class MuseumMatch {
    static void CameraChecks(){
        foreach(var room in Rooms){
            var lens=new MuseumFloor.Projection(room,80);
            Require(lens.sx==lens.sy&&lens.World(0,0).Distance(room.at.Offset(-12,-12))<.001,"CCTV border");
            foreach(var point in new[]{room.at,room.at.Offset(room.w,room.h),room.at.Offset(240,220)}){
                float x=lens.X(point),y=lens.Y(point);
                Require(x>0&&x<80&&y>0&&y<74&&lens.World(x,y).Distance(point)<.001,"CCTV framing");
            }
            Require(Math.Abs(lens.X(room.at.Offset(240,220))-40)<.001,"CCTV center");
        }
        long time=100000;
        var m=new MuseumMatch("cat",()=>time,new Random(12));
        var v=m.Step(-1);
        v=m.Step(Array.IndexOf(v.options,"Enter museum"));
        var p=m.players;
        foreach(var q in p){q.think=time+100000;q.role=q.id==1?"thief":"staff";}
        p[0].role="medic";p[0].pos=Controls[1].at;
        p[1].pos=new Point(240,240);
        p[2].pos=new Point(245,240);
        p[3].pos=new Point(560,260);
        p[4].pos=new Point(640,240);p[4].bag=new Job(Crates[0]);
        p[5].pos=p[0].pos.Offset(32,0);
        v=m.Step(-2);
        Require(((MuseumFloor)v.activity).feed==null,"Passive CCTV");
        v=m.Step(Array.IndexOf(v.options,"CCTV"));
        Require(p[0].camera==time+25000&&p[0].cameraReady==time+33000,"Camera timers");
        m.Knock(p[1],p[2]);
        Require(m.witnessedUntil==time+5000&&p[0].suspect==1,"Remote witness");
        foreach(int ms in new[]{0,24999,25000,32999,33000}){
            m.now=time+ms;
            v=m.Render();
            Require(!v.options.Any(s=>s.Contains("Report ")||s.Contains("Revive ")),"Remote body actions");
            var f=(MuseumFloor)v.activity;
            foreach(int code in new[]{1,2}){
                var text=new MuseumText(code);
                Require(text.FloorSummary(f,v.detail).Contains(p[1].name)==(ms<5000),"Incident expiry");
                Require((f.attacker==null)==(ms>=5000),"Expired name retained");
                if(ms<25000)Require(text.Cameras(f).Contains(p[2].name)==(ms<5000),"Camera witness expiry");
                Require(text.FloorAction("Go: Report Gallery").EndsWith("Gallery"),"Guest name translated");
                Require(text.FloorAction("Go: Reset display 2 / Vault").Contains("2 / "+text.Word("Vault")),"Recovery index");
                Require(text.FloorAction("Knock out Finn").EndsWith("Finn"),"Target name changed");
                Require(Doors.All(d=>text.FloorAction("Lock "+d.name).Contains(text.Word(d.name.Split(' ')[0]))),"Lock labels");
                Require(v.options.All(s=>f.Option(0,s)==s&&f.Option(code,s)!=s),"Untranslated controls");
            }
            if(ms<25000){
                Require(f.feed.Single(g=>g.look==p[4].look).bag,"Camera bag");
                Require(!f.guests.Any(g=>g.look==p[4].look),"Camera leaked into floor");
            }
            Emit(new{cameraCase=ms,players=p.Select(q=>new{id=q.name,q.alive,pos=new{q.pos.x,q.pos.y},bag=q.bag!=null}),
                nearby=v.map.Where(a=>a.w==0&&a.label!="You").Select(a=>a.label),
                feed=f.feed?.Select(a=>new{id=a.name,a.bag}),ready=v.options.Contains("CCTV")});
        }
        m.now=time;
        m.Go(p[0],p[5].pos);
        Require(p[0].camera==0&&((MuseumFloor)m.Render().activity).feed==null,"Walking left CCTV active");
        // A nearby hallway and a distant room cannot form one witnessed attack.
        p[0].pos=new Point(290,260);p[0].camera=time+1;
        Require(m.Sees(p[0],p[3].pos)==false,"Distant hallway");
        p[0].pos=new Point(360,260);
        Require(m.Sees(p[0],p[3].pos)&&!m.Witnesses(p[0],p[3].pos,p[4].pos),"Mixed sight lines");
    }
}
