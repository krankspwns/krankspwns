using System;
using System.Collections.Generic;
using System.Linq;
using static TrainNight;

sealed partial class TrainJourney {
    readonly string[] actors={"cat","owl","panda","ghost","fox","rabbit","lion","bear","dog","tiger","koala","frog"};
    readonly string[] names={"You","Ollie","Mochi","Casper","Fenn","Pip","Leo","Maple","Scout","Tess","Kira","Sage"};
    readonly Random random;
    readonly List<Action> actions=new();
    readonly List<string> reports=new(),log=new();
    int size=8,round,leader,proposed;
    int[] rotation,candidates,last,sights;
    bool[] alive,spent;
    bool healed,poisoned,runoff;
    string[] roles;
    string phase="size",winner,ledger,preferred;
    TrainNight night;
    public bool Exit=>phase=="exit";
    int[] Live=>Enumerable.Range(0,size).Where(i=>alive[i]).ToArray();
    static string Title(string key)=>char.ToUpperInvariant(key[0])+key.Substring(1);
    string Name(int i)=>i<0?"Nobody":names[i];
    int Pick(IEnumerable<int> ids){
        var a=ids.ToArray();return a.Length==0?-1:a[random.Next(a.Length)];
    }
    int BadCount=>size==5?1:size<10?2:3;
    int CrewCount=>size==6?2:Math.Min(3,(size-BadCount-1)/2);
    static readonly string[] Solo={"inspector","medic","conductor","porter"};
    IEnumerable<string> Allowed()=>new[]{"passenger","saboteur"}.Concat(Passengers)
        .Concat(CrewCount==1?Solo:Crew).Concat(Special.Where(r=>r!="blocker"||BadCount>1));
    public TrainJourney(string avatar,Random rng){
        PracticeSeats.Equip(actors,avatar);
        random=rng;
        var watch=System.Diagnostics.Stopwatch.StartNew();now=()=>watch.ElapsedMilliseconds;
    }
    TrainNotebook book;
    void Start(string role){
        book=new TrainNotebook(size);
        preferred=role;
        var team=new List<string>{role};
        if(role=="trainee")team.Add(random.Next(2)==0?"medic":"inspector");
        while(team.Count(Bad)<BadCount){
            var pool=Special.Where(r=>!team.Contains(r)&&!(r=="blocker"&&BadCount==1)).Append("saboteur");
            team.Add(pool.OrderBy(_=>random.Next()).First());
        }
        while(team.Count(Crew.Contains)<CrewCount){
            var pool=CrewCount==1?Solo:Crew;
            team.Add(pool.Where(r=>!team.Contains(r)&&(r!="trainee"||team.Contains("medic")||team.Contains("inspector")))
                .OrderBy(_=>random.Next()).First());
        }
        while(team.Count<size)
            team.Add(Passengers.Where(r=>!team.Contains(r)).Append("passenger").OrderBy(_=>random.Next()).First());
        roles=team.Take(1).Concat(team.Skip(1).OrderBy(_=>random.Next())).ToArray();
        ResetGuess();ResetEvents();ResetSpirit();
        alive=Enumerable.Repeat(true,size).ToArray();
        last=Enumerable.Repeat(-1,size).ToArray();ResetEvidence();nightClaims=null;
        sights=new int[size];spent=new bool[size];
        ResetHonours();dialogueMatch=standings[0].journeys+1;DealQuests();log.Clear();reports.Clear();winner=null;round=0;leader=-1;
        healed=poisoned=false;phase="briefing";
    }
    void Remove(int[] outs,bool atNight){
        foreach(int i in outs){alive[i]=false;stats[i].outRound=round;}
        foreach(var lost in new[]{"inspector","medic"}){
            if(!outs.Any(i=>roles[i]==lost))continue;
            int heir=Pick(Live.Where(i=>roles[i]=="trainee"));
            if(heir>=0){Promote(heir,lost);break;}
        }
        if(atNight&&size==5&&round==1&&!Live.Any(i=>Crew.Contains(roles[i]))){
            var heirs=Live.Where(i=>!Bad(roles[i])).ToArray();
            if(heirs.Length>=2)Promote(Pick(heirs),roles[outs.First(i=>Crew.Contains(roles[i]))],true);
        }
        if(!Live.Any(i=>Bad(roles[i])))winner="Travellers win";
        else if(!Live.Any(i=>Crew.Contains(roles[i]))||!Live.Any(i=>!Crew.Contains(roles[i])&&!Bad(roles[i])))winner="Saboteurs win";
    }
    void Promote(int seat,string role,bool backup=false){
        roles[seat]=role;spent[seat]=false;
        log.Add(Name(seat)+" took over as "+Title(role));
        if(seat==0)PrivateReport("promotion",TrainNotebook.Promotion(Title(role),backup,healed,poisoned),TrainNotebook.PromotionFacts(role,backup,healed,poisoned));
    }
    void Begin(){
        publicVotes=null;ballotText=outcome=null;
        round++;phase="moves";proposedByPlayer=false;proposed=pin=-1;runoff=false;
        ResetListening();ApplyEvent(DrawEvent());
        if(timed)SetPhase("settling",4,3);else OpenMoves();
        night=new TrainNight(roles,Live);
        rotation=Live.Where(i=>Bad(roles[i])).OrderBy(i=>(i-leader-1+size)%size).ToArray();
        leader=rotation[0];
        int proposal=-1;
        foreach(int i in Live.Where(i=>i!=0)){
            if(Bad(roles[i])){
                if(proposal<0)proposal=Suspect(i);
                night.moves[i].attack=proposal;
            }
            Bot(i,false);
        }
    }
    // Local opponents choose only from legal actions for their own role.
    IEnumerable<(string power,int target)> Options(int i,bool response){
        var others=Live.Where(j=>j!=i);
        string role=roles[i];
        if(response){
            if(currentEvent=="power-cut"&&(role=="inspector"||role=="witness"))yield break;
            if(role=="medic"&&!night.Stopped(i)){
                if(!healed&&night.attack>=0)yield return ("heal",night.attack);
                if(!poisoned)foreach(int j in others)yield return ("poison",j);
            }
            if((role=="inspector"&&night.moves[i].power!="check")||role=="conductor")foreach(int j in others)yield return (role=="inspector"?"check":"manifest",j);
            if(role=="witness"&&sights[i]<2){yield return ("watch",-1);yield return ("glimpse",-1);}
            if(role=="signalman"&&!spent[i])yield return ("signal",-1);
            yield break;
        }
        if(spent[i])yield break;
        if(role=="smuggler")yield return ("smuggle",-1);
        if(role=="careful")yield return ("lock",-1);
        if(role=="forger")foreach(int j in Live.Where(j=>Bad(roles[j])))yield return ("disguise",j);
        string op=role switch{
            "framer"=>"frame","silencer"=>"gag","blocker"=>"block","brave"=>"cover",
            "guard"=>"guard","porter"=>"post","steward"=>"pill",_=>null};
        if(op!=null)foreach(int j in others.Where(j=>j!=last[i]&&(op!="frame"||!Bad(roles[j]))))yield return (op,j);
    }
    void Commit(int i,string op,int target){
        var m=night.moves[i];m.power=op;m.target=target;
        if(op=="heal")healed=true;
        if(op=="poison")poisoned=true;
        if(op=="watch"||op=="glimpse")sights[i]++;
        if(op=="lock"||op=="cover"||op=="signal"||Special.Contains(roles[i])&&op!="pass")spent[i]=true;
    }
    void Settle(){
        FinishSearch(timed?Math.Min(now(),deadline):now());
        arriveAt=0;
        night.Settle(rotation,random);
        if(night.executor>=0)leader=night.executor;
        phase="responses";ResetPatrol();deadline=timed?stageStart+NightLimit:0;
        foreach(int i in Live.Where(i=>i!=0))Bot(i,true);
    }
    void Dawn(){
        nightClaims=new string[size];
        FinishSearch(timed?Math.Min(now(),deadline):now());
        foreach(int i in Live){
            var m=night.moves[i];
            last[i]=m.power=="pill"||m.power=="guard"||m.power=="post"?m.target:-1;
            if(m.power=="check"&&!night.Stopped(i))checks[i].Add((m.target,night.Suspicious(m.target),round));
            if(i!=0){nightClaims[i]=ReportClaim(i);continue;}
            if(night.Stopped(i)){
                PrivateReport(night.sleep==0?"sleep":"blocked",night.sleep==0?"You slept through the night.":"Your power was blocked.",night.sleep==0?Array.Empty<string>():new[]{""});
                continue;
            }
            string[] facts=m.power switch{
                "check"=>new[]{Name(m.target),night.Suspicious(m.target)?"bad":"good",""},
                "manifest"=>new[]{Name(m.target),night.Walked(m.target)?"out":"in"},
                "watch"=>new[]{night.attack<0?"":Name(night.attack)},
                "post"=>new[]{Name(m.target)}.Concat(night.Visitors(0).Select(Name)).ToArray(),
                _=>null};
            string clue=m.power switch{
                "check"=>Name(m.target)+(night.Suspicious(m.target)?" read as bad":" read as good"),
                "manifest"=>Name(m.target)+(night.Walked(m.target)?" walked":" stayed in"),
                "watch"=>"Attack target: "+Name(night.attack),
                "post"=>"Visitors to "+Name(m.target)+": "+string.Join(", ",facts.Skip(1).DefaultIfEmpty("none")),
                _=>null};
            if(m.power=="glimpse"){
                facts=Glimpse(i).Select(Name).ToArray();
                clue="One Saboteur among "+string.Join(", ",facts);
            }
            if(clue!=null){
                reports.Add("Night "+round+"    "+clue);
                book.Record(round,m.power,clue,facts);
                book.Link(reports.Count-1,true);
            }
        }
        ListenAtDawn();
        int[] outs=night.Resolve();
        if(night.saver>=0)stats[night.saver].saves++;
        RecordNight(outs);
        ledger=outs.Length==0?"Everyone is still aboard.":string.Join("\n",outs.Select(i=>Name(i)+" left the train"));
        if(night.gag>=0&& !outs.Contains(night.gag))ledger+="\n"+Name(night.gag)+" cannot speak today.";
        log.Add("Night "+round+"    Attack: "+Name(night.attack)+(planted&&night.executor==0&&night.attack==proposed?" (bomb)":"")+"\n"+string.Join("\n",Live.Where(i=>night.moves[i].power!="pass")
            .Select(i=>Name(i)+"   "+night.moves[i].power+(night.moves[i].target<0?"":"   "+Name(night.moves[i].target))+(night.Stopped(i)?" (stopped)":"")))+"\n"+ledger);
        Remove(outs,true);GiveClues();DeliverMessages();
        if(round>=3)foreach(int i in Live)Credit(i,"longhaul");
        if(timed)SetPhase("gathering",4,3);else RollCall();
    }
}
