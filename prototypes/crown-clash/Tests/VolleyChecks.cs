using System;
using System.Linq;

partial class Parity {
    static void CheckVolley(){
        for(int tier=1;tier<=3;tier++){
            // Deal two, low-card row and four losses select swords. Only three seats animate.
            var hands=Enumerable.Range(0,12).Select(i=>new[]{i<tier?"2D":i<8?"5C":"KH"}).ToArray();
            var result=CrownRules.Evaluate(1,hands);
            var board=new CrownShowdown(2,1,result,hands,new string[12]);
            Check(board.style=="swords"&&board.tier==tier&&board.targets.SequenceEqual(new[]{8,9,10}));
            Check(result.losers.SequenceEqual(new[]{8,9,10,11})&&board.Contact(11)==board.Contact(10));
            for(int j=0;j<3;j++){
                float start=2.72f*j;
                Check(Math.Abs(board.Contact(j+8)-board.cascade-start-1.74f)<.0001f);
                CrownVolley At(float seconds)=>new CrownVolley(start+seconds,tier,3,false);
                var charged=At(.62f);
                Check(charged.Visible&&charged.index==j&&charged.count==3+2*tier);
                for(int i=0;i<charged.count;i++){
                    float u=charged.Spread(i),arrival=.62f+.66f*(.54f+Math.Abs(u)*.36f);
                    Check(Math.Abs(u+charged.Spread(charged.count-1-i))<.0001f);
                    Check(charged.Draw(u)>.999f&&At(arrival-.001f).Flight(u)<1&&At(arrival+.001f).Flight(u)==1);
                    Check(At(arrival+.11f).Spark(u)>.49f&&At(arrival+.11f).Spark(u)<.51f);
                }
                Check(At(1.28f).Summon==1&&At(1.73f).Dive<1&&At(1.741f).Dive==1);
                Check(At(2.19f).Visible&&!At(2.21f).Visible);
            }
            for(int tick=-30;tick<=8400;tick+=10){
                float t=tick/1000f;
                var frame=new CrownVolley(t,tier,3,false);
                Check(!new CrownVolley(t,tier,3,true).Visible);
                if(frame.Visible)Check(frame.index>=0&&frame.index<3&&t>=0&&t<7.65f);
            }
        }
    }
}
