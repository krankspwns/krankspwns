using System;
using System.Linq;

partial class Parity {
    static void CheckCannons(){
        for(int tier=1;tier<=3;tier++){
            var hands=Enumerable.Range(0,12).Select(i=>new[]{i<tier?"AS":i<8?"8D":"3C"}).ToArray();
            var result=CrownRules.Evaluate(0,hands);
            var show=new CrownShowdown(12,0,result,hands,new string[12]);
            Check(show.style=="cannon"&&show.tier==tier&&show.mark=="hole");
            Check(show.targets.SequenceEqual(new[]{8,9,10})&&result.losers.Length==4);
            Check(show.Contact(11)==show.Contact(10));
            float impact=tier==3?1.98f:1.64f;
            for(int i=0;i<3;i++){
                float start=i*(impact+1.2f);
                CrownCannon At(float t)=>new CrownCannon(t+start,tier,3,false);
                Check(At(.28f).index==i&&At(.28f).offset>0&&At(.53f).offset==0);
                Check(At(1.099f).fuse>.99f&&!At(1.099f).Flying&&At(1.101f).recoil>.26f);
                Check(At(1.21f).Flying&&At(1.21f).recoil<0);
                Check(At(1.21f).Guns==(tier==1?1:2));
                if(tier==3){
                    Check(At(1.439f).Opening&&At(1.439f).progress>.99f);
                    Check(!At(1.441f).Opening&&At(1.441f).progress<.01f&&At(1.441f).sinceHit<.01f);
                }
                Check(Math.Abs(show.Contact(8+i)-show.cascade-start-impact)<.0001f);
                Check(At(impact-.001f).Flying&&!At(impact+.001f).Flying&&At(impact+.001f).sinceHit<.002f);
                Check(At(impact+.49f).offset==0&&At(impact+.7f).offset>.9f&&!At(impact+.91f).Visible);
                Check(!new CrownCannon(start+1.2f,tier,3,true).Visible);
            }
            for(int n=2;n<=12;n++)for(int i=0;i<n;i++){
                float scale=Math.Min(1,5.7f/n);
                float x=(i-(n-1)*.5f)*1.95f*scale,y=.42f+.77f*scale;
                for(int gun=0;gun<(tier==1?1:2);gun++){
                    var a=new CrownCannon.Aim(tier,gun,x,y);
                    Check(tier==1?x*a.side<=0:a.side==(gun==0?-1:1));
                    Check(Math.Abs(a.At(1).x-x)<.00001f&&Math.Abs(a.At(1).y-y)<.00001f);
                    Check((x-a.muzzleX)*a.dx+(y-a.muzzleY)*a.dy>0);
                    for(int step=0;step<=100;step++){
                        var p=a.At(step*.01f);
                        Check(Math.Abs(p.x)<5.5f&&p.y>.4f&&p.y<2.45f);
                    }
                }
            }
        }
    }
}
