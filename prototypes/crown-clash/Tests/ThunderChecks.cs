using System;
using System.Linq;

partial class Parity {
    static void CheckThunder(){
        for(int tier=1;tier<=3;tier++){
            var hands=Enumerable.Range(0,12).Select(i=>new[]{i<tier?"AS":i<8?"8D":"3C"}).ToArray();
            var board=new CrownShowdown(14,0,CrownRules.Evaluate(0,hands),hands,new string[12]);
            Check(board.style=="thunder"&&board.tier==tier&&board.mark=="zap");
            var storm=board.thunder;
            Check(board.targets.SequenceEqual(new[]{8,9,10}));
            Check(storm.Count==(tier==3?7:tier==2?5:4)&&storm.Arcs==8+tier*4);
            Check(Math.Abs(board.Contact(11)-board.Contact(10)-1.3f)<.0001f);
            Check(Math.Abs(storm.storms[0].Final-(tier==3?2.69f:tier==2?2.5f:2.12f))<.0001f);
            for(int i=0;i<3;i++){
                var s=storm.storms[i];
                Check(Math.Abs(s.times[0]-.98f-i*.45f)<.0001f);
                Check(Math.Abs(board.Contact(8+i)-board.cascade-s.Final-.2f)<.0001f);
                Check(Math.Abs(storm.Clock(s.Final+.08f)-s.clocks[storm.Count-1])<.0001f);
                Check(s.Appearance(s.start)==0&&s.Appearance(s.start+.77f)==1);
                for(int j=0;j<storm.Count;j++){
                    Check(Math.Abs(storm.Clock(s.times[j])-s.clocks[j])<.0001f);
                    if(j>0)Check(Math.Abs(s.clocks[j]-storm.Clock(s.times[j-1]+storm.Wait)-storm.Wind)<.0001f);
                    Check(storm.Recoil(s.times[j],out int seat)==0&&seat==i);
                    Check(Math.Abs(s.Source(j)-s.cx)<=45&&Math.Abs(s.Target(j)-s.x)<=18);
                }
                for(int j=0;j<storm.Arcs;j++)
                    Check(Math.Abs(storm.ArcAge(s,storm.Clock(s.Release+j*.065f),j))<.0001f);
            }
        }
    }
}
