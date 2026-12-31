using System;
using System.Linq;

partial class Parity {
    static void CheckEagle(){
        for(int tier=1;tier<=3;tier++){
            var hands=Enumerable.Range(0,12).Select(i=>new[]{i<tier?"AS":i<8?"8D":"3C"}).ToArray();
            var board=new CrownShowdown(3,0,CrownRules.Evaluate(0,hands),hands,new string[12]);
            Check(board.style=="eagle"&&board.tier==tier&&board.mark=="claws");
            var bird=board.eagle;
            Check(board.targets.SequenceEqual(new[]{8,9,10})&&bird.Count==1+tier*2);
            Check(Math.Abs(board.Contact(11)-board.Contact(10)-.76f)<.0001f);
            Check(Math.Abs(bird.Release(0)-(tier==3?1.6416f:tier==2?1.5448f:1.4748f))<.0001f);
            for(int i=0;i<3;i++){
                var f=bird.flights[i];
                Check(Math.Abs(board.Contact(i+8)-board.cascade-bird.Release(i))<.0001f);
                Check(Math.Abs(bird.Clock(bird.Impact(i)+.09f)-f.hit)<.0001f);
                Check(Math.Abs(bird.Clock(bird.Release(i))-f.hit-bird.bank)<.0001f);
                CrownEagle.Pose At(float t)=>new CrownEagle.Pose(bird,f,t);
                Check(At(f.start).x==bird.sourceX&&At(f.start).y==bird.sourceY);
                Check(At(f.start+.6f).dive==0&&At(f.start+.75f).dive>0);
                var hit=At(f.hit);
                Check(Math.Abs(hit.x-f.x)<.001f&&Math.Abs(hit.y-f.y+30)<.001f&&hit.dive==1);
                Check(At(f.hit+bird.bank+.49f).alpha==0);
                for(int j=0;j<bird.Count;j++){
                    float time=bird.CutTime(i,j);
                    Check(time<bird.Release(i)&&Math.Abs(bird.Cut(j).offset)<=42);
                    Check(bird.Recoil(time,out int target)==0&&target==i);
                }
                for(int j=0;j<220;j++)Check(At(f.start+.01f*j).frame>=0&&At(f.start+.01f*j).frame<30);
            }
        }
    }
}
