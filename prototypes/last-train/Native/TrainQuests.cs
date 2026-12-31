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

[Serializable]
public sealed class TrainQuestRow {
    public string player,key;
    public int count;
}

sealed partial class TrainJourney {
    internal sealed class QuestBoard {
        public readonly TrainQuestRow[] rows;
        public readonly int completed;
        QuestBoard(TrainQuestRow[] entries){
            rows=entries.OrderByDescending(Done).ToArray();
            completed=rows.Count(Done);
        }
        public static QuestBoard From(TrainQuestRow[] entries){
            if(entries==null||entries.Length<1||entries.Length>12)return null;
            foreach(var row in entries){
                if(row==null||string.IsNullOrWhiteSpace(row.player))return null;
                var q=goals.FirstOrDefault(g=>g.key==row.key);
                if(q==null||row.count<0||row.count>q.target)return null;
            }
            return new QuestBoard(entries);
        }
        // Only the displayed progress crosses the room boundary. A pending
        // end-of-journey quest must never disclose an interim result.
        internal static string GuestCard(string key,int count,int lang){
            var q=goals.FirstOrDefault(g=>g.key==key);
            if(q==null||count>q.target||(q.end?count!=-1&&count!=q.target:count<0))return null;
            string T(string en,string zh,string tw)=>lang==1?zh:lang==2?tw:en;
            var text=Describe(new TrainQuestRow{key=key},lang);
            string status=count==q.target?T("Complete","已完成","已完成"):
                count==-1?T("Scored at journey end","旅程结束时结算","旅程結束時計算"):count+"/"+q.target;
            return "\n"+T("Side quest","支线任务","支線任務")+"    /    +"+QuestCoins+" C\n"+
                text.title+"    /    "+status+"\n"+text.rule;
        }
        static Quest Goal(TrainQuestRow row)=>goals.First(g=>g.key==row.key);
        public static bool Done(TrainQuestRow row)=>row.count==Goal(row).target;
        public static string Score(TrainQuestRow row)=>Done(row)?"+"+QuestCoins+" C":row.count+"/"+Goal(row).target;
        public static (string title,string rule) Describe(TrainQuestRow row,int language){
            var q=Goal(row);
            if(language==0)return (q.name,q.goal);
            bool zh=language==1;
            return row.key switch{
                "crowd"=>zh?("随大流","两次投中被票选出局的旅客。"):("隨大流","兩次投中被票選出局的旅客。"),
                "lowkey"=>zh?("低调行事","两次投票开始时无人标记你。"):("低調行事","兩次投票開始時無人標記你。"),
                "penpal"=>zh?("笔友","写信给三位不同的旅客。"):("筆友","寫信給三位不同的旅客。"),
                "longhaul"=>zh?("长途旅客","第三夜结束后仍在车上。"):("長途旅客","第三夜結束後仍在車上。"),
                "clean"=>zh?("清白车票","留到终点且从未被投票。"):("清白車票","留到終點且從未被投票。"),
                "hunter"=>zh?("破坏者猎人","两次投票给破坏者。"):("破壞者獵人","兩次投票給破壞者。"),
                "nose"=>zh?("敏锐嗅觉","两次投票开始时标记了破坏者。"):("敏銳嗅覺","兩次投票開始時標記了破壞者。"),
                _=>zh?("误导","协助票选一名好人出局。"):("誤導","協助票選一名好人出局。")
            };
        }
    }
    QuestBoard QuestResults()=>QuestBoard.From(quests.Select((q,i)=>new TrainQuestRow{
        player=Name(i),key=q.goal.key,count=q.count
    }).ToArray());
}
