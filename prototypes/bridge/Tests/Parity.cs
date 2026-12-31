using System;
using System.Linq;
using System.Text.Json;
// Record only decision rolls. Deck shuffling stays independent of the JS comparator.
sealed class DecisionRandom : Random {
    public DecisionRandom():base(163){}
    public readonly System.Collections.Generic.List<int> rolls=new();
    public bool recording;
    public override int Next(int max){
        int roll=base.Next(max);
        if(recording){
            if(max!=1000000)throw new Exception("Unexpected bot sample range");
            rolls.Add(roll);
        }
        return roll;
    }
}
class Parity {
    static void Emit(object obj)=>Console.WriteLine(JsonSerializer.Serialize(obj));
    static void Main(){
        var rng=new DecisionRandom();
        for(int board=1;board<=120;board++){
            var d=new BridgeDeal(board,rng);
            Emit(new {board,d.Hands});
            while(d.Phase!="reveal"){
                var legal=d.Options();
                rng.rolls.Clear();rng.recording=true;
                var decision=d.Bot();
                rng.recording=false;
                string move=board==1?"P":board%5==0&&d.Phase=="bidding"&&d.Calls.Count==0?"7N":
                    d.Phase=="calling"&&board%3==0?d.Hands[d.Turn][0]:decision;
                Emit(new {legal,move,decision,rng.rolls,d.Turn,d.Revealed,timeout=d.Timeout()});d.Act(move);
            }
            Emit(new {d.Delta,d.Tricks});
        }
        // Rare calling hands with every ace and king. No trump preference
        // applies when the highest missing rank is lower than a king.
        foreach(string contract in new[]{"1S","1N","1D"}){
            var deal=new BridgeDeal(1,rng);
            foreach(string action in new[]{contract,"P","P","P"})deal.Act(action);
            var hand=deal.Hands[deal.Turn];
            hand.Clear();hand.AddRange("CA DA HA SA CK DK HK SK D2 D3 H2 H3 S2".Split(' '));
            rng.rolls.Clear();rng.recording=true;
            var decision=deal.Bot();rng.recording=false;
            Emit(new {contract,hand,decision,rng.rolls});
        }
        BridgeMatch.TestTable();
    }
}
