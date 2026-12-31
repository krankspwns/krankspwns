using System;
using System.Linq;

partial class Parity {
    static void CheckTarot(){
        for(int tier=1;tier<=3;tier++){
            var hands=Enumerable.Range(0,12).Select(i=>new[]{i<tier?"AS":i<8?"8D":"3C"}).ToArray();
            var board=new CrownShowdown(13,0,CrownRules.Evaluate(0,hands),hands,new string[12]);
            Check(board.style=="cards"&&board.tier==tier&&board.mark=="cardcut");
            var deck=board.tarot;
            Check(board.targets.SequenceEqual(new[]{8,9,10})&&deck.Count==4+tier*2&&deck.Cuts==2*tier);
            float pause=tier==3?.115f:.085f;
            Check(Math.Abs(board.Contact(11)-board.Contact(10)-1.14f-pause*1.84f)<.0001f);
            for(int i=0;i<3;i++){
                var h=deck.hands[i];
                float impact=board.Contact(i+8)-board.cascade;
                Check(Math.Abs(impact-1.06f-i*(.45f+pause*1.84f))<.0001f);
                Check(Math.Abs(deck.Clock(impact+pause)-h.hit)<.0001f);
                CrownTarot.Pose At(float t)=>new CrownTarot.Pose(h,t,tier);
                Check(At(.15f).hero==0&&At(.76f).hero==1&&At(.76f).ring==1);
                Check(Math.Abs(At(.91f).fall-.25f)<.0001f&&At(1.43f).alpha==0);
                Check(Math.Abs(At(1.061f).x-h.x)<.001f&&Math.Abs(At(1.061f).y-h.y)<.001f);
                for(int j=0;j<deck.Count;j++){
                    var start=deck.Card(h,0,j);
                    Check(start.x==deck.sourceX&&start.y==deck.sourceY);
                    var orbit=deck.Card(h,.76f,j);
                    var prior=deck.Card(h,.75f,j);
                    float dx=orbit.x-h.x,dy=(orbit.y-h.y)/.86f;
                    bool outer=tier==1||j%2==0;
                    Check(Math.Abs(Math.Sqrt(dx*dx+dy*dy)-(outer?144:95.04))<.001);
                    Check(((prior.x-h.x)*(orbit.y-h.y)-(prior.y-h.y)*(orbit.x-h.x)>0)==outer);
                    var mid=deck.Card(h,.91f,j);
                    Check(Math.Abs(mid.x-h.x-dx*.75f)<.001f&&mid.width==1);
                    var end=deck.Card(h,1.061f,j);
                    Check(end.x==h.x&&end.y==h.y);
                }
            }
        }
    }
}
