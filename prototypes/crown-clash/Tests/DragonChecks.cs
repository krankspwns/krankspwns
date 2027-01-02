using System;
using System.Linq;

partial class Parity {
    static void CheckDragon(){
        for(int tier=1;tier<=3;tier++){
            var hands=Enumerable.Range(0,12).Select(i=>new[]{i<tier?"AS":i<8?"8D":"3C"}).ToArray();
            var board=new CrownShowdown(10,0,CrownRules.Evaluate(0,hands),hands,new string[12]);
            Check(board.style=="dragon"&&board.tier==tier&&board.mark=="burnt");
            var d=board.dragon;
            Check(board.targets.SequenceEqual(new[]{8,9,10})&&Math.Abs(board.Contact(11)-board.Contact(10)-.95f)<.0001f);
            for(int i=0;i<3;i++){
                var f=d.flights[i];
                Check(f.face==(i==2?1:-1)&&f.start==i*.45f);
                Check(Math.Abs(board.Contact(i+8)-board.cascade-d.Impact(i))<.0001f);
                Check(Math.Abs(d.Clock(d.Impact(i)+.06f)-f.hit)<.0001f);
                CrownDragon.Pose At(float t)=>new CrownDragon.Pose(d,f,t);
                Check(At(f.start).x==d.sourceX&&At(f.start).y==d.sourceY);
                float charge=f.start+f.entry;
                Check(At(charge-.01f).radius==0&&At(charge+.4f).radius>28);
                var shot=At(charge+.50001f);
                Check(Math.Abs(shot.ox-f.lx)<.02f&&Math.Abs(shot.oy-f.ly)<.02f);
                var hit=At(f.hit);
                Check(Math.Abs(hit.ox-f.x)<.001f&&Math.Abs(hit.oy-f.y)<.001f&&hit.radius==0);
                Check(At(f.hit+.96f).alpha==0&&At(f.hit-.01f).trail>1);
                for(int j=0;j<350;j++){
                    var p=At(f.start+.01f*j);
                    Check(p.frame>=0&&p.frame<16&&float.IsFinite(p.angle)&&p.alpha>=0&&p.alpha<=1);
                }
            }
        }
    }
}
