using System.Collections.Generic;
using System.Linq;

public sealed partial class TrainMatch {
    readonly List<(int round,string text)> publicClaims=new();
    readonly List<(int target,bool bad,int round)>[] readings=
        Enumerable.Range(0,6).Select(_=>new List<(int,bool,int)>()).ToArray();
    void ResetBotMemory(){
        publicClaims.Clear();
        foreach(var seat in readings)seat.Clear();
    }
    int Choose(IEnumerable<int> ids){
        var pool=ids.ToArray();
        return pool.Length==0?-1:pool[(int)(rng.NextDouble()*pool.Length)];
    }
    bool Accused(int seat)=>seat>=0&&TrainEvidence.Accused(publicClaims,round,Name(seat));
    int BotTarget(int i)=>TrainEvidence.Suspect(Live.Where(j=>j!=i),readings[i],Accused,Choose);
    int BotBallot(int i){
        int suspect=BotTarget(i);
        if(candidates.Contains(suspect))return suspect;
        return Choose(Live.Where(j=>j!=i&&candidates.Contains(j)));
    }
    int Inspect(int i){
        // The Inspector checks a fresh cabin even when a suspect is already known.
        var others=Live.Where(j=>j!=i);
        int fresh=Choose(others.Where(j=>!readings[i].Any(c=>c.target==j)));
        return fresh>=0?fresh:Choose(others);
    }
    (bool heal,int poison) Medicine(int i){
        int suspect=BotTarget(i);
        if(!healed&&attack>=0)return (true,-1);
        if(!poisoned){
            foreach(var c in readings[i])if(c.bad&&alive[c.target]&&c.target!=i)return (false,c.target);
            if(Accused(suspect)&&rng.NextDouble()<.65)return (false,suspect);
        }
        return (false,-1);
    }
}
