using System;
using System.Linq;

partial class Parity {
    static void CheckComet(){
        for(int tier=1;tier<=3;tier++){
            var hands=Enumerable.Range(0,12).Select(i=>new[]{i<tier?"AS":i<8?"8D":"3C"}).ToArray();
            var board=new CrownShowdown(7,0,CrownRules.Evaluate(0,hands),hands,new string[12]);
            Check(board.style=="comet"&&board.tier==tier&&board.mark=="crater");
            Check(board.targets.SequenceEqual(new[]{8,9,10})&&board.Contact(11)==board.Contact(10));
            for(int i=0;i<3;i++){
                float start=i*.45f;
                CrownComet At(float t)=>new CrownComet(start+t,tier,i,3,false);
                Check(Math.Abs(board.Contact(i+8)-board.cascade-start-1.81f)<.0001f);
                Check(!At(-.01f).Visible&&At(.85f).Flying&&Math.Abs(At(.85f).distance-.307786f)<.0001f);
                Check(!At(1.71f).Flying&&At(1.71f).sinceHit<0&&At(1.82f).sinceHit>0);
                Check(!At(2.02f).Supernova&&At(2.04f).Supernova==(tier==3)&&!At(2.58f).Supernova);
                Check(!At(3.12f).Visible&&!new CrownComet(start+1,tier,i,3,true).Visible);
                Check(new CrownComet(1,tier,i,3,false).Flying&&!new CrownComet(1,tier,i,i,false).Visible);
            }
        }
    }
}
