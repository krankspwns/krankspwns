using System;
using System.Collections.Generic;
using System.Linq;
using static TrainNight;

sealed partial class TrainJourney {
    static readonly string[] Zones={"Wardrobe","Writing desk","Window seat","Tea cart","Sleeper berth"};
    static readonly string[] Items={"Hat box","Coat","Boots","Books","Clock","Letters","Lamp","Curtain","Seat","Tin","Teapot","Tray","Shelf","Bag","Blanket"};
    readonly Random soundRandom=new();
    readonly HashSet<int> tried=new();
    readonly int[] taps={15,25};
    int[] hidden=Array.Empty<int>();
    int zone,searching,flips,bonus,rubs;
    long readyAt,arriveAt,searchEnd;
    TrainBalance meter;
    float needle=>meter.needle;
    float speed=>meter.speed;
    float progress=>meter.progress;
    bool heads,listeningMenu;
    Func<long> now;
    void ResetListening(){
        var old=hidden;
        hidden=roles[0]=="passenger"?Enumerable.Range(0,15).Where(i=>!old.Contains(i)).OrderBy(_=>soundRandom.Next()).Take(2).ToArray():Array.Empty<int>();
        tried.Clear();zone=2;searching=-1;
        flips=bonus=rubs=0;readyAt=arriveAt=searchEnd=0;
        meter=new TrainBalance(soundRandom);heads=listeningMenu=false;
    }
    (float,float) Balance(float dt,bool lean)=>phase=="moves"&&(!timed||now()<deadline)
        ?meter.Step(dt,lean):(needle,Math.Min(1,progress/8));
    void Listening(PartyTable.View v){
        actions.Clear();labels.Clear();
        if(roles[0]=="passenger")Receiver(v);
        else{
            v.phase="Listen at the door";
            if(heads){
                v.detail="Keep the needle in green for eight seconds to narrow the clues.";
                v.balance=Balance;
            }else if(flips<2+bonus){
                v.detail=(flips==0?"Flip heads to listen for footsteps.":"Tails. Try again.")+"    Flips left: "+(2+bonus-flips);
                Add("Flip",()=>{flips++;heads=soundRandom.Next(2)==1;});
            }else if(bonus<taps.Length){
                v.detail="Tails. Rub the coin to earn another flip.";
                Add("Rub "+rubs+" / "+taps[bonus],()=>{if(++rubs==taps[bonus]){bonus++;rubs=0;}});
            }else v.detail="All four flips landed tails. Try again next night.";
        }
        if(!v.poll)Add("Back",()=>listeningMenu=false);
    }
    void FinishSearch(long time){
        if(searching>=0&&time>=searchEnd){
            tried.Add(searching);searching=-1;
            if(hidden.All(tried.Contains))readyAt=searchEnd+3200;
        }
    }
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
    // Searching by walking up to a spot. The same parts, time and limits as the list of places.
    void CabinSearch(PartyTable.View v){
        if(roles==null||walking||!alive[0]||roles[0]!="passenger"||phase!="moves"&&phase!="responses")return;
        FinishSearch(now());
        bool May(int i)=>searching<0&&readyAt==0&&!tried.Contains(i)&&CanSearch;
        v.trainMaySearch=May;
        v.trainSearch=i=>{
            FinishSearch(now());
            if(!May(i)||walking||phase!="moves"&&phase!="responses")return false;
            zone=i/3;arriveAt=0;searching=i;searchEnd=now()+2000;return true;
        };
        v.trainFound=i=>{
            FinishSearch(now());
            return !hidden.Contains(i)||!tried.Contains(i)?null:hidden.All(tried.Contains)?"Receiver ready. You will hear who passes tonight.":"A receiver part. One more to find.";
        };
    }
#endif
    bool CanSearch=>!timed||phase=="moves"||deadline-now()>=2000;
    void Receiver(PartyTable.View v){
        long time=now();FinishSearch(time);
        v.phase="Receiver    /    "+Zones[zone];
        if(readyAt>0){
            v.poll=time<readyAt;
            v.detail=v.poll?"Receiver assembled. Moving to the door…":"Listening. Your private morning report will show anonymous passes.";
        }else if(searching>=0||arriveAt>time){
            v.poll=true;
            v.detail=searching>=0?"Searching "+Items[searching]+"…":"Walking to "+Zones[zone]+"…";
        }else{
            v.detail="Find two receiver parts. Searched "+tried.Count+" of 15. Parts: "+hidden.Count(tried.Contains)+" of 2.";
            if(zone>0)Add("Left",()=>{zone--;arriveAt=now()+550;});
            if(zone<4)Add("Right",()=>{zone++;arriveAt=now()+550;});
            if(!CanSearch){v.detail+=" Too late to search.";return;}
            foreach(int i in Enumerable.Range(3*zone,3).Where(i=>!tried.Contains(i)))
                Add(Items[i],()=>{if(CanSearch){searching=i;searchEnd=now()+2000;}});
        }
    }
    // Local bots use the planned shortest walk. A real room reports physical passes.
    void ListenAtDawn(){
        bool receiver=readyAt>0&&(timed?Math.Min(now(),deadline):now())>=readyAt;
        if(!receiver&&!heads)return;
        var heard=new List<string>();
        var zh=new List<string>();
        var tw=new List<string>();
        void Save(string kind,int start,int count){
            string Lines(List<string> lines,string empty)=>count==0?empty:string.Join("\n",lines.Skip(start).Take(count));
            book.Record(new TrainNotebook.Report(round,kind,Lines(heard,"No sounds"),Lines(zh,"没有声音"),Lines(tw,"沒有聲音")));
        }
        var anonymous=new List<int>();
        foreach(var walk in night.walks){
            if(walk.by==0||walk.to==0||walk.by==walk.to)continue;
            int forward=(walk.to-walk.by+size)%size;
            int dir=forward*2==size?(soundRandom.Next(2)==0?-1:1):forward*2<size?1:-1;
            int distance=Math.Min(forward,size-forward);
            int past=dir>0?size-walk.by:walk.by;
            if(past>=distance)continue;
            string side=dir>0?"left":"right";
            string direction=dir>0?"左方":"右方";
            if(receiver){
                if(!anonymous.Contains(walk.by))anonymous.Add(walk.by);
                char label=(char)('A'+anonymous.IndexOf(walk.by));
                heard.Add("Walker "+label+" from "+side);
                zh.Add("行人 "+label+" 来自"+direction);
                tw.Add("行人 "+label+" 來自"+direction);
            }else{
                int reach=(size-1)/2;
                var origins=Enumerable.Range(1,reach).Select(k=>(size-dir*k)%size).Where(i=>alive[i]).Take(progress>=8?2:reach);
                string names=string.Join(", ",origins.Select(Name));
                heard.Add("Steps from "+side+"    Possible origins: "+names);
                zh.Add("脚步声来自"+direction+"    可能的出发点 "+names);
                tw.Add("腳步聲來自"+direction+"    可能的出發點 "+names);
            }
        }
        int first=book.Reports.Count;
        int steps=heard.Count;
        if(heads)foreach(int j in new[]{1,size-1}){
            if(night.moves[j].power=="lock"&&!night.Stopped(j)){
                string doors=progress>=8?Name(j):Name(1)+" 或 "+Name(size-1);
                zh.Add("锁门声来自 "+doors);
                tw.Add("鎖門聲來自 "+doors);
                heard.Add(progress>=8?"Door locked: "+Name(j):"Door locked beside you: "+Name(1)+" or "+Name(size-1));
            }
        }
        if(steps>0||heard.Count==0)
            Save("footsteps",0,steps);
        if(heard.Count>steps)Save("lock",steps,heard.Count-steps);
        book.Link(reports.Count,true,first);
        reports.Add("Night "+round+"    "+(heard.Count==0?"No sounds":string.Join("\n",heard)));
    }
}
