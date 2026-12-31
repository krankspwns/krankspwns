using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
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
    bool Accused(int seat)=>seat>=0&&speeches.Any(s=>s.round>=round-1&&s.text.Contains(Name(seat))&&
        Regex.IsMatch(s.text,@"checked[^.]*\bbad\b",RegexOptions.IgnoreCase|RegexOptions.CultureInvariant));
    bool Cleared(int i,int j)=>checks[i].Any(c=>c.target==j&&!c.bad);
    int Suspect(int i){
        var others=Live.Where(j=>j!=i&&(!Bad(roles[i])||!Bad(roles[j]))).ToArray();
        foreach(int j in others)if(checks[i].Any(c=>c.target==j&&c.bad))return j;
        var uncertain=others.Where(j=>!Cleared(i,j)).ToArray();
        foreach(int j in uncertain)if(Accused(j))return j;
        return BotPick(uncertain.Length>0?uncertain:others);
    }
    string InspectorClaim(int i){
        var report=checks[i].LastOrDefault(c=>c.round==round);
        if(report.round==0)return "I'm Inspector. I have no check result from last night.";
        return "I'm Inspector. I checked "+Name(report.target)+" last night: "+(report.bad?"BAD.":"GOOD.");
    }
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
