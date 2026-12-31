using System;
using System.Collections.Generic;
using System.Linq;
using static TrainNight;

sealed partial class TrainJourney {
    static readonly Dictionary<string,string> Events=new(){
        ["long-tunnel"]="Long Tunnel    /    40 seconds to speak.",
        ["express"]="Express Stop    /    10 seconds to speak and 30 to vote.",
        ["fog"]="Fogged Windows    /    Lounge reactions are off.",
        ["snack"]="Midnight Snack    /    +5 practice coins for each living traveller.",
        ["power-cut"]="Power Cut    /    No checks or sightings tonight.",
        ["sealed"]="Sealed Ballots    /    Votes open in the final journey log.",
        ["luggage"]="Lost Luggage    /    Survivors receive a private clue at dawn.",
        ["full-moon"]="Full Moon    /    Choose the attack in the first 15 seconds.",
        ["quiet"]="Quiet Carriage    /    No letters tonight."
    };
    bool eventsOn,moonClosed;
    string currentEvent,lastEvent;
    int[] coins;
    long deadline;
    void Depart(bool walk,bool events){
        physical=walk;eventsOn=events;Begin();
    }
    void ResetEvents(){
        speakerSeat=0;currentEvent=lastEvent=null;eventsOn=timed=quick=false;removedSeat=-1;deadline=0;
        coins=Enumerable.Repeat(25,size).ToArray();
        ResetSocial();
    }
    string DrawEvent(){
        if(!eventsOn||random.Next(100)>=55)return null;
        var pool=Events.Keys.Where(k=>k!=lastEvent).ToArray();
        return pool[random.Next(pool.Length)];
    }
    void ApplyEvent(string key){
        currentEvent=key;reaction=null;moonClosed=false;deadline=0;
        if(key==null)return;
        lastEvent=key;
        log.Add("Round "+round+"    "+Events[key]);
        if(key=="snack")foreach(int i in Live)coins[i]+=5;
    }
    (int target,string excluded) Luggage(int i){
        int other=Pick(Live.Where(j=>j!=i));
        if(other<0)return (-1,null);
        var pool=original.Distinct().Where(r=>!Bad(r)&&r!=roles[other]&&r!=original[other]).ToArray();
        return (other,pool.Length==0?null:pool[random.Next(pool.Length)]);
    }
    void GiveClues(){
        if(currentEvent!="luggage")return;
        foreach(int i in Live){
            var clue=Luggage(i);
            if(i==0&&clue.excluded!=null)PrivateReport("clue","Lost luggage    "+Name(clue.target)+" cannot be "+Title(clue.excluded),new[]{Name(clue.target),clue.excluded});
        }
    }
    int speakSeconds=20;
    int SpeakingTime{
        get{
            int seconds=quick?Math.Min(20,speakSeconds):speakSeconds;
            if(currentEvent=="express")return Math.Max(10,(seconds+1)/2);
            return currentEvent=="long-tunnel"?Math.Min(90,2*seconds):seconds;
        }
    }
    void Discussion(){
        phase=winner==null?"lounge":"end";
        speakerSeat=0;
        if(phase!="lounge")return;
        if(timed&&(!alive[0]||night.gag==0)){Debate(-1);return;}
        if(eventsOn)deadline=now()+1000*SpeakingTime;
    }
    TrainVote voteDraft;
    void OpenVote(){
        QuestPins();
        voteDraft=alive[0]?new TrainVote(candidates,roles[0]=="speaker"&&!spent[0]):null;
        phase="vote";
        if(eventsOn)deadline=now()+(quick?25000:currentEvent=="express"?30000:45000);
    }
    bool TimedFloor=>eventsOn&&(phase=="vote"||phase=="lounge");
    bool MoonWindow=>currentEvent=="full-moon"&&phase=="moves"&&!moonClosed&&alive[0]&&Bad(roles[0]);
    void EventBanner(PartyTable.View v){
        if(!eventsOn||phase=="size"||phase=="role"||phase=="briefing"||phase=="end"||phase=="history"||phase=="awards"||phase=="quests")return;
        if(currentEvent!=null&&!walking){
            string text=Events[currentEvent];
            if(currentEvent=="express")text=$"Express Stop    /    {SpeakingTime} seconds to speak and {(quick?25:30)} to vote.";
            if(currentEvent=="long-tunnel")text=$"Long Tunnel    /    {SpeakingTime} seconds to speak.";
            v.detail=text+"\n"+v.detail;
        }
        ClockBanner(v);
        v.secret+="\nPractice coins    "+coins[0];
    }
}
