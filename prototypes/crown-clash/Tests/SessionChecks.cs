using System;
using System.Linq;
using System.Text.Json;

sealed partial class CrownMatch {
    public static void CheckSession(){
        long t=10000;
        var m=new CrownMatch("fox",new Random(100),()=>t);
        m.Step(-1);
        for(int round=1;round<=50;round++){
            t+=round%2==0?5000:16000;
            m.Step(7);
            for(int i=0;i<4;i++)m.Step((round+i)%4);
            var rows=new object[4];
            for(int i=0;i<4;i++){
                m.Step(0);
                var result=m.verdict;
                rows[i]=new{result.penalty,result.losers,hands=m.shownHands,picks=m.seats.Select(s=>m.calls[s,i]).ToArray()};
            }
            var v=m.Step(0);
            if(!v.secret.Contains(round+" deals"))throw new Exception("Session");
            Console.WriteLine(JsonSerializer.Serialize(new{sessionCase=true,round,m.late,rows,
                wins=m.wins.Take(4),stats=m.session.Take(4).Select(r=>new{r.pen,r.rounds,r.rows,r.streak,r.best,r.calls,r.hits,r.title})}));
            m.Step(0);
        }
    }
}
