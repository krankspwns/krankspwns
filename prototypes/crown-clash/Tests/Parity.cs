using System;
using System.Linq;
using System.Text.Json;
using static CrownRules;

class Parity {
    static void Check(bool ok){if(!ok)throw new Exception("Crown practice mismatch");}
    static void Main(){
        var rng=new Random(20);
        void Test(int row,string[][] hands){
            var r=Evaluate(row,hands);
            Console.WriteLine(JsonSerializer.Serialize(new {row,hands,r.losers,r.effective,r.penalty}));
        }
        Test(3,new[]{"AS 2S 3S","10C JC QC","5S 5C 5D","2D 4S 6C"}.Select(s=>s.Split(' ')).ToArray());
        Test(2,new[]{"10S 4H","9C 5C","8H 6H","7S 8S"}.Select(s=>s.Split(' ')).ToArray());
        for(int n=0;n<500;n++){
            var deck=Deck();Shuffle(deck,rng);
            var hands=Enumerable.Range(0,4).Select(i=>deck.Skip(i*7).Take(7).ToArray()).ToArray();
            Console.WriteLine(JsonSerializer.Serialize(new {hand=hands[0],quality=Quality(hands[0])}));
            for(int row=0;row<4;row++){
                var h=hands.Select(a=>Slice(a,row)).ToArray();
                Test(row,h);
                if(n==0)Test(row,h.Select(_=>h[0]).ToArray());
            }
        }
        var match=new CrownMatch("cat",rng);
        var v=match.Step(-1);
        for(int n=0;n<60;n++){
            Check(v.actors[0]=="cat"&&v.cards.Length==7);
            var initial=v.cards;
            Check(match.Step(0).selected==0);
            Check(match.Step(6).cards[6]==initial[0]);
            var arranged=match.Step(8).cards;
            Check(initial.OrderBy(x=>x).SequenceEqual(arranged.OrderBy(x=>x)));
            v=match.Step(7);
            for(int j=0;j<4;j++){
                Check(v.hits==null&&v.options.Length==4);
                v=match.Step(j);
            }
            int correct=0;
            for(int j=0;j<4;j++){
                if(v.hits.Contains(j+1))correct++;
                v=match.Step(0);
            }
            Check(v.detail.Split('\n').Single(s=>s.StartsWith("You ")).Contains(correct+" correct calls"));
            v=match.Step(0);
        }
    }
}
