using System;
using System.Linq;
using static MuseumWorld;

sealed class MuseumGrip {
    public int statue;
    public long next,progress;
    public float pull;
    public int helpers;
    public bool dragging {get;private set;}
    public bool Strong=>pull>=.8f&&pull<=1;
    public bool Drag(float position,bool begin){
        if(begin)dragging=position>=0&&position<=1;
        if(!dragging||float.IsNaN(position)||float.IsInfinity(position))return false;
        // Match the integer steps of the browser range control.
        pull=(float)Math.Floor(Math.Clamp(position,0,1)*100+.5)/100;
        return true;
    }
    public void Keys(bool full,bool right){
        if(dragging)return;
        pull=full||right?1:0;
    }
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
        // Preserve the original cadence across uneven polling without replaying missed holds.
        grip.next+=((now-grip.next)/550+1)*550;
        if(grip.Strong)Pull(me,grip.statue);
    }
}
