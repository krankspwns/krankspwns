using System;
using System.Linq;
public sealed partial class GalleryMatch {
    static void EvidenceChecks(){
        int count=0;
        LoadEvidence((key,a,b)=>{
            count++;
            if(GalleryText.Word(0,key)!=key||GalleryText.Word(1,key)!=a||GalleryText.Word(2,key)!=b||
                string.IsNullOrWhiteSpace(a)||string.IsNullOrWhiteSpace(b))throw new Exception("Evidence "+key);
        });
        if(count!=460)throw new Exception("Incomplete catalog");
        foreach(int code in new[]{1,2}){
            var art=new GalleryExhibit(0,"FORGING");
            string clock=art.Title(code,"GALLERY    /    FORGING    14s");
            if(!clock.EndsWith("14 秒")||clock.Contains("FORGING"))throw new Exception("Clock");
            foreach(var lot in Catalog){
                string W(string key)=>GalleryText.Word(code,key);
                if(!art.Detail(code,lot.claim+"\nClues arrive when the timer ends.").StartsWith(W(lot.claim)))
                    throw new Exception("Seller claim");
                foreach(var record in lot.records){
                    string statement=record.source+": "+record.real+" I think REAL.";
                    if(GalleryText.Claim(code,0,statement)!=statement||GalleryText.Claim(0,1,statement)!=statement||
                        !GalleryText.Claim(code,1,statement).Contains(W(record.real)))throw new Exception("Claim ownership");
                    var post=new GalleryPost(1,statement,"REAL");
                    foreach(int script in new[]{1,2,0,1})
                        if(post.Body(script)!=GalleryText.Claim(script,1,statement))throw new Exception("Stale bot text");
                    string prefix="Original clue    /    Lot 3    /    Ray    /    ";
                    var result=GalleryText.Card(code,prefix+record.source+"\n"+record.fake+"\nThis does not reveal their team.");
                    if(!result.Contains(W(record.fake))||!result.Contains("Ray")||!result.Contains(W(record.source))||
                        result.Contains("Original clue")||result.Contains("team."))throw new Exception("Audit");
                }
            }
        }
    }
    void CheckSecret(string secret){
        if(secret==null)return;
        foreach(int code in new[]{1,2}){
            var cardText=GalleryText.Card(code,secret);
            if(cardText.Contains("Team")||cardText.Contains("Your ")||cardText.Contains("Original clue")||
                cardText.Contains("private check")||cardText.Contains("clue.")||cardText.Contains("Aim for"))
                throw new Exception("Dossier "+cardText);
            if(LivePhase=="discussion"||LivePhase=="voting"){
                if(!cardText.Contains(GalleryText.Word(code,Received(0))))throw new Exception("Missing delivery");
                if(!ring.Contains(0)&&cardText.Contains(GalleryText.Word(code,genuine?Current.truth:Current.fake)))
                    throw new Exception("Premature solution");
            }
        }
    }
}
