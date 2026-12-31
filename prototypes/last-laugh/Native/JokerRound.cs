using System;
using System.Collections.Generic;
using System.Linq;

// Local practice only. Keep the web server authoritative for network play.
public sealed class JokerRound {
    static readonly string[] ranks="A 2 3 4 5 6 7 8 9 10 J Q K".Split(' ');
    public readonly List<string>[] Hands;
    public readonly int[] Pairs;
    public readonly List<string[]>[] Discards;
    public readonly List<int> Placed=new();
    // Offline practice always seats the local player at zero.
    internal (string card,int other,bool received)? LocalDraw {get;private set;}
    internal int LocalSlot {get;private set;}=-1;
    internal int LocalCount {get;private set;}
    // Public events carry ranks only. Opening pairs have no draw event.
    internal readonly Queue<(int turn,int seat,string rank)> RecentPairs=new();
    public int Turn { get; private set; }
    public int Taker { get; private set; }
    public int Source => Neighbour(-1);
    public int Loser { get; private set; }=-1;
    public bool CanMove => Loser<0&&Source!=0&&Hands[0].Count>1;
    readonly Random random;

    public static string[] Cards() =>
        "SHDC".SelectMany(s=>ranks.Select(r=>s+r)).Concat(new[]{"JK"}).ToArray();

    public JokerRound(int count, Random rng, string[] deck=null,int firstSeat=0){
        if(firstSeat<0||firstSeat>=count)throw new ArgumentOutOfRangeException(nameof(firstSeat));
        if(count<3||count>10)throw new ArgumentOutOfRangeException(nameof(count));
        random=rng;
        if(deck==null){
            deck=Cards();
            Shuffle(deck);
        }else if(deck.Length!=53||!new HashSet<string>(deck).SetEquals(Cards())){
            throw new ArgumentException("Invalid deck");
        }
        Pairs=new int[count];
        Discards=Enumerable.Range(0,count).Select(_=>new List<string[]>()).ToArray();
        Hands=Enumerable.Range(0,count).Select(_=>new List<string>()).ToArray();
        for(int i=0;i<deck.Length;i++)Hands[(firstSeat+i)%count].Add(deck[i]);
        for(int i=0;i<count;i++){int seat=(firstSeat+i)%count;ClearPairs(seat);Place(seat);}
        var live=Enumerable.Range(0,count).Where(i=>Hands[i].Count>0).ToArray();
        Taker=live[random.Next(live.Length)];
        FinishIfLast();
    }
    // A read-only snapshot of a web room, rotated so the local seat is zero.
    // Hidden hands hold placeholders. Only the room's rules change it.
    internal JokerRound(List<string>[] hands,List<string[]>[] discards,IEnumerable<int> placed,int turn,int taker,int loser,
        (string card,int other,bool received)? localDraw,int localSlot,int localCount,IEnumerable<(int turn,int seat,string rank)> recent){
        Hands=hands;Discards=discards;
        Pairs=discards.Select(d=>d.Count).ToArray();
        Placed.AddRange(placed);
        Turn=turn;Taker=taker;Loser=loser;
        LocalDraw=localDraw;LocalSlot=localSlot;LocalCount=localCount;
        foreach(var e in recent)RecentPairs.Enqueue(e);
    }
    void Shuffle(IList<string> hand){
        for(int i=hand.Count-1;i>0;i--){
            int j=random.Next(i+1);
            string c=hand[i];hand[i]=hand[j];hand[j]=c;
        }
    }
    public void ShuffleMine(){
        if(!CanMove)throw new InvalidOperationException("Hand locked");
        Shuffle(Hands[0]);
    }
    public void Move(int from,int to){
        if(!CanMove)throw new InvalidOperationException("Hand locked");
        var hand=Hands[0];
        if(from<0||from>=hand.Count||to<0||to>=hand.Count)throw new ArgumentOutOfRangeException();
        string card=hand[from];hand.RemoveAt(from);hand.Insert(to,card);
    }
    string ClearPairs(int seat){
        var hand=Hands[seat];
        string pair=null;
        // Opening sets follow the legacy rank order, preserving suit order within each pair.
        foreach(string rank in ranks){
            var cards=hand.Where(c=>c!="JK"&&c.Substring(1)==rank).ToArray();
            for(int i=0;i+1<cards.Length;i+=2){
                Discards[seat].Add(new[]{cards[i],cards[i+1]});
                hand.Remove(cards[i]);hand.Remove(cards[i+1]);
                Pairs[seat]++;
                pair=rank;
            }
        }
        return pair;
    }
    void Place(int seat){
        if(Hands[seat].Count==0&&!Placed.Contains(seat))Placed.Add(seat);
    }
    int Neighbour(int direction){
        if(Taker<0)return -1;
        for(int step=1;step<Hands.Length;step++){
            int i=(Taker+direction*step+Hands.Length)%Hands.Length;
            if(Hands[i].Count>0)return i;
        }
        return -1;
    }
    bool FinishIfLast(){
        if(Placed.Count!=Hands.Length-1)return false;
        Loser=Array.FindIndex(Hands,h=>h.Contains("JK"));Taker=-1;
        return true;
    }
    public int BotPick(){
        int count=Hands[Source].Count;
        if(count>2&&random.Next(100)<30)return random.Next(2)==0?0:count-1;
        return random.Next(count);
    }
    public string Draw(int index)=>Draw(index,out _);
    internal string Draw(int index,out int insertion){
        int source=Source;
        if(source<0)throw new InvalidOperationException("Round ended");
        var prev=Hands[source];var hand=Hands[Taker];
        string card=prev[index];prev.RemoveAt(index);
        insertion=random.Next(hand.Count+1);
        hand.Insert(insertion,card);
        string pair=ClearPairs(Taker);
        LocalDraw=Taker==0?(card,source,true):source==0?(card,Taker,false):null;
        Turn++;
        if(pair!=null)RecentPairs.Enqueue((Turn,Taker,pair));
        while(RecentPairs.Count>0&&RecentPairs.Peek().turn<=Turn-60)RecentPairs.Dequeue();
        Place(source);Place(Taker);
        if(!FinishIfLast())Taker=Neighbour(1);
        else LocalDraw=null;
        LocalSlot=LocalDraw.HasValue?index:-1;
        LocalCount=LocalDraw.HasValue?prev.Count+1:0;
        return pair;
    }
}
