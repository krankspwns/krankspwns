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
        var table=new LastLaugh("fox");
        var v=table.Step(-1);
        int moves=0;
        for(int i=0;i<40;i++){
            v=table.Step(i%4);
            for(int n=0;v.cards!=null&&n<2000;n++){
                Check(v.actors[0]=="fox"&&v.names.Length==3+i%4);
                if(v.handActions!=null){
                    var old=v.cards;
                    v=table.Step(v.handActions[0]);
                    Check(v.selected==0);
                    v=table.Step(v.handActions.Last());
                    Check(v.cards.Last()==old.First()&&v.selected<0);
                    moves++;
                }
                v=table.Step(0);
            }
            Check(v.phase.EndsWith("held the Joker"));
            v=table.Step(0);
        }
        Check(moves>0);
    }
}
