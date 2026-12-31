using System;
using System.Linq;
using static TrainNight;

sealed partial class TrainJourney {
    // Resolve reports before eliminations. A later speech cannot resample a sighting.
    string[] nightClaims;
    int[] Glimpse(int seat){
        int bad=Pick(Live.Where(j=>Bad(roles[j])));
        if(bad<0)return Array.Empty<int>();
        return Live.Where(j=>j!=seat&&!Bad(roles[j])).OrderBy(_=>random.Next())
            .Take(roles.Count(Bad)==1?2:1).Append(bad).OrderBy(_=>random.Next()).ToArray();
    }
    string ReportClaim(int i){
        var m=night.moves[i];
        bool stopped=night.Stopped(i);
        switch(roles[i]){
            case "inspector":
                return stopped&&m.power=="check"?"I'm Inspector. My check was blocked last night. I got no GOOD or BAD result.":InspectorClaim(i);
            case "conductor":
                return !stopped&&m.power=="manifest"?"I'm Conductor. I checked "+Name(m.target)+"'s ticket: they "+
                    (night.Walked(m.target)?"left their cabin":"stayed in")+" last night.":"I'm Conductor. I have no ticket check from last night.";
            case "porter":
                if(stopped||m.power!="post")return "I'm Night Porter. I did not keep watch last night.";
                string guests=string.Join(" and ",night.Visitors(i).Select(Name));
                return "I'm Night Porter. I watched "+Name(m.target)+"'s door. "+(guests==""?"Nobody came.":guests+" came by.");
            case "medic":
                if(stopped)return "I'm Medic. I was blocked last night, so I used no medicine.";
                return m.power=="heal"||m.power=="poison"?"I'm Medic. I used my "+m.power+" on "+Name(m.target)+" last night.":
                    "I'm Medic. I used no medicine last night.";
            case "witness":
                if(m.power=="watch"){
                    if(stopped)return "I'm Witness. My watch was blocked last night. I did not see the target.";
                    return night.attack<0?"I'm Witness. The Saboteurs chose no attack last night.":
                        "I'm Witness. The Saboteurs targeted "+Name(night.attack)+" last night. I don't know whether medicine was used.";
                }
                if(!stopped&&m.power=="glimpse"){
                    var faces=Glimpse(i);
                    if(faces.Length>0)return "I'm Witness. I saw "+string.Join(" and ",faces.Select(Name))+" in the corridor. One of them is BAD.";
                }
                return "I'm Witness. I did not watch last night. My watch is "+Availability(sights[i]>=2);
            default:return null;
        }
    }
    static string Availability(bool used)=>used?"already used.":"still available.";
    string CoreStatement(int i){
        if(Bad(roles[i]))return CoverStory(i);
        var m=night.moves[i];
        if(night.roles[i]!=roles[i]&&(roles[i]=="inspector"||roles[i]=="medic")){
            string promotion=night.roles[i]=="trainee"?"I was Trainee and became "+Title(roles[i])+". ":"";
            return promotion+(roles[i]=="inspector"?InspectorClaim(i):"I'm Medic. My heal is "+
                (healed?"used":"still available")+" and my poison is "+(poisoned?"used":"still available")+".");
        }
        if(nightClaims?[i]!=null)return nightClaims[i];
        string status=Availability(spent[i]);
        return roles[i] switch{
            "speaker"=>"I'm Speaker. My double vote is "+status,
            "signalman"=>"I'm Signalman. My Signal Stop is "+status,
            "trainee"=>"I'm Trainee. I have not been promoted, so I have no night action yet.",
            "brave"=>m.power=="cover"?"I'm Brave Passenger. I chose to protect "+Name(m.target)+" last night.":
                "I'm Brave Passenger. I protected nobody last night. My protection is "+status,
            "careful"=>m.power=="lock"?"I'm Careful Passenger. I used my door lock last night.":
                "I'm Careful Passenger. I did not lock my door last night. My lock is "+status,
            "guard"=>m.power=="guard"?"I'm Guard. I guarded "+Name(m.target)+" last night.":"I'm Guard. I guarded nobody last night.",
            "steward"=>m.power=="pill"?"I'm Steward. I gave "+Name(m.target)+" a sleeping pill last night.":"I'm Steward. I gave out no pill last night.",
            _=>"I'm a Passenger. I have no night power."
        };
    }
    // A saboteur knows the role mix and allies, never another seat's private report.
    string CoverStory(int i){
        var pool=Live.Where(j=>j!=i&&!Bad(roles[j])).ToArray();
        if(pool.Length==0)return "I'm a Passenger. I have no new information. I think we should compare everyone's claims.";
        var covers=new[]{"inspector","witness","medic","brave","careful","speaker","passenger"}.Where(original.Contains).ToArray();
        uint hash=7;
        foreach(char c in actors[i])hash=unchecked(hash*31+c);
        string who=Name(pool[(hash+round)%pool.Length]);
        string other=Name(pool.FirstOrDefault(j=>j!=night.attack));
        if(pool.Length==1)other=who;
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
}
