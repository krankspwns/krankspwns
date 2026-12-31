using System;
using System.Linq;
using System.Text.Json;
public sealed partial class TrainMatch {
    static void Main(){
        var rng=new Random(836);
        var m=new TrainMatch("fox",rng);
        var view=m.Step(-1);
        for(int role=0;role<Roles.Length;role++)for(int game=0;game<30;game++){
            view=m.Step(role);
            for(int i=0;i<160&&m.phase!="end";i++){
                if(!view.secret.StartsWith(Roles[role])||view.options.Length==0)throw new Exception("Role or actions");
                if(m.phase=="morning"&&view.detail.Contains("Saboteur"))throw new Exception("Public role");
                var previous=m.phase;
                var before=m.alive.ToArray();
                int action=rng.Next(view.options.Length);
                if(previous=="night"&&role==2)action=0;
                view=m.Step(action);
                if(previous=="vote"||m.phase=="morning"){
                    Console.WriteLine(JsonSerializer.Serialize(new {roles=m.roles.Select(id=>Roles[id].ToLowerInvariant()),
                        before,alive=m.alive,m.result,m.phase,m.signal,ballots=previous=="vote"?m.ballots:null}));
                }
            }
            if(m.phase!="end"||!view.detail.Contains("Saboteur"))throw new Exception("Missing result");
            view=m.Step(1);
            if(view.options.Length!=11)throw new Exception("Replay");
        }
    }
}
