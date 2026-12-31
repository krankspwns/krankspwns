using System;
using System.Linq;

// Sequential practice has one Saboteur, so only good ghosts can act before the finale.
public sealed partial class TrainMatch {
    internal static readonly string[] Words={"Liar","Trust","Saboteur","Good","Watch","Protect","Vote","Wait"};
    string ghostPage,word,delivery;
    int guess,recipient,about;
    void ResetGhost(){
        ghostPage=word=delivery=null;
        guess=recipient=about=-1;
    }
    void DeliverWhisper(){
        if(word==null||delivery!=null)return;
        delivery=alive[recipient]?"Delivered at dawn "+round:"Recipient left before dawn";
        clues.Add(delivery);
    }
    string GhostRecord(){
        string report=guess<0?"":"\nGhost guess    "+Name(guess);
        if(word!=null)report+="\nWhisper to "+Name(recipient)+": "+word+(about<0?"":" "+Name(about))+
            "   /   "+(delivery??(result==null?"Pending":"Journey ended before delivery"));
        return report;
    }
    void GhostActions(PartyTable.View v,Action<string,Action> add){
        v.phase="Ghost carriage";
        v.detail="You are out. Save one private guess and send one word to a traveller still aboard. Whispers arrive after the next night.";
        switch(ghostPage){
            case "guess":
                v.detail="Which traveller is the Saboteur? You cannot change your guess.";
                foreach(int i in Live)add(Name(i),()=>{guess=i;ghostPage=null;});
                break;
            case "recipient":
                v.detail="Who should receive your whisper?";
                foreach(int i in Live)add(Name(i),()=>{recipient=i;ghostPage="about";});
                break;
            case "about":
                v.detail="Choose someone else to mention or send just a word.";
                foreach(int i in Live.Where(i=>i!=recipient))add(Name(i),()=>{about=i;ghostPage="word";});
                add("Just a word",()=>{about=-1;ghostPage="word";});
                break;
            case "word":
                v.detail="To "+Name(recipient)+(about<0?"":" about "+Name(about))+". Choose one word to send.";
                foreach(var w in Words)add(w,()=>{word=w;ghostPage=null;});
                break;
            default:
                if(guess<0)add("Guess Saboteur",()=>ghostPage="guess");
                if(word==null)add("Whisper",()=>ghostPage="recipient");
                break;
        }
        add("Back",()=>ghostPage=null);
    }
}
