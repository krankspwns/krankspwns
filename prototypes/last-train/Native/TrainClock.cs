using System;

sealed partial class TrainJourney {
    bool timed,quick;
    int removedSeat=-1;
    bool saidFarewell;
    long NightLimit=>quick?30000:45000;
    bool NightStage=>phase=="moves"||phase=="special"||phase=="responses";
    bool RunningClock=>TimedFloor||timed&&(NightStage||phase=="boarding"||phase=="settling"||
        phase=="gathering"||phase=="morning"||phase=="tie"||phase=="result");
    void SetPhase(string name,int regular,int fast){
        phase=name;
        deadline=timed?now()+1000L*(quick?fast:regular):0;
    }
    void Board(bool fast){
        timed=true;quick=fast;physical=eventsOn=true;
        SetPhase("boarding",6,6);
    }
    void OpenMoves(){
        phase="moves";ResetPatrol();
        deadline=timed?stageStart+NightLimit:0;
    }
    void RollCall()=>SetPhase("morning",30,15);
    void AfterVote(){
        if(winner==null)Begin();else phase="end";
    }
    void VoteResult(int removed){
        removedSeat=removed;saidFarewell=false;revealAt=now()+7000;
        if(removed>=0)SetPhase("result",20,14);
        else SetPhase("result",12,8);
    }
    void ClearMenus(){
        guessing=listeningMenu=walking=false;
        social=spirit=null;editor=null;
    }
    // A clock tick invalidates the old button index. Advance only one phase at a
    // time, matching the room timer when a suspended client comes back.
    bool Expired(){
        if(RunningClock&&now()>=deadline){
            // Don't dismiss a letter, pin or ghost editor between bot turns.
            if(BotSpeaking){AdvanceSpeaker();return true;}
            ClearMenus();
            switch(phase){
                case "boarding":Begin();break;
                case "settling":OpenMoves();break;
                case "moves":case "special":Settle();break;
                case "responses":Dawn();break;
                case "gathering":RollCall();break;
                case "morning":Discussion();break;
                case "lounge":Debate(-1);break;
                case "vote":Ballot(-1,false);break;
                case "tie":OpenVote();break;
                case "result":AfterVote();break;
            }
            return true;
        }
        if(MoonWindow&&now()-stageStart>=15000){
            moonClosed=true;
            if(walking)Home();
            return true;
        }
        return false;
    }
    void ClockBanner(PartyTable.View v){
        if(!MoonWindow&&!RunningClock)return;
        v.poll=true;
        long t=now();
        string Left(long end)=>Math.Max(0,(end-t+999)/1000)+"s";
        string label=RunningClock?(BotSpeaking?"Next speaker    ":"Time left    ")+Left(deadline):"";
        if(MoonWindow)label+="    Attack    "+Left(stageStart+15000);
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
        v.notebookClock=label;
#endif
        v.detail=label+"\n"+v.detail;
    }
}
