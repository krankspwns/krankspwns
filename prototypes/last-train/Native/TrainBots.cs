using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using System;
using static TrainNight;

sealed partial class TrainJourney {
    // Retain the reported reading even when a disguise or frame was involved.
    List<(int target,bool bad,int round)>[] checks;
    readonly List<(int round,string text)> speeches=new();
    void ResetEvidence(){
        checks=Enumerable.Range(0,size).Select(_=>new List<(int,bool,int)>()).ToArray();
        speeches.Clear();
    }
    int BotPick(IEnumerable<int> ids){
        var pool=ids.ToArray();
        return pool.Length==0?-1:pool[(int)(random.NextDouble()*pool.Length)];
    }
    bool Accused(int seat)=>seat>=0&&TrainEvidence.Accused(speeches,round,Name(seat));
    bool Cleared(int i,int j)=>checks[i].Any(c=>c.target==j&&!c.bad);
    int Suspect(int i)=>TrainEvidence.Suspect(Live.Where(j=>j!=i&&(!Bad(roles[i])||!Bad(roles[j]))),
        checks[i],Accused,BotPick);
    string InspectorClaim(int i)=>TrainEvidence.Claim(checks[i],round,Name);
    int BotVote(int i){
        int target=Suspect(i);
        if(candidates.Contains(target))return target;
        return BotPick(Live.Where(j=>j!=i&&candidates.Contains(j)));
    }
    void Bot(int i,bool response){
        var options=Options(i,response).ToArray();
        if(options.Length==0)return;
        string role=roles[i],power=options[0].power;
        int suspect=Suspect(i);
        if(role=="medic"){
            if(power=="heal"){Commit(i,"heal",night.attack);return;}
            foreach(var check in checks[i])if(check.bad&&alive[check.target]&&check.target!=i){
                Commit(i,"poison",check.target);return;
            }
            if(Accused(suspect)&&random.NextDouble()<.65)Commit(i,"poison",suspect);
            return;
        }
        if(Bad(role)){
            int victim=power=="disguise"?i:power=="smuggle"?-1:suspect;
            if(options.Contains((power,victim)))Commit(i,power,victim);
            return;
        }
        if(power=="manifest"&&currentEvent=="power-cut")return;
        if((power=="lock"||power=="cover"||power=="signal")&&random.NextDouble()<.45)return;
        if(role=="witness"){Commit(i,random.NextDouble()<.4?"glimpse":"watch",-1);return;}
        if(options[0].target<0){Commit(i,power,-1);return;}
        var pool=options.Select(o=>o.target).ToArray();
        int target=power switch{
            "check"=>BotPick(pool.Where(j=>!checks[i].Any(c=>c.target==j))),
            "cover" or "guard"=>BotPick(pool.Where(j=>Cleared(i,j))),
            _=>-1
        };
        if(target<0)target=BotPick(pool);
        if(target>=0)Commit(i,power,target);
    }
}

// Both practice modes use only the acting seat's readings and public statements.
static class TrainEvidence {
    public static bool Accused(IEnumerable<(int round,string text)> speeches,int round,string name)=>
        speeches.Any(s=>s.round>=round-1&&s.text.Contains(name)&&
            Regex.IsMatch(s.text,@"checked[^.]*\bbad\b",RegexOptions.IgnoreCase|RegexOptions.CultureInvariant));
    public static int Suspect(IEnumerable<int> eligible,List<(int target,bool bad,int round)> checks,
            Func<int,bool> accused,Func<IEnumerable<int>,int> pick){
        var others=eligible.ToArray();
        foreach(int j in others)if(checks.Any(c=>c.target==j&&c.bad))return j;
        var uncertain=others.Where(j=>!checks.Any(c=>c.target==j&&!c.bad)).ToArray();
        foreach(int j in uncertain)if(accused(j))return j;
        return pick(uncertain.Length>0?uncertain:others);
    }
    public static string Claim(List<(int target,bool bad,int round)> checks,int round,Func<int,string> name){
        var report=checks.LastOrDefault(c=>c.round==round);
        if(report.round==0)return "I'm Inspector. I have no check result from last night.";
        return "I'm Inspector. I checked "+name(report.target)+" last night: "+(report.bad?"BAD.":"GOOD.");
    }
}
