using System;
using System.Collections.Generic;
using System.Linq;

// Six travellers in sequential practice. Shared online nights stay server-owned.
public sealed partial class TrainMatch {
    [UnityEngine.RuntimeInitializeOnLoadMethod(UnityEngine.RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void Register()=>PartyTable.Register("last-train",avatar=>new TrainMatch(avatar).Step);
    static readonly string[] Roles={"Inspector","Medic","Saboteur","Witness","Brave","Careful","Conductor","Guard","Porter","Signalman","Passenger","Speaker","Steward","Trainee"};
    static readonly string[] Help={
        "Check another traveller’s alignment.",
        "Use one heal and one poison per journey. Choose only one per night.",
        "Remove all Crew or all Passengers before you are discovered.",
        "Two sightings per journey. Watch an attack or glimpse a group containing the Saboteur.",
        "Protect one traveller once. Combined with a heal this causes an overdose.",
        "Lock your door against an attack once.",
        "Learn whether a traveller walked tonight.",
        "Take a fatal attack for another traveller. Change targets each night.",
        "Watch a door for visitors. Change doors each night.",
        "Once per journey, cancel removal on a tied ballot.",
        "Use the discussion and your vote to find the Saboteur.",
        "Once per journey, give a traveller two votes instead of one.",
        "Give a sleeping pill. The traveller cannot act or be attacked. Change targets each night.",
        "If the Medic goes out, take over their remaining medicine next night."};
    internal static string RoleHelp(string role)=>Help[Array.FindIndex(Roles,r=>r.Equals(role,StringComparison.OrdinalIgnoreCase))];
    readonly string[] names={"You","Ollie","Mochi","Casper","Fenn","Pip"},actors={"cat","owl","panda","ghost","fox","rabbit"};
    readonly Random rng;
    readonly List<Action> actions=new();
    readonly List<string> clues=new();
    readonly List<string> history=new();
    bool doubled,doubleSpent;
    int promoted;
    readonly int[] all={0,1,2,3,4,5};
    readonly bool[] alive=new bool[6];
    int[] roles,runoff;
    int round,attack,last,sights;
    bool healed,poisoned,spent,signal;
    string phase="menu",result,ledger;
    IEnumerable<int> Live=>all.Where(i=>alive[i]);
    int Find(int r)=>Array.FindIndex(roles,x=>x==r);
    int Pick(IEnumerable<int> source){
        var list=source.ToArray();return list.Length==0?-1:list[rng.Next(list.Length)];
    }
    string Name(int i)=>i<0?"Skip":names[i];
    bool Passenger(int i)=>roles[i]==10||roles[i]==11||roles[i]>=3&&roles[i]<=5;
    public TrainMatch(string avatar,Random random=null){
        PracticeSeats.Equip(actors,avatar);
        rng=random??new Random();
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
        web=random==null?RoomLink.Open?.Invoke("last-train"):null;
#if UNITY_WEBGL && !UNITY_EDITOR
        // The website opens on its rooms. Practice is a button there.
        if(web!=null)online=new TrainWebRoom(web,RoomLink.SavedName(),actors[0],()=>online=null);
#endif
#endif
    }
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
    TrainWebRoom online;
    readonly RoomLink web;
#endif
    TrainNotebook book;
    void Start(int role){
        book=new TrainNotebook(names.Length);
        var others=new[]{role==2?0:2,role==1?0:1,10,10,10};
        roles=new[]{role}.Concat(others.OrderBy(_=>rng.Next())).ToArray();
        journeyNumber++;
        roleMix=roles.Select(r=>Roles[r].ToLowerInvariant()).ToArray();
        foreach(int i in all)alive[i]=true;
        ResetGhost();promoted=-1;doubled=doubleSpent=false;history.Clear();clues.Clear();round=sights=0;last=-1;ResetBotMemory();result=null;
        healed=poisoned=spent=false;
        Begin();
    }
    void Begin(){
        round++;phase="night";signal=false;runoff=null;
        int bad=Find(2);
        attack=bad==0?-1:BotTarget(bad);
        if(!alive[0]||roles[0]==10||roles[0]==11||roles[0]==13)Night("pass");
    }
    void Remove(params int[] outIds){
        foreach(int i in outIds)if(i>=0)alive[i]=false;
        if(alive[0]&&roles[0]==13&&outIds.Any(i=>i>=0&&roles[i]==1)){
            promoted=round;roles[0]=1;clues.Add(TrainNotebook.Promotion("Medic",false,healed,poisoned));
            book.Record(round,"promotion",clues[clues.Count-1],TrainNotebook.PromotionFacts("medic",false,healed,poisoned));
            book.Link(clues.Count-1,false);
        }
        if(!alive[Find(2)])result="Travellers win";
        else if(!Live.Any(Passenger)||!Live.Any(i=>roles[i]!=2&&!Passenger(i)))result="Saboteur wins";
    }
    void Night(string op,int target=-1){
        if(op=="attack")attack=target;
        int doctor=Find(1),bad=Find(2);
        int sleeper=op=="pill"?target:-1;
        if(sleeper==bad)attack=-1;
        bool heal=op=="heal";
        int poison=op=="poison"?target:-1;
        if(doctor>0&&doctor!=sleeper&&alive[doctor])(heal,poison)=Medicine(doctor);
        blockedSeat=sleeper;
        medicinePower=heal?"heal":poison>=0?"poison":"pass";
        medicineTarget=heal?attack:poison;
        healed|=heal;poisoned|=poison>=0;
        signal=op=="signal";spent|=signal||op=="lock"||op=="cover";
        last=op=="guard"||op=="post"||op=="pill"?target:-1;
        string[] facts=op switch{
            "check"=>new[]{Name(target),target==bad?"bad":"good",""},
            "manifest"=>new[]{Name(target),target==bad&&attack>=0?"out":"in"},
            "post"=>attack==target?new[]{Name(target),Name(bad)}:new[]{Name(target)},
            "watch"=>new[]{attack<0?"":Name(attack)},
            _=>null};
        string report=null;
        if(op=="check")report=Name(target)+(target==bad?"   bad":"   good");
        if(op=="manifest")report=Name(target)+(target==bad&&attack>=0?" walked":" stayed in");
        if(op=="post")report=Name(target)+"   Visitors: "+(attack==target?Name(bad):"none");
        if(op=="watch"){sights++;report=attack<0?"No attack":"Target   "+Name(attack);}
        if(op=="glimpse"){
            sights++;
            var group=Live.Where(i=>i!=0&&i!=bad).OrderBy(_=>rng.Next()).Take(2).Append(bad).OrderBy(_=>rng.Next());
            facts=group.Select(Name).ToArray();
            report="One Saboteur   "+string.Join(", ",facts);
        }
        if(report!=null){
            clues.Add("Night "+round+"   "+report);
            book.Record(round,op,report,facts);
            book.Link(clues.Count-1,true);
        }
        int inspector=Find(0);
        if(inspector>0&&alive[inspector]&&inspector!=sleeper){
            int checkedSeat=Inspect(inspector);
            if(checkedSeat>=0)readings[inspector].Add((checkedSeat,checkedSeat==bad,round));
        }
        bool covered=op=="cover"&&target==attack;
        int victim=heal||attack==sleeper||covered||op=="lock"&&attack==0?-1:op=="guard"&&target==attack?0:attack;
        Remove(victim,covered&&heal?attack:-1,poison);
        DeliverWhisper();
        var log="Night "+round+"   Attack: "+Name(attack)+"   Your action: "+op+(target<0?"":" "+Name(target));
        if(heal)log+="   Healed "+Name(attack);
        if(poison>=0)log+="   Poisoned "+Name(poison);
        if(covered&&heal)log+="   Overdose";
        if(victim>=0)log+="   Attack removed "+Name(victim);
        history.Add(log);
        phase="morning";
    }
    int[] candidates;
    string statements;
    void Discuss(int accused){
        candidates=Live.ToArray();
        var messages=new List<string>();
        publicClaims.RemoveAll(s=>s.round<round-1);
        foreach(int i in Live){
            if(i==0){
                messages.Add(Name(i)+(accused<0?" passes":" suspects "+Name(accused)));
                continue;
            }
            string claim=DiscussionLine(i);
            publicClaims.Add((round,claim));
            messages.Add(Name(i)+"    "+claim);
        }
        statements=string.Join("\n",messages);
        history.Add("Discussion "+round+"\n"+statements);
        phase="vote";
    }
    int[] ballots;
    void Vote(int choice,bool boost=false){
        doubled=boost&&alive[0]&&roles[0]==11&&!doubleSpent&&choice>=0;
        doubleSpent|=doubled;
        ballots=all.Select(i=>!alive[i]?-1:i==0?choice:BotBallot(i)).ToArray();
        var counts=(doubled?ballots.Append(choice):ballots).Where(i=>i>=0).GroupBy(i=>i).ToArray();
        var leaders=counts.Where(g=>g.Count()==counts.Max(c=>c.Count())).Select(g=>g.Key).ToArray();
        ledger=string.Join("\n",Live.Select(i=>Name(i)+"    →    "+Name(ballots[i])+(i==0&&doubled?"   ×2":"")));
        history.Add("Ballot "+round+"\n"+ledger);
        if(leaders.Length>1&&!signal&&runoff==null){
            runoff=candidates=leaders;phase="tie";return;
        }
        int removed=leaders.Length>1&&signal?-1:Pick(leaders.Length==0&&runoff!=null?runoff:leaders);
        ledger+="\n"+(removed<0?"Nobody removed":Name(removed)+" removed");
        Remove(removed);phase="result";
    }
    TrainJourney shared;
    public PartyTable.View Step(int index){
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
        if(online!=null)return online.Step(index);
#endif
        if(shared!=null){
            var view=shared.Step(index);
            if(!shared.Exit)return view;
            shared=null;index=-1;
        }
        if(index>=0)actions[index]();
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
        if(online!=null)return online.Step(-2);
#endif
        if(shared!=null)return shared.Step(-1);
        actions.Clear();var labels=new List<string>();
        void Add(string label,Action a){labels.Add(label);actions.Add(a);}
        var v=new PartyTable.View{title="LAST TRAIN",game="last-train",train=true,actors=actors,names=names};
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
        v.trainPhase=phase;
#endif
        if(phase=="menu"){
            v.phase="Choose your role";v.detail="Find the Saboteur before the Crew or the Passengers disappear.";
            foreach(int role in Enumerable.Range(0,Roles.Length))Add(Roles[role],()=>Start(role));
            Add("Shared night",()=>shared=new TrainJourney(actors[0],rng));
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
            // Web rooms appear only when the player has a room service address.
            if(web!=null)Add("Online room",()=>online=new TrainWebRoom(web,RoomLink.SavedName(),actors[0],()=>online=null));
#endif
        }else{
            int role=roles[0];
            v.title+="   /   Night "+round;
            v.names=all.Select(i=>Name(i)+(alive[i]?"":"   OUT")).ToArray();
            int start=Math.Max(0,clues.Count-5);
            string ghost=GhostRecord();
            v.secret=Roles[role]+"   /   "+Help[role]+"\n"+book.CardLines(clues,0,start)+ghost;
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
            v.SetPrivateCopy(LocalCard(1,start,ghost),LocalCard(2,start,ghost));
#endif
            book.Attach(v);
            if(ghostPage!=null){
                GhostActions(v,Add);
                v.options=labels.ToArray();return v;
            }
            var others=Live.Where(i=>i!=0);
            switch(phase){
                case "night":
                    v.phase="Cabin actions";v.detail="Check your private card before acting.";
                    if(role==1){
                        if(!healed&&attack>=0)Add("Heal "+Name(attack),()=>Night("heal"));
                        if(!poisoned)foreach(int i in others)Add("Poison "+Name(i),()=>Night("poison",i));
                    }else if(role==3&&sights<2){
                        Add("Watch",()=>Night("watch"));Add("Glimpse",()=>Night("glimpse"));
                    }else if(role==5&&!spent)Add("Lock door",()=>Night("lock"));
                    else if(role==9&&!spent)Add("Signal stop",()=>Night("signal"));
                    else{
                        string op=role switch{0=>"check",2=>"attack",4 when !spent=>"cover",6=>"manifest",7=>"guard",8=>"post",12=>"pill",_=>null};
                        if(op!=null)foreach(int i in others.Where(i=>i!=last))Add(op+" "+Name(i),()=>Night(op,i));
                    }
                    Add("Stay in",()=>Night("pass"));break;
                case "morning":
                    v.phase="Morning roll call";
                    v.detail=string.Join("\n",all.Where(i=>!alive[i]).Select(i=>Name(i)+(roles[i]==2?"   bad":"   good")));
                    if(v.detail=="")v.detail="Everyone is still aboard.";
                    Add("Continue",()=>{if(result!=null)phase="end";else if(!alive[0])Discuss(-1);else phase="talk";});break;
                case "talk":
                    v.phase="Lounge";v.detail="Name a suspect or pass.";
                    foreach(int i in others)Add(Name(i),()=>Discuss(i));
                    Add("Pass",()=>Discuss(-1));break;
                case "vote":
                    v.phase=runoff==null?"Vote to remove a suspect":"Runoff vote";v.detail=statements;
                    if(alive[0])v.activity=new TrainVote(candidates.Where(i=>i!=0).ToArray(),role==11&&!doubleSpent);
                    if(alive[0])foreach(int i in candidates.Where(i=>i!=0))Add(Name(i),()=>Vote(i));
                    if(alive[0]&&role==11&&!doubleSpent)foreach(int i in candidates.Where(i=>i!=0))Add("Double "+Name(i),()=>Vote(i,true));
                    Add(alive[0]?"Skip vote":"Watch vote",()=>Vote(-1));break;
                case "tie":
                    v.phase="Tie   /   Vote again";v.detail=ledger;Add("Continue",()=>phase="vote");break;
                case "result":
                    v.phase="Ballot results";v.detail=ledger;
                    Add("Continue",()=>{if(result!=null)phase="end";else Begin();});break;
                case "end":
                    v.phase=result;v.detail=string.Join("\n",all.Select(i=>Name(i)+"   "+Roles[roles[i]]));
                    if(promoted>=0)v.detail+="\nYou took over from the Medic in round "+promoted;
                    if(guess>=0)v.detail+=guess==Find(2)?"\nCorrect ghost guess":"\nIncorrect ghost guess";
                    Add("Board again",()=>Start(promoted>=0?13:role));Add("Change role",()=>phase="menu");
                    Add("Journey log",()=>phase="log");break;
                case "log":
                    v.phase="Journey log";v.detail=string.Join("\n\n",history)+GhostRecord();
                    Add("Back",()=>phase="end");break;
            }
            if(!alive[0]&&result==null&&(guess<0||word==null))Add("Ghost carriage",()=>ghostPage="home");
        }
        v.options=labels.ToArray();return v;
    }
}
