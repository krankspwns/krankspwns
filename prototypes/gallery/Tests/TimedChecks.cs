using System;
using System.Linq;
using System.Text.Json;
public sealed partial class GalleryMatch {
    static void TimedChecks(){
        string symbols=string.Concat(Enumerable.Repeat("🎨",180));
        if(Clean(symbols+"a")!=symbols||PartyText.Limit("A🎨B",2,out int used)!="A🎨"||used!=2||
            Clean("A\ud83c")!="A")throw new Exception("Claim character boundary");
        long t=10000;
        var m=new GalleryMatch("cat",new GalleryRolls(730),()=>t);
        var v=m.Step(-1);
        void Check(bool ok,string message){if(!ok)throw new Exception(message+" / "+v.phase);}
        void Click(string label){
            int i=Array.IndexOf(v.options,label);
            Check(i>=0,label);v=m.Step(i);
        }
        void Wait(){t=m.deadline;v=m.Step(-2);}
        long[] Delays(){
            var delays=m.seats.Skip(1).Select(i=>m.botReady[i]-t).ToArray();
            Check(delays.All(x=>x>=1000&&x<2800),"reaction range");
            return delays;
        }
        int seals=0;
        for(int mode=0;mode<4;mode++){
            Click(m.PaceLabel);
            for(int count=4;count<=12;count++){
                Click(count+" players");
                while(m.phase!="finished"){
                    var tile=(GalleryExhibit)v.activity;
                    Check(m.phase=="forging"&&v.poll&&tile.verdict==null&&artIds[tile.tile]==m.Current.id,"catalog");
                    Check(tile.secondsLeft==30&&!tile.posted&&!tile.extended,"fresh countdown");
                    Check(tile.timedOpening&&tile.round==m.number+1&&tile.seller==m.Current.claim&&tile.OpeningFraction==1,"opening");
                    Check(tile.posts==null&&tile.locked==null&&tile.record==null&&tile.lieTeam==null,"opening privacy");
                    foreach(int lang in new[]{0,1,2})
                        Check(tile.OpeningHelp(lang).Contains("30")&&(lang==0||GalleryText.Word(lang,tile.seller)!=tile.seller),"opening translation");
                    var note=tile.question;
                    Check(note.Editable&&note.Text==""&&tile.privateLie==m.ring.Contains(0),"new dossier");
                    note.Write("personal-only 🚂");
                    long forge=m.deadline-t;
                    var sealAt=Delays();
                    Check(m.changed<0,"early seal");
                    if(m.ring[m.number%m.ring.Length]==0){
                        int i=m.seats.First(j=>m.Altered(j)!="");
                        Check(tile.card?.forging==true&&tile.card.Select(i)&&tile.card.Confirm(),"private seal");
                        v=m.Step(-2);seals++;
                        Check(((GalleryExhibit)v.activity).card==null&&v.secret.Contains("sealed"),"sealed notice");
                        Check(m.phase=="forging"&&m.changed==i&&!v.options.Contains(m.names[i]),"sealed");
                    }else Check(tile.card==null,"wrong forger");
                    t+=2800;v=m.Step(-2);
                    Check(m.changed>=0,"missing seal");
                    Check(!v.detail.Contains(m.Received(m.changed)),"early clue");
                    if(m.number>0){
                        Click("Case files");
                        Check(((GalleryExhibit)v.activity).verdict!=null&&((GalleryExhibit)v.activity).secondsLeft==0,"history verdict");
                        Check(!v.secret.Contains(m.docs[0].question),"history leak");
                    }
                    Wait();
                    note.Write("late replacement");
                    Check(((GalleryExhibit)v.activity).question==note&&!note.Editable&&note.Text=="personal-only 🚂","sealed note");
                    Check(!v.detail.Contains("personal-only")&&!v.secret.Contains("personal-only"),"question leaked");
                    long discussion=m.deadline-t;
                    Check(((GalleryExhibit)v.activity).secondsLeft==discussion/1000,"discussion clock");
                    var claimAt=Delays();
                    Check(m.claimOrder.Count==0,"early bot claims");
                    Check(m.phase=="discussion"&&v.secret.Contains(m.Received(0))&&v.draft=="","delivery");
                    Click("REAL");Click("Share claim");Check(m.claims[0]==null&&((GalleryExhibit)v.activity).notice!=null,"empty claim");
                    v.draft=symbols+"a";Click("Share claim");Check(m.claims[0]==null,"over limit");
                    v.draft="Trail ";v=m.Step(-2);Check(v.draft=="Trail ","trailing space");
                    v.draft+="one";Click("Share claim");
                    Check(v.draft==""&&((GalleryExhibit)v.activity).opinion==2&&m.stances[0]=="approve","reset");
                    Check(((GalleryExhibit)v.activity).editSeconds==2&&((GalleryExhibit)v.activity).posted,"initial edit timer");
                    v.draft="Changed";Click("FAKE");t+=1999;Click("Update claim");
                    Check(m.claims[0].Contains("Trail one")&&v.draft=="Changed"&&((GalleryExhibit)v.activity).opinion==1,"early edit");
                    Check(((GalleryExhibit)v.activity).editSeconds==1,"last millisecond");
                    t++;
                    Check(m.EditSeconds==0&&((GalleryExhibit)v.activity).notice==null&&v.draft=="Changed","edit ready");
                    Click("Update claim");Check(m.claims[0]=="Changed"&&v.detail.Contains("Changed   /   FAKE."),"edit");
                    Click("Add 30 seconds");Check(!v.options.Contains("Add 30 seconds")&&m.deadline-t==discussion+28000,"extension");
                    Check(((GalleryExhibit)v.activity).extended&&((GalleryExhibit)v.activity).secondsLeft==discussion/1000+28,"extension marker");
                    t+=800;v=m.Step(-2);
                    Check(m.claimOrder.Count==count&&m.claimOrder[0]==0,"publication order");
                    t+=500;v=m.Step(-2);
                    if(m.number%2==0)Wait();else Click("Start vote");
                    long voting=m.deadline-t;
                    var ballot=(GalleryExhibit)v.activity;
                    Check(ballot.secondsLeft==30&&!ballot.extended&&ballot.required==count/2+1,"vote deadline and majority");
                    foreach(int lang in new[]{0,1,2})Check(ballot.VoteRule(lang).Contains(ballot.required.ToString()),"localized vote threshold");
                    var voteAt=Delays();
                    Check(((GalleryExhibit)v.activity).question==note&&!v.detail.Contains("personal-only"),"voting note");
                    Check(m.phase=="voting"&&v.draft==null&&!v.options.Contains("Edit claim"),"locked");
                    Check(!v.options.Any(x=>x.StartsWith("Confirm ")),"early confirm");
                    Click("Vote FAKE");Click("Vote REAL");
                    Check(!m.voted[0]&&!v.options.Contains("Confirm FAKE"),"premature lock");
                    if(m.number%2!=0){
                        Click("Case files");Click("Back");
                        Click("Confirm REAL");
                        Check(v.secret.Contains("Your saved vote    /    REAL")&&!v.detail.Contains("Your saved vote")&&
                            !v.options.Any(x=>x.StartsWith("Confirm ")),"private receipt");
                        Check(m.phase=="voting"&&!v.options.Contains("Vote REAL")&&m.voted[0],"vote lock");
                    }
                    t+=1500;v=m.Step(-2);
                    Check(m.seats.Skip(1).All(i=>m.voted[i]==(voteAt[i-1]<=1500)),"early ballot");
                    var progress=(GalleryExhibit)v.activity;
                    Check(progress.locked.SequenceEqual(m.voted.Take(count))&&progress.record==null&&progress.verdict==null,"ballot privacy");
                    if(m.number!=2){t+=1300;v=m.Step(-2);}
                    if(m.number%2==0){t=m.deadline;Click("Confirm REAL");Check(m.missed&&v.detail.Contains("MISSED"),"expired vote");}
                    Check(((GalleryExhibit)v.activity).question==null&&!v.detail.Contains("personal-only"),"archive leak");
                    Check(m.phase=="reveal"&&((GalleryExhibit)v.activity).verdict==m.genuine&&!v.poll,"reveal");
                    Check(v.detail.Contains("Claim    Changed")&&v.detail.Contains(m.Original(m.changed)),"record");
                    var record=((GalleryExhibit)v.activity).record;
                    Console.WriteLine(JsonSerializer.Serialize(new{choices=record.votes,bots=m.TraceBots(),timed=true,count,mode,forge,discussion,voting,m.missed,
                        sealAt,claimAt,voteAt,m.voted,m.claimOrder,m.votes,m.genuine,m.Current.id,m.Tile,m.house,m.con,m.number}));
                    Click(m.house==3||m.con==3?"Standings":"Next lot");
                }
                Check(((GalleryExhibit)v.activity).tile==-2&&v.secret==null,"trophy");
                Check(v.champions.SequenceEqual(m.seats.Where(i=>m.ring.Contains(i)==(m.con==3))),"team lineup");
                Click("Change table");
            }
        }
        Check(seals>0,"no human forgeries");
    }
}
