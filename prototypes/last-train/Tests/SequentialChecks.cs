using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;

public sealed partial class TrainMatch {
    sealed class SequentialRandom:Random {
        public SequentialRandom():base(1809){}
        public readonly List<double> rolls=new();
        public override double NextDouble(){
            double roll=base.NextDouble();
            rolls.Add(roll);
            return roll;
        }
    }
    static void CheckSequentialBots(){
        var random=new SequentialRandom();
        var m=new TrainMatch("fox",random);
        for(int n=0;n<800;n++){
            m.Start(0);
            if(m.publicClaims.Count!=0||m.readings.Any(list=>list.Count!=0))
                throw new Exception("Stale evidence");
            m.round=4;
            int role=n%4;
            m.roles[1]=role==3?10:role;
            m.alive[0]=false;
            m.alive[5]=n%3!=0;
            m.recipient=1;m.about=2;m.word=Words[(n/4)%Words.Length];m.DeliverWhisper();
            // A different Inspector's report must never affect this seat.
            m.readings[0].Add((4,true,3));
            if(role==0){
                m.readings[1].Add((2,true,2));
                if(n%8==0)foreach(int j in m.Live.Where(j=>j>2))m.readings[1].Add((j,false,3));
            }
            m.publicClaims.Add((2,"I checked Mochi last night: BAD."));
            if(n%3!=0)m.publicClaims.Add((3,"I checked Fenn last night: BAD."));
            m.candidates=m.Live.Where(j=>random.Next(2)==0).ToArray();
            m.attack=n%3==0?-1:3;m.healed=n%5==1;m.poisoned=n%7==0;
            int target=-1;
            string power=null;
            random.rolls.Clear();
            if(role==0){power="check";target=m.Inspect(1);}
            if(role==1){
                var decision=m.Medicine(1);
                power=decision.heal?"heal":decision.poison>=0?"poison":"pass";
                target=decision.heal?m.attack:decision.poison;
            }
            if(role==2){power="attack";target=m.BotTarget(1);}
            if(role==3){power="vote";target=m.BotBallot(1);}
            Console.WriteLine(JsonSerializer.Serialize(new {
                sequential=true,role=role==3?"passenger":Roles[role].ToLowerInvariant(),power,target,
                random.rolls,m.names,m.alive,m.candidates,m.attack,m.healed,m.poisoned,m.word,
                reports=m.readings[1].Select(c=>new{c.target,c.bad}),
                speeches=m.publicClaims.Select(s=>new{s.round,s.text})
            }));
        }
        m.Start(2);
        int inspector=m.Find(0);
        m.Night("pass");
        if(m.readings[inspector].Count!=1)throw new Exception("Missing reading");
        m.Discuss(-1);
        if(!m.statements.Contains("I checked ")||m.publicClaims.Count!=1)throw new Exception("Missing statement");
    }
}
