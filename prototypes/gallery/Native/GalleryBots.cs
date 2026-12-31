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
        claims[seat]=text;
        stances[seat]=stance;
        // A quoted clue takes precedence over a declared stance. Parse it once
        // when published, including edits, instead of rescanning for each voter.
        string quote=evidence.Keys.FirstOrDefault(t=>text.Contains(t));
        claimWeights[seat]=quote!=null?Signal(quote):stance=="approve"?.3:stance=="reject"?-.3:0;
    }
    int BotPick(int[] options)=>options[(int)(rng.NextDouble()*options.Length)];

    // Practice posts bot claims in seat order, then the player's claim.
    IEnumerable<int> OtherClaims(int i){
        for(int j=1;j<seats.Length;j++)if(i!=j&&claims[j]!=null)yield return j;
        if(claims[0]!=null)yield return 0;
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
