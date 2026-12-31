using System;
using System.Linq;
using System.Text.Json;

class Parity {
    static void Check(bool ok){if(!ok)throw new Exception("Practice invariant failed");}
    static void Emit(object obj)=>Console.WriteLine(JsonSerializer.Serialize(obj));
    static void Main(){
        for(int size=3;size<=10;size++)for(int i=0;i<size;i++){
            var (x,y)=JokerCircle.Spot(i,size);
            Check(x-51>=31&&x+53<=577&&y-37>=314&&y+41<=779);
            Check(Math.Abs(x-304)>=156||Math.Abs(y-545)>=100);
            if(i==0)Check(x==304&&y==734);
            for(int j=0;j<i;j++){
                var (a,b)=JokerCircle.Spot(j,size);
                Check(Math.Abs(x-a)>=104||Math.Abs(y-b)>=78);
            }
        }
        var rng=new Random(9367);
        for(int game=0;game<240;game++){
            int count=3+game%8;
            var deck=JokerRound.Cards().OrderBy(_=>rng.Next()).ToArray();
            var r=new JokerRound(count,rng,deck);
            Emit(new {deck,count,r.Taker,r.Pairs,r.Hands});
            while(r.Loser<0){
                Check(r.Turn<2000);
                int move=-1;
                if(r.CanMove){
                    move=r.Hands[0].Count-1;
                    r.Move(0,move);
                }else{
                    try{r.ShuffleMine();throw new Exception("Locked hand shuffled");}
                    catch(InvalidOperationException){}
                }
                var before=new JokerCircle(r);
                Check(before.counts.Sum()+2*before.total==53);
                Check(before.source==r.Source&&before.taker==r.Taker);
                for(int i=0;i<count;i++){
                    Check(before.counts[i]==r.Hands[i].Count);
                    Check(before.places[i]==r.Placed.IndexOf(i)+1);
                }
                int pick=r.BotPick();
                int actor=r.Taker;
                string drawn=r.Hands[r.Source][pick];
                string pair=r.Draw(pick);
                Check(before.total==before.pairs.Sum());
                Check(before.total+(pair==null?0:1)==r.Pairs.Sum());
                if(r.Loser>=0)Check(r.Pairs.Sum()==26);
                int insert=r.Hands[actor].IndexOf(drawn);
                Emit(new {move,pick,insert,pair,r.Pairs,r.Hands,r.Taker,r.Source,r.Placed,r.Loser});
            }
        }
        long now=0;
        var table=new LastLaugh("fox",()=>now);
        var v=table.Step(-1);
        int moves=0;
        for(int i=0;i<80;i++){
            v=table.Step(8);
            int seconds=new[]{60,20,40}[i%3];
            Check(v.phase.Contains(seconds+"s per turn"));
            v=table.Step(i%8);
            string oldName=v.names[1];
            v=table.Step(3);
            v=table.Step(2);
            Check(v.names[2]==oldName);
            v=table.Step(1);
            Check(v.names.Distinct().Count()==3+i%8);
            v=table.Step(0);
            for(int n=0;v.cards!=null&&n<2000;n++){
                Check(v.actors[0]=="fox"&&v.names.Length==3+i%8);
                Check(v.poll&&v.drawNumber==n);
                var circle=(JokerCircle)v.activity;
                Check(circle.taker==v.active&&circle.source!=v.active&&circle.counts[0]==v.cards.Length);
                Check(v.hiddenCount==(v.active==0?circle.counts[circle.source]:0));
                Check(v.hiddenCount==v.options.TakeWhile(o=>o.StartsWith("Card ")).Count());
                Check((v.hiddenCount>0)==(v.active==0));
                Check((v.shuffleAction>=0)==(v.handActions!=null));
                if(n==0)Check(v.sourceSeat==-1&&v.targetSeat==-1&&v.pairRank==null);
                else{
                    Check(v.sourceSeat>=0&&v.targetSeat>=0&&v.sourceSeat!=v.targetSeat);
                    Check(!v.drawNotice.Contains("JK"));
                    if(v.pairRank!=null)Check(v.drawNotice.Contains("Paired "+v.pairRank));
                }
                bool human=v.active==0;
                if(human&&i%3==1){v=table.Step(0);Check(!v.detail.Contains("Time up"));continue;}
                string before=v.phase;
                now+=human?seconds*1000-1:899;
                v=table.Step(-2);
                Check(v.phase==before);
                if(v.handActions!=null){
                    var old=v.cards;
                    v=table.Step(v.handActions[0]);
                    Check(v.selected==0);
                    v=table.Step(v.handActions.Last());
                    Check(v.cards.Last()==old.First()&&v.selected<0);
                    moves++;
                }
                now+=human?1:1801;
                v=table.Step(human&&i%2==0?0:-2);
                Check(v.phase!=before);
                if(human&&v.cards!=null)Check(v.detail.Contains("Time up"));
                string after=v.phase;
                if(v.cards!=null)Check(table.Step(-2).phase==after);
            }
            Check(v.phase.EndsWith("held the Joker"));
            v=table.Step(2);
            Check(v.phase.StartsWith("Draw history")&&!v.detail.Contains("JK")&&v.detail.Split('\n').Length<=60);
            v=table.Step(0);
            v=table.Step(0);
        }
        Check(moves>0);
    }
}
