using System;
using System.Collections.Generic;
using System.Linq;
using static TrainNight;

sealed partial class TrainJourney {
    sealed class Quest {
        public readonly string key,name,goal,team;
        public readonly int target,minimum;
        public readonly bool end;
        public Quest(string key,string name,string goal,int target,string team="any",int minimum=0,bool end=false){
            this.key=key;this.name=name;this.goal=goal;this.target=target;
            this.team=team;this.minimum=minimum;this.end=end;
        }
    }
    const int QuestCoins=10;
    static readonly Quest[] goals={
        new("crowd","Go With The Crowd","Vote for the traveller who leaves, in 2 different votes.",2),
        new("lowkey","Low Profile","Have no pins on you when 2 votes open.",2),
        new("penpal","Pen Pal","Send letters to 3 different travellers.",3),
        new("longhaul","Long Haul","Still be aboard after the third night.",1,minimum:7),
        new("clean","Clean Ticket","Reach the end still aboard, with no vote ever cast against you.",1,end:true),
        new("hunter","Saboteur Hunter","Vote for a Saboteur in 2 different votes.",2,"good",end:true),
        new("nose","Sharp Nose","Have your pin on a Saboteur when 2 votes open.",2,"good",end:true),
        new("misdirect","Misdirection","Help vote out a good traveller.",1,"bad")
    };
    static Quest[] Pool(bool bad,int seats)=>goals.Where(q=>q.minimum<=seats&&
        (q.team=="any"||q.team==(bad?"bad":"good"))).ToArray();
    sealed class Progress {
        public readonly Quest goal;
        public int count,votes,pins;
        public bool targeted;
        public bool Done=>count==goal.target;
        public Progress(Quest goal){this.goal=goal;}
    }
    // Keep quest draws independent of gameplay and bot choices.
    readonly Random questRandom=new();
    readonly HashSet<int> correspondents=new();
    Progress[] quests;
    void DealQuests(){
        correspondents.Clear();
        quests=roles.Select(role=>{
            var pool=Pool(Bad(role),size);
            return new Progress(pool[questRandom.Next(pool.Length)]);
        }).ToArray();
    }
    void Credit(int i,string key,int amount=1){
        var q=quests[i];
        if(q.goal.key!=key||q.Done||amount<=0)return;
        q.count=Math.Min(q.goal.target,q.count+amount);
        if(q.Done)coins[i]+=QuestCoins;
    }
    void QuestPins(){
        if(runoff)return;
        foreach(int i in Live)if(i!=pin)Credit(i,"lowkey");
        if(pin>=0&&Bad(roles[pin]))quests[0].pins++;
    }
    void QuestVote(int voter,int target){
        if(target<0)return;
        quests[target].targeted=true;
        if(Bad(roles[target]))quests[voter].votes++;
    }
    void QuestRemoval(int[] choices,int removed){
        if(removed<0)return;
        for(int i=0;i<size;i++)if(choices[i]==removed){
            Credit(i,"crowd");
            if(!Bad(roles[removed]))Credit(i,"misdirect");
        }
    }
    void FinishQuests(){
        for(int i=0;i<size;i++){
            var q=quests[i];
            if(alive[i]&&!q.targeted)Credit(i,"clean");
            Credit(i,"hunter",q.votes);Credit(i,"nose",q.pins);
        }
        log.Add("Side quests\n"+string.Join("\n",quests.Select((q,i)=>Name(i)+"    "+QuestStatus(q,true))));
    }
    static string QuestStatus(Progress q,bool final){
        string status=q.Done?"Complete    +"+QuestCoins+" practice coins":
            q.goal.end&&!final?"Scored at journey end":q.count+" / "+q.goal.target;
        return q.goal.name+"    /    "+status;
    }
}
