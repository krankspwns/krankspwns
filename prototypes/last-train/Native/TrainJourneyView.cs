using System;
using System.Collections.Generic;
using System.Linq;
using static TrainNight;

sealed partial class TrainJourney {
    int speakerSeat;
    bool BotSpeaking=>phase=="lounge"&&speakerSeat>0;
    void AppendLine(string line){
        ledger+=ledger.Length==0?line:"\n"+line;
    }
    void Debate(int accused,string speech=null){
        candidates=Live;
        speeches.RemoveAll(s=>s.round<round-1);
        ledger="";
        if(night.gag>=0&&alive[night.gag])AppendLine(Name(night.gag)+" is silenced");
        if(alive[0]&&night.gag!=0){
            if(speech!=null)speeches.Add((round,speech));
            AppendLine(speech!=null?"You    "+speech:accused<0?"You pass":"You suspect "+Name(accused));
        }
        speakerSeat=0;
        AdvanceSpeaker();
    }
    void AdvanceSpeaker(){
        // In untimed practice, finish the same speaking order immediately.
        while(true){
            if(speakerSeat>0){
                string claim=Statement(speakerSeat);
                speeches.Add((round,claim));
                AppendLine(Name(speakerSeat)+"    "+claim);
            }
            do{speakerSeat++;}while(speakerSeat<size&&(!alive[speakerSeat]||speakerSeat==night.gag));
            if(speakerSeat==size)break;
            if(timed){
                // Same delay range as practice-bots.due. Start from the actual
                // transition so a suspended player won't miss several speeches.
                deadline=now()+random.Next(1000,2800);
                return;
            }
        }
        speakerSeat=0;
        log.Add("Lounge "+round+"\n"+ledger);
        ClearMenus();
        OpenVote();
    }
    bool DoubleBallot(int i,int choice,bool requested)=>choice>=0&&roles[i]=="speaker"&&!spent[i]&&(i!=0||requested);
    void Ballot(int target,bool doubleVote){
        voteDraft=null;
        var lines=new List<string>();
        var votes=new List<(string voter,string target,int weight)>();
        var tally=new int[size];
        var choices=Enumerable.Repeat(-1,size).ToArray();
        foreach(int i in Live){
            int choice=i==0?target:BotVote(i);
            bool boost=DoubleBallot(i,choice,doubleVote);
            choices[i]=choice;QuestVote(i,choice);
            CountChoice(i,choice,boost?2:1);
            if(boost)spent[i]=true;
            if(choice>=0)tally[choice]+=boost?2:1;
            votes.Add((Name(i),choice<0?"Skip":Name(choice),boost?2:1));
            lines.Add(Name(i)+"    "+(choice<0?"Skip":Name(choice))+(boost?" ×2":""));
        }
        ledger=string.Join("\n",lines);log.Add("Ballot "+round+"\n"+ledger);
        publicVotes=currentEvent=="sealed"?null:votes.ToArray();
        if(publicVotes==null)ledger="Ballots sealed";
        int max=tally.Max();
        var top=candidates.Where(i=>max>0&&tally[i]==max).ToArray();
        if(top.Length>1&&!night.signal&&!runoff){
            outcome="Vote again between "+string.Join(", ",top.Select(Name))+".";
            ballotText=ledger;
            RecordBallot(false,-1);
            candidates=top;runoff=true;SetPhase("tie",7,5);return;
        }
        int removed=night.signal&&top.Length>1?-1:Pick(top.Length==0&&runoff?candidates:top);
        QuestRemoval(choices,removed);
        ledger+="\n"+(removed<0?"Nobody removed":Name(removed)+" removed");
        ballotText=ledger;
        outcome=night.signal&&top.Length>1?"Signal Stop prevented a runoff.":
            removed<0?"Everyone abstained.":top.Length>1||top.Length==0?"Random choice after the runoff.":"Highest vote total.";
        RecordBallot(runoff,removed);
        SettlePrediction(removed);
        if(removed>=0)Remove(new[]{removed},false);
        VoteResult(removed);
    }
    readonly List<string> labels=new();
    void Add(string label,Action action){labels.Add(label);actions.Add(action);}
    internal static string RoleRule(string role)=>role switch{
            "blocker"=>"Once, cancel another traveller’s power. A sleeping Blocker loses the block.",
            "forger"=>"Once, make yourself or an ally appear good and hide their walk from the Conductor.",
            "framer"=>"Once, make a good traveller read as bad to the Inspector.",
            "silencer"=>"Once, prevent another traveller from speaking in the next lounge.",
            "smuggler"=>"Once, hide the attack walk from the Porter and Conductor.",
            "saboteur"=>"Agree on an attack. Remove all Crew or all Passengers to win.",
            "trainee"=>"Inherit the Inspector or Medic job if its holder is removed.",
            _=>TrainMatch.RoleHelp(role)
    };
    string PrivateCard(string votes,string record){
        string role=roles[0];
        var card=Title(role)+"    /    "+(Bad(role)?"Saboteurs":Crew.Contains(role)?"Crew":"Passengers");
        card+="\n"+RoleRule(role);
        if(Bad(role))card+="\nSaboteurs: "+string.Join(", ",Live.Where(i=>Bad(roles[i])).Select(Name))+votes;
        if(role=="medic")card+="\nHeal "+(healed?"used":"available")+"    Poison "+(poisoned?"used":"available");
        if(role=="witness")card+="\nSightings left: "+(2-sights[0]);
        if(spent[0])card+="\nOne-use power spent";
        if(alive[0]&&phase=="responses"&&role=="medic"&&!night.Stopped(0))card+="\nAttack target: "+Name(night.attack);
        if(!alive[0]&&!eventsOn)card+="\nPractice coins    "+coins[0];
        card+="\nSide quest    "+QuestStatus(quests[0],honours!=null)+"\n"+quests[0].goal.goal;
        return card+"\n"+string.Join("\n",reports)+record;
    }
    public PartyTable.View Step(int index){
        if(Expired())index=-2;
        if(walking&&now()>=until){Home();index=-2;}
        if(index>=0)actions[index]();
        labels.Clear();actions.Clear();
        if(Exit)return null;
        var v=new PartyTable.View{title="LAST TRAIN   /   SHARED NIGHT",train=true,game="last-train",
            actors=actors.Take(size).ToArray(),names=names.Take(size).ToArray()};
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
        v.trainPhase=guessing?null:phase;
        v.trainRound=round;v.trainCoin=(flips,bonus,heads);
        CabinSearch(v);
        v.trainPhaseLength=phase=="boarding"?6:0;
        if(winner!=null&&roles!=null){
            bool badWon=winner.StartsWith("Saboteur",StringComparison.Ordinal);
            v.trainWinner=badWon?"bad":"good";
            v.trainWinners=Enumerable.Range(0,size).Select(i=>Bad(roles[i])==badWon).ToArray();
        }
#endif
        if(phase=="manifest"){
            v.phase="Roles This Journey";
            v.activity=new TrainManifest(roles);
            Add("Back",()=>phase="briefing");
            v.options=labels.ToArray();
            v.detail="Only the role counts are public. Select a role to see its power.";
            return v;
        }
        if(phase=="size"){
            v.phase="Shared night practice";
            v.detail="Play with local bots. Commit moves, then responses. Eliminate every Saboteur before all Crew or all Passengers are lost.";
            foreach(int n in Enumerable.Range(5,8))Add(n+" travellers",()=>{size=n;phase="role";});
            Add("Back",()=>phase="exit");
        }else if(phase=="role"){
            v.phase="Choose a role";
            v.detail=$"{size} travellers    /    {BadCount} Saboteurs    /    {CrewCount} Crew    /    {size-BadCount-CrewCount} Passengers";
            foreach(var r in Allowed())Add(Title(r),()=>Start(r));
            Add("Change size",()=>phase="size");
        }else{
            v.names=Enumerable.Range(0,size).Select(i=>Name(i)+(alive[i]?"":" OUT")).ToArray();
            if(phase=="end")FinishHonours();
            // All languages must show the same patrol instant.
            long voteTime=Bad(roles[0])&&alive[0]&&(phase=="moves"||phase=="special")?now():0;
            string votes=TeamVotes(0,voteTime);
            string record=PublicRecord();
            v.secret=PrivateCard(votes,record);
#if UNITY_5_3_OR_NEWER
            v.personalRole=roles[0];
#endif
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
            v.SetPrivateCopy(LocalCard(1,TeamVotes(1,voteTime),record),LocalCard(2,TeamVotes(2,voteTime),record));
#endif
            book.Attach(v);
            if(guessing){
                GuessOptions(v);EventBanner(v);v.options=labels.ToArray();return v;
            }
            switch(phase){
                case "briefing":
#if UNITY_5_3_OR_NEWER
                    v.briefing=roles.OrderBy(k=>k).ToArray();
#endif
                    v.phase="Boarding";
                    v.detail="Check your private card. Everyone chooses moves before the response phase. Use the lounge and ballots to identify Saboteurs.";
                    v.detail+=" Depart for shortcuts or walk to each target with 15 seconds per patrol.";
                    Add("Depart",()=>Depart(false,false));
                    Add("Walk every visit",()=>Depart(true,false));
                    Add("Depart with events",()=>Depart(false,true));
                    Add("Walk with events",()=>Depart(true,true));
                    Add("Timed journey",()=>Board(false));
                    Add("Quick journey",()=>Board(true));
                    Add("Speaking time    "+speakSeconds+"s",()=>speakSeconds=speakSeconds switch{15=>20,20=>30,30=>45,_=>15});
                    Add("Roles This Journey",()=>phase="manifest");
                    v.detail+=" Timed and Quick include events and corridor visits with 45 or 30 seconds per night stage.";break;
                case "boarding":
                    v.phase="Departing";v.detail="Check your private role card before the first night.";
                    Add("Continue",Begin);break;
                case "settling":
                    v.phase="Night "+round+"    /    Settling";v.detail="Return to your cabin.";
                    Add("Continue",OpenMoves);break;
                case "gathering":
                    v.phase="Gathering";v.detail="Return to the lounge for roll call.";
                    Add("Continue",RollCall);break;
                case "moves":
                    v.phase="Night "+round+"    /    Moves";
                    v.detail="Choose a cabin action. Skipping saves unused powers.";
                    if(alive[0]&&Bad(roles[0])){
                        v.detail="Choose your attack vote. The team's most popular target wins. Ties are broken at random.";
                        if(moonClosed)v.detail="The attack window closed. You can still choose a team power.";
                        if(!physical&&!moonClosed)foreach(int j in Live.Where(j=>!Bad(roles[j])))Add("Attack "+Name(j),()=>Propose(j));
                        if(moonClosed)Add("Team power",()=>phase="special");
                        else Add("No attack",()=>Propose(-1));
                    }else NightActions(false);
                    if(alive[0]&&!Bad(roles[0]))Add(roles[0]=="passenger"?"Search cabin":"Listen",()=>listeningMenu=true);
                    break;
                case "special":
                    v.phase="Night "+round+"    /    Team power";
                    v.detail="Proposed target: "+Name(proposed)+". Choose your additional power or save it.";
                    NightActions(false);
                    if(!committed&&currentEvent!="full-moon")Add("Change target",()=>phase="moves");break;
                case "responses":
                    v.phase="Night "+round+"    /    Responses";
                    v.detail="Movements are locked. Check your private card before responding.";
                    NightActions(true);
                    if(alive[0]&&roles[0]=="passenger")Add("Search cabin",()=>listeningMenu=true);
                    break;
                case "morning":
                    v.phase="Morning roll call";v.detail=ledger;
                    Add("Continue",Discussion);break;
                case "lounge":
                    if(BotSpeaking){
                        v.active=speakerSeat;
                        v.phase="Lounge    /    "+Name(speakerSeat)+" is speaking";
                        v.detail=string.Join("\n",ledger.Split('\n').Reverse());
                        Add("Next speaker",AdvanceSpeaker);
                        break;
                    }
                    v.phase="Lounge";v.detail="Name a suspect, write a public message or pass.";
                    if(alive[0]&&night.gag!=0)foreach(int i in Live.Where(j=>j!=0))Add(Name(i),()=>Debate(i));
                    Add(alive[0]&&night.gag!=0?"Pass":"Listen",()=>Debate(-1));break;
                case "vote":
                    v.phase=runoff?"Runoff":"Vote";v.detail=ledger;
                    if(alive[0])foreach(int j in candidates){
                        Add(Name(j),()=>Ballot(j,false));
                        if(roles[0]=="speaker"&&!spent[0])Add("Double "+Name(j),()=>Ballot(j,true));
                    }
                    Add(alive[0]?"Skip":"Watch",()=>Ballot(-1,false));break;
                case "tie":
                    v.phase="Tied ballot";v.detail=ledger;Add("Vote again",OpenVote);break;
                case "result":
                    v.phase="Ballot result";v.detail=ledger;
                    Add("Continue",AfterVote);
                    break;
                case "end":
                    v.phase=winner;
                    v.detail=string.Join("\n",roles.Select((r,i)=>Name(i)+"    "+Title(r)));
                    if(locked)v.detail+="\n"+GuessResult();
                    Add("Journey log",()=>phase="history");Add("Play again",()=>Start(preferred));
                    Add("Change table",()=>{standings=null;phase="size";});Add("Back",()=>phase="exit");
                    if(honours!=null){
                        Add("Journey awards",()=>phase="awards");
                        Add("Side quests",()=>phase="quests");
                    }
                    break;
                case "quests":
                    var results=QuestResults();
                    v.phase="Side quests";v.activity=results;
                    v.detail=results.completed+" / "+results.rows.Length+" completed";
                    Add("Back",()=>phase="end");break;
                case "awards":
                    v.phase="Journey awards";v.activity=medals;v.detail=honours;Add("Back",()=>phase="end");break;
                case "history":
                    v.phase="Journey log";v.detail=string.Join("\n\n",log);Add("Back",()=>phase="end");break;
            }
        }
        if(physical&&alive[0]&&Bad(roles[0])&&(phase=="moves"||phase=="special")&&
            rotation.Any(i=>i!=0&&(!Selected(i,now())||Location(i,now()).seat>=0)))v.poll=true;
        if(listeningMenu)Listening(v);
        else if(phase=="moves"||phase=="responses")Corridor(v);
        if(roles!=null&&!alive[0]&&winner==null&&!locked&&(phase=="morning"||phase=="result"||phase=="lounge"))
            Add("Ghost guess",OpenGuess);
        if((phase=="tie"||phase=="result")&&social==null&&spirit==null)PresentBallot(v);
        Social(v);Spirit(v);EventBanner(v);
        if(phase=="vote"&&alive[0]&&social==null&&spirit==null)v.activity=voteDraft;
        v.options=labels.ToArray();return v;
    }
    void NightActions(bool response){
        if(alive[0])foreach(var action in Options(0,response)){
            if(physical&&action.target>=0&&Job(0)!=null&&Job(0)!="scout")continue;
            string label=Title(action.power)+(action.target>=0?" "+Name(action.target):"");
            Add(label,()=>{
                Commit(0,action.power,action.target);
                if(response)Dawn();else Settle();
            });
        }
        Add(labels.Count==0?"Continue":"Pass",()=>{if(response)Dawn();else Settle();});
    }
}

// Aggregate by role before exposing the roster. Display order must never follow seat order.
sealed class TrainManifest {
    public readonly (string key,int count)[][] groups;
    public int group=0,slot=0;
    public TrainManifest(string[] roles){
        groups=new[]{new[]{"passenger"}.Concat(Passengers),Crew.AsEnumerable(),new[]{"saboteur"}.Concat(Special)}
            .Select(keys=>keys.Select(k=>(key:k,count:roles.Count(r=>r==k))).Where(x=>x.count>0).ToArray()).ToArray();
    }
    public string Selected=>groups[group][slot].key;
    public static (string name,string rule) Describe(string key,int language){
        if(language==0)return (char.ToUpperInvariant(key[0])+key.Substring(1),TrainJourney.RoleRule(key));
        bool t=language==2;
        return key switch {
            "passenger"=>t?("乘客","討論並投票，找出所有破壞者。"):("乘客","讨论并投票，找出所有破坏者。"),
            "careful"=>t?("謹慎乘客","可鎖門一次，抵擋襲擊。"):("谨慎乘客","可锁门一次，抵挡袭击。"),
            "brave"=>t?("勇敢乘客","可保護一名旅客一次。若同時受到治療，旅客會因用藥過量而出局。"):("勇敢乘客","可保护一名旅客一次。若同时受到治疗，旅客会因用药过量而出局。"),
            "witness"=>t?("目擊者","每局可目擊兩次，看到襲擊或包含破壞者的一組人。"):("目击者","每局可目击两次，看到袭击或包含破坏者的一组人。"),
            "speaker"=>t?("發言人","每局一次，讓一名旅客的票算作兩票。"):("发言人","每局一次，让一名旅客的票算作两票。"),
            "inspector"=>t?("檢查員","查驗另一名旅客的陣營。"):("检查员","查验另一名旅客的阵营。"),
            "medic"=>t?("醫生","每局可治療一次、下毒一次。同一晚只能選一種。"):("医生","每局可治疗一次、下毒一次。同一晚只能选一种。"),
            "trainee"=>t?("實習生","檢查員或醫生出局後接替其工作。"):("实习生","检查员或医生出局后接替其工作。"),
            "conductor"=>t?("列車長","查明一名旅客今晚是否走動。"):("列车长","查明一名旅客今晚是否走动。"),
            "porter"=>t?("夜間門房","監視房門，查看來訪者。每晚須換一扇門。"):("夜间门房","监视房门，查看来访者。每晚须换一扇门。"),
            "guard"=>t?("警衛","替另一名旅客擋下致命襲擊。每晚須更換目標。"):("警卫","替另一名旅客挡下致命袭击。每晚须更换目标。"),
            "steward"=>t?("乘務員","讓旅客服用安眠藥，無法行動也不會被襲擊。每晚須更換目標。"):("乘务员","让旅客服用安眠药，无法行动也不会被袭击。每晚须更换目标。"),
            "signalman"=>t?("訊號員","每局可在平票時取消一次淘汰。"):("信号员","每局可在平票时取消一次淘汰。"),
            "saboteur"=>t?("破壞者","與隊友商定襲擊目標。淘汰所有乘客或所有乘務組成員即可獲勝。"):("破坏者","与队友商定袭击目标。淘汰所有乘客或所有乘务组成员即可获胜。"),
            "blocker"=>t?("封鎖者","可封鎖另一名旅客的能力一次。若自己被催眠，封鎖失效。"):("封锁者","可封锁另一名旅客的能力一次。若自己被催眠，封锁失效。"),
            "forger"=>t?("偽裝者","可偽裝自己或一名隊友一次，使其被查為好人，並向列車長隱藏走動。"):("伪装者","可伪装自己或一名队友一次，使其被查为好人，并向列车长隐藏走动。"),
            "framer"=>t?("栽贓者","可栽贓一名好人一次，使檢查員將其查為壞人。"):("栽赃者","可栽赃一名好人一次，使检查员将其查为坏人。"),
            "silencer"=>t?("封口者","可讓一名旅客在下次討論時無法發言一次。"):("封口者","可让一名旅客在下次讨论时无法发言一次。"),
            "smuggler"=>t?("走私者","可向夜間門房和列車長隱藏一次襲擊時的走動。"):("走私者","可向夜间门房和列车长隐藏一次袭击时的走动。"),
            _=>throw new ArgumentException(nameof(key))
        };
    }
}
