using System;
using System.Linq;
using System.Collections.Generic;

public sealed partial class GalleryMatch {
    readonly List<GalleryExhibit> archive=new();
    readonly Func<long> now;
    static readonly int[] durations={0,60,90,120};
    static readonly string[] artIds={"harbor","encore","crown","clock","mask","medal","comic","ball"};
    int pace=-1;
    long deadline,editAfter;
    bool extended,missed;
    string warning;
    bool Timed=>pace>=0;
    int DiscussionSeconds=>durations[pace]==0?Math.Max(60,seats.Length*10):durations[pace];
    int Tile=>Array.IndexOf(artIds,Current.id);
    string PaceLabel=>!Timed?"Guided pace":pace==0?"Timed auto":"Timed "+durations[pace]+"s";
    string LivePhase=>phase=="history"?returnPhase:phase;
    void SetClock(int seconds){deadline=Timed?now()+seconds*1000L:0;}
    void OpenVote(){
        phase="voting";pendingVote=null;warning=null;SetClock(30);
        Array.Clear(voted,0,voted.Length);votes=new bool[seats.Length];ScheduleBots();
    }
    void Claim(string choice){
        if(Timed&&draft==""){warning="Write a short claim before choosing a stance.";return;}
        if(Timed&&now()<editAfter){warning="Wait two seconds between claims.";return;}
        string stance=choice=="REAL."?"approve":choice=="FAKE."?"reject":"unsure";
        Publish(0,draft==""?choice:draft,stance);
        if(Timed)editAfter=now()+2000;
        else OpenVote();
    }
    bool Expired(){
        if(!Timed||deadline==0||now()<deadline)return false;
        phase=LivePhase;warning=null;
        switch(phase){
            case "forging":
                Deliver(changed>=0?changed:Pick(seats.Where(i=>Altered(i)!="").ToArray()));
                break;
            case "discussion":OpenVote();break;
            case "voting":missed=!voted[0];Settle();break;
        }
        return true;
    }
    void ShowClock(PartyTable.View v){
        if(!Timed||deadline==0)return;
        v.poll=true;
        v.title="GALLERY    /    "+LivePhase.ToUpperInvariant()+"    "+Math.Max(0,(deadline-now()+999)/1000)+"s";
        if(warning!=null&&phase=="discussion")v.detail=warning+"\n"+v.detail;
    }
}
