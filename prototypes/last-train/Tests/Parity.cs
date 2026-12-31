using System;
using System.Linq;
using System.Text.Json;
public sealed partial class TrainMatch {
    static void Main(){
        NotebookChecks();
        SpecialChecks();
        CheckSequentialBots();
        TrainJourney.DialogueChecks();
        TrainJourney.BotChecks();
        TrainJourney.TeamChecks();
        TrainJourney.CheckJourneys();
        TrainJourney.ListeningChecks();
        TrainJourney.CorridorChecks();
        TrainJourney.HallChecks();
        TrainJourney.WalkChecks();
        TrainJourney.FootfallChecks();
        TrainJourney.PatrolChecks();
        TrainJourney.EventChecks();
        TrainJourney.QuestChecks();
        TrainJourney.BallotChecks();
        TrainJourney.HonoursChecks();
        TrainJourney.ClimbChecks();
        TrainJourney.SpiritChecks();
        TrainJourney.ClockChecks();
        var rng=new Random(836);
        var m=new TrainMatch("fox",rng);
        var view=m.Step(-1);
        for(int role=0;role<Roles.Length;role++)for(int game=0;game<30;game++){
            view=m.Step(role);
            if(m.phase=="morning")Console.WriteLine(JsonSerializer.Serialize(new {roles=m.roles.Select(id=>Roles[id].ToLowerInvariant()),alive=m.alive,m.result,m.phase}));
            for(int i=0;i<160&&m.phase!="end";i++){
                if(!view.secret.StartsWith(Roles[m.roles[0]])||view.options.Length==0)throw new Exception("Role or actions");
                if(view.phase=="Morning roll call"&&view.detail.Contains("Saboteur"))throw new Exception("Public role");
                if(view.activity is TrainVote choice){
                    if(!m.alive[0]||choice.seats.Contains(0)||choice.Action(view)>=0)throw new Exception("Vote eligibility");
                    foreach(int seat in choice.seats){
                        choice.Select(seat);
                        if(view.options[choice.Action(view)]!=m.Name(seat))throw new Exception("Vote target");
                        if(choice.speaker){
                            choice.Toggle();
                            if(view.options[choice.Action(view)]!="Double "+m.Name(seat))throw new Exception("Speaker target");
                            choice.Toggle();
                        }
                    }
                    choice.Select(TrainVote.Skip);
                    if(view.options[choice.Action(view)]!="Skip vote")throw new Exception("Skip choice");
                }
                var previous=m.phase;
                var before=m.alive.ToArray();
                var runoff=m.runoff;var original=m.roles.Select(id=>Roles[id].ToLowerInvariant()).ToArray();
                int action=rng.Next(view.options.Length);
                if(previous=="night"&&role==2)action=0;
                view=m.Step(action);
                if(previous!=m.phase&&(previous=="vote"||m.phase=="morning")){
                    Console.WriteLine(JsonSerializer.Serialize(new {roles=m.roles.Select(id=>Roles[id].ToLowerInvariant()),
                        before,original,runoff,alive=m.alive,m.result,m.phase,m.signal,m.doubled,ballots=previous=="vote"?m.ballots:null}));
                }
            }
            if(m.phase!="end"||!view.detail.Contains("Saboteur"))throw new Exception("Missing result");
            view=m.Step(1);
            if(view.options.Length!=Roles.Length+1)throw new Exception("Replay");
        }
    }
}
