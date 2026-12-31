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
        currentEvent=lastEvent=null;eventsOn=false;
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
            if(i==0&&clue.excluded!=null)reports.Add("Lost luggage    "+Name(clue.target)+" cannot be "+Title(clue.excluded));
        }
    }
    void Discussion(){
        phase=winner==null?"lounge":"end";
        if(eventsOn&&phase=="lounge")deadline=now()+1000*(currentEvent=="express"?10:currentEvent=="long-tunnel"?40:20);
    }
    void OpenVote(){
        phase="vote";
        if(eventsOn)deadline=now()+(currentEvent=="express"?30000:45000);
    }
    bool TimedFloor=>eventsOn&&(phase=="vote"||phase=="lounge");
    bool MoonWindow=>currentEvent=="full-moon"&&phase=="moves"&&!moonClosed&&alive[0]&&Bad(roles[0]);
    bool Expired(){
        if(MoonWindow&&now()-stageStart>=15000){
            moonClosed=true;
            if(walking)Home();
            return true;
        }
        if(!TimedFloor||now()<deadline)return false;
        guessing=false;social=spirit=null;
        if(phase=="vote")Ballot(-1,false);else Debate(-1);
        return true;
    }
    void EventBanner(PartyTable.View v){
        if(!eventsOn||phase=="size"||phase=="role"||phase=="briefing"||phase=="end"||phase=="history")return;
        if(currentEvent!=null&&!walking)v.detail=Events[currentEvent]+"\n"+v.detail;
        if(MoonWindow||TimedFloor){
            v.poll=true;
            long end=MoonWindow?stageStart+15000:deadline;
            v.detail="Time left    "+Math.Max(0,(end-now()+999)/1000)+"s\n"+v.detail;
        }
        v.secret+="\nPractice coins    "+coins[0];
    }
}
