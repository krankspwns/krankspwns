using System;
using System.Linq;
using System.Text.Json;
using static MuseumWorld;

partial class MuseumMatch {
    static void Require(bool value,string message){if(!value)throw new Exception(message);}
    static void Emit(object data)=>Console.WriteLine(JsonSerializer.Serialize(data));
    public static void RunChecks(){
        InteractionChecks();
        BriefingChecks();
        BallotChecks();
        CameraChecks();
        GuestChecks();
        GuideChecks();
        JobTrayChecks();
        FloorChecks();
        InteriorChecks();
        SignalChecks();
        ApproachChecks();
        BotChecks();
        RouteChecks();
        StatueChecks();
        RepairChecks();
        var w=new MuseumWorld();
        var rng=new Random(41);
        var sites=Stations.Concat(Crates).Concat(Statues).Concat(Controls).ToArray();
        for(int d=-1;d<Doors.Length;d++){
            w.closed=d<0?null:Doors[d];
            for(int j=0;j<sites.Length;j++){
                int k=rng.Next(sites.Length);
                var path=w.Route(sites[j].at,sites[k].at);
                Emit(new{d,j,k,path=path?.Select(p=>new{p.x,p.y})});
            }
        }
        for(int bad=0;bad<=2;bad++)for(int good=0;good<=11;good++)for(int done=0;done<=2;done++)
            Emit(new{bad,good,done,winner=Winner(bad,good,done,2)});
        for(int i=0;i<500;i++){
            int n=rng.Next(2,13);
            var votes=Enumerable.Range(0,n).Select(_=>rng.Next(-1,n)).ToArray();
            var (removed,why)=Result(votes);
            Emit(new{votes,removed,why});
        }
        for(int seed=0;seed<48;seed++){
            long t=0;
            var m=new MuseumMatch("fox",()=>t,new Random(seed));
            var v=m.Step(-1);
            void Click(string text){
                int slot=Array.IndexOf(v.options,text);
                Require(slot>=0,"Missing "+text+" in "+v.phase);
                v=m.Step(slot);
            }
            Require(m.roster[0]=="fox"&&m.roster.Distinct().Count()==12,"Unique avatar selection");
            int seats=5+seed%8;
            while(m.size!=seats)Click(m.size<seats?"More players":"Fewer players");
            Require(m.Living.Count(p=>p.thief)==(seats>6?2:1)&&m.Living.Count(p=>p.role=="medic")==1,"Roles");
            Click("Enter museum");
            Require(v.map!=null&&v.map.Take(6).All(tile=>v.options[tile.actionPlusOne-1]==tile.label),"Map");
            Click("Gallery");
            int meetings=0;
            for(int tick=0;tick<1200&&m.phase!="finished";tick++){
                Require(!(v.activity is MuseumFinale)&&v.champions==null,"Premature final reveal");
                t+=500;
                if(m.phase=="discussion"){
                    meetings++;t=m.lastMeeting+10000;v=m.Step(-2);Click("Begin vote");
                }
                else if(m.phase=="voting"){
                    if(v.options.Contains("Skip")){Click("Skip");Click("Seal vote / Skip");}
                    else v=m.Step(-2);
                }
                else if(m.phase=="verdict"){t=m.deadline;v=m.Step(-2);}
                else if(m.me.thief&&m.me.alive&&v.options.Any(a=>a.StartsWith("Knock out ")))
                    Click(v.options.First(a=>a.StartsWith("Knock out ")));
                else if(m.me.thief&&m.me.alive&&tick%12==0&&m.Living.Any(q=>!q.thief)){
                    var q=m.Living.First(p=>!p.thief);
                    m.Go(m.me,q.pos);v=m.Step(-2);
                }else v=m.Step(-2);
            }
            Require(m.phase=="finished","Stalled seed "+seed+" "+m.me.role+" "+m.Done+"/"+m.Total);
            Require(v.activity is MuseumFinale&&v.secret==null&&v.champions.Length>0,"Missing finale");
            Require(m.players.All(p=>p.camera==0&&p.path==null&&p.working==null),"Live actions after finish");
            var result=(MuseumFinale)v.activity;
            Emit(new{seats,meetings,m.reason,m.winner,v.champions,m.publicDone,m.publicTotal,result.roles,
                players=m.players.Select(p=>new{p.id,p.alive,p.role,team=p.thief?"thief":"staff",jobs=p.jobs.Select(j=>new{j.done})}),
                joints=m.pulls.Select(n=>new{done=n>=6000}),recovery=m.recovery.Select(j=>new{j.done})});
            Click("All roles");
            Require(((MuseumFinale)v.activity).page==1&&v.names.Length==seats,"Role roster");
            Require(v.options.Contains("Meeting history")==m.history.Any(),"History availability");
            if(m.history.Any()){
                Click("Meeting history");
                for(int i=0;i<m.history.Count;i++){
                    var page=(MuseumFinale)v.activity;
                    Require(page.result==m.history[i].result&&page.looks.SequenceEqual(page.result.looks),"History portraits or ballots changed");
                    Require(v.detail==m.history[i].text&&v.options.Contains("Earlier")==(i>0),"Previous meeting");
                    Require(v.options.Contains("Later")==(i+1<m.history.Count),"Next meeting");
                    if(i+1<m.history.Count)Click("Later");
                }
                while(v.options.Contains("Earlier"))Click("Earlier");
                Require(v.detail==m.history[0].text,"History rewind");
            }
            Click("Winners");Require(((MuseumFinale)v.activity).page==0,"Return to lineup");
            Click("Play again");
            Require(m.phase=="briefing"&&m.Done==0&&m.bodies.Count==0&&v.champions==null&&v.activity is MuseumBriefing&&m.history.Count==0,"Replay");
        }
    }
}
