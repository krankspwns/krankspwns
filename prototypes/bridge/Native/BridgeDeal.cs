using System;
using System.Linq;
using System.Collections.Generic;

public sealed class BridgeDeal {
    const string Suits="CDHS",Ranks="23456789TJQKA",Denoms="CDHSN";
    static readonly string[] Deck=Suits.SelectMany(s=>Ranks.Select(r=>s.ToString()+r)).ToArray();
    static readonly string[] Bids=Enumerable.Range(1,7).SelectMany(i=>Denoms.Select(s=>i.ToString()+s)).ToArray();
    static int Rank(string c)=>Ranks.IndexOf(c[1]);
    static int High(string c)=>Math.Max(0,Rank(c)-8);
    public static int Points(List<string> hand)=>hand.Sum(High)+Suits.Sum(s=>Math.Max(0,hand.Count(c=>c[0]==s)-4));
    readonly Random rng;
    public readonly List<string>[] Hands=new List<string>[4];
    public readonly string[][] Original;
    public readonly int[] Tricks=new int[4],Delta=new int[4];
    public readonly List<(int seat,string card)> Trick=new();
    public readonly List<(int seat,string call)> Calls=new();
    public (int seat,string card)[] Last;
    public int Winner=-1,Turn,Declarer=-1,Partner=-1;
    public string Phase="bidding",Called,Contract;
    public bool Revealed,Broken,Made;
    int passes;
    char Trump=>Contract[1];
    public BridgeDeal(int board,Random random){
        rng=random;Turn=(board-1)%4;
        var cards=Deck.ToArray();
        do{
            for(int i=51;i>0;i--){
                int j=rng.Next(i+1);
                (cards[i],cards[j])=(cards[j],cards[i]);
            }
            for(int i=0;i<4;i++)Hands[i]=cards.Skip(i*13).Take(13)
                .OrderByDescending(c=>Suits.IndexOf(c[0])).ThenByDescending(Rank).ToList();
        }while(Hands.Any(h=>Points(h)<4));
        Original=Hands.Select(h=>h.ToArray()).ToArray();
    }
    // A read-only snapshot of a web room deal in absolute seat order. Hidden
    // hands hold placeholders. The room's rules remain authoritative.
    internal BridgeDeal(List<string>[] hands,string[][] original,int[] tricks,int[] delta,
        IEnumerable<(int seat,string card)> trick,IEnumerable<(int seat,string call)> calls){
        for(int i=0;i<4;i++)Hands[i]=hands[i];
        Original=original;
        tricks.CopyTo(Tricks,0);delta.CopyTo(Delta,0);
        Trick.AddRange(trick);Calls.AddRange(calls);
    }
    public string[] Options(){
        if(Phase=="bidding")return new[]{"P"}.Concat(Bids.Skip(Array.IndexOf(Bids,Contract)+1)).ToArray();
        if(Phase=="calling")return Deck.ToArray();
        if(Phase!="playing")return Array.Empty<string>();
        var hand=Hands[Turn];
        var required=hand.Where(c=>Trick.Count==0?!Broken&&c[0]!=Trump:c[0]==Trick[0].card[0]).ToArray();
        return required.Length>0?required:hand.ToArray();
    }
    public int SideTricks=>Tricks[Declarer]+(Partner==Declarer?0:Tricks[Partner]);
    public int Target=>6+Contract[0]-'0';
    public string Timeout(){
        if(Phase=="bidding")return "P";
        if(Phase=="calling"){
            var missing=Deck.Except(Hands[Turn]);
            return missing.LastOrDefault(c=>c[1]=='A')??missing.First();
        }
        return Options().OrderBy(Rank).First();
    }
    bool Beats(string a,string b)=>a[0]==b[0]?Rank(a)>Rank(b):a[0]==Trump;
    (int seat,string card) Best()=>Trick.Aggregate((a,b)=>Beats(b.card,a.card)?b:a);
    public void Act(string op){
        if(!Options().Contains(op))throw new ArgumentException("Illegal bridge action");
        if(Phase=="bidding"){
            Calls.Add((Turn,op));
            if(op=="P")passes++;
            else{Contract=op;Declarer=Turn;passes=0;}
            if(Calls.Count>=4&&passes>=3){
                if(Contract==null)Phase="reveal";
                else{Turn=Declarer;Phase="calling";}
            }else Turn=(Turn+1)%4;
        }else if(Phase=="calling"){
            Called=op;Partner=Array.FindIndex(Hands,h=>h.Contains(op));
            Turn=Trump=='N'?Declarer:(Declarer+1)%4;Phase="playing";
        }else{
            Hands[Turn].Remove(op);
            Trick.Add((Turn,op));Revealed|=op==Called;Broken|=op[0]==Trump;
            if(Trick.Count<4){Turn=(Turn+1)%4;return;}
            Turn=Winner=Best().seat;Tricks[Turn]++;
            Last=Trick.ToArray();Trick.Clear();
            int level=Contract[0]-'0',target=Target;
            int got=SideTricks;
            Made=got>=target;
            int remaining=13-Tricks.Sum();
            if(!Made&&got+remaining>=target)return;
            Phase="reveal";
            // Unplayed tricks never count as extra undertricks.
            int points=1<<((Made?level:target-got-remaining)-1);
            for(int i=0;i<4;i++)if((i==Partner||i==Declarer)==Made)Delta[i]=points;
        }
    }
    // Use the same million discrete outcomes as the web bot for all decisions.
    double Roll()=>rng.Next(1000000)/1000000d;
    bool Chance(double p)=>Roll()<p;
    string Pick(string[] cards)=>cards[(int)(Roll()*cards.Length)];
    public string Bot(){
        var hand=Hands[Turn];
        var legal=Options();
        if(Phase=="bidding"){
            var suits=hand.GroupBy(c=>c[0]).OrderByDescending(g=>g.Count()).ThenByDescending(g=>g.Sum(High))
                .ThenByDescending(g=>Suits.IndexOf(g.Key)).First();
            double feel=Points(hand)+Math.Max(0,suits.Count()-4)+hand.Count(c=>c[1]=='A')*.5+(Roll()*3-1.5);
            if(feel<10)return "P";
            int cap=Math.Min(5,1+(int)((feel-10)/3))+(Chance(.08)?1:0);
            char preferred=suits.Count()<5&&Points(hand)>=14&&Chance(.6)?'N':suits.Key;
            return legal.Skip(1).FirstOrDefault(c=>c[1]==preferred&&c[0]-'0'<=cap)??"P";
        }
        if(Phase=="calling"){
            var missing=Deck.Except(hand).OrderByDescending(Rank).ToArray();
            var top=missing.Where(c=>c[1]==missing[0][1]).ToArray();
            if(top[0][1]!='A'&&top[0][1]!='K')return top[0];
            string trump=Trump.ToString()+top[0][1];
            return top.Contains(trump)&&Chance(top[0][1]=='A'?.75:.7)?trump:Pick(top);
        }
        if(legal.Length==1)return legal[0];
        if(Chance(.08))return Pick(legal);
        bool hidden=Turn!=Declarer&&!Revealed&&hand.Contains(Called);
        if(hidden&&legal.Contains(Called)&&Chance(.4))return Called;
        var low=legal.OrderBy(c=>c[0]==Trump).ThenBy(Rank).ToArray();
        if(Trick.Count==0){
            var high=legal.Where(c=>c[0]==Trump&&Rank(c)>=11).OrderByDescending(Rank).FirstOrDefault();
            if((Turn==Declarer||hidden||Revealed&&Turn==Partner)&&high!=null&&Chance(.45))return high;
            var aces=legal.Where(c=>c[0]!=Trump&&c[1]=='A').ToArray();
            if(aces.Length>0&&Chance(.6))return Pick(aces);
            return low.Where(c=>c[0]!=Trump).GroupBy(c=>c[0]).OrderByDescending(g=>g.Count())
                .ThenBy(g=>Suits.IndexOf(g.Key)).FirstOrDefault()?.First()??low[0];
        }
        var best=Best();
        bool friend=Turn==Declarer?Revealed&&best.seat==Partner:
            hidden||Revealed&&Turn==Partner?best.seat==Declarer:best.seat!=Declarer&&(!Revealed||best.seat!=Partner);
        var wins=low.Where(c=>Beats(c,best.card)).ToArray();
        if(!friend&&wins.Length>0)return Trick.Count<3&&wins.Length>1&&wins[0][0]!=Trump&&Chance(.2)?
            wins.Last(c=>c[0]!=Trump):wins[0];
        return hidden&&Chance(.7)&&low[0]==Called?low[1]:low[0];
    }
}
