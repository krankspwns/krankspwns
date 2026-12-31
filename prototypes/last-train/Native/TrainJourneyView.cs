using System;
using System.Collections.Generic;
using System.Linq;
using static TrainNight;

sealed partial class TrainJourney {
    void Debate(int accused,string speech=null){
        candidates=Live;
        speeches.RemoveAll(s=>s.round<round-1);
        if(alive[0]&&night.gag!=0&&speech!=null)speeches.Add((round,speech));
        ledger=string.Join("\n",Live.Select(i=>{
            if(i==night.gag)return Name(i)+" is silenced";
            if(i!=0&&roles[i]=="inspector"){
                string claim=InspectorClaim(i);
                speeches.Add((round,claim));
                return Name(i)+"    "+claim;
            }
            int suspect=i==0?accused:Suspect(i);
            if(i==0&&speech!=null)return "You    "+speech;
            if(i==0)return suspect<0?"You pass":"You suspect "+Name(suspect);
            return Name(i)+(suspect<0?" passes":" suspects "+Name(suspect));
        }));
        log.Add("Lounge "+round+"\n"+ledger);
        OpenVote();
    }
    bool DoubleBallot(int i,int choice,bool requested)=>choice>=0&&roles[i]=="speaker"&&!spent[i]&&(i!=0||requested);
    void Ballot(int target,bool doubleVote){
        voteDraft=null;
        var lines=new List<string>();
        var votes=new List<(string voter,string target,int weight)>();
        var tally=new int[size];
        foreach(int i in Live){
            int choice=i==0?target:BotVote(i);
            bool boost=DoubleBallot(i,choice,doubleVote);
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
    string PrivateCard(){
        string role=roles[0];
        var card=Title(role)+"    /    "+(Bad(role)?"Saboteurs":Crew.Contains(role)?"Crew":"Passengers");
        card+="\n"+(role switch{
            "blocker"=>"Once, cancel another traveller’s power. A sleeping Blocker loses the block.",
            "forger"=>"Once, make yourself or an ally appear good and hide their walk from the Conductor.",
            "framer"=>"Once, make a good traveller read as bad to the Inspector.",
            "silencer"=>"Once, prevent another traveller from speaking in the next lounge.",
            "smuggler"=>"Once, hide the attack walk from the Porter and Conductor.",
            "saboteur"=>"Agree on an attack. Remove all Crew or all Passengers to win.",
            "trainee"=>"Inherit the Inspector or Medic job if its holder is removed.",
            _=>TrainMatch.RoleHelp(role)
        });
        if(Bad(role))card+="\nSaboteurs: "+string.Join(", ",Live.Where(i=>Bad(roles[i])).Select(Name))+TeamVotes();
        if(role=="medic")card+="\nHeal "+(healed?"used":"available")+"    Poison "+(poisoned?"used":"available");
        if(role=="witness")card+="\nSightings left: "+(2-sights[0]);
        if(spent[0])card+="\nOne-use power spent";
        if(alive[0]&&phase=="responses"&&role=="medic"&&!night.Stopped(0))card+="\nAttack target: "+Name(night.attack);
        if(!alive[0]&&!eventsOn)card+="\nPractice coins    "+coins[0];
        return card+"\n"+string.Join("\n",reports)+PublicRecord();
    }
    public PartyTable.View Step(int index){
        if(Expired())index=-2;
        if(walking&&now()>=until){Home();index=-2;}
        if(index>=0)actions[index]();
        labels.Clear();actions.Clear();
        if(Exit)return null;
        var v=new PartyTable.View{title="LAST TRAIN   /   SHARED NIGHT",train=true,game="last-train",
            actors=actors.Take(size).ToArray(),names=names.Take(size).ToArray()};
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
            v.secret=PrivateCard();
            if(guessing){
                GuessOptions(v);EventBanner(v);v.options=labels.ToArray();return v;
            }
            switch(phase){
                case "briefing":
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
                    FinishHonours();
                    v.phase=winner;
                    v.detail=string.Join("\n",roles.Select((r,i)=>Name(i)+"    "+Title(r)));
                    if(locked)v.detail+="\n"+GuessResult();
                    Add("Journey log",()=>phase="history");Add("Play again",()=>Start(preferred));
                    Add("Change table",()=>{standings=null;phase="size";});Add("Back",()=>phase="exit");
                    if(honours!=null)Add("Journey awards",()=>phase="awards");break;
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
