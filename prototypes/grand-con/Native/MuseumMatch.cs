using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using static MuseumWorld;

// Local playtest. Hidden roles and bot memories never enter the public map.
partial class MuseumMatch {
    [UnityEngine.RuntimeInitializeOnLoadMethod(UnityEngine.RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void Register()=>PartyTable.Register("grand-con",avatar=>new MuseumMatch(avatar).Step);
    class Job {
        // Several recovery jobs can share a station. Never expose the job itself to the UI.
        public readonly object guideKey=new object();
        public Spot site,dest;
        public bool done;
        public long repairUntil;
        public Job(Spot s,Spot d=null){site=s;dest=d;}
    }
    class Player {
        public int id,look;
        public string name,role;
        public bool thief=>role=="thief";
        public bool alive=true,known,rescued,emergency=true;
        public long attack,think,camera,cameraReady;
        public Point pos;
        public Queue<Point> path;
        public Job bag,working,plan;
        public long finishAt,heldAt;
        public int hold=-1,suspect=-1;
        public List<Job> jobs=new();
        public void Walk(long ms){
            double left=ms*Speed/1000d;
            while(path!=null&&path.Count>0){
                var next=path.Peek();
                double d=pos.Distance(next);
                if(left<d){pos=pos.Towards(next,left/d);return;}
                left-=d;pos=path.Dequeue();
            }
        }
    }
    class Body {public Player victim;public Point at;public long time;}
    readonly string[] roster={"cat","fox","ninja","rabbit","lion","owl","dog","panda","bear","frog","koala","tiger"};
    readonly string[] names={"You","Finn","Lex","Pip","Milo","Ollie","Sam","Jo","Kai","Bo","Lee","Sky"};
    readonly MuseumWorld world=new();
    readonly List<Action> actions=new();
    readonly List<Body> bodies=new();
    readonly List<Job> recovery=new();
    readonly List<string> chat=new();
    readonly long[] pulls=new long[2];
    readonly Random random;
    // Cosmetic shuffling must not change the seeded simulation or signal roles.
    readonly Random wardrobe=new Random(Guid.NewGuid().GetHashCode());
    readonly Func<long> clock;
    Player[] players;
    Player me=>players[0];
    IEnumerable<Player> Living=>players.Where(p=>p.alive);
    int size=6,thefts,publicDone,publicTotal;
    readonly List<(Point at,Point direction,long time)> tracks=new();
    long witnessedUntil;
    Point impactAt,pingAt;
    bool targeted;
    long pingUntil;
    string witnessed,witnessAttacker,witnessVictim;
    long now,lastMeeting,deadline,attack,sabotageReady,sabotageEnd;
    string phase="briefing",verdict,notice,reason;
    MuseumTasks puzzle;
    Job current;
    bool practice,medicEnabled=true;
    public MuseumMatch(string avatar,Func<long> time=null,Random rng=null){
        PracticeSeats.Equip(roster,avatar);
        var watch=Stopwatch.StartNew();
        clock=time??(()=>watch.ElapsedMilliseconds);
        random=rng??new Random();
        now=clock();Start();
    }
    void Start(){
        manualGuide=null;cachedGuide=null;
        players=Enumerable.Range(0,size).Select(i=>new Player{id=i,name=names[i],role="staff"}).ToArray();
        var looks=Enumerable.Range(0,12).OrderBy(_=>wardrobe.Next()).ToArray();
        foreach(var p in players)p.look=looks[p.id];
        var order=players.OrderBy(_=>random.Next()).ToArray();
        int bad=MuseumBriefing.Thieves(size);
        for(int i=0;i<bad;i++)order[i].role="thief";
        if(medicEnabled)order[bad].role="medic";
        for(int i=roster.Length-1;i>1;i--){
            int j=random.Next(1,i+1);
            (roster[i],roster[j])=(roster[j],roster[i]);
        }
        foreach(var p in players){
            foreach(var site in Stations.OrderBy(_=>random.Next()).Take(4))p.jobs.Add(new Job(site));
            p.jobs.Add(new Job(Crates[p.id%6],Crates[(p.id+2)%6]));
        }
        phase="briefing";notice=reason=null;thefts=0;attack=sabotageReady=0;
        CloseChat();ghosts.Clear();history.Clear();meetingCall=null;winner=null;resultPage=0;nextMessage=0;recovery.Clear();chat.Clear();pulls[0]=pulls[1]=0;
        ClearSabotage();Spawn();publicDone=Done;publicTotal=Total;
    }
    void Spawn(){
        lastPullUpdate=now;bodies.Clear();tracks.Clear();grip=null;witnessedUntil=pingUntil=0;puzzle=null;
        foreach(var p in players){
            p.pos=Rooms[0].at.Offset(190+p.id%4*28,200+p.id/4*28);
            p.attack=Math.Max(p.attack,now+15000);
            p.path=null;p.working=null;p.camera=0;p.hold=-1;p.think=now+random.Next(500,1800);
        }
    }
    IEnumerable<Job> StaffJobs=>players.Where(p=>!p.thief).SelectMany(p=>p.jobs).Concat(recovery);
    int Done=>StaffJobs.Count(j=>j.done)+pulls.Count(t=>t>=6000);
    int Total=>StaffJobs.Count()+2;
    static string Winner(int bad,int good,int done,int total)=>bad==0?"staff":bad>=good?"thief":done>=total?"staff":null;
    bool Won(){
        int thieves=Living.Count(p=>p.thief);
        var side=Winner(thieves,Living.Count()-thieves,Done,Total);
        if(side==null)return false;
        winner=side;
        reason=side=="thief"?"The thieves took control of the museum.":thieves==0?"Every thief was caught.":"The museum is secure.";
        publicDone=Done;publicTotal=Total;
        foreach(var p in players){p.path=null;p.camera=0;p.working=null;p.hold=-1;}
        grip=null;floor=null;current=null;
        phase="finished";puzzle=null;
        return true;
    }
    bool Near(Player p,Point pt,int range=48)=>p.pos.Distance(pt)<=range&&world.Line(p.pos,pt);
    // The web rules count the destination as standing when at most 40
    // units of the actual path remain, even on the last turn around a wall.
    bool CanStart(Player p,Point station,int range=48){
        Point here=p.pos;
        if(p.path!=null){
            double left=0;
            foreach(var point in p.path){
                left+=here.Distance(point);
                if(left>40)return Near(p,station,range);
                here=point;
            }
        }
        return here.Distance(station)<=range&&world.Line(here,station);
    }
    // Require the on-screen range and the authoritative walk endpoint check.
    bool CanInteract(Point target,int range=48){
        int shown=range==58?55:range==55?55:range-1;
        return Near(me,target,shown)&&CanStart(me,target,range);
    }
    int Vision(Player p)=>!p.thief&&sabotageEnd>now&&world.closed==null?110:260;
    bool Sees(Player p,Point pt)=>Near(p,pt,Vision(p));
    bool OnCamera(Player watcher,Point pt)=>watcher.alive&&watcher.camera>now&&Room(pt)!="Hallway";
    bool Witnesses(Player watcher,Point attacker,Point victim)=>
        (Sees(watcher,attacker)&&Sees(watcher,victim))||
        (OnCamera(watcher,attacker)&&OnCamera(watcher,victim));
    void Go(Player p,Point pt){
        var route=world.Route(p.pos,pt);
        if(route==null){if(p==me)notice="Route closed";return;}
        if(p==me)grip=null;
        p.path=route;p.hold=-1;p.working=null;p.camera=0;
    }
    void Deliver(Player p){
        if(p.jobs.Contains(p.bag))p.bag.done=true;
        else recovery.Add(new Job(Stations[2]));
        p.bag=null;
    }
    void Knock(Player p,Player q){
        foreach(var observer in Living)
            if(observer!=p&&Witnesses(observer,p.pos,q.pos))observer.suspect=p.id;
        if(me.alive&&(me==q||Witnesses(me,p.pos,q.pos))){
            impactAt=q.pos;targeted=me==q;
            witnessAttacker=p.name;witnessVictim=q.name;
            witnessed=p.name+" knocked out "+q.name;
            witnessedUntil=now+5000;
        }
        var end=p.path?.Count>0?p.path.Last():q.pos;
        double length=p.pos.Distance(end);
        if(length==0)length=1;
        tracks.Add((q.pos,new Point((end.x-p.pos.x)/length,(end.y-p.pos.y)/length),now));
        if(tracks.Count>10)tracks.RemoveAt(0);
        bodies.Add(new Body{victim=q,at=q.pos,time=now});
        q.alive=false;q.bag=q.working=null;q.path=null;q.camera=0;q.hold=-1;
        if(q==me){puzzle=null;grip=null;}
        p.attack=now+30000;attack=now+10000;
        Won();
    }
    Job Repair(){
        var d=world.closed;
        var pt=d==null?Stations[3].at:d.w>d.h?
            d.at.Offset(me.pos.x<d.at.x+d.w/2?-10:d.w+10,d.h/2):
            d.at.Offset(d.w/2,me.pos.y<d.at.y+d.h/2?-10:d.h+10);
        var site=new Spot((int)pt.x,(int)pt.y,0,0,d==null?"Restore power":"Restore door",d==null?0:3);
        return new Job(site){repairUntil=sabotageEnd};
    }
    long SecondsLeft(long end)=>(end-now+999)/1000;
    void ClearSabotage(){world.closed=null;sabotageEnd=0;}
    void Sabotage(Spot door){
        if(now<sabotageReady)return;
        world.closed=door;sabotageReady=now+35000;sabotageEnd=now+(door==null?20000:12000);
        foreach(var p in players){
            p.path=null;
            if(door!=null)p.pos=world.Nearest(p.pos);
        }
    }
    void Meeting(Player caller,Body body){
        CloseChat();
        publicDone=Done;publicTotal=Total;phase="discussion";deadline=now+discussionSeconds*1000;lastMeeting=now;grip=null;puzzle=null;ClearSabotage();
        meetingCall=new MuseumReport{
            caller=caller.name,victim=body?.victim.name,room=body==null?null:Room(body.at),
            number=history.Count+1,done=publicDone,total=publicTotal
        };
        report=caller.name+(body==null?" called an emergency meeting":" reported "+body.victim.name+" in "+Room(body.at));
        chat.Clear();
        foreach(var b in bodies)b.victim.known=true;
        foreach(var p in players){
            p.camera=0;p.hold=-1;p.path=null;p.working=null;
            if(p!=me&&p.alive){
                string prefix=p.name+"    /    ";
                string line=prefix+Statement(p);
                meetingCall.Remember(line,prefix+Statement(p,1),prefix+Statement(p,2));
                chat.Add(line);
            }
        }
    }
    void Revive(Player p,Body b){
        p.rescued=true;b.victim.alive=true;b.victim.pos=b.at;b.victim.path=null;bodies.Remove(b);
    }
    void Tick(long elapsed){
        if(phase=="discussion"&&now>=deadline)Vote();
        if(phase=="voting")PollBallots();
        if(phase=="verdict"&&now>=deadline&&!Won()){Spawn();phase="live";}
        if(phase!="live")return;
        if(now>=sabotageEnd)ClearSabotage();
        foreach(var p in players)p.Walk(elapsed);
        RefreshGrip();
        UpdateStatues();
        foreach(var bot in players.Skip(1)){
            Think(bot);
            if(phase!="live")return;
        }
        Won();
    }
}
