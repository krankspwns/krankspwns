using System;
using System.Linq;

partial class Parity {
    static void CheckNinja(){
        for(int tier=1;tier<=3;tier++){
            var hands=Enumerable.Range(0,12).Select(i=>new[]{i<tier?"AS":i<8?"8D":"3C"}).ToArray();
            var board=new CrownShowdown(4,0,CrownRules.Evaluate(0,hands),hands,new string[12]);
            Check(board.style=="ninja"&&board.tier==tier&&board.mark=="sliced");
            Check(board.targets.SequenceEqual(new[]{8,9,10})&&board.Contact(11)==board.Contact(10));
            for(int i=0;i<3;i++){
                float start=i*.45f;
                CrownNinja At(float t)=>new CrownNinja(start+t,tier,i);
                Check(!At(-.01f).Visible&&!At(3.81f).Visible&&At(.1f).Visible);
                Check(Math.Abs(At(1.59f).clock-1.54f)<.0001f&&Math.Abs(At(2.55f).clock-2.36f)<.0001f);
                Check(At(2.469f).Giants==0&&At(2.471f).Giants==(tier==1?1:2)&&At(3.013f).Giants==0);
                var ring=At(1.9f);
                Check(ring.Count==(tier==1?10:tier==2?16:22));
                for(int j=0;j<ring.Count;j++){
                    var a=ring.Offset(j);
                    var b=At(2.48f).Offset(j);
                    float r=j%2==0?118:tier==1?138:176;
                    Check(Math.Abs(Math.Sqrt(a.x*a.x+a.y*a.y/.64)-r)<.001);
                    Check(Math.Abs(Math.Sqrt(b.x*b.x+b.y*b.y)-16)<.001);
                    Check(ring.Launch(j)>=.68f&&ring.Launch(j)<1);
                }
                float hit=tier==1?3.1928f:tier==2?3.2628f:3.3528f;
                Check(Math.Abs(board.Contact(i+8)-board.cascade-start-hit)<.0001f);
                for(int j=0;j<tier*2+1;j++){
                    Check(At(3.012f+j*.055f).Fade(j)==0&&At(hit).Fade(j)>0&&At(3.805f).Fade(j)==0);
                    Check(Math.Abs(ring.Cut(j).offset)<=34);
                }
            }
        }
    }
}
