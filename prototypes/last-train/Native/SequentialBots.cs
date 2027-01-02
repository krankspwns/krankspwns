using System.Collections.Generic;
using System.Linq;

public sealed partial class TrainMatch {
    readonly List<(int round,string text)> publicClaims=new();
    readonly List<(int target,bool bad,int round)>[] readings=
        Enumerable.Range(0,6).Select(_=>new List<(int,bool,int)>()).ToArray();
    int journeyNumber,blockedSeat,medicineTarget;
    string[] roleMix;
    string medicinePower;
    string DiscussionLine(int seat){
        var others=Live.Where(i=>i!=seat).ToArray();
        bool blocked=blockedSeat==seat;
        string core=roles[seat] switch{
            0=>blocked?"I'm Inspector. My check was blocked last night. I got no GOOD or BAD result.":
                TrainEvidence.Claim(readings[seat],round,Name),
            1=>blocked?"I'm Medic. I was blocked last night, so I used no medicine.":
                medicinePower=="pass"?"I'm Medic. I used no medicine last night.":
                "I'm Medic. I used my "+medicinePower+" on "+Name(medicineTarget)+" last night.",
            // Sequential practice has exactly one saboteur.
            2=>TrainPersona.CoverStory(actors[seat],round,roleMix,others,Name,attack),
            _=>"I'm a Passenger. I have no night power."
        };
        return TrainPersona.Speak(actors[seat],journeyNumber,round,core,roles[seat]==2,
            others.Select(Name).Where(n=>!core.Contains(n)).ToArray());
    }
    void ResetBotMemory(){
        blockedSeat=medicineTarget=-1;
        medicinePower="pass";
        statements=null;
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
