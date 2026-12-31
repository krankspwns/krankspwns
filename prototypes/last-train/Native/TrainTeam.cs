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
    string TeamVotes(){
        if(!alive[0]||!Bad(roles[0]))return "";
        if(phase=="responses")return "\nAttack target    "+Name(night.attack);
        if(phase!="moves"&&phase!="special")return "";
        long time=now();
        return "\nTeam votes\n"+string.Join("\n",Live.Where(i=>Bad(roles[i])).Select(i=>{
            int target=night.moves[i].attack;
            string choice=!Selected(i,time)?"Pending":target<0?"Skip":Name(target);
            int at=physical&&i!=0?Location(i,time).seat:-1;
            if(at>=0)choice+="    Door "+(at+1);
            return Name(i)+"    /    "+choice;
        }));
    }
}
