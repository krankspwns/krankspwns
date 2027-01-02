using System;
using System.Linq;
using System.Collections.Generic;
using static TrainNight;

sealed class TrainAwards {
    public readonly string[] recipients;
    public TrainAwards(string eye,string liar,string guard){recipients=new[]{eye,liar,guard};}
}

sealed partial class TrainJourney {
    TrainAwards medals;
    sealed class Track {
        public int eye,heat,saves,outRound;
    }
    sealed class Standing {
        public int wins,journeys,eye,liar,guard;
    }
    Track[] stats;
    Standing[] standings;
    int[] sharp,liars,guardians;
    string honours;
    readonly List<(string text,int removed)> publicHistory=new();
    void ResetHonours(){
        publicHistory.Clear();
        stats=Enumerable.Range(0,size).Select(_=>new Track()).ToArray();
        if(standings==null||standings.Length!=size)
            standings=Enumerable.Range(0,size).Select(_=>new Standing()).ToArray();
        honours=null;medals=null;sharp=liars=guardians=null;
    }
    void CountChoice(int voter,int target,int weight){
        if(target<0||!Bad(roles[target]))return;
        stats[target].heat+=weight;
        if(!Bad(roles[voter]))stats[voter].eye++;
    }
    void FinishHonours(){
        if(honours!=null||winner==null)return;
        FinishQuests();
        var cast=Enumerable.Range(0,size).ToArray();
        int[] Best(IEnumerable<int> seats,Func<int,int> score){
            int high=seats.Select(score).DefaultIfEmpty().Max();
            return high==0?Array.Empty<int>():seats.Where(i=>score(i)==high).ToArray();
        }
        int LiarScore(int i)=>Math.Max(1,(stats[i].outRound==0?round+1:stats[i].outRound)*100-stats[i].heat);
        sharp=Best(cast.Where(i=>!Bad(roles[i])),i=>stats[i].eye);
        liars=Best(cast.Where(i=>Bad(roles[i])),LiarScore).Take(1).ToArray();
        guardians=Best(cast,i=>stats[i].saves);
        foreach(int i in cast){
            var s=standings[i];
            s.journeys++;
            if(Bad(roles[i])==(winner=="Saboteurs win"))s.wins++;
            if(sharp.Contains(i))s.eye++;
            if(liars.Contains(i))s.liar++;
            if(guardians.Contains(i))s.guard++;
        }
        string Names(int[] seats)=>seats.Length==0?"No award":string.Join(", ",seats.Select(Name));
        var ranking=cast.OrderByDescending(i=>standings[i].wins)
            .ThenByDescending(i=>standings[i].eye+standings[i].liar+standings[i].guard);
        medals=new TrainAwards(Names(sharp),Names(liars),Names(guardians));
        honours="THIS TABLE    /    "+standings[0].journeys+" journeys\n"+
            string.Join("\n",ranking.Select(i=>{
                var s=standings[i];
                return $"{Name(i)}    {s.wins} wins    Eye {s.eye}    Liar {s.liar}    Guardian {s.guard}";
            }));
    }

    // Build only from public outcomes. The end log also includes hidden visits and powers.
    void RecordNight(int[] outs){
        string result=outs.Length==0?"Everyone is still aboard.":string.Join(", ",outs.Select(i=>
            Name(i)+" left    /    "+(Bad(roles[i])?"Saboteur":"Good")));
        publicHistory.Add(("Night "+round+"    "+result,-1));
    }
    void RecordBallot(bool second,int removed){
        string header=(second?"Runoff ":"Ballot ")+round+"    /    "+outcome;
        publicHistory.Add((header+"\n"+ballotText,removed));
    }
    string PublicRecord(){
        if(publicHistory.Count==0||phase=="end"||phase=="history"||phase=="awards")return "";
        int end=publicHistory.Count;
        if(phase=="gathering")end--;
        if(end==0)return "";
        return "\n\nPUBLIC RECORD\n"+string.Join("\n\n",publicHistory.Take(end).Select((entry,index)=>{
            if(entry.removed<0)return entry.text;
            bool hidden=phase=="result"&&index==end-1&&now()<revealAt;
            return entry.text+"    /    "+(hidden?"Alignment pending":Bad(roles[entry.removed])?"Saboteur":"Good");
        }).Reverse());
    }
}
