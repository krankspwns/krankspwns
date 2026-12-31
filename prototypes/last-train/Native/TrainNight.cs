using System;
using System.Linq;
using System.Collections.Generic;

// Resolve local simultaneous choices in the same order as the shared web nights.
// No private choices or replay data are sent to a network room.
sealed class TrainNight {
    public sealed class Move {
        public string power="pass";
        public int target=-1,attack=-1;
    }
    public static readonly string[] Crew={"inspector","medic","trainee","conductor","porter","guard","steward","signalman"};
    public static readonly string[] Special={"blocker","forger","framer","silencer","smuggler"};
    public static readonly string[] Passengers={"careful","brave","witness","speaker"};
    public static bool Bad(string role)=>role=="saboteur"||Special.Contains(role);
    public readonly Move[] moves;
    public readonly List<(int by,int to)> walks=new();
    public readonly string[] roles;
    public readonly int[] living;
    public int blocked=-1,sleep=-1,disguise=-1,frame=-1,gag=-1,attack=-1,executor=-1;
    public bool silent,signal;
    public TrainNight(string[] roster,int[] seats){
        roles=roster.ToArray();living=seats;
        moves=roles.Select(_=>new Move()).ToArray();
    }
    public bool Stopped(int i)=>i>=0&&(i==blocked||i==sleep);
    int Actor(string power)=>Array.FindIndex(moves,m=>m.power==power);
    int Effective(string power){
        int i=Actor(power);
        return i>=0&&!Stopped(i)?moves[i].target:-1;
    }
    public void Settle(int[] rotation,Random random){
        blocked=Effective("block");
        sleep=Effective("pill");
        if(Actor("block")==sleep)blocked=-1;
        // A sleeping Forger loses their disguise. Blocking alone leaves it in place.
        int forger=Actor("disguise");
        if(forger>=0&&forger!=sleep)disguise=moves[forger].target;
        frame=Effective("frame");gag=Effective("gag");
        var ranked=living.Where(i=>Bad(roles[i])&&i!=sleep&&moves[i].attack>=0)
            .GroupBy(i=>moves[i].attack).OrderByDescending(g=>g.Count()).ToArray();
        if(ranked.Length>0){
            int ties=ranked.Count(g=>g.Count()==ranked[0].Count());
            attack=ranked[random.Next(ties)].Key;
            foreach(int i in rotation)if(i!=sleep&&i!=attack&&living.Contains(i)){executor=i;break;}
            int smuggler=Actor("smuggle");
            silent=executor>=0&&smuggler>=0&&!Stopped(smuggler);
            if(executor>=0&&!silent)walks.Add((executor,attack));
        }
        foreach(var power in new[]{"cover","post","guard","pill"}){
            int target=Effective(power);
            if(target>=0)walks.Add((Actor(power),target));
        }
    }
    public bool Suspicious(int target)=>(Bad(roles[target])&&target!=disguise)||target==frame;
    public bool Walked(int target)=>target!=disguise&&walks.Any(w=>w.by==target);
    public IEnumerable<int> Visitors(int seat)=>walks.Where(w=>w.to==moves[seat].target&&w.by!=seat).Select(w=>w.by).Distinct();
    public int saver=-1;
    public int[] Resolve(){
        var dead=new List<int>();
        int heal=Effective("heal"),cover=Effective("cover"),poison=Effective("poison");
        int signaller=Actor("signal");
        signal=signaller>=0&&!Stopped(signaller);
        bool locked=attack>=0&&moves[attack].power=="lock"&&!Stopped(attack);
        saver=-1;
        if(attack>=0){
            if(locked)saver=attack;
            else if(attack==sleep)saver=Actor("pill");
            else if(attack==cover)saver=Actor("cover");
            else if(attack==heal)saver=Actor("heal");
            else if(Effective("guard")==attack){saver=Actor("guard");dead.Add(saver);}
            else dead.Add(attack);
            if(attack==heal&&heal==cover)saver=-1;
        }
        if(heal>=0&&heal==cover)dead.Add(heal);
        if(poison>=0)dead.Add(poison);
        return dead.Distinct().ToArray();
    }
}
