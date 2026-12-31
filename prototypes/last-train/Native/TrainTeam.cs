using System.Linq;
using static TrainNight;

sealed partial class TrainJourney {
    // A missing vote and an explicit team skip have different meanings.
    bool proposedByPlayer;
    long PatrolStart(int seat)=>stageStart+350L*seat;
    const int PatrolStep=700;
    bool Selected(int seat,long time){
        if(seat==0)return proposedByPlayer;
        int target=night.moves[seat].attack;
        if(!physical||target<0)return true;
        return time>=PatrolStart(seat)+System.Math.Abs(Offset(seat,target))*PatrolStep;
    }
    void Propose(int target){
        if(!alive[0]||!Bad(roles[0])||phase!="moves"||moonClosed)return;
        proposedByPlayer=true;
        proposed=night.moves[0].attack=target;
        long time=now();
        foreach(int seat in rotation){
            if(seat==0)continue;
            var plan=night.moves[seat];
            // Walking bots remember their destination but can still skip. A submitted
            // corridor choice (including Skip) cannot be rewritten remotely.
            if(physical&&(Selected(seat,time)||(target>=0&&time>=PatrolStart(seat))))continue;
            plan.attack=target==seat?-1:target;
        }
        phase="special";
    }
    string TeamVotes(int lang,long time){
        string T(string en,string zh,string tw)=>lang==1?zh:lang==2?tw:en;
        if(!alive[0]||!Bad(roles[0]))return "";
        if(phase=="responses")return "\n"+T("Attack target","袭击目标","襲擊目標")+"    "+
            (night.attack<0?T("Nobody","无人","無人"):Name(night.attack));
        if(phase!="moves"&&phase!="special")return "";
        return "\n"+T("Team votes","队伍投票","隊伍投票")+"\n"+string.Join("\n",Live.Where(i=>Bad(roles[i])).Select(i=>{
            int target=night.moves[i].attack;
            string choice=!Selected(i,time)?T("Pending","待决定","待決定"):target<0?T("Skip","跳过","跳過"):Name(target);
            int at=physical&&i!=0?Location(i,time).seat:-1;
            if(at>=0)choice+="    "+T("Door ","房门 ","房門 ")+(at+1);
            return (i==0&&lang!=0?"你":Name(i))+"    /    "+choice;
        }));
    }
}
