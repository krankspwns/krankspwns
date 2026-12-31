using System;
using System.Linq;
using System.Text.Json;

// Host only the action/view contract. The Unity player is tested separately.
namespace UnityEngine {
    public enum RuntimeInitializeLoadType {BeforeSceneLoad}
    public class RuntimeInitializeOnLoadMethodAttribute : Attribute {
        public RuntimeInitializeOnLoadMethodAttribute(RuntimeInitializeLoadType _) {}
    }
}
public class PartyTable {
    public delegate View Step(int index);
    public static void Register(string key,Func<string,Step> factory){}
    public class View {
        public string game,title,phase,detail;
        public bool poll;
        public int hiddenCount,drawNumber,shuffleAction=-1,sourceSeat=-1,targetSeat=-1;
        public string pairRank,drawNotice;
        public string[] actors,names,cards,options;
        public int active=-1,selected=-1;
        public int[] handActions;
    }
}
class Parity {
    static void Check(bool ok){if(!ok)throw new Exception("Practice invariant failed");}
    static void Emit(object obj)=>Console.WriteLine(JsonSerializer.Serialize(obj));
    static void Main(){
        var rng=new Random(9367);
        for(int game=0;game<120;game++){
            int count=3+game%4;
            var deck=JokerRound.Cards().OrderBy(_=>rng.Next()).ToArray();
            var r=new JokerRound(count,rng,deck);
            Emit(new {deck,count,r.Taker,r.Hands});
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
                int pick=r.BotPick();
                int actor=r.Taker;
                string drawn=r.Hands[r.Source][pick];
                string pair=r.Draw(pick);
                int insert=r.Hands[actor].IndexOf(drawn);
                Emit(new {move,pick,insert,pair,r.Hands,r.Taker,r.Source,r.Placed,r.Loser});
            }
        }
        long now=0;
        var table=new LastLaugh("fox",()=>now);
        var v=table.Step(-1);
        int moves=0;
        for(int i=0;i<40;i++){
            v=table.Step(4+i%3);
            int seconds=new[]{20,40,60}[i%3];
            Check(v.phase.Contains(seconds+"s per turn"));
            v=table.Step(i%4);
            for(int n=0;v.cards!=null&&n<2000;n++){
                Check(v.actors[0]=="fox"&&v.names.Length==3+i%4);
                Check(v.poll&&v.drawNumber==n);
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
            v=table.Step(0);
        }
        Check(moves>0);
    }
}
