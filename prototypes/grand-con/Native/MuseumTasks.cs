using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;

partial class MuseumTasks {
    [UnityEngine.RuntimeInitializeOnLoadMethod(UnityEngine.RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void Register()=>PartyTable.Register("museum-tasks",avatar=>new MuseumTasks(avatar).Step);

    static readonly string[] Tasks={"Wires","Memory","Scan","Circuit"};
    static readonly string[] Colors={"Red","Teal","Blue","Gold","Pink","White"};
    static readonly string[] Zones={"NW","North","NE","West","East","SW","SE"};
    static readonly string[] Elbows={"NE","ES","SW","WN"};
    internal const int ChallengeLimit=90000;
    internal static int BotDuration(int kind)=>Minimum[kind]+700;
    static readonly int[] Minimum={6000,8000,6000,4500};
    readonly List<Action> actions=new();
    readonly List<int> answers=new();
    readonly Func<long> now;
    readonly Random rng;
    readonly string avatar;
    long start,repairUntil;
    int task=-1;
    int[] target,right;
    string outcome,feedback;
    public MuseumTasks(string avatar, Func<long> time=null, Random random=null){
        this.avatar=avatar??"cat";
        var watch=Stopwatch.StartNew();
        now=time??(()=>watch.ElapsedMilliseconds);
        rng=random??new Random();
    }
    int[] Shuffle(int size){
        var items=Enumerable.Range(0,size).ToArray();
        for(int i=size-1;i>0;i--){
            int j=rng.Next(i+1);
            (items[i],items[j])=(items[j],items[i]);
        }
        return items;
    }
    static bool Connected(IList<int> r)=>r.Count==6 && r[2]==2 && r[5]==3 &&
        (r[0]|r[1]|r[3]|r[4])%2==0;
    public void Begin(int kind,long repairEnd=0){
        repairUntil=repairEnd;
        task=kind;
        start=now();
        outcome=feedback=null;
        answers.Clear();
        if(task==0){target=Shuffle(6);right=Shuffle(6);}
        if(task==1)target=Enumerable.Range(0,7).Select(_=>rng.Next(4)).ToArray();
        if(task==2)target=Shuffle(7).Take(5).ToArray();
        if(task==3){
            for(int i=0;i<6;i++)answers.Add(rng.Next(4));
            if(Connected(answers))answers[0]=(answers[0]+1)%4;
        }
    }
    void Match(int index,int color){
        if(color==target[answers.Count]){answers.Add(index);feedback=null;}
        else{answers.Clear();feedback="Mismatch. Start again.";}
    }
    public bool Complete=>outcome=="Task complete";
    public bool Stopped=>task<0||outcome!=null;
    public PartyTable.View Step(int index){
        if(task>=0 && outcome==null && now()-start>ChallengeLimit)outcome="Time expired";
        else if(index>=0 && index<actions.Count)actions[index]();
        actions.Clear();
        var options=new List<string>();
        void Add(string name,Action act){options.Add(name);actions.Add(act);}
        var v=new PartyTable.View{game="grand-con",title="THE GRAND CON",actors=new[]{avatar},names=new[]{"You"}};
        if(task<0){
            v.phase="Museum practice";
            v.detail="Choose a task. You have 90 seconds per attempt.";
            foreach(int k in Enumerable.Range(0,4))Add(Tasks[k],()=>Begin(k));
        }else if(outcome!=null){
            v.phase=Tasks[task];
            v.detail=outcome;
            Add("Retry",()=>Begin(task));
            Add("Choose task",()=>task=-1);
        }else{
            long age=now()-start;
            v.poll=true;
            v.phase=Tasks[task];
            int n=answers.Count;
            bool solved=task==3?Connected(answers):n==target.Length;
            if(task==0){
                v.detail=solved?"All wires connected":"Match wire "+(n+1)+" of 6    /    "+Colors[target[n]];
                foreach(int i in Enumerable.Range(0,6))if(!answers.Contains(i))Add(Colors[right[i]],()=>Match(i,right[i]));
            }else if(task==1){
                v.detail=age<4000?"Remember    "+string.Join("   ",target.Select(i=>Colors[i])):
                    "Repeat    "+string.Join("   ",answers.Select(i=>Colors[i]));
                if(age>=4000&&!solved)foreach(int i in Enumerable.Range(0,4))Add(Colors[i],()=>Match(i,i));
            }else if(task==2){
                v.detail="Inspect the seven areas. Markings found "+n+" / 5";
                foreach(int i in Enumerable.Range(0,7))if(!answers.Contains(i))Add(Zones[i],()=>{
                    if(target.Contains(i)){answers.Add(i);feedback=Zones[i]+" marked";}
                    else feedback=Zones[i]+" clear";
                });
            }else{
                var cells=answers.Select((r,i)=>(i+1)+"  "+(i==2||i==5?Elbows[r]:r%2==0?"EW":"NS")).ToArray();
                v.detail="Rotate ports to link the west edges of 1 and 4.\n"+string.Join("     ",cells.Take(3))+"\n"+string.Join("     ",cells.Skip(3));
                foreach(int i in Enumerable.Range(0,6))Add(cells[i],()=>answers[i]=(answers[i]+1)%4);
            }
            long left=repairUntil==0?ChallengeLimit-age:repairUntil-now();
            v.detail+="\n"+((left+999)/1000)+(repairUntil==0?"s left   ":"s left to repair   ")+feedback;
            if(solved){
                if(age>=Minimum[task])Add("Finish",()=>outcome="Task complete");
                else v.detail+="    Calibrating "+((Minimum[task]-age+999)/1000)+"s";
            }
            Add("Choose task",()=>task=-1);
        }
        v.options=options.ToArray();
        return v;
    }
}
