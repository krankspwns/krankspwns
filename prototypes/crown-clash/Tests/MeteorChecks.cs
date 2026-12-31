using System;
using System.Linq;

partial class Parity {
    static void CheckMeteors(){
        for(int tier=1;tier<=3;tier++){
            var hands=Enumerable.Range(0,12).Select(i=>new[]{i<tier?"AS":i<8?"8D":"3C"}).ToArray();
            var board=new CrownShowdown(18,0,CrownRules.Evaluate(0,hands),hands,new string[12]);
            Check(board.style=="meteors"&&board.tier==tier&&board.mark=="cracked");
            Check(board.targets.SequenceEqual(new[]{8,9,10})&&board.Contact(11)==board.Contact(10));
            for(int i=0;i<3;i++){
                float start=i*.45f;
                CrownMeteors At(float t)=>new CrownMeteors(start+t,tier,i,3,false);
                var s=At(1);
                Check(s.Visible&&s.Count==(tier==3?29:tier==2?22:14));
                Check(!At(-.01f).Visible&&!At(3.31f).Visible&&!new CrownMeteors(1,tier,i,3,true).Visible);
                Check(!new CrownMeteors(1,tier,i,i,false).Visible);
                for(int j=0;j<s.Count;j++){
                    var r=s.At(j);
                    Check(r.Equals(At(.4f).At(j))&&r.Frame(1)>=0&&r.Frame(1)<8);
                    Check(Math.Abs(r.Remaining(r.launch+r.duration*.5f)-.6464466f)<.0001f);
                    if(j<s.Small){
                        Check(!r.giant&&!r.final&&r.duration>=.34f&&r.duration<=.48f);
                        Check(Math.Abs(r.x)<=190&&r.y>=-140&&r.y<=170&&r.Hit<1.73f);
                    }else if(!r.final)Check(tier==2&&r.giant&&Math.Abs(r.Hit-1.88f)<.0001f&&At(1.88f).sinceHit<0);
                    else{
                        Check(r.giant&&Math.Abs(r.Hit-(tier==2?1.96f:2))<.0001f);
                        Check(Math.Abs(board.Contact(i+8)-board.cascade-start-r.Hit)<.0001f);
                        Check(At(r.Hit-.001f).sinceHit<0&&At(r.Hit+.001f).sinceHit>0);
                    }
                }
            }
        }
    }
}
