using System;
using System.Linq;

sealed partial class TrainJourney {
    public static void FootfallChecks(){
        void Check(bool ok,string reason){if(!ok)throw new Exception(reason);}
        var samples=TrainFootfalls.Sound();
        Check(samples.Length*1000==TrainFootfalls.Rate*90&&samples[0]==0&&samples[^1]==0,"Footfall envelope");
        Check(samples.All(v=>Math.Abs(v)<.1)&&samples.Any(v=>Math.Abs(v)>.02),"Footfall level");
        foreach(int fps in new[]{30,60,120}){
            var cue=new TrainFootfalls();
            int count=0;
            for(int i=0;i<10*fps;i++)if(cue.Own(1d/fps,1))count++;
            Check(count==55,"Cadence at "+fps);
            Check(!cue.Own(.05,.4),"Idle footstep");
        }
        var pulse=new TrainFootfalls();
        var p=new TrainPatrol{figures=new (int,int,string)[]{(0,1,"Ally"),(2,0,null)}};
        Check(pulse.Nearby(p,1,.4,0)==null,"Range or ally leak");
        p.inside=true;
        Check(pulse.Nearby(p,2,.9,0)==null,"Heard movement inside");
        p.inside=false;
        Check(Math.Abs(pulse.Nearby(p,3,.5,0).Value-.975)<1e-6,"Offset missing");
        Check(pulse.Nearby(p,3.899,.5,0)==null,"Poll replayed warning");
        Check(pulse.Nearby(p,3.9,.5,Math.PI).Value<0,"Stereo direction");
        pulse.Reset();
        p.figures=new (int,int,string)[]{(-1,0,null)};
        Check(pulse.Nearby(p,0,0,0).Value<0,"Left side");
        Check(Math.Abs(pulse.Nearby(p,1,0,Math.PI/2).Value)<1e-6,"Looking along the aisle");
        p.figures=Array.Empty<(int,int,string)>();
        Check(pulse.Nearby(p,2,0,0)==null,"Stale figure");
        for(int i=-110;i<=110;i++){
            double yaw=i*Math.PI/180;
            var f=TrainWalk.Steering(0,-1,yaw);
            var r=TrainWalk.Steering(1,0,yaw);
            Check(Math.Abs(f.along*r.along+f.away*r.away)<1e-9,"Skewed movement");
            Check(Math.Abs(f.along*f.along+f.away*f.away-1)<1e-9,"Speed changed");
            Check(Math.Sign(f.along)==Math.Sign(i)&&r.along== -f.away,"Reversed input");
            double after=TrainWalk.Straighten(yaw,.016);
            Check(Math.Abs(after-yaw)<.04,"Abrupt turn");
            if(Math.Abs(i)<40)Check(after==yaw,"Unexpected steering assist");
        }
        var walk=new TrainWalk();
        walk.Sync(6,0);
        Check(walk.Move(.016,1e-6,1,true)==0,"Rounding moved a hidden player");
        Console.Error.WriteLine("Train steps: 221 headings, cue privacy, timing, stereo and 90 ms sample passed");
    }
}
