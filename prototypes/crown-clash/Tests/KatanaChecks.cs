using System;
using System.Linq;

partial class Parity {
    static void CheckKatana(){
        for(int tier=1;tier<=3;tier++){
            var hands=Enumerable.Range(0,12).Select(i=>new[]{i<tier?"AS":i<8?"8D":"3C"}).ToArray();
            var board=new CrownShowdown(16,0,CrownRules.Evaluate(0,hands),hands,new string[12]);
            Check(board.style=="katana"&&board.tier==tier&&board.mark=="katana");
            Check(board.targets.SequenceEqual(new[]{8,9,10}));
            Check(Math.Abs(board.Contact(11)-board.Contact(10)-.65f)<.0001f);
            float hit=tier==1?1.805f:tier==2?1.99f:2.36f;
            Check(Math.Abs(board.Contact(8)-board.cascade-hit)<.0001f);
            for(int i=0;i<3;i++){
                float release=board.Contact(i+8)-board.cascade;
                CrownKatana At(float t,int side=1)=>new CrownKatana(t,tier,i,side);
                if(i==0){
                    Check(At(.42f).Lift==1&&Math.Abs(At(.7f).DrawProgress-.5f)<.001f&&At(1).DrawProgress==1);
                    Check(At(1.28f).Retreat>.96f&&At(1.412f).Split==0&&At(1.42f).Split>0);
                }else{
                    float prev=board.Contact(i+7)-board.cascade;
                    Check(At(prev+.159f).clock<0&&At(prev+.161f).clock>0);
                }
                Check(At(release-.01f).Split==1&&At(release+.01f).Split==0);
                Check(At(release+.1f).BurstAge==0&&At(release+.11f).BurstAge>0);
                int count=tier==3?4:tier;
                Check(CrownKatana.Cuts(tier)==count);
                for(int j=0;j<count;j++){
                    float mid=release-.265f-(count-1-j)*.185f-(j==0?.1275f:.0925f);
                    var swing=At(mid);
                    Check(Math.Abs(swing.Swing(j)-.5f)<.001f&&swing.Alpha(j)==1&&swing.Swipe(j)>0);
                    Check(swing.Angle(j)==-At(mid,-1).Angle(j));
                }
            }
        }
    }
}
