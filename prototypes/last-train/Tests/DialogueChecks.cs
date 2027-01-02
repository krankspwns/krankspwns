using System;
using System.Linq;
using System.Text.Json;
using static TrainNight;

sealed partial class TrainJourney {
    public static void DialogueChecks(){
        var m=new TrainJourney("cat",new Random(74));
        foreach(string role in Crew.Concat(Passengers).Concat(Special).Concat(new[]{"saboteur","passenger"}))
        for(int scenario=0;scenario<7;scenario++){
            m.Start("passenger");
            m.round=scenario%2+1;
            m.roles=new[]{"passenger",role,"inspector","witness","medic","brave","careful","speaker"};
            m.original=m.roles.ToArray();
            m.night=new TrainNight(m.roles,m.Live);
            var n=m.night;
            n.attack=2;
            string power=scenario==0?"pass":role switch {
                "inspector"=>"check","medic"=>scenario==2?"poison":"heal","conductor"=>"manifest",
                "porter"=>"post","brave"=>"cover","careful"=>"lock","guard"=>"guard",
                "steward"=>"pill","witness"=>"watch","signalman"=>"signal",_=>"pass"};
            if(scenario==3)n.blocked=1;
            if(scenario==4)n.disguise=2;
            n.walks.Add((2,0));n.walks.Add((3,2));
            if(scenario==5)n.frame=2;
            if(scenario==6)m.spent[1]=true;
            m.Commit(1,power,2);
            if(power=="check"&&!n.Stopped(1))m.checks[1].Add((2,n.Suspicious(2),m.round));
            m.nightClaims=new string[m.size];m.nightClaims[1]=m.ReportClaim(1);
            var text=m.Statement(1);
            if(text!=m.Statement(1)||text.Length>280)throw new Exception("Unstable claim");
            Console.WriteLine(JsonSerializer.Serialize(new{dialogue=true,role,scenario,text,power,pid=m.actors[1],
                names=m.names.Take(m.size),mix=m.original,m.round,spent=m.spent[1],bad=Bad(role)}));
        }
        // Vary seats, allies and absent players across rematches. Only a
        // saboteur may filter other living saboteurs from their opinions.
        foreach(string actor in m.actors.Skip(1).ToArray())
        foreach(bool bad in new[]{false,true})
        for(int match=1;match<=3;match++){
            var table=new TrainJourney("cat",new Random(73));
            table.Start("passenger");
            table.actors[1]=actor;
            table.standings[0].journeys=match-1;
            table.Start("passenger");
            table.roles=new[]{"passenger",bad?"saboteur":"passenger","saboteur","inspector","witness","careful","speaker","medic"};
            table.original=table.roles.ToArray();
            table.night=new TrainNight(table.roles,table.Live){attack=2};
            table.alive[3]=false;
            for(int round=1;round<=8;round++){
                table.round=round;
                string line=table.Statement(1);
                if(line!=table.Statement(1)||line.Contains(table.Name(3))||bad&&line.Contains(table.Name(2)))
                    throw new Exception("Invalid discussion target or unstable speech");
                Console.WriteLine(JsonSerializer.Serialize(new{dialogue=true,match,round,pid=actor,bad,
                    text=line,names=table.names.Take(table.size),mix=table.original,role=table.roles[1]}));
            }
        }
        m.Start("passenger");m.Begin();
        m.roles[1]="witness";
        m.night=new TrainNight(m.roles,m.Live);
        m.night.moves[1].power="glimpse";
        m.Dawn();
        string sight=m.CoreStatement(1);
        if(!sight.Contains("One of them is BAD.")||m.Live.Count(i=>Bad(m.roles[i])&&sight.Contains(m.Name(i)))!=1||
            sight!=m.CoreStatement(1)||m.Statement(1)!=m.Statement(1))throw new Exception("Unstable or invalid Witness report");
        m.Start("passenger");
        if(m.nightClaims!=null)throw new Exception("Stale claims");
    }
}
