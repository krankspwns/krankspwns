using System;
using System.Linq;

sealed partial class CrownMatch {
    public static void CheckClocks(){
        long t=10000;
        var m=new CrownMatch("cat",new Random(25),()=>t);
        var v=m.Step(-1);
        void Check(bool ok,string key){if(!ok)throw new Exception("Crown "+key+" / "+v.phase);}
        void Click(int i){v=m.Step(i);}
        for(int i=0;i<6;i++){
            Click(9);Click(5);Click(6);Click(4);
            var initial=v.cards;
            int limit=timers[m.pace];
            if(limit>0){
                t+=limit*1000-1;Click(1);Check(v.selected==1,"early timeout");
                t++;Click(3);Check(m.late==0&&m.picks==0&&initial.SequenceEqual(m.cards[0]),"stale swap");
            }else{
                t+=200000;Click(-2);Check(v.cards!=null,"unlimited");
                Click(7);
            }
            Check(m.score[0]==1&&v.cards==null&&!v.detail.Contains("JK"),"late point and ready privacy");
            Click(0);Click(1);t+=windows[m.window]*1000-1;Click(-2);
            Check(m.guessing&&v.hits==null,"early reveal");
            t++;Click(2);Check(!m.guessing&&m.calls[0,2]==-1&&m.calls[0,3]==-1,"expired pick");
            for(int j=0;j<4;j++){
                var before=m.score.ToArray();var wins=m.wins.ToArray();
                Click(-2);Click(-2);
                Check(m.row==j&&before.SequenceEqual(m.score)&&wins.SequenceEqual(m.wins),"duplicate score");
                var strike=(CrownStrike)v.activity;
                Check(!strike.champions.Intersect(v.hits).Any(),"friendly fire");
                Click(0);
            }
            Check(m.row==4,"standings");Click(0);
        }
        Click(7);Check(m.late==3&&m.score[3]==1,"bot finishes last");
        Click(0);Click(1);Click(2);Click(3);
        Check(m.callEnd==t+1200,"minimum window");
        t+=500;Click(2);Check(m.picks==1&&m.callEnd==m.fullEnd,"reopen call");
        t+=1500;Click(0);
        Check(m.calls[0,1]==1&&m.calls[0,2]==3&&m.callEnd==t+700,"edit preserves later calls");
        t+=699;Click(-2);Check(m.guessing,"early close");
        t++;Click(-2);Check(m.row==0&&!m.guessing,"automatic reveal");
        for(int i=0;i<4;i++)Click(0);
        Click(1);Click(0);Click(0);Click(4);
        Click(7);for(int i=0;i<4;i++)Click(1);
        for(int i=0;i<5;i++)Click(0);
        Check(m.row==4&&m.seats.Length==2&&v.detail.Split('\n').Length==2,"shrinking table");
    }
}
