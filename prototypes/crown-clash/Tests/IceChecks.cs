using System;
using System.Linq;

partial class Parity {
    static void CheckIce(){
        for(int tier=1;tier<=3;tier++){
            var hands=Enumerable.Range(0,12).Select(i=>new[]{i<tier?"AS":i<8?"8D":"3C"}).ToArray();
            var result=CrownRules.Evaluate(0,hands);
            var show=new CrownShowdown(1,0,result,hands,new string[12]);
            Check(show.style=="ice"&&show.tier==tier&&show.mark=="frozen");
            Check(show.targets.SequenceEqual(new[]{8,9,10})&&result.losers.Length==4);
            Check(show.Contact(10)==show.Contact(11));
            float start=0;
            for(int i=0;i<3;i++){
                CrownIce At(float seconds)=>new CrownIce(start+seconds,tier,3,false);
                float charge=i==0?.76f:.41f,land=charge+.57f,shatter=land+1.005f;
                Check(At(.1f).index==i&&At(charge).Satellites==tier+2);
                Check(At(charge).grow>.999f&&At(charge+.22f).pull>.999f);
                Check(Math.Abs(At(land-.175f).flight-.25f)<.0001f);
                Check(At(land).flight>.999f&&At(land).Length>.62f);
                var encased=At(land+.86f);
                Check(encased.Length==0&&encased.Peaks==4+2*tier);
                Check(Enumerable.Range(0,encased.Peaks).All(j=>encased.Peak(j)==1));
                Check(At(shatter-.001f).sinceHit<0&&At(shatter+.001f).sinceHit>0);
                Check(At(shatter+.07f).Fragments==(tier==3?26:16));
                Check(Math.Abs(show.Contact(8+i)-show.cascade-start-shatter)<.0001f);
                start+=shatter+.74f;
            }
            for(int tick=-20;tick<=10000;tick+=5){
                float time=tick/1000f;
                var frame=new CrownIce(time,tier,3,false);
                Check(!new CrownIce(time,tier,3,true).Visible);
                if(frame.Visible)Check(frame.index<3&&time>=0&&time<start+.0001f&&frame.Length>=0&&frame.Length<=1);
            }
            Check(!new CrownIce(start+.001f,tier,3,false).Visible);
        }
    }
}
