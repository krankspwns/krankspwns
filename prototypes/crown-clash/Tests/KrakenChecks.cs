using System;
using System.Linq;

partial class Parity {
    static void CheckKraken(){
        // Legacy buildTentaclePts at 1105 ms, step 11 of 16, half squeeze.
        // Coordinates use the clipped 1280-wide board, with seat 8 at (192,580).
        (float x,float y)[][] samples={
            new[]{(300.318f,376.472f),(542.613f,374.432f),(319.406f,517.346f),(529.242f,529.216f)},
            new[]{(294.280f,371.991f),(548.589f,369.703f),(309.802f,516.614f),(537.458f,527.932f),
                (359.491f,549.678f),(490.581f,552.450f)},
            new[]{(281.325f,360.239f),(561.387f,356.869f),(280.740f,406.825f),(575.398f,405.959f),
                (304.558f,518.982f),(542.636f,530.544f),(356.563f,553.592f),(493.474f,556.186f)}
        };
        for(int tier=1;tier<=3;tier++){
            var hands=Enumerable.Range(0,12).Select(i=>new[]{i<tier?"AS":i<8?"8D":"3C"}).ToArray();
            var board=new CrownShowdown(6,0,CrownRules.Evaluate(0,hands),hands,new string[12]);
            Check(board.style=="kraken"&&board.tier==tier&&board.mark=="inked");
            var boss=board.kraken;
            Check(board.targets.SequenceEqual(new[]{8,9,10})&&boss.Count==2+tier*2&&boss.Back==(tier==3?4:2));
            float pause=tier==3?.115f:.09f;
            Check(Math.Abs(board.Contact(11)-board.Contact(10)-1.22f-pause*1.84f)<.0001f);
            for(int i=0;i<3;i++){
                var s=boss.strikes[i];
                float impact=board.Contact(i+8)-board.cascade;
                Check(Math.Abs(impact-1.31f-i*(.45f+pause*1.84f))<.0001f);
                Check(Math.Abs(boss.Clock(impact+pause)-s.hit)<.0001f);
                CrownKraken.Pose At(float age)=>new CrownKraken.Pose(s,s.start+age);
                Check(At(.1f).reach==0&&At(.9f).reach==1&&At(.9f).rise==1);
                Check(Math.Abs(At(1.105f).squeeze-.5f)<.0001f&&At(1.76f).alpha==0);
                var p=At(1.31f);
                for(int j=0;j<boss.Count;j++){
                    if(i==0){
                        var actual=At(1.105f).Point(boss,j,11,1.105f);
                        var expected=samples[tier-1][j];
                        Check(Math.Abs(actual.x-expected.x)<.002f&&Math.Abs(actual.y-expected.y)<.002f);
                    }
                    var tip=p.Point(boss,j,16,impact);
                    Check(Math.Abs(tip.x-s.x)<26&&Math.Abs(tip.y-s.y)<26);
                    var root=p.Point(boss,j,0,impact);
                    Check(Math.Abs(root.x-p.x)<52&&Math.Abs(root.y-p.y)<21);
                    Check(boss.Width(j)>=15&&boss.Width(j)<=20);
                }
            }
        }
    }
}
