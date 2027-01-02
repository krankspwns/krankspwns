using System;
using System.Linq;

public static class CrownRules {
    static readonly string[] ranks="2 3 4 5 6 7 8 9 10 J Q K A".Split(' ');
    static readonly string[] cards="SHDC".SelectMany(s=>ranks.Reverse().Take(1).Concat(ranks.Take(12)).Select(r=>r+s)).ToArray();
    static readonly string[] values="JS AS 2S 3S 4S 5S 6S 7S 8S 9S 10S".Split(' ');
    static readonly string[] patterns={"No pattern","Pair","Straight","Flush","Triple","Straight flush","Royal flush"};
    static readonly int[] bonuses={0,0,0,2,3,4,5};
    static readonly int[] start={0,1,2,4,7};
    public static string[] Deck(int players=4,bool jokers=true){
        if(players<2||players>12)throw new ArgumentOutOfRangeException(nameof(players));
        var pack=jokers?cards.Append("JK"):cards;
        return Enumerable.Range(0,(players*7+51)/52).SelectMany(_=>pack).ToArray();
    }
    public static string[] Slice(string[] h,int row)=>h.Skip(start[row]).Take(start[row+1]-start[row]).ToArray();
    static int Rank(string c)=>c=="JK"?14:Array.IndexOf(ranks,c.Substring(0,c.Length-1))+2;
    static int Points(string c){
        int v=Rank(c);
        return v==14?2:v>10?1:v*2;
    }
    static int Pattern(string[] cs){
        var r=cs.Select(Rank).OrderBy(x=>x).ToArray();
        bool flush=cs.All(c=>c.Last()==cs[0].Last());
        bool straight=r[0]+1==r[1]&&r[1]+1==r[2]||r[0]==2&&r[1]==3&&r[2]==14;
        if(straight&&flush)return r[0]>=10?6:5;
        if(r[0]==r[2])return 4;
        return flush?3:straight?2:r[0]==r[1]||r[1]==r[2]?1:0;
    }
    static int Value(int row,string[] cs)=>row<2?Rank(cs[0]):row==2?cs.Sum(Points):Pattern(cs);
    static string[] Resolve(int row,string[] hand){
        int slot=Array.IndexOf(hand,"JK");
        if(slot<0)return hand;
        if(row<2)return new[]{row==0?"AS":"2S"};
        var work=hand.ToArray();
        int best=int.MinValue;
        string[] winner=null;
        void TrySlot(int index){
            if(index<0){
                int score=Value(row,work);
                if(row==2&&score>21)score=-score;
                if(score>best){best=score;winner=work.ToArray();}
                return;
            }
            int next=Array.IndexOf(hand,"JK",index+1);
            foreach(string c in row==2?values:cards){
                work[index]=c;
                TrySlot(next);
            }
        }
        TrySlot(slot);
        return winner;
    }
    public sealed class Result {
        public int[] losers,champions;
        public int Tier=>Math.Min(3,champions.Length);
        public int penalty;
        public string[][] effective;
        public string[] labels;
    }
    public static Result Evaluate(int row,string[][] hands){
        var effective=hands.Select(h=>Resolve(row,h)).ToArray();
        var v=effective.Select(h=>Value(row,h)).ToArray();
        bool bust=row==2&&v.Any(x=>x>21);
        int worst=row==1?v.Max():v.Min();
        var lost=Enumerable.Range(0,hands.Length).Where(i=>bust?v[i]>21:v[i]==worst).ToArray();
        int bonus=row==3?v.Where(x=>x!=worst).Sum(x=>bonuses[x]):2*v.Count(x=>x==(row==0?14:row==1?2:21));
        bool tie=lost.Length==hands.Length;
        int Strength(int x)=>row==1?-x:row==2&&x>21?-200-x:x;
        int best=v.Max(Strength);
        var champions=Enumerable.Range(0,v.Length).Where(i=>Strength(v[i])==best).ToArray();
        return new Result{effective=effective,champions=champions,losers=tie?Array.Empty<int>():lost,penalty=tie?0:Math.Max(1,bonus),
            labels=v.Select(x=>row==3?patterns[x]:row==2?(x/2.0).ToString("0.#")+(x>21?" bust":""):"").ToArray()};
    }
    public static void Shuffle(string[] a,Random rng){
        for(int i=a.Length-1;i>0;i--){
            int j=rng.Next(i+1);
            (a[i],a[j])=(a[j],a[i]);
        }
    }
    public static double Quality(string[] a){
        var tail=Slice(a,3).Where(c=>c!="JK").ToArray();
        var rs=tail.Select(Rank).ToArray();
        int same=rs.GroupBy(x=>x).Max(g=>g.Count())+3-rs.Length;
        bool flush=tail.All(c=>c.Last()==tail[0].Last());
        bool straight=rs.Distinct().Count()==rs.Length&&(rs.Max()-rs.Min()<=2||rs.All(x=>x==14||x==2||x==3));
        int strength=flush&&straight?6:same>=3?4:flush?3:straight?2:same>=2?1:0;
        int total=a[2]=="JK"||a[3]=="JK"?21:Points(a[2])+Points(a[3]);
        return Rank(a[0])/14d+(a[1]=="JK"?1:(15-Rank(a[1]))/13d)+(total<=21?total/21d:-1)+strength/3d;
    }
    public static string[] Arrange(string[] hand,Random rng){
        var best=hand;
        double max=double.NegativeInfinity;
        for(int i=0;i<100;i++){
            var candidate=hand.ToArray();Shuffle(candidate,rng);
            double score=Quality(candidate)+rng.NextDouble()*.35;
            if(score>max){best=candidate;max=score;}
        }
        return best;
    }
}
