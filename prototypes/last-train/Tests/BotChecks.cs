using System;
using System.Linq;
using System.Collections.Generic;
using System.Text.Json;
using static TrainNight;

sealed partial class TrainJourney {
    sealed class DecisionRng:Random {
        public DecisionRng():base(101){}
        public readonly List<double> rolls=new();
        public override double NextDouble(){
            var value=base.NextDouble();rolls.Add(value);return value;
        }
    }
    public static void BotChecks(){
        var rng=new DecisionRng();
        var m=new TrainJourney("fox",rng);
        m.Start("passenger");m.round=2;
        m.roles[1]="inspector";
        m.checks[1].Add((2,true,2));
        if(!m.InspectorClaim(1).Contains("Mochi last night: BAD."))throw new Exception("Missing Inspector statement");
        m.round++;
        if(m.InspectorClaim(1).Contains("Mochi")||m.Suspect(1)!=2)throw new Exception("Stale claim or forgotten check");
        m.night=new TrainNight(m.roles,m.Live);
        m.night.gag=1;
        m.Debate(-1);
        if(m.speeches.Count!=m.size-2||!m.ledger.Contains("Ollie is silenced")||m.ledger.Contains("Ollie    "))
            throw new Exception("Silenced Inspector spoke");
        var rolesToTest=new[]{"inspector","medic","witness","guard","brave","signalman","porter","conductor","careful","steward","speaker","saboteur"};
        for(int n=0;n<1200;n++){
            m.size=5+rng.Next(8);m.Start("passenger");m.round=4;
            if(m.speeches.Count!=0||m.checks.Any(c=>c.Count>0))throw new Exception("Match memory leaked");
            const int bot=1;
            string role=m.roles[bot]=rolesToTest[n%rolesToTest.Length];
            m.roles[0]="saboteur";
            m.night=new TrainNight(m.roles,m.Live);
            for(int j=2;j<m.size;j++){
                if(rng.Next(4)==0)m.alive[j]=false;
                if(rng.Next(3)==0)m.checks[bot].Add((j,rng.Next(2)==0,3));
                m.checks[j].Add((0,true,4));
            }
            m.speeches.Add((2,"I checked You BAD."));
            m.speeches.Add((3,"I checked "+m.Name(2)+" last night: BAD."));
            m.speeches.Add((4,"I checked You. Nothing bad happened."));
            m.candidates=m.Live.Where(j=>rng.Next(3)!=0).ToArray();
            m.spent[bot]=n%7==0;
            bool vote=role=="speaker"||role=="saboteur"||n%5==0;
            if(!vote)m.spent[bot]=false;
            m.currentEvent=n%11==0?"power-cut":null;
            m.night.attack=n%7==0?-1:0;
            m.healed=n%4==1;m.poisoned=false;
            rng.rolls.Clear();
            bool response=role=="inspector"||role=="medic"||role=="witness"||role=="signalman"||role=="conductor";
            if(!vote&&!m.Options(bot,response).Any())continue;
            int choice=-1;
            if(vote)choice=m.BotVote(bot);
            else m.Bot(bot,response);
            var move=m.night.moves[bot];
            Console.WriteLine(JsonSerializer.Serialize(new{
                botCase=true,role,vote,choice,doubled=m.DoubleBallot(bot,choice,false),move.power,move.target,m.candidates,rng.rolls,
                used=m.spent[bot],cut=m.currentEvent!=null,patient=m.night.attack,heal=n%4!=1,
                people=Enumerable.Range(0,m.size).Select(i=>new{id=i,name=m.Name(i),alive=m.alive[i],ally=Bad(role)&&Bad(m.roles[i])}),
                reports=m.checks[bot].Select(c=>new{c.target,c.bad}),
                speeches=m.speeches.Select(s=>new{s.round,s.text})
            }));
        }
    }
}
