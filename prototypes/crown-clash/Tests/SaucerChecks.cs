using System;
using System.Linq;

partial class Parity {
    static void CheckSaucer(){
        for(int tier=1;tier<=3;tier++){
            var hands=Enumerable.Range(0,12).Select(i=>new[]{i<tier?"AS":i<8?"8D":"3C"}).ToArray();
            var result=CrownRules.Evaluate(0,hands);
            var show=new CrownShowdown(5,0,result,hands,new string[12]);
            Check(show.style=="ufo"&&show.tier==tier&&show.mark=="beam");
            Check(show.targets.SequenceEqual(new[]{8,9,10})&&result.losers.Length==4);
            Check(show.Contact(10)>10&&show.Contact(10)==show.Contact(11));
            Check(CrownShowdown.BoardAge(0,true)>show.Contact(11)&&CrownShowdown.BoardAge(0,false)==0);
            for(int i=0;i<3;i++){
                float start=4.08f*i;
                CrownSaucer At(float seconds)=>new CrownSaucer(start+seconds,tier,3,false);
                Check(At(.3f).index==i&&At(.3f).Ships==(tier==3?3:1));
                Check(At(.75f).Beam==0&&At(.94f).Beam==1);
                Check(At(1.47f).focus==0&&At(1.761f).focus==1);
                Check(At(2.14f).power==0&&At(2.859f).power>.99f&&At(2.859f).Rays==0);
                Check(At(2.861f).Rays==(tier==1?1:3)&&At(3.145f).Rays==1&&At(3.161f).Rays==0);
                Check(At(3.67f).Visible&&!At(3.69f).Visible);
                Check(Math.Abs(show.Contact(8+i)-show.cascade-start-2.86f)<.0001f);
                Check(!new CrownSaucer(start+2.99f,tier,3,true).Visible);
            }
            for(int n=2;n<=12;n++)for(int i=0;i<n;i++){
                float x=(i-(n-1)*.5f)*1.95f*Math.Min(1,5.7f/n);
                for(int ms=760;ms<=3100;ms+=10){
                    var u=new CrownSaucer(ms*.001f,tier,1,false);
                    Check(Math.Abs(u.Aim(x))<=5.16f);
                    if(ms>1760)Check(Math.Abs(u.Aim(x)-x)<.0001f);
                    Check(Math.Abs(u.HullX(x))+(tier==3?1.76f:.8f*u.Size)<5.68f);
                }
            }
        }
        Check(CrownSaucer.Lift(.55f).height>.8f&&CrownSaucer.Lift(0).height==0&&CrownSaucer.Lift(1.11f).height==0);
    }
}
