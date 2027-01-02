using System;
using System.Linq;

// Snapshot only completed deals. Rank ties use wins and penalties alone.
sealed class CrownBoard {
    public readonly struct Entry {
        public readonly int seat,wins,points,rows,hits,calls,best;
        public Entry(int seat,int wins,int points,int rows,int hits,int calls,int best){
            this.seat=seat;this.wins=wins;this.points=points;this.rows=rows;
            this.hits=hits;this.calls=calls;this.best=best;
        }
    }
    public readonly struct DealEntry {
        public readonly int seat,rank,points,rows,hits,calls,wins;
        public readonly bool late;
        public readonly string title;
        public DealEntry(int seat,int rank,int points,int rows,int hits,int calls,int wins,bool late,string title){
            this.seat=seat;this.rank=rank;this.points=points;this.rows=rows;
            this.hits=hits;this.calls=calls;this.wins=wins;this.late=late;this.title=title;
        }
    }
    // A deal ranks by this deal's penalties alone. In a complete draw nobody wins.
    public static int Place(int[] totals,int seat){
        if(totals.All(p=>p==totals[seat]))return 0;
        return 1+totals.Count(p=>p<totals[seat]);
    }
    public readonly DealEntry[] latest;
    public readonly int deals;
    public readonly Entry[] order;
    public readonly int[] ranks;
    public readonly string most,caller,clean;
    public CrownBoard(int deals,Entry[] entries,string[] names,DealEntry[] results=null){
        latest=results??Array.Empty<DealEntry>();
        this.deals=deals;
        order=entries.OrderByDescending(e=>e.wins).ThenBy(e=>e.points).ThenByDescending(e=>e.hits)
            .ThenBy(e=>names[e.seat],StringComparer.OrdinalIgnoreCase).ToArray();
        ranks=new int[order.Length];
        for(int i=0;i<order.Length;i++)
            ranks[i]=i>0&&order[i].wins==order[i-1].wins&&order[i].points==order[i-1].points?ranks[i-1]:i+1;
        string Award(Func<Entry,bool> eligible,Func<Entry,int> value){
            var pool=order.Where(eligible).ToArray();
            if(pool.Length==0)return "";
            int high=pool.Max(value);
            var leaders=pool.Where(e=>value(e)==high).Select(e=>names[e.seat]).ToArray();
            return leaders.Length>2?"":string.Join(" & ",leaders);
        }
        if(deals==0){most=caller=clean="";return;}
        most=Award(e=>e.wins>0,e=>e.wins);
        caller=Award(e=>e.hits>0,e=>100*e.hits-e.calls);
        // Practice resets the session on roster changes, so all seats played equally often.
        clean=order.Length>1?Award(e=>true,e=>-e.points):"";
    }
}

sealed partial class CrownMatch {
    CrownBoard Board(){
        var totals=score.Take(count).ToArray();
        var results=seats.OrderBy(i=>totals[i]).Select(i=>new CrownBoard.DealEntry(
            i,CrownBoard.Place(totals,i),totals[i],lost[i],hits[i],attempts[i],wins[i],late==i,session[i].title)).ToArray();
        var entries=seats.Select(i=>{
            var r=session[i];
            return new CrownBoard.Entry(i,wins[i],r.pen,r.rows,r.hits,r.calls,r.best);
        }).ToArray();
        return new CrownBoard(session[0].rounds,entries,names,results);
    }
    sealed class Record {
        public int rounds,pen,rows,hits,calls,streak,best;
        public string title="";
    }
    readonly Record[] session=new Record[12];
    readonly int[] lost=new int[12],attempts=new int[12];
    void ResetSession(){
        Array.Clear(wins,0,wins.Length);
        for(int i=0;i<session.Length;i++)session[i]=new Record();
    }
    void Tally(){
        int best=seats.Min(i=>score[i]);
        bool draw=seats.All(i=>score[i]==best),clean=seats.All(i=>lost[i]==0);
        foreach(int i in seats){
            bool won=!draw&&score[i]==best;
            if(won)wins[i]++;
            var entry=session[i];
            entry.rounds++;entry.pen+=score[i];entry.rows+=lost[i];
            entry.hits+=hits[i];entry.calls+=attempts[i];
            entry.streak=won?entry.streak+1:0;entry.best=Math.Max(entry.best,entry.streak);
            entry.title=entry.streak>=2?"fire":hits[i]>=3?"sniper":lost[i]==0&&!clean?"clean":"";
        }
    }
    string SessionReport()=>"SESSION    /    "+session[0].rounds+" deals\n"+
        string.Join("\n",seats.OrderByDescending(i=>wins[i]).ThenBy(i=>session[i].pen).Select(i=>{
            var r=session[i];
            return $"{names[i]}    {wins[i]} wins    {r.pen} points    {r.rows} rows lost    {r.hits}/{r.calls} calls    Best streak {r.best}";
        }));
}
