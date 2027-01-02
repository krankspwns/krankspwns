using System;
using System.Linq;

partial class Parity {
    static void CheckWolf(){
        for(int tier=1;tier<=3;tier++){
            var hands=Enumerable.Range(0,12).Select(i=>new[]{i<tier?"AS":i<8?"8D":"3C"}).ToArray();
            var board=new CrownShowdown(2,0,CrownRules.Evaluate(0,hands),hands,new string[12]);
            Check(board.style=="wolf"&&board.tier==tier&&board.mark=="wolfclaw");
            Check(board.targets.SequenceEqual(new[]{8,9,10}));
            var pack=board.wolf;
            float pause=tier==3?.12f:.09f;
            Check(Math.Abs(board.Contact(11)-board.Contact(10)-1.22f-pause*1.84f)<.0001f);
            Check(pack.Claws==tier+2&&pack.sourceX==(tier==1?77:640));
            for(int i=0;i<3;i++){
                var s=pack.strikes[i];
                float hit=board.Contact(i+8)-board.cascade;
                Check(Math.Abs(hit-1.15f-i*(.45f+1.84f*pause))<.0001f);
                Check(Math.Abs(pack.Clock(hit+pause)-s.hit)<.0001f);
                Check(s.facing==(i<2?-1:1));
                CrownWolf.Pose At(float t)=>new CrownWolf.Pose(pack,s,s.start+t);
                Check(At(0).x==pack.sourceX&&At(0).y==pack.sourceY);
                Check(Math.Abs(At(.76f).x-s.apexX)<.001f&&At(.76f).moon==1);
                var bite=At(1.15f);
                Check(Math.Abs(bite.x+s.facing*109*s.snap-s.x)<.001f);
                Check(Math.Abs(bite.y+(109*Math.Sin(s.pitch*.58f)-14)*s.snap-s.y)<.001f);
                Check(At(1.6f).alpha==0&&At(1.6f).moon==0);
                for(int n=0;n<pack.Claws;n++){
                    Check(pack.Offset(n)==-pack.Offset(pack.Claws-1-n));
                    Check(Math.Abs(pack.ClawAge(pack.Clock(hit+n*.045f),i,n))<.0001f);
                }
                for(int n=0;n<=160;n++)Check(At(n*.01f).frame>=0&&At(n*.01f).frame<20);
            }
        }
    }
}
