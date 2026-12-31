using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;

partial class MuseumTasks {
    [UnityEngine.RuntimeInitializeOnLoadMethod(UnityEngine.RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void Register()=>PartyTable.Register("museum-tasks",avatar=>new MuseumTasks(avatar).Step);

    static readonly string[] Tasks={"Wires","Memory","Scan","Circuit"};
    internal static readonly string[] Colors={"Diamond","Circle","Triangle","Square","Star","Cross"};
    internal static readonly (double x,double y)[] Spots={
        (.18,.20),(.50,.14),(.82,.24),(.14,.55),(.86,.58),(.30,.86),(.70,.84)
    };
    internal (double x,double y) cursor;
    internal readonly List<(double x,double y)> hits=new();
    bool dragging;
    internal void ReleaseScanner()=>dragging=false;
    internal bool DragScanner(double x,double y,bool begin){
        if(begin)dragging=x>=0&&x<=1&&y>=0&&y<=1;
        if(!dragging||task!=2||outcome!=null)return false;
        Scan(x,y);
        return true;
    }
    internal bool RepeatFailed=>feedback!=null&&task==1;
    internal static (int column,int top,int height,bool reverse) WireMask(int left,int right){
        int span=Math.Abs(right-left);
        int column=Math.Min(span,5-span);
        return (column,480+(span<3?(5-span)*76+24:0),16+76*span,right<left);
    }
    long replay;
    internal long watchAge;
    internal int selected;
    internal int focus=-1;
    internal void Navigate(int dx,int dy){
        if(Stopped||task==2)return;
        int columns=task==3?3:2,rows=task==0?6:2;
        int index=Math.Max(0,focus);
        int x=task==0?index/6:index%columns;
        int y=task==0?index%6:index/columns;
        x=Math.Clamp(x+dx,0,columns-1);
        y=Math.Clamp(y+dy,0,rows-1);
        focus=task==0?x*6+y:y*columns+x;
    }
    internal int Activate(){
        if(Stopped||task==2||task==1&&(watchAge<4200||answers.Count==target.Length))return -1;
        Navigate(0,0);
        return focus;
    }
    internal bool Expired=>outcome=="Time expired";
    internal int Flash(long elapsed)=>elapsed>=0&&elapsed<4200&&elapsed%600<400?target[elapsed/600]:-1;
    internal void Scan(double x,double y){
        if(task!=2||outcome!=null||now()-start>ChallengeLimit||double.IsNaN(x)||double.IsNaN(y)||double.IsInfinity(x)||double.IsInfinity(y))return;
        cursor=(Math.Clamp(x,0,1),Math.Clamp(y,0,1));
        foreach(int i in target){
            double dx=cursor.x-Spots[i].x,dy=cursor.y-Spots[i].y;
            if(!answers.Contains(i)&&dx*dx+dy*dy<.12*.12){
                answers.Add(i);hits.Add(cursor);
            }
        }
    }
    static readonly string[] Elbows={"NE","ES","SW","WN"};
    internal const int ChallengeLimit=90000;
    internal static int BotDuration(int kind)=>Minimum[kind]+700;
    static readonly int[] Minimum={6000,8000,6000,4500};
    readonly List<Action> actions=new();
    internal readonly List<int> answers=new();
    readonly Func<long> now;
    readonly Random rng;
    readonly string avatar;
    long start,repairUntil;
    internal int task=-1;
    internal int[] target,right;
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
        start=replay=now();
        ReleaseScanner();selected=focus=-1;cursor=(.5,.5);hits.Clear();
        outcome=feedback=null;
        answers.Clear();
        if(task==0){target=Shuffle(6);right=Shuffle(6);answers.AddRange(Enumerable.Repeat(-1,6));}
        if(task==1)target=Enumerable.Range(0,7).Select(_=>rng.Next(4)).ToArray();
        if(task==2)target=Shuffle(7).Take(5).ToArray();
        if(task==3){
            for(int i=0;i<6;i++)answers.Add(rng.Next(4));
            if(Connected(answers))answers[0]=(answers[0]+1)%4;
        }
    }
    void Connect(int plug){
        if(selected<0)return;
        if(target[selected]!=right[plug]){feedback="Try another plug.";return;}
        answers[selected]=plug;selected=-1;feedback=answers.Contains(-1)?"Wire connected.":null;
    }
    void Repeat(int color){
        if(color==target[answers.Count]){answers.Add(color);feedback=null;}
        else{answers.Clear();feedback="Try again.";}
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
            v.activity=this;
            bool solved=task==0?answers.All(i=>i>=0):task==3?Connected(answers):n==target.Length;
            if(task==0){
                v.detail=solved?"All wires connected":"Select a left plug, then match its shape on the right.    "+answers.Count(i=>i>=0)+" / 6";
                foreach(int i in Enumerable.Range(0,6))Add("Left "+Colors[target[i]],()=>{selected=i;feedback=null;});
                foreach(int i in Enumerable.Range(0,6))Add("Right "+Colors[right[i]],()=>Connect(i));
            }else if(task==1){
                watchAge=now()-replay;
                v.detail=watchAge<4200?"Watch the flashes":"Repeat the sequence    "+n+" / 7";
                if(watchAge>=4200&&!solved)foreach(int i in Enumerable.Range(0,4))Add(Colors[i],()=>Repeat(i));
                Add("Watch again",()=>{replay=now();answers.Clear();feedback=null;});
            }else if(task==2){
                v.detail=solved?"All marks scanned": "Drag or use arrow keys to scan each mark    "+n+" / "+target.Length;
            }else{
                var cells=answers.Select((r,i)=>(i+1)+"  "+(i==2||i==5?Elbows[r]:r%2==0?"EW":"NS")).ToArray();
                v.detail=solved?"Circuit connected":"Rotate each tile to connect IN to OUT through all six tiles.";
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
