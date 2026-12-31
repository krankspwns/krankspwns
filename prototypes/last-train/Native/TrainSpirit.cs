using System;
using System.Linq;
using System.Collections.Generic;

sealed partial class TrainJourney {
    readonly HashSet<int> revealed=new();
    readonly List<(int from,int to,int about,string word)> whispers=new();
    bool startedClimb,whispered;
    string spirit;
    int whisperTo,subject,stake,prediction;
    void SettlePrediction(int removed){
        if(stake==0)return;
        bool won=prediction==removed;
        if(won)coins[0]+=stake*2;
        reports.Add("Ballot "+round+"    "+Name(prediction)+(won?"    Won ":"    Lost ")+stake+" practice coins");
        stake=0;
    }
    TrainClimb climb;
    long startAt;
    void ResetSpirit(){
        revealed.Clear();whispers.Clear();climb=null;spirit=null;
        startedClimb=whispered=false;stake=0;
    }
    void DeliverMessages(){
        foreach(var w in whispers){
            if(w.from==0)reports.Add(alive[w.to]?"Whisper delivered at dawn "+round:"Recipient left before dawn");
            if(w.to==0&&alive[0])PrivateReport("ghostWhisper","From "+Name(w.from)+"    "+w.word+(w.about<0?"":"    "+Name(w.about)),new[]{Name(w.from),w.word,w.about<0?"":Name(w.about)});
        }
        whispers.Clear();
    }
    void StartClimb(){
        startedClimb=true;startAt=now();climb=new TrainClimb((uint)random.Next());spirit="climb";
    }
    void Spirit(PartyTable.View v){
        if(roles==null||alive[0]||winner!=null||social!=null||guessing||
            !(phase=="moves"||phase=="responses"||phase=="morning"||phase=="result"||phase=="lounge"||phase=="vote"||phase=="tie"))return;
        if(spirit==null){
            if((phase=="morning"||phase=="lounge"||phase=="vote"||phase=="tie")&&stake==0&&coins[0]>=5)
                Add("Predict ballot",()=>spirit="predict");
            if(!whispered&&!startedClimb)Add("Ghost whisper",()=>spirit="to");
            if(climb!=null)Add(climb.summit?"Reveal role":"Resume climb",()=>spirit="climb");
            else if(revealed.Count<size-1)Add("Ghost climb",()=>spirit="start");
            return;
        }
        actions.Clear();labels.Clear();v.phase="Ghost carriage    /    "+spirit;
        switch(spirit){
            case "predict":
                v.detail="Who leaves after the final vote? You have "+coins[0]+" practice coins.";
                foreach(int i in Live.Append(-1))Add(Name(i),()=>{prediction=i;spirit="stake";});
                break;
            case "stake":
                v.detail="Your pick    "+Name(prediction)+". A correct prediction returns double your stake. Practice coins only.";
                foreach(int amount in new[]{5,10}.Where(n=>n<=coins[0]))
                    Add("Stake "+amount,()=>{
                        stake=amount;coins[0]-=stake;spirit=null;
                        reports.Add("Ballot "+round+"    Picked "+Name(prediction)+" for "+stake);
                    });
                break;
            case "to":
                v.detail="Send one word to a living traveller. It arrives next dawn if they survive.";
                foreach(int i in Live)Add(Name(i),()=>{whisperTo=i;spirit="subject";});
                break;
            case "subject":
                v.detail="Mention another traveller or send the word alone.";
                foreach(int i in Live.Where(i=>i!=whisperTo))Add(Name(i),()=>{subject=i;spirit="word";});
                Add("Just a word",()=>{subject=-1;spirit="word";});
                break;
            case "word":
                v.detail="To "+Name(whisperTo)+(subject<0?"":" about "+Name(subject));
                foreach(string word in TrainMatch.Words)Add(word,()=>{
                    whispers.Add((0,whisperTo,subject,word));whispered=true;spirit=null;
                    reports.Add("Whisper to "+Name(whisperTo)+"    "+word+(subject<0?"":"    "+Name(subject)));
                });
                break;
            case "start":
                v.detail="Reach the signal to learn one role. Gold platforms save your progress."+
                    (!startedClimb&&!whispered?" Starting a climb gives up your unused whisper.":"");
                Add("Start climb",StartClimb);
                break;
            case "climb":
                if(!climb.summit){
                    v.activity=climb;v.detail="Climb to the signal.";
                    Add("Back",()=>spirit=null);return;
                }
                v.phase="Signal reached";
                if(now()-startAt<12000){v.poll=true;v.detail="Waiting for the signal…";break;}
                v.detail="Choose one traveller. The role goes to your private card.";
                foreach(int i in Enumerable.Range(1,size-1).Where(i=>!revealed.Contains(i)))
                    Add(Name(i),()=>{
                        revealed.Add(i);PrivateReport("ghostReveal","Signal    "+Name(i)+"    "+Title(roles[i]),new[]{Name(i),roles[i]});
                        spirit=null;climb=null;
                    });
                break;
        }
        Add("Back",()=>spirit=null);
    }
}
