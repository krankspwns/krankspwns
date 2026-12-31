using System;
using System.Linq;

sealed partial class CrownMatch {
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
