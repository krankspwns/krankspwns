using System;
using System.Linq;

// Player-only scratch space. Never copy this field into a claim, archive or bot input.
sealed class GalleryQuestion {
    public const int Limit=180;
    public string Text{get;private set;}="";
    public int Length{get;private set;}
    public bool Editable{get;private set;}=true;
    public void Seal()=>Editable=false;
    public void Write(string value){
        if(!Editable)return;
        Text=PartyText.Limit(value??"",Limit,out int length);
        Length=length;
    }
}

// Local interaction state. Each card belongs to one phase of one lot.
sealed class GalleryDossier {
    public readonly bool forging;
    public readonly int[] targets;
    public readonly string[] previews;
    public int selected{get;private set;}=-1;
    public bool confirmed{get;private set;}
    public GalleryDossier(bool forge,int[] seats,string[] descriptions){
        forging=forge;targets=seats;previews=descriptions;
    }
    public bool Select(int seat){
        if(confirmed||!targets.Contains(seat))return false;
        selected=seat;return true;
    }
    public bool Confirm(){
        if(confirmed||selected<0)return false;
        confirmed=true;return true;
    }
}

public sealed partial class GalleryMatch {
    GalleryDossier card;
    GalleryQuestion question;
    bool CanForge=>phase=="forging"&&ring[number%ring.Length]==0&&changed<0;
    bool CanCheck=>phase=="discussion"&&audit==null;
    void ApplyCard(){
        if(card==null||!card.confirmed)return;
        int i=card.selected;
        bool forge=card.forging;
        card=null;
        if(!seats.Contains(i))return;
        if(forge&&CanForge&&!string.IsNullOrEmpty(Altered(i))){
            if(Timed)changed=i;else Deliver(i);
        }else if(!forge&&CanCheck&&i!=0){
            audit=$"Original clue    /    Lot {number+1}    /    {names[i]}    /    {docs[i].source}\n{Original(i)}\nThis does not reveal their team.";
        }
    }
    void Dossier(PartyTable.View v,GalleryExhibit art){
        bool lie=ring.Contains(0);
        if(phase=="forging"||phase=="discussion"||phase=="voting"){
            art.question=question;
            art.privateLie=lie;
        }
        v.secret=lie?"Lie Team    /    Aim for a "+(genuine?"FAKE":"REAL")+" vote. This lot is "+(genuine?"REAL":"FAKE")+
            ".\nYour team    "+string.Join(", ",ring.Select(i=>names[i]))+"\n"+(genuine?Current.truth:Current.fake):
            $"Truth Team    /    Identify the real lots.\n{seats.Length-ring.Length} on Truth Team    /    {ring.Length} on Lie Team";
        if(LivePhase=="forging"){
            if(lie)v.secret+=changed>=0?"\nClue change sealed. Wait for delivery.":
                CanForge?"\nChoose a player, including yourself, to preview a change.":"\n"+names[ring[number%ring.Length]]+" is choosing a clue.";
        }else{
            if(lie&&changed>=0)v.secret+="\nChanged    /    "+names[changed]+"    /    "+docs[changed].source+"\n"+Received(changed);
            v.secret+="\nYour clue    /    "+docs[0].source+"\n"+Received(0)+"\n"+docs[0].question;
        }
        if(audit!=null)v.secret+="\n\n"+audit;
        else if(CanCheck)v.secret+="\nOne private check per match. Choose another player to check their original clue.";
        if(!CanForge&&!CanCheck){card=null;return;}
        if(card==null||card.forging!=CanForge){
            var available=seats.Where(i=>CanForge?!string.IsNullOrEmpty(Altered(i)):i!=0).ToArray();
            card=new GalleryDossier(CanForge,available,seats.Select(i=>CanForge&&available.Contains(i)?
                docs[i].source+"\nBefore    "+Original(i)+"\nAfter    "+Altered(i):null).ToArray());
        }
        art.card=card;
    }
}
