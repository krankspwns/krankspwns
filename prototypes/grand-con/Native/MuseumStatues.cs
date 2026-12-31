using System;
using System.Linq;
using static MuseumWorld;

sealed class MuseumGrip {
    public int statue;
    public long next,progress;
    public float pull;
    public int helpers;
    public bool dragging;
    public void Release(){pull=0;dragging=false;}
}

partial class MuseumMatch {
    MuseumGrip grip;
    const int PullGoal=6000;
    int Helpers(int i)=>players.Count(p=>p.hold==i&&(p.alive||!p.thief)
        &&now-p.heldAt<1500&&p.pos.Distance(Statues[i].at)<48);
    long lastPullUpdate;
    void UpdateStatues(){
        long elapsed=now-lastPullUpdate;
        if(elapsed>0)lastPullUpdate=now;
        for(int i=0;i<Statues.Length;i++){
            if(pulls[i]>=PullGoal)continue;
            int helpers=Helpers(i);
            if(helpers==0)pulls[i]=0;
            else if(helpers>=2)pulls[i]=Math.Min(PullGoal,pulls[i]+Math.Clamp(elapsed,0L,1000L));
            if(pulls[i]==PullGoal){
                foreach(var p in players)if(p.hold==i)p.hold=-1;
                if(grip?.statue==i){grip=null;notice="Statue in place";}
            }
        }
    }
    void Pull(Player p,int i){
        if(pulls[i]>=PullGoal||!p.alive&&p.thief||!Near(p,Statues[i].at))return;
        p.path=null;p.working=null;p.hold=i;p.heldAt=now;
        UpdateStatues();
    }
    void RefreshGrip(){
        if(grip==null)return;
        if(!Near(me,Statues[grip.statue].at)||!me.alive&&me.thief){grip=null;return;}
        if(now<grip.next)return;
        grip.next=now+550;
        if(grip.pull>=.8f)Pull(me,grip.statue);
    }
}
