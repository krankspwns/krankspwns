using System;
using System.Linq;
using System.Collections.Generic;

public sealed partial class GalleryMatch {
    // Audit use lasts the entire match. Its evidence applies only to the current lot.
    readonly bool[] auditUsed=new bool[12];
    readonly int[] auditTarget=new int[12];
    readonly string[] stances=new string[12];
    readonly double[] claimWeights=new double[12];
    void Publish(int seat,string text,string stance){
        if(claims[seat]==null)claimOrder.Add(seat);
        claims[seat]=text;
        stances[seat]=stance;
        // A quoted clue takes precedence over a declared stance. Parse it once
        // when published, including edits, instead of rescanning for each voter.
        string quote=evidence.Keys.FirstOrDefault(t=>text.Contains(t));
        claimWeights[seat]=quote!=null?Signal(quote):stance=="approve"?.3:stance=="reject"?-.3:0;
    }
    int BotPick(int[] options)=>options[(int)(rng.NextDouble()*options.Length)];

    readonly List<int> claimOrder=new();
    IEnumerable<int> OtherClaims(int i)=>claimOrder.Where(j=>j!=i);

    readonly long[] botReady=new long[12];
    readonly bool[] voted=new bool[12];
    void ScheduleBots(){
        if(!Timed)return;
        long start=now();
        foreach(int i in seats.Skip(1))botReady[i]=start+1000+rng.Next(1800);
    }
    void SealBot(){
        var targets=seats.Where(i=>!ring.Contains(i)&&Altered(i)!="").ToArray();
        changed=BotPick(targets.Length>0?targets:seats.Where(i=>Altered(i)!="").ToArray());
    }
    void BotTick(){
        if(!Timed||deadline==0)return;
        long time=now();
        foreach(int i in seats.Skip(1)){
            if(time<botReady[i])continue;
            switch(LivePhase){
                case "forging":
                    if(changed<0&&ring[number%ring.Length]==i)SealBot();
                    break;
                case "discussion":
                    if(claims[i]==null)PostClaim(i);
                    else ConsiderAudit(i);
                    break;
                case "voting":
                    if(!voted[i]){votes[i]=Verdict(i);voted[i]=true;}
                    break;
            }
        }
        if(LivePhase=="voting"&&seats.All(i=>voted[i]))Settle();
    }
    bool Verdict(int i){
        if(ring.Contains(i))return !genuine;
        double score=Signal(Received(i))*2;
        if(auditTarget[i]>=0)score+=Signal(Original(auditTarget[i]))*3;
        foreach(int j in OtherClaims(i))score+=claimWeights[j];
        return score==0?rng.NextDouble()<.5:score>0;
    }
    void ConsiderAudit(int i){
        if(ring.Contains(i)||auditUsed[i])return;
        if(!OtherClaims(i).Any(j=>stances[j]!=(Verdict(i)?"approve":"reject"))||rng.NextDouble()>=.35)return;
        auditTarget[i]=BotPick(seats.Where(j=>j!=i).ToArray());
        auditUsed[i]=true;
    }
    void PostClaim(int i){
        ConsiderAudit(i);
        bool real=Verdict(i);
        string clue=Received(i);
        if(ring.Contains(i)&&Signal(clue)!=(real?1:-1)&&opposite.TryGetValue(clue,out var alt)&&alt!="")clue=alt;
        string text=docs[i].source+": "+clue+" I think "+(real?"REAL.":"FAKE.");
        Publish(i,PartyText.Limit(text,180,out _),real?"approve":"reject");
    }
}
