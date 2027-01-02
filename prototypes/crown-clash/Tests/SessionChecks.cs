using System;
using System.Linq;
using System.Text.Json;

sealed partial class CrownMatch {
    public static void CheckSession(){
        var tied=new[]{3,1,1,7,3};
        if(!Enumerable.Range(0,5).Select(i=>CrownBoard.Place(tied,i)).SequenceEqual(new[]{3,1,1,5,3})||
           CrownBoard.Place(new[]{4,4,4},1)!=0)throw new Exception("Deal places");
        var names=new[]{"Zoo","Ann","Bob","Ted"};
        var entries=new[]{
            new CrownBoard.Entry(0,3,4,2,2,4,1),new CrownBoard.Entry(1,3,4,1,3,5,2),
            new CrownBoard.Entry(2,2,4,1,3,6,1),new CrownBoard.Entry(3,1,5,1,3,5,1)};
        var board=new CrownBoard(7,entries,names);
        if(!board.ranks.SequenceEqual(new[]{1,1,3,4})||board.order[0].seat!=1||
            board.most!="Ann & Zoo"||board.caller!="Ann & Ted"||board.clean!="")throw new Exception("Shared medals");
        var blank=new CrownBoard(1,new CrownBoard.Entry[4],names);
        if(blank.most!=""||blank.caller!=""||blank.clean!="")throw new Exception("Empty awards");
        long t=10000;
        var m=new CrownMatch("fox",new Random(100),()=>t);
        m.Step(-1);
        for(int round=1;round<=50;round++){
            t+=round%2==0?5000:16000;
            m.ReadyForTest();
            for(int i=0;i<4;i++)m.Step((round+i)%4);
            var rows=new object[4];
            for(int i=0;i<4;i++){
                m.Step(0);
                var result=m.verdict;
                rows[i]=new{result.penalty,result.losers,hands=m.shownHands,picks=m.seats.Select(s=>m.calls[s,i]).ToArray()};
            }
            var v=m.Step(0);
            var snapshot=((CrownCallSheet)v.activity).board;
            if(snapshot.deals!=round||snapshot.order.Length!=4)throw new Exception("Missing session board");
            foreach(var e in snapshot.order){
                var r=m.session[e.seat];
                if(e.hits!=r.hits||e.calls!=r.calls||e.points!=r.pen||e.best!=r.best||e.rows!=r.rows||e.wins!=m.wins[e.seat])
                    throw new Exception("Scoreboard mismatch");
            }
            if(!v.secret.Contains(round+" deals"))throw new Exception("Session");
            Console.WriteLine(JsonSerializer.Serialize(new{sessionCase=true,round,m.late,rows,
                standings=snapshot.latest.Select(e=>new{e.seat,e.rank,e.points,e.rows,e.hits,e.calls,e.late,e.wins,e.title}),
                wins=m.wins.Take(4),stats=m.session.Take(4).Select(r=>new{r.pen,r.rounds,r.rows,r.streak,r.best,r.calls,r.hits,r.title})}));
            m.Step(0);
        }
    }
}
