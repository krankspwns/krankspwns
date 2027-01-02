using System;
using System.Linq;

partial class Parity {
    static void CheckSharks(){
        for(int tier=1;tier<=3;tier++){
            var hands=Enumerable.Range(0,12).Select(i=>new[]{i<tier?"AS":i<8?"8D":"3C"}).ToArray();
            var board=new CrownShowdown(11,0,CrownRules.Evaluate(0,hands),hands,new string[12]);
            Check(board.style=="shark"&&board.tier==tier&&board.mark=="bitten");
            Check(board.targets.SequenceEqual(new[]{8,9,10})&&board.Contact(10)==board.Contact(11));
            for(int i=0;i<3;i++){
                float start=.45f*i;
                Check(Math.Abs(board.Contact(8+i)-board.cascade-start-3.7508f)<.0001f);
                for(int count=1;count<=3;count++)foreach(int dir in new[]{1,-1}){
                    CrownShark At(float t)=>new CrownShark(start+t,i,tier,count,dir,400,350);
                    Check(!At(-.01f).visible&&At(.7f).Fins==tier&&At(1.55f).sink>0&&At(1.7f).Fins==0);
                    Check(!At(2).body&&At(2.04f).body&&At(2.8f).JawPose==3);
                    for(int n=0;n<count;n++){
                        int card=dir==1?n:count-1-n;
                        float t=3.11f+n*.6608f;
                        Check(Math.Abs(CrownShark.Bite(card,count,dir)-t)<.0001f);
                        var hit=At(t+.001f);
                        Check(hit.JawPose==0&&hit.scrap>.99f);
                        Check(Math.Abs(hit.x+dir*112*hit.size-(400+44*card-dir*8.4f))<.001f);
                        Check(Math.Abs(hit.y+13*hit.size-(350-3.66f))<.001f);
                        Check(Math.Abs(At(t+.11f).x-hit.x)<.001f);
                    }
                    float release=3.7508f+(count-1)*.6608f;
                    Check(At(release+.55f).body&&!At(release+.57f).body);
                    Check(At(release+.81f).water>.45f&&!At(release+1.07f).visible);
                }
            }
        }
        Check(CrownShark.Direction(0,4)==1&&CrownShark.Direction(3,4)==-1&&CrownShark.Direction(1,3)==1);
    }
}
