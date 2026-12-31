using System;
using System.Linq;

partial class Parity {
    static void CheckBlackHole(){
        for(int tier=1;tier<=3;tier++){
            var hands=Enumerable.Range(0,12).Select(i=>new[]{i<tier?"AS":i<8?"8D":"3C"}).ToArray();
            var board=new CrownShowdown(15,0,CrownRules.Evaluate(0,hands),hands,new string[12]);
            Check(board.style=="blackhole"&&board.tier==tier&&board.mark=="warp");
            Check(board.targets.SequenceEqual(new[]{8,9,10}));
            Check(Math.Abs(board.Contact(11)-board.Contact(10)-1.5f)<.0001f);
            for(int i=0;i<3;i++){
                float start=i*2.47f;
                CrownBlackHole At(float t)=>new CrownBlackHole(start+t,tier,i);
                float radius=tier==3?92:tier==2?76:62;
                Check(At(-.1f).radius==0&&Math.Abs(At(.325f).radius-radius*.5f)<.001f);
                Check(At(.651f).Charging&&At(1.599f).Tile().scale<.562f&&At(1.61f).Tile()==(1,0,1));
                Check(Math.Abs(At(1.71f).radius-(radius+4)*.75f)<.001f);
                Check(Math.Abs(board.Contact(i+8)-board.cascade-start-1.82f)<.0001f);
                Check(At(1.83f).radius==0&&At(1.919f).after==0&&At(1.94f).after>0==(tier<3));
                Check(At(3.32f).after>1.15f&&At(2).Burst==46+tier*16);
                for(int j=0;j<183;j++)Check(At(j*.01f).Frame/8==tier-1);
            }
        }
    }
}
