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
        question.Seal();
        phase="voting";pendingVote=null;warning=null;SetClock(30);
        Array.Clear(voted,0,voted.Length);votes=new bool[seats.Length];ScheduleBots();
    }
    int opinion;
    static readonly string[] choices={"approve","reject","unsure"};
    static readonly string[] opinions={"REAL","FAKE","Not sure"};
    int EditSeconds=>Timed&&claims[0]!=null?(int)Math.Max(0,(editAfter-now()+999)/1000):0;
    void Claim(){
        if(PartyText.Limit(draft,180,out _)!=draft){warning="Keep your claim within 180 characters.";return;}
        string message=Clean(draft);
        if(message==""){warning="Write a short claim first.";return;}
        if(EditSeconds>0)return;
        Publish(0,message,choices[opinion]);
        draft="";opinion=2;
        if(Timed)editAfter=now()+2000;
    }
    void Discussion(PartyTable.View v,GalleryExhibit art,Action<string,Action> add){
        v.countCodePoints=true;v.draft=draft;
        art.opinion=opinion;art.notice=warning;
        art.extended=extended;art.posted=claims[0]!=null;
        art.editSeconds=EditSeconds;
        for(int j=0;j<opinions.Length;j++){
            int pick=j;
            add(opinions[j],()=>opinion=pick);
        }
        add(claims[0]==null?"Share claim":"Update claim",Claim);
        add("Start vote",OpenVote);
        if(Timed&&!extended)add("Add 30 seconds",()=>{extended=true;deadline+=30000;});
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
        int seconds=(int)Math.Max(0,(deadline-now()+999)/1000);
        // Case files reuse archived exhibits. Keep live countdowns off those records.
        if(phase!="history"&&v.activity is GalleryExhibit art)art.secondsLeft=seconds;
        v.title="GALLERY    /    "+LivePhase.ToUpperInvariant()+"    "+seconds+"s";
    }
}
