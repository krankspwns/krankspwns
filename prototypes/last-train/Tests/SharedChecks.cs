using System;
using System.Linq;
using System.Text.Json;

sealed partial class TrainJourney {
    public static void CheckJourneys(){
        var rng=new Random(131);
        var m=new TrainJourney("cat",rng);
        var view=m.Step(-1);
        void Click(string text){
            int slot=Array.IndexOf(view.options,text);
            if(slot<0)throw new Exception("Missing "+text+" in "+view.phase);
            view=m.Step(slot);
        }
        for(int n=5;n<=12;n++){
            m.size=n;
            foreach(string role in m.Allowed().ToArray()){
                for(int repeat=0;repeat<3;repeat++){
                    Click(n+" travellers");Click(Title(role));
                    if(m.roles[0]!=role||m.roles.Length!=n||m.winner!=null)throw new Exception("Boarding");
                    var before=view.secret;
                    Click("Roles This Journey");
                    var manifest=(TrainManifest)view.activity;
                    var reversed=new TrainManifest(m.roles.Reverse().ToArray());
                    if(view.secret!=null||view.poll||view.options.Length!=1||
                        !manifest.groups.SelectMany(g=>g).SequenceEqual(reversed.groups.SelectMany(g=>g))||
                        !manifest.groups.Select(g=>g.Sum(e=>e.count)).SequenceEqual(new[]{n-m.BadCount-m.CrewCount,m.CrewCount,m.BadCount}))
                        throw new Exception("Unsafe role list");
                    foreach(var group in manifest.groups)foreach(var item in group){
                        if(item.count!=m.roles.Count(key=>key==item.key))throw new Exception("Role count");
                        foreach(int code in new[]{0,1,2}){
                            var copy=TrainManifest.Describe(item.key,code);
                            if(copy.name.Length==0||copy.rule.Length==0||code!=0&&copy.rule.Any(char.IsAsciiLetter))
                                throw new Exception("Role copy "+item.key);
                        }
                    }
                    Click("Back");
                    if(view.secret!=before||view.phase!="Boarding")throw new Exception("Role list changed assignment");
                    Click("Depart");
                    for(int step=0;step<500&&m.phase!="end";step++){
                        if(view.actors.Length!=n||view.options.Length==0||!view.secret.StartsWith(Title(m.roles[0])))throw new Exception("View");
                        if(view.options.Contains("Ghost guess")){
                            Click("Ghost guess");
                            while(!view.options.Contains("Lock guess"))view=m.Step(0);
                            Click("Undo");view=m.Step(0);Click("Lock guess");
                            if(!m.locked||view.options.Contains("Ghost guess"))throw new Exception("Ghost lock");
                            Console.WriteLine(JsonSerializer.Serialize(new{ghostCase=true,m.roles,m.original,live=m.Live,m.jobs,m.guesses}));
                        }
                        if(m.phase=="special"||m.phase=="responses"||m.phase=="moves")view=m.Step(0);
                        else view=m.Step(rng.Next(view.options.TakeWhile(x=>x!="React"&&x!="Write letter").Count()));
                        if(m.phase!="morning")continue;
                        var a=m.night;
                        Console.WriteLine(JsonSerializer.Serialize(new{
                            shared=true,m.round,m.rotation,a.roles,a.living,
                            moves=a.moves.Select(x=>new{x.power,x.target,x.attack}),
                            a.attack,a.executor,a.saver,a.sleep,a.blocked,a.disguise,a.frame,a.gag,a.silent,a.signal,
                            walks=a.walks.Select(w=>new[]{w.by,w.to}),after=m.Live,m.winner,
                            suspicious=a.living.Select(a.Suspicious),walked=a.living.Select(a.Walked)
                        }));
                    }
                    if(m.phase!="end"||m.winner==null)throw new Exception("Stalled "+role+" "+n);
                    if(m.locked&&!view.detail.Contains(m.GuessResult()))throw new Exception("Missing ghost result");
                    var snapshot=m.honours;
                    Click("Side quests");
                    var board=(QuestBoard)view.activity;
                    if(board.rows.Length!=n||board.completed!=m.quests.Count(q=>q.Done)||
                        board.rows.Take(board.completed).Any(row=>!QuestBoard.Done(row))||
                        !board.rows.Select(row=>row.player).OrderBy(x=>x).SequenceEqual(m.names.Take(n).OrderBy(x=>x)))
                        throw new Exception("Missing or misordered quests");
                    Click("Back");
                    Click("Journey awards");
                    if(view.detail!=snapshot||!snapshot.Contains("Guardian")||view.activity!=m.medals||m.medals.recipients.Length!=3)throw new Exception("Missing honours");
                    Click("Back");
                    if(m.standings.Any(s=>s.journeys!=1))throw new Exception("Duplicate award");
                    Console.WriteLine(JsonSerializer.Serialize(new{honours=true,m.roles,m.round,m.winner,
                        m.sharp,m.liars,m.guardians,stats=m.stats.Select(s=>new{s.eye,s.heat,s.saves,s.outRound})}));
                    Click("Journey log");Click("Back");Click("Change table");
                }
            }
        }
        var entry=new TrainMatch("fox",rng);
        var menu=entry.Step(-1);
        var shared=entry.Step(Array.IndexOf(menu.options,"Shared night"));
        if(!entry.Step(Array.IndexOf(shared.options,"Back")).options.Contains("Inspector"))throw new Exception("Mode exit");
    }
}
