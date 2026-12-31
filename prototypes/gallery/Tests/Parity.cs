using System;
using System.Linq;
using System.Text.Json;
public sealed partial class GalleryMatch {
    static void Main(){
        EvidenceChecks();TimedChecks();DossierChecks();MotionChecks();
        foreach(int code in new[]{1,2})
            foreach(string label in new[]{"Ready","Talk","Vote","Answer","First to 3","Update your claim","Extra time added"})
                if(GalleryText.Word(code,label)==label)throw new Exception("Untranslated progress");
        var rng=new GalleryRolls(918);
        var m=new GalleryMatch("fox",rng);
        var v=m.Step(-1);
        void Click(string label){
            var exhibit=(GalleryExhibit)v.activity;
            if(exhibit.Phase(0,v.phase)!=v.phase)throw new Exception("English phase changed");
            foreach(int code in new[]{1,2}){
                string title=exhibit.Phase(code,v.phase);
                if(title==v.phase||title.Any(c=>c>='A'&&c<='z'))throw new Exception("Phase "+title);
                foreach(string action in v.options)
                    if(exhibit.Option(code,action)==action||exhibit.Option(0,action)!=action)
                        throw new Exception("Action "+action);
                if(v.options.Select(key=>exhibit.Option(code,key)).Distinct().Count()!=v.options.Length)
                    throw new Exception("Ambiguous buttons");
            }
            int slot=Array.IndexOf(v.options,label);
            if(slot<0)throw new Exception(label);
            v=m.Step(slot);
        }
        var json=new JsonSerializerOptions{IncludeFields=true};
        for(int n=0;n<180;n++){
            var snapshots=new System.Collections.Generic.List<string>();
            int count=4+n%9;
            Click(count+" players");
            if(v.actors.Length!=count||v.actors[0]!="fox"||m.ring.Length!=count/3)throw new Exception("Seats");
            int audited=0;bool edited=false;
            for(int t=0;t<32&&m.phase!="finished";t++){
                var art=(GalleryExhibit)v.activity;
                int step=Array.IndexOf(new[]{"forging","discussion","voting","reveal"},m.phase);
                if(art.step!=step||art.truthPoints!=m.house||art.liePoints!=m.con)throw new Exception("Progress mismatch");
                if(art.secondsLeft!=0||art.editSeconds!=0||art.extended)throw new Exception("Timer in guided play");
                m.CheckSecret(v.secret);
                if(m.phase=="forging"||m.phase=="discussion"||m.phase=="voting"){
                    var note=art.question;
                    if(note==null||art.privateLie!=m.ring.Contains(0))throw new Exception("Dossier owner");
                    if(note.Editable)note.Write("local-only "+m.number);
                    if(note.Text!="local-only "+m.number||v.detail.Contains("local-only")||
                        v.draft?.Contains("local-only")==true||JsonSerializer.Serialize(art,json).Contains("local-only"))
                        throw new Exception("Question escaped");
                }else if(art.question!=null||art.privateLie)throw new Exception("Archived private card");
                if(art.lieTeam!=null||v.champions!=null||(art.record!=null)!=(m.phase=="reveal"))throw new Exception("Early disclosure");
                if(m.phase=="forging"&&(!m.ring.Contains(0)||m.Altered(0)!=""&&v.detail.Contains(m.Altered(0))))throw new Exception("Private forgery");
                if(v.options.Any(s=>s.StartsWith("Audit ")))throw new Exception("Public check");
                if(m.phase=="forging"){
                    var opening=(GalleryExhibit)v.activity;
                    if(opening.timedOpening||opening.OpeningFraction!=0||opening.seller!=m.Current.claim||
                        opening.round!=m.number+1||opening.OpeningHelp(0).Contains("30"))throw new Exception("Guided opening");
                    var menu=art.card;
                    int seat=menu.targets[rng.Next(menu.targets.Length)];
                    if(!menu.forging||menu.Confirm()||!menu.Select(seat)||!menu.previews[seat].Contains(m.Original(seat))||
                        !menu.previews[seat].Contains(m.Altered(seat))||!menu.Confirm()||menu.Confirm())throw new Exception("Preview");
                    v=m.Step(-2);
                    if(m.changed!=seat||m.phase!="discussion")throw new Exception("Delivery");
                    continue;
                }
                int i=rng.Next((m.phase=="discussion"?3:v.options.Count(s=>s!="Case files"))+(m.phase=="discussion"&&m.audit==null?count-1:0));
                const string raw="   Case  42\n\u202e ready  ";
                if(m.phase=="discussion"&&m.audit==null){
                    if(v.draft!="")throw new Exception("Draft carried over");
                    v.draft=raw;
                    var check=art.card;
                    if(check.forging||check.Confirm()||check.Select(0)||!check.Select(count-1)||!check.Select(1)||
                        check.previews.Any(x=>x!=null)||m.audit!=null||!check.Confirm()||check.Confirm())throw new Exception("Check selection");
                    v=m.Step(-2);audited++;
                    if(!v.secret.Contains(m.Original(1))||m.audit==null||((GalleryExhibit)v.activity).card!=null||
                        v.detail.Contains(m.audit))throw new Exception("Private report");
                    continue;
                }else if(m.phase=="discussion"&&!edited){
                    if(v.draft!=raw)throw new Exception("Lost draft during audit");
                    Click("REAL");
                    if(m.claims[0]!=null||v.draft!=raw)throw new Exception("Premature post");
                    Click("Share claim");
                    var snapshot=((GalleryExhibit)v.activity).posts;
                    if(snapshot.Last().text!="Case 42 ready"||snapshot.Last().opinion!="REAL"||v.draft!="")throw new Exception("Post");
                    Click("Start vote");Click("Vote FAKE");Click("Edit claim");
                    if(v.draft!="Case 42 ready")throw new Exception("Missing edit");
                    v.draft="Updated claim";Click("FAKE");Click("Update claim");
                    var revised=((GalleryExhibit)v.activity).posts;
                    if(revised.Length!=count||revised.Last().opinion!="FAKE"||snapshot.Last().opinion!="REAL")throw new Exception("Claim order");
                    Click("Start vote");
                    if(!v.detail.Contains("Updated claim")||v.detail.Contains("Case 42 ready"))throw new Exception("Stale claim");
                    edited=true;continue;
                }else if(m.phase=="discussion"&&n%3==0){
                    v.draft=m.Received(0);
                    Click("Not sure");Click("Share claim");Click("Start vote");
                    if(m.claimWeights[0]!=m.Signal(m.Received(0)))throw new Exception("Quote ignored");
                    continue;
                }else if(m.phase=="discussion"){
                    v.draft=new[]{"REAL.","FAKE.","Unsure"}[i];
                    v=m.Step(i);Click("Share claim");Click("Start vote");continue;
                }else if(m.phase=="voting"){
                    if(art.selection!=-1||art.locked.Any(x=>x)||v.options.Any(s=>s.StartsWith("Confirm ")))throw new Exception("Stale vote");
                    int pick=rng.Next(2);
                    v=m.Step(1-pick);
                    v=m.Step(pick);
                    if(m.phase!="voting"||((GalleryExhibit)v.activity).selection!=pick||m.voted[0])throw new Exception("Early lock");
                    i=Array.IndexOf(v.options,pick==0?"Confirm REAL":"Confirm FAKE");
                    if(i<0)throw new Exception("Missing confirm");
                }
                if(m.phase=="discussion"&&m.audit!=null&&art.card!=null)throw new Exception("Repeated audit");
                v=m.Step(i);
                if(m.phase=="reveal"){
                    if(!v.detail.Contains(m.Original(m.changed))||!v.detail.Contains(m.Received(m.changed)))throw new Exception("Reveal");
                    var record=((GalleryExhibit)v.activity).record;
                    snapshots.Add(JsonSerializer.Serialize(record,json));
                    Console.WriteLine(JsonSerializer.Serialize(new {record,bots=m.TraceBots(),m.Current.id,m.number,m.genuine,m.votes,m.house,m.con,
                        owners=m.docs.Select(d=>d.source),m.changed,original=m.Original(m.changed),received=m.Received(m.changed)},json));
                }
            }
            if(m.phase!="finished"||audited!=1)throw new Exception("Game did not finish");
            var end=(GalleryExhibit)v.activity;
            if(end.step!=4||end.truthPoints!=m.house||end.liePoints!=m.con)throw new Exception("Final score");
            if(end.lieTeam.Length!=count||v.secret!=null||v.champions.Length==0)throw new Exception("Standings");
            Console.WriteLine(JsonSerializer.Serialize(new {standings=true,end.lieTeam,v.champions,m.ring,m.house,m.con}));
            Click("Case files");
            for(int i=m.number;i>=0;i--){
                var past=(GalleryExhibit)v.activity;
                if(past.step!=3||past.truthPoints+past.liePoints!=i+1)throw new Exception("Case score leaked future lot");
                if(v.secret!=null||snapshots[i]!=JsonSerializer.Serialize(((GalleryExhibit)v.activity).record,json))
                    throw new Exception("Changed archive or stale dossier");
                if(v.detail!=m.history[i]||!v.phase.Contains(m.lots[i].name))throw new Exception("History");
                if(i>0)Click("Previous lot");
            }
            Click("Back");
            Click("Guided pace");
            if(!v.options.Contains("Timed auto"))throw new Exception("Pace");
            Click("Timed auto");Click("Timed 60s");Click("Timed 90s");Click("Timed 120s");
            Click("Change table");
        }
    }
}
