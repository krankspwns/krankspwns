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
    float needle,speed,progress;
    bool heads,listeningMenu;
    Func<long> now;
    void ResetListening(){
        var old=hidden;
        hidden=roles[0]=="passenger"?Enumerable.Range(0,15).Where(i=>!old.Contains(i)).OrderBy(_=>soundRandom.Next()).Take(2).ToArray():Array.Empty<int>();
        tried.Clear();zone=2;searching=-1;
        flips=bonus=rubs=0;readyAt=arriveAt=searchEnd=0;
        needle=.2f;speed=progress=0;heads=listeningMenu=false;
    }
    (float,float) Balance(float dt,bool lean){
        if(progress<8&&phase=="moves"&&(!timed||now()<deadline)){
            dt=Math.Min(.05f,Math.Max(0,dt));
            speed+=((lean?-1.1f:.9f)+((float)soundRandom.NextDouble()-.5f)*2.4f)*dt;
            speed*=.96f;
            needle=Math.Min(1,Math.Max(0,needle+speed*dt*1.6f));
            if(needle<=0||needle>=1)speed*=-.3f;
            progress=Math.Max(0,progress+(needle>=.38f&&needle<=.62f?dt:-dt*.35f));
        }
        return (needle,Math.Min(1,progress/8));
    }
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
        var anonymous=new List<int>();
        foreach(var walk in night.walks){
            if(walk.by==0||walk.to==0||walk.by==walk.to)continue;
            int forward=(walk.to-walk.by+size)%size;
            int dir=forward*2==size?(soundRandom.Next(2)==0?-1:1):forward*2<size?1:-1;
            int distance=Math.Min(forward,size-forward);
            int past=dir>0?size-walk.by:walk.by;
            if(past>=distance)continue;
            string side=dir>0?"left":"right";
            if(receiver){
                if(!anonymous.Contains(walk.by))anonymous.Add(walk.by);
                heard.Add("Walker "+(char)('A'+anonymous.IndexOf(walk.by))+" from "+side);
            }else{
                int reach=(size-1)/2;
                var origins=Enumerable.Range(1,reach).Select(k=>(size-dir*k)%size).Where(i=>alive[i]).Take(progress>=8?2:reach);
                heard.Add("Steps from "+side+"    Possible origins: "+string.Join(", ",origins.Select(Name)));
            }
        }
        if(heads)foreach(int j in new[]{1,size-1}){
            if(night.moves[j].power=="lock"&&!night.Stopped(j))
                heard.Add(progress>=8?"Door locked: "+Name(j):"Door locked beside you: "+Name(1)+" or "+Name(size-1));
        }
        reports.Add("Night "+round+"    "+(heard.Count==0?"No sounds":string.Join("\n",heard)));
    }
}
