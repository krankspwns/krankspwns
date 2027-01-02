using System;
using System.Linq;

partial class Parity {
    static void CheckKitsune(){
        for(int tier=1;tier<=3;tier++){
            var hands=Enumerable.Range(0,12).Select(i=>new[]{i<tier?"AS":i<8?"8D":"3C"}).ToArray();
            var board=new CrownShowdown(9,0,CrownRules.Evaluate(0,hands),hands,new string[12]);
            Check(board.style=="kitsune"&&board.tier==tier&&board.mark=="foxfire");
            Check(board.targets.SequenceEqual(new[]{8,9,10}));
            Check(Math.Abs(board.Contact(11)-board.Contact(10)-.84f)<.0001f);
            var cast=board.kitsune;
            Check(cast.Count==2+tier*2&&cast.sourceX==(tier==1?77:640));
            for(int i=0;i<3;i++){
                var f=cast.flights[i];
                float impact=board.Contact(i+8)-board.cascade;
                Check(f.start==i*.45f&&f.leap==.66f);
                Check(Math.Abs(cast.Clock(impact)-f.hit)<.0001f);
                Check(Math.Abs(cast.Clock(impact+.08f)-f.hit)<.0001f);
                Check(cast.Clock(impact+.12f)>f.hit&&f.Open(f.start)==0&&f.Open(f.hit)==1);
                Check(f.Fade(f.hit+.47f)==1&&f.Open(f.hit+.47f)==0);
                var start=cast.Fox(f,f.start);
                Check(start.x==cast.sourceX&&start.y==cast.sourceY);
                for(int j=0;j<cast.Count;j++){
                    Check(cast.Land(j)<.62f&&(j==0||cast.Land(j)>cast.Land(j-1)));
                    var w=cast.Wisp(f,f.start+f.leap+cast.Land(j),j);
                    Check(Math.Abs(w.x-f.x)<.001f&&Math.Abs(w.y-f.y)<.001f);
                }
            }
            var far=new CrownKitsune(1,0,new[]{11,1},hands);
            Check(far.flights[0].leap>.80f&&far.flights[1].leap==.66f);
            Check(Math.Abs(far.Clock(far.Impact(1))-far.flights[1].hit)<.0001f);
        }
    }
}
