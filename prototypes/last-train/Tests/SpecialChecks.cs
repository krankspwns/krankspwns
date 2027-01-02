using System;
using System.Linq;
using System.Text.Json;
public sealed partial class TrainMatch {
    static void SpecialChecks(){
        var m=new TrainMatch("cat",new Random(412));
        void Check(bool ok){if(!ok)throw new Exception("Special role check failed");}
        var v=m.Step(-1);
        void Click(string text){
            int slot=Array.IndexOf(v.options,text);
            if(slot<0)throw new Exception("Missing "+text+" in "+v.phase);
            v=m.Step(slot);
        }
        for(int sleeper=1;sleeper<6;sleeper++)foreach(int target in new[]{0,2,3,4,5}){
            m.Start(12);
            m.roles=new[]{12,2,1,10,10,10};m.healed=true;m.attack=target;
            m.Night("pill",sleeper);
            Console.WriteLine(JsonSerializer.Serialize(new{sleeper,target,m.attack,m.alive}));
            if(m.result==null&&m.alive[0]){
                m.Begin();v=m.Step(-1);
                Check(!v.options.Contains("pill "+m.Name(sleeper)));
            }
        }
        m.Start(1);m.roles=new[]{13,2,1,10,10,10};
        m.healed=true;m.Remove(2);m.Begin();v=m.Step(-1);
        Check(m.roles[0]==1&&v.secret.Contains("inherited")&&!v.options.Any(x=>x.StartsWith("Heal")));
        Console.WriteLine(JsonSerializer.Serialize(new{promotion=Roles[m.roles[0]].ToLowerInvariant()}));
        m.Start(1);m.roles=new[]{11,2,1,10,10,10};m.Discuss(1);v=m.Step(-1);
        Click("Double Ollie");Check(m.doubled&&m.doubleSpent&&v.detail.Contains("×2"));
        m.Discuss(1);v=m.Step(-1);Check(!v.options.Any(x=>x.StartsWith("Double")));
        foreach(string w in Words){
            m.Start(0);m.roles=new[]{0,2,1,10,10,10};
            m.Remove(0);m.phase="morning";v=m.Step(-1);
            Click("Ghost carriage");Click("Guess Saboteur");Click("Ollie");
            Check(v.secret.Contains("Ghost guess")&&!v.detail.Contains("Ghost guess"));
            Click("Ghost carriage");Click("Whisper");Click("Pip");
            Check(!v.options.Contains("Pip"));Click("Ollie");Click(w);
            Check(m.delivery==null&&!v.options.Contains("Ghost carriage"));
            m.DeliverWhisper();Check(m.delivery.StartsWith("Delivered"));
            Console.WriteLine(JsonSerializer.Serialize(new{m.guess,m.recipient,m.about,m.word}));
            m.Start(0);Check(m.word==null&&m.guess<0&&m.delivery==null);
        }
    }
}
