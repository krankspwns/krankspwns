using System;
using System.Linq;
using static CrownRules;

sealed partial class CrownMatch {
    static readonly int[] timers={0,30,45,60,90,120},windows={7,10,15,20,25,30};
    readonly Func<long> now;
    readonly long[] botReady=new long[12];
    readonly int[] wins=new int[12];
    int pace,window=2,late;
    long arrangeEnd,callStart,callEnd,fullEnd;
    bool guessing,editing;
    Result verdict;
    string[][] shownHands;
    string Left(long end)=>Math.Max(0,(end-now()+999)/1000)+"s";
    void StartClock(){
        long t=now();
        foreach(int i in seats)if(i>0)botReady[i]=t+rng.Next(6000,14000);
        arrangeEnd=pace==0?0:t+timers[pace]*1000;
        Array.Clear(losses,0,4);Array.Clear(penalties,0,4);
        guessing=editing=false;verdict=null;shownHands=null;late=-1;
        for(int i=0;i<4;i++)calls[0,i]=-1;
    }
    void Lock(long t){
        row=0;selected=-1;guessing=true;
        // Remaining bots finish immediately after the human presses Ready.
        late=seats.LastOrDefault(i=>i>0&&botReady[i]>t);
        score[late]++;
        callStart=t;callEnd=fullEnd=t+1000*windows[window];
    }
    void OpenRow(){
        guessing=false;
        shownHands=seats.Select(i=>Slice(cards[i],row)).ToArray();
        verdict=Evaluate(row,shownHands);
        verdict.penalty=(int)Math.Ceiling(verdict.penalty*factors[mult]);
        losses[row]=verdict.losers;penalties[row]=verdict.penalty;
        foreach(int i in seats){
            if(verdict.losers.Contains(i)){score[i]+=verdict.penalty;lost[i]++;}
            if(verdict.losers.Length>0&&calls[i,row]>=0)attempts[i]++;
            if(verdict.losers.Contains(calls[i,row]))hits[i]++;
        }
        if(row==3)Tally();
    }
    bool Expire(){
        if(setup)return false;
        long t=now();
        if(row<0&&arrangeEnd>0&&t>=arrangeEnd){Lock(t);return true;}
        if(guessing&&t>=callEnd){OpenRow();return true;}
        return false;
    }
    void Choose(int action){
        if(setup){
            switch(action){
                case 0:count=Math.Max(2,count-1);break;
                case 1:count=Math.Min(12,count+1);break;
                case 2:jokers=!jokers;break;
                case 3:mult=(mult+1)%factors.Length;break;
                case 4:setup=false;ResetSession();Deal();break;
                case 5:pace=(pace+1)%timers.Length;break;
                case 6:window=(window+1)%windows.Length;break;
            }
        }else if(row==4){
            if(action==1)setup=true;
            else if(action==0)Deal();
        }else if(row<0){
            if(action==9)setup=true;
            else if(action==7)Lock(now());
            else if(action==8){cards[0]=Arrange(cards[0],rng);selected=-1;}
            else if(action<7){
                if(selected<0)selected=action;
                else{
                    var hand=cards[0];
                    (hand[action],hand[selected])=(hand[selected],hand[action]);selected=-1;
                }
            }
        }else if(guessing){
            if(picks==4){
                if(action==0)OpenRow();
                else if(action>=1&&action<=4){picks=action-1;editing=true;callEnd=fullEnd;calls[0,picks]=-1;}
            }else if(action<count){
                calls[0,picks++]=action==count-1?-1:action+1;
                if(editing){editing=false;picks=4;}
                if(picks==4)callEnd=Math.Min(fullEnd,Math.Max(callStart+1200,now()+700));
            }
        }else if(action==0&&++row<4)OpenRow();
    }
    string PickName(int i)=>calls[0,i]<0?"Skip":names[calls[0,i]];
    void Calls(PartyTable.View v){
        v.poll=true;
        v.activity=new CrownCalls{rows=titles,predictions=Enumerable.Range(0,4)
            .Select(i=>i==picks?"Choose":editing||i<picks?PickName(i):"—").ToArray(),current=picks};
        v.phase=picks<4?"Call the loser   /   "+titles[picks]:"Calls complete";
        v.title+="    /    "+Left(callEnd);
        v.detail="Last ready    "+names[late]+"  +1 penalty\n"+
            string.Join("\n",Enumerable.Range(0,4).Select(i=>titles[i]+"     "+(i==picks?"Choose":editing||i<picks?PickName(i):"—")));
        if(picks<4)v.options=v.names.Skip(1).Append("Skip call").ToArray();
        else v.options=new[]{"Reveal now"}.Concat(titles.Select(s=>"Edit "+s)).ToArray();
    }
}
