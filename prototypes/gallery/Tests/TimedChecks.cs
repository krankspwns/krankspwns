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
        int seals=0;
        for(int mode=0;mode<4;mode++){
            Click(m.PaceLabel);
            for(int count=4;count<=12;count++){
                Click(count+" players");
                while(m.phase!="finished"){
                    var tile=(GalleryExhibit)v.activity;
                    Check(m.phase=="forging"&&v.poll&&tile.verdict==null&&artIds[tile.tile]==m.Current.id,"catalog");
                    long forge=m.deadline-t;
                    if(m.ring[m.number%m.ring.Length]==0){
                        int i=m.seats.First(j=>m.Altered(j)!="");
                        Click(m.names[i]);seals++;
                        Check(m.phase=="forging"&&m.changed==i&&!v.options.Contains(m.names[i]),"sealed");
                    }
                    Check(!v.detail.Contains(m.Received(m.changed)),"early clue");
                    if(m.number>0){
                        Click("Case files");
                        Check(((GalleryExhibit)v.activity).verdict!=null,"history verdict");
                        Check(!v.secret.Contains(m.docs[0].question),"history leak");
                    }
                    Wait();
                    long discussion=m.deadline-t;
                    Check(m.phase=="discussion"&&v.secret.Contains(m.Received(0))&&v.draft=="","delivery");
                    Click("Claim REAL.");Check(m.claims[0]==null,"empty claim");
                    v.draft="Trail ";v=m.Step(-2);Check(v.draft=="Trail ","trailing space");
                    v.draft+="one";Click("Claim REAL.");
                    v.draft="Changed";t+=1999;Click("Claim FAKE.");
                    Check(m.claims[0].Contains("Trail one"),"early edit");
                    t++;Click("Claim FAKE.");Check(m.claims[0].Contains("Changed"),"edit");
                    Click("Add 30 seconds");Check(!v.options.Contains("Add 30 seconds")&&m.deadline-t==discussion+28000,"extension");
                    if(m.number%2==0)Wait();else Click("Start vote");
                    long voting=m.deadline-t;
                    Check(m.phase=="voting"&&v.draft==null&&!v.options.Contains("Edit claim"),"locked");
                    if(m.number%2==0){t=m.deadline;Click("Vote REAL");Check(m.missed&&v.detail.Contains("MISSED"),"expired vote");}
                    else Click("Vote REAL");
                    Check(m.phase=="reveal"&&((GalleryExhibit)v.activity).verdict==m.genuine&&!v.poll,"reveal");
                    Check(v.detail.Contains("Claim    Changed")&&v.detail.Contains(m.Original(m.changed)),"record");
                    Console.WriteLine(JsonSerializer.Serialize(new{bots=m.TraceBots(),timed=true,count,mode,forge,discussion,voting,m.missed,
                        m.votes,m.genuine,m.Current.id,m.Tile,m.house,m.con,m.number}));
                    Click(m.house==3||m.con==3?"Standings":"Next lot");
                }
                Check(((GalleryExhibit)v.activity).tile==-2,"trophy");
                Click("Change table");
            }
        }
        Check(seals>0,"no human forgeries");
    }
}
