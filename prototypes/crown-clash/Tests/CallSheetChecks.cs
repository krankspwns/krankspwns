using System;
using System.Linq;
using static CrownCallSheet.Outcome;

sealed partial class CrownMatch {
    public static void CheckSheets(){
        int cells=0;
        for(int size=2;size<=12;size++){
            var m=new CrownMatch("fox",new Random(500+size),()=>1000);
            m.Step(-1);m.Step(9);
            while(m.count!=size)m.Step(m.count<size?1:0);
            m.Step(4);
            for(int deal=0;deal<10;deal++){
                var v=m.ReadyForTest();
                for(int r=0;r<4;r++){
                    if(!(v.activity is CrownCalls)||v.hits!=null)throw new Exception("Premature calls");
                    v=m.Step((deal+r)%size);
                }
                if(!(v.activity is CrownCalls))throw new Exception("Calls open before lock");
                var previous=m.score.ToArray();
                CrownCallSheet first=null;
                for(int r=0;r<4;r++){
                    v=m.Step(0);
                    var show=(CrownShowdown)v.activity;
                    var sheet=show.sheet;
                    first??=sheet;
                    if(sheet.Count!=size||sheet.rows!=r+1||show.Settled(0,false)||!show.Settled(float.MaxValue,false))
                        throw new Exception("Reveal timing");
                    foreach(int i in m.seats){
                        if(sheet.Points(i,false)!=previous[i]||sheet.Points(i,true)!=m.score[i])
                            throw new Exception("Round points leaked or missing");
                        for(int j=0;j<4;j++){
                            int target=m.calls[i,j];
                            var expected=target<0?Skip:j>r?Pending:m.losses[j].Length==0?Tie:m.losses[j].Contains(target)?Hit:Miss;
                            if(sheet.Target(i,j)!=target||sheet.Result(i,j,true)!=expected||
                               sheet.Result(i,j,false)!=(j==r&&target>=0?Pending:expected))
                                throw new Exception("Wrong prediction state");
                            cells++;
                        }
                    }
                    previous=m.score.ToArray();
                }
                var end=(CrownCallSheet)m.Step(0).activity;
                if(first.board!=null||end.board?.order.Length!=size||end.board.ranks[0]!=1)throw new Exception("Session disclosure");
                var results=end.board.latest;
                if(results.Length!=size||!results.Select(e=>e.seat).SequenceEqual(m.seats.OrderBy(i=>previous[i]))||
                    results.Count(e=>e.late)!=1||results.Any(e=>e.points!=end.Points(e.seat,true)||
                        e.hits>e.calls||e.calls>4||e.title!=m.session[e.seat].title))
                    throw new Exception("Final deal summary");
                if(!(m.Step(0).activity is CrownArrange fresh)||fresh.source!=-1||fresh.submitted)throw new Exception("Stale calls");
                for(int i=0;i<size;i++){
                    if(results.Single(e=>e.seat==i).points!=previous[i]||end.Points(i,true)!=previous[i]||first.Result(i,3,true)!=(first.Target(i,3)<0?Skip:Pending))
                        throw new Exception("Snapshot mutated");
                }
            }
        }
        var tie=new CrownCallSheet(2,new int[,]{{1,-1,1,1},{0,0,0,0}},
            new[]{Array.Empty<int>(),new[]{0,1},null,null},new[]{0,3,0,0},1,2);
        if(tie.Result(0,0,true)!=Tie||tie.Result(0,1,true)!=Skip||tie.Result(1,1,true)!=Hit||
            tie.Points(1,true)!=4||tie.Points(1,false)!=1)throw new Exception("Tie or multiple losses");
        Console.Error.WriteLine(cells+" public call cells passed across 110 deals");
    }
}
