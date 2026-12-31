using System;
using System.Linq;
using System.Text.Json;
class Parity {
    static void Emit(object obj)=>Console.WriteLine(JsonSerializer.Serialize(obj));
    static void Main(){
        var rng=new Random(163);
        for(int board=1;board<=120;board++){
            var d=new BridgeDeal(board,rng);
            Emit(new {board,d.Hands});
            while(d.Phase!="reveal"){
                var legal=d.Options();
                string move=board==1?"P":board%5==0&&d.Phase=="bidding"&&d.Calls.Count==0?"7N":
                    d.Phase=="calling"&&board%3==0?d.Hands[d.Turn][0]:d.Bot();
                Emit(new {legal,move,d.Turn,d.Revealed});d.Act(move);
            }
            Emit(new {d.Delta,d.Tricks});
        }
        var table=new BridgeMatch("fox");
        var v=table.Step(-1);
        for(int i=0;i<12;i++){
            v=table.Step(i%4);
            int deals=0;
            while(v.phase!="Singaporean Bridge"){
                if(v.cards==null)deals++;
                v=table.Step(rng.Next(v.options.Length));
            }
            if(deals!=2*(1+i%4))throw new Exception("deal count");
        }
    }
}
