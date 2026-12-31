using System;
using System.Linq;
using System.Text.RegularExpressions;

// Offline counterpart of public/last-train-test-strategy.js. Keep this stream
// separate from the game RNG so reopening a discussion cannot reroll a night.
static class TrainPersona {
    sealed class Voice {
        public readonly string[] open,good,bad,close;
        public Voice(string[] open,string[] good,string[] bad,string[] close){
            this.open=open;this.good=good;this.bad=bad;this.close=close;
        }
    }
    static readonly Voice[] voices={
        new Voice( // nervous
            new[]{"Um, okay. ", "Sorry, quick one. ", "Oh no. Okay. ", "Er… ", "I hope this helps. "},
            new[]{"I might be wrong, but {name} worries me a little.", "Please don't vote me. I really think {name} is acting odd.", "I'm so nervous about this vote.", "Can {name} explain last night? Sorry."},
            new[]{"I don't want to point fingers, but {name} seems off?", "Is it just me, or is {name} acting strange?", "I'm so nervous about this vote."},
            new[]{" Sorry, that was long.", " Does that make sense?", "", ""}),
        new Voice( // cocky
            new[]{"Easy. ", "Listen up. ", "I've got this one. ", "Obviously, "},
            new[]{"{name} is the Saboteur. I'd bet my ticket on it.", "Vote {name}. Trust me.", "I called it already: {name}."},
            new[]{"{name} is the Saboteur. I'd bet my ticket on it.", "Vote {name}. Trust me.", "I called it already: {name}."},
            new[]{" Next.", " You're welcome.", ""}),
        new Voice( // chill
            new[]{"", "", "Eh. ", "Morning. ", "No stress. "},
            new[]{"{name} seems fine to me.", "Let's just see how the vote goes.", "Not sure about {name}, but no rush.", ""},
            new[]{"{name} maybe? Who knows.", "Let's take it easy and compare claims.", ""},
            new[]{"", " Anyway.", ""}),
        new Voice( // sleuth
            new[]{"Let's be logical. ", "Facts first. ", "Here's what we know. "},
            new[]{"Nobody has backed up {name}'s claim yet.", "{name}'s story doesn't match last night.", "Every role claim has to add up. Let's count them.", "I want {name} to explain their night."},
            new[]{"{name}'s timeline has a gap.", "Count the claims: {name}'s doesn't fit.", "Every role claim has to add up. Let's count them."},
            new[]{"", " Think about it."}),
    };
    static readonly string[] claims={"I'm ","My role is ","I'll be open: I'm ","Cards on the table, I'm ","For the record, I'm "};
    static readonly string[] passenger={"I'm a Passenger.","Just a Passenger here.","I'm only a Passenger.","Cards on the table, I'm a Passenger."};
    static readonly Regex intro=new Regex(@"I'm (?:a |the )?(Passenger|Inspector|Medic|Witness|Brave Passenger|Careful Passenger|Speaker|Trainee)\.");
    struct Sequence {
        uint state;
        public Sequence(string seed){
            unchecked{
                uint hash=7;
                foreach(char c in seed)hash=hash*31+c;
                state=(hash^0x9e3779b9u)*0x85ebca6bu;
                Next();Next();
            }
        }
        uint Next(){
            unchecked{
                uint a=state+=0x6D2B79F5u;
                uint t=(a^(a>>15))*(1u|a);
                t^=t+(t^(t>>7))*(61u|t);
                return t^(t>>14);
            }
        }
        public string Pick(string[] list)=>list[(int)((Next()*(ulong)list.Length)>>32)];
        public int Style()=>(int)(Next()>>30);
    }
    public static string CoverStory(string id,int round,string[] original,int[] pool,Func<int,string> Name,int attack){
        if(pool.Length==0)return "I'm a Passenger. I have no new information. I think we should compare everyone's claims.";
        var covers=new[]{"inspector","witness","medic","brave","careful","speaker","passenger"}.Where(original.Contains).ToArray();
        uint hash=7;
        foreach(char c in id)hash=unchecked(hash*31+c);
        string who=Name(pool[(hash+round)%pool.Length]);
        string other=pool.Length==1?who:Name(pool.First(j=>j!=attack));
        return (covers.Length==0?"passenger":covers[hash%covers.Length]) switch{
            "inspector"=>"I'm Inspector. I checked "+who+" last night: BAD. I think we should vote for "+who+".",
            "witness"=>round<=1?"I'm Witness. The Saboteurs targeted "+other+" last night. I used my watch.":
                "I'm Witness. I already used my watch. I have no new report tonight.",
            "medic"=>round<=1?"I'm Medic. I used my heal on "+who+" last night.":"I'm Medic. My heal is already used. I kept my poison last night.",
            "brave"=>round<=1?"I'm Brave Passenger. I chose to protect "+who+" last night.":"I'm Brave Passenger. I already used my protection. I have no new information.",
            "careful"=>round<=1?"I'm Careful Passenger. I used my door lock last night.":"I'm Careful Passenger. I already used my door lock. I have no new information.",
            "speaker"=>"I'm Speaker. My double vote is still available. I don't trust "+who+".",
            _=>"I'm a Passenger. I have no night power, but I don't trust "+who+"."
        };
    }
    public static string Speak(string id,int match,int round,string core,bool bad,string[] others){
        var voice=voices[new Sequence("persona:"+id).Style()];
        var rng=new Sequence(FormattableString.Invariant($"{id}:{match}:{round}"));
        var found=intro.Match(core);
        string said=core;
        if(found.Success){
            string role=found.Groups[1].Value;
            string start=role=="Passenger"?rng.Pick(passenger):rng.Pick(claims)+role+".";
            said=core.Substring(0,found.Index)+start+core.Substring(found.Index+found.Length);
        }
        string take=others.Length==0?"":rng.Pick(bad?voice.bad:voice.good).Replace("{name}",rng.Pick(others));
        string line=rng.Pick(voice.open)+said+(take.Length>0?" "+take:"")+rng.Pick(voice.close);
        return line.Length<=280?line:said;
    }
}

sealed partial class TrainJourney {
    int dialogueMatch;
    string Statement(int i){
        string core=CoreStatement(i);
        bool bad=TrainNight.Bad(roles[i]);
        var others=Live.Where(j=>j!=i&&(!bad||!TrainNight.Bad(roles[j]))&&!core.Contains(Name(j))).Select(Name).ToArray();
        return TrainPersona.Speak(actors[i],dialogueMatch,round,core,bad,others);
    }
}
