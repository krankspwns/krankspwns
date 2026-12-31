using System;
using System.Linq;
using System.Text.Json;
public sealed partial class GalleryMatch {
    static void Main(){
        TimedChecks();
        var rng=new GalleryRolls(918);
        var m=new GalleryMatch("fox",rng);
        var v=m.Step(-1);
        void Click(string label){
            int slot=Array.IndexOf(v.options,label);
            if(slot<0)throw new Exception(label);
            v=m.Step(slot);
        }
        for(int n=0;n<180;n++){
            int count=4+n%9;
            Click(count+" players");
            if(v.actors.Length!=count||v.actors[0]!="fox"||m.ring.Length!=count/3)throw new Exception("Seats");
            int audited=0;bool edited=false;
            for(int t=0;t<32&&m.phase!="finished";t++){
                if(m.phase=="forging"&&(!m.ring.Contains(0)||m.Altered(0)!=""&&v.detail.Contains(m.Altered(0))))throw new Exception("Private forgery");
                int i=rng.Next(v.options.Count(s=>s!="Case files"));
                if(m.phase=="discussion"&&m.audit==null){
                    if(v.draft!="")throw new Exception("Draft carried over");
                    v.draft="   Case  42\n\u202e ready  ";i=0;audited++;
                }else if(m.phase=="discussion"&&!edited){
                    if(v.draft!="Case 42 ready")throw new Exception("Lost draft during audit");
                    Click("Claim REAL.");Click("Edit claim");
                    v.draft="Updated claim";Click("Claim FAKE.");
                    if(!v.detail.Contains("Updated claim")||v.detail.Contains("Case 42 ready"))throw new Exception("Stale claim");
                    edited=true;continue;
                }else if(m.phase=="discussion"&&n%3==0){
                    v.draft=m.Received(0);
                    Click("Claim Unsure");
                    if(m.claimWeights[0]!=m.Signal(m.Received(0)))throw new Exception("Quote ignored");
                    continue;
                }else if(m.phase=="voting")i=rng.Next(2);
                if(m.phase=="discussion"&&m.audit!=null&&v.options.Any(s=>s.StartsWith("Audit ")))throw new Exception("Repeated audit");
                v=m.Step(i);
                if(m.phase=="reveal"){
                    if(!v.detail.Contains(m.Original(m.changed))||!v.detail.Contains(m.Received(m.changed)))throw new Exception("Reveal");
                    Console.WriteLine(JsonSerializer.Serialize(new {bots=m.TraceBots(),m.Current.id,m.number,m.genuine,m.votes,m.house,m.con,
                        owners=m.docs.Select(d=>d.source),m.changed,original=m.Original(m.changed),received=m.Received(m.changed)}));
                }
            }
            if(m.phase!="finished"||audited!=1)throw new Exception("Game did not finish");
            Click("Case files");
            for(int i=m.number;i>=0;i--){
                if(v.detail!=m.history[i]||!v.phase.Contains(m.lots[i].name))throw new Exception("History");
                if(i>0)Click("Previous lot");
            }
            Click("Back");Click("Change table");
        }
    }
}
