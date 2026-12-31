using System;
using System.Linq;
using static MuseumWorld;

partial class MuseumMatch {
    static void SignalChecks(){
        var start=new Point(400,400);
        var end=new Point(600,300);
        var step=MuseumFloor.Follow(start,end,1f/60);
        Require(step.Distance(new Point(426,387))<.001,"Pan step");
        Require(MuseumFloor.Follow(step,end,1f/60).Distance(MuseumFloor.Follow(start,end,1f/30))<.001,"Pan rate");
        foreach(double x in new[]{0,220,Width-60,Width})
        foreach(double y in new[]{0,80,Height-50,Height}){
            var plan=new MuseumFloor.Projection(new Point(x,y),true);
            var a=plan.World(0,0);var b=plan.World(MuseumFloor.PlanWidth,MuseumFloor.PlanHeight);
            Require(a.x>=0&&a.y>=0&&b.x<=Width&&b.y<=Height,"Map edge");
        }
        long time=100000;
        foreach(int observer in new[]{0,1,2,3,4}){
            var m=new MuseumMatch("cat",()=>time,new Random(37));
            var v=m.Step(-1);
            v=m.Step(Array.IndexOf(v.options,"Enter museum"));
            var p=m.players;
            foreach(var q in p){q.think=time+100000;q.role=q.id==1?"thief":"staff";q.pos=new Point(240,240);}
            p[0].pos=new Point(245,240);
            p[2].pos=new Point(250,240);
            p[3].pos=new Point(690,240);
            p[4].pos=Controls[1].at;p[4].camera=time+25000;
            var actor=p[1];var victim=p[2];
            (p[0],p[observer])=(p[observer],p[0]);
            m.Knock(actor,victim);
            foreach(int ms in new[]{0,600,1199,1200,4999,5000}){
                m.now=time+ms;
                var view=m.Render();
                var f=(MuseumFloor)view.activity;
                var signal=f.impact;
                Emit(new{eventCase=ms,observer,caption=view.detail.Contains("knocked out"),signal.opacity,
                    signal.radius,signal.at.x,signal.at.y});
            }
        }
        var game=new MuseumMatch("cat",()=>time,new Random(41));
        var intro=game.Step(-1);
        var live=game.Step(Array.IndexOf(intro.options,"Enter museum"));
        ((MuseumFloor)live.activity).target=end;
        var ping=((MuseumFloor)game.Step(-2).activity).ping;
        Require(ping.opacity==1&&ping.radius==6&&ping.at.Equals(end),"Tap signal");
        time+=300;ping=((MuseumFloor)game.Step(-2).activity).ping;
        Require(ping.opacity==.5f&&ping.radius==12.5f,"Tap fade");
        time+=300;Require(((MuseumFloor)game.Step(-2).activity).ping.opacity==0,"Tap expiry");
    }
}
