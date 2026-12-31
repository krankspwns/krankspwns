using System;
using System.Linq;
using System.Collections.Generic;
using System.Text.Json;
sealed partial class TrainJourney {
    public static void ClimbChecks(){
        var kinds=new HashSet<string>();
        foreach(uint seed in new uint[]{0,1,2,3,4,5,7,11,25,101,4123,87429,923013,2147483647}){
            var run=new TrainClimb(seed);
            var c=run.course;
            var samples=new List<double[]>();
            var r=run.player;
            foreach(var b in c.route){
                kinds.Add(b.kind);
                r.Place(b.x,b.y+.5,b.z);
                for(int i=0;i<32;i++)r.Step(1d/60,i/60d,.5,-.25,i==12);
                samples.Add(new[]{r.x,r.y,r.z,r.vx,r.vy,r.vz});
            }
            Console.WriteLine(JsonSerializer.Serialize(new{course=true,seed,c.theme,
                blocks=c.blocks.Select(b=>new{b.kind,b.x,b.y,b.z,b.wide,b.period,b.phase,b.ax,b.az,b.bx,b.bz,b.hx,b.hz}),samples}));
            foreach(var b in c.route.Where(b=>b.kind=="gold"||b.kind=="peak")){
                r.Place(b.x,b.y+.5,b.z);
                for(int i=0;i<8;i++)run.Step(1d/60,0,0,false);
                if(b.kind=="peak"){if(!run.summit)throw new Exception("No signal");break;}
                r.Place(-90,-3,-90);run.Step(.016,0,0,false);
                if(r.x!=b.x||r.z!=b.z||run.reached!=run.safe)throw new Exception("Checkpoint");
            }
            if(run.falls!=4)throw new Exception("Missing checkpoints");
        }
        if(kinds.Count!=9)throw new Exception(string.Join(",",kinds));
    }
}
