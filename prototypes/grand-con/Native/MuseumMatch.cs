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
        public Spot site,dest;
        public bool done;
        public Job(Spot s,Spot d=null){site=s;dest=d;}
    }
    class Player {
        public int id;
        public string name,role;
        public bool thief=>role=="thief";
        public bool alive=true,known,rescued,emergency=true;
        public long attack,think,camera,cameraReady;
        public Point pos;
        public Queue<Point> path;
        public Job bag,working;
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
    readonly Func<long> clock;
    Player[] players;
    Player me=>players[0];
    IEnumerable<Player> Living=>players.Where(p=>p.alive);
    int size=6,thefts,publicDone,publicTotal;
    readonly List<(Point at,Point direction,long time)> tracks=new();
    long witnessedUntil;
    string witnessed;
    long now,lastMeeting,deadline,attack,sabotageReady,sabotageEnd;
    string phase="briefing",verdict,notice,reason;
    MuseumTasks puzzle;
    Job current;
    bool practice,medicEnabled=true;
    public MuseumMatch(string avatar,Func<long> time=null,Random rng=null){
        if(!string.IsNullOrEmpty(avatar)){
            int duplicate=Array.IndexOf(roster,avatar);
            if(duplicate>0)roster[duplicate]=roster[0];
            roster[0]=avatar;
        }
        var watch=Stopwatch.StartNew();
        clock=time??(()=>watch.ElapsedMilliseconds);
        random=rng??new Random();
        now=clock();Start();
    }
    void Start(){
        players=Enumerable.Range(0,size).Select(i=>new Player{id=i,name=names[i],role="staff"}).ToArray();
        var order=players.OrderBy(_=>random.Next()).ToArray();
        int bad=size<=6?1:2;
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
        CloseChat();ghosts.Clear();history.Clear();nextMessage=0;recovery.Clear();chat.Clear();pulls[0]=pulls[1]=0;
        ClearSabotage();Spawn();publicDone=Done;publicTotal=Total;
    }
    void Spawn(){
        bodies.Clear();tracks.Clear();witnessedUntil=0;puzzle=null;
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
        reason=side=="thief"?"Thieves took control":thieves==0?"Staff caught every thief":"Staff secured the museum";
        phase="finished";puzzle=null;
        return true;
    }
    bool Near(Player p,Point pt,int range=48)=>p.pos.Distance(pt)<=range&&world.Line(p.pos,pt);
    bool Sees(Player p,Point pt)=>Near(p,pt,!p.thief&&sabotageEnd>now&&world.closed==null?110:260)
        ||(p.camera>now&&Room(pt)!="Hallway");
    void Go(Player p,Point pt){
        var route=world.Route(p.pos,pt);
        if(route==null){if(p==me)notice="Route closed";return;}
        p.path=route;p.hold=-1;p.working=null;p.camera=0;
    }
    void Deliver(Player p){
        if(p.jobs.Contains(p.bag))p.bag.done=true;
        else recovery.Add(new Job(Stations[2]));
        p.bag=null;
    }
    void Knock(Player p,Player q){
        foreach(var observer in Living)
            if(Sees(observer,p.pos)&&Sees(observer,q.pos))observer.suspect=p.id;
        if(me.alive&&(me==q||me.suspect==p.id&&Sees(me,p.pos)&&Sees(me,q.pos))){
            witnessed=p.name+" knocked out "+q.name;
            witnessedUntil=now+5000;
        }
        var end=p.path?.Count>0?p.path.Last():q.pos;
        double length=Math.Max(1,p.pos.Distance(end));
        tracks.Add((q.pos,new Point((end.x-p.pos.x)/length,(end.y-p.pos.y)/length),now));
        if(tracks.Count>10)tracks.RemoveAt(0);
        bodies.Add(new Body{victim=q,at=q.pos,time=now});
        q.alive=false;q.bag=q.working=null;q.path=null;q.camera=0;q.hold=-1;
        if(q==me)puzzle=null;
        p.attack=now+30000;attack=now+10000;
        Won();
    }
    void ClearSabotage(){world.closed=null;sabotageEnd=0;}
    void Sabotage(Spot door){
        world.closed=door;sabotageReady=now+35000;sabotageEnd=now+(door==null?20000:12000);
        foreach(var p in players){
            p.path=null;
            if(door!=null)p.pos=world.Nearest(p.pos);
        }
    }
    void Meeting(Player caller,Body body){
        publicDone=Done;publicTotal=Total;phase="discussion";deadline=now+discussionSeconds*1000;lastMeeting=now;puzzle=null;ClearSabotage();
        chat.Clear();chat.Add(caller.name+(body==null?" called an emergency meeting":" reported "+body.victim.name+" in "+Room(body.at)));
        foreach(var b in bodies)b.victim.known=true;
        foreach(var p in players){
            p.camera=0;p.hold=-1;p.path=null;p.working=null;
            if(p!=me&&p.alive&&p.suspect>=0&&players[p.suspect].alive&&!p.thief)
                chat.Add(p.name+" saw "+names[p.suspect]+" attack.");
        }
    }
    void Vote(){phase="voting";deadline=now+25000;if(!me.alive)Resolve(-1);}
    static int Tally(IEnumerable<int> votes){
        var groups=votes.GroupBy(v=>v).OrderByDescending(g=>g.Count()).ToArray();
        return groups.Length==0||groups.Length>1&&groups[0].Count()==groups[1].Count()?-1:groups[0].Key;
    }
    void Resolve(int pick){
        var votes=new List<int>();var lines=new List<string>();
        var witnesses=Living.Where(p=>p!=me&&!p.thief&&p.suspect>=0&&players[p.suspect].alive).ToArray();
        foreach(var p in Living){
            int target=pick;
            if(p!=me){
                var choices=Living.Where(q=>q!=p&&!(p.thief&&q.thief)).ToArray();
                target=!p.thief&&witnesses.Length>0?witnesses[0].suspect:
                    random.Next(3)==0||choices.Length==0?-1:choices[random.Next(choices.Length)].id;
            }
            votes.Add(target);
            lines.Add(p.name+" voted "+(target<0?"Skip":names[target]));
        }
        int outId=Tally(votes);
        verdict="No removal";
        if(outId>=0){
            var q=players[outId];q.known=true;q.alive=false;q.bag=null;
            verdict=q.name+" removed    /    "+(q.thief?"Thief":"Staff");
        }
        history.Add("Meeting "+(history.Count+1)+"    /    "+publicDone+" of "+publicTotal+" jobs\n"+
            string.Join("\n",chat)+"\n"+string.Join("\n",lines)+"\n"+verdict);
        chat.Clear();chat.AddRange(lines);phase="verdict";deadline=now+8000;
    }
    void Think(Player p){
        if(!p.alive&&p.thief)return;
        if(p.alive){
            var body=bodies.FirstOrDefault(b=>Near(p,b.at,58));
            if(body!=null&&!p.thief){
                if(p.role=="medic"&&!p.rescued&&now-body.time<=20000&&Near(p,body.at))Revive(p,body);
                else Meeting(p,body);
                return;
            }
            if(p.thief&&p.bag==null&&now>=Math.Max(p.attack,attack)){
                var q=Living.FirstOrDefault(a=>!a.thief&&Near(p,a.pos,40));
                if(q!=null){Knock(p,q);return;}
            }
        }
        if(p.path?.Count>0||p.think>now)return;
        p.think=now+1000;
        if(p.thief){
            if(now>=sabotageReady&&random.Next(4)==0)Sabotage(null);
            var targets=Living.Where(q=>!q.thief).ToArray();
            if(targets.Length>0)Go(p,targets[random.Next(targets.Length)].pos);
            return;
        }
        if(p.working!=null){p.working.done=true;p.working=null;return;}
        if(p.bag!=null){
            if(Near(p,p.bag.dest.at))Deliver(p);else Go(p,p.bag.dest.at);
            return;
        }
        var job=p.jobs.Concat(recovery).FirstOrDefault(j=>!j.done);
        if(job!=null){
            if(!Near(p,job.site.at))Go(p,job.site.at);
            else if(job.dest!=null)p.bag=job;
            else{p.working=job;p.think=now+random.Next(8000,13001);}
            return;
        }
        int i=Array.FindIndex(pulls,t=>t<6000);
        if(i>=0){
            if(Near(p,Statues[i].at))p.hold=i;else Go(p,Statues[i].at);
        }else Go(p,Rooms[random.Next(6)].at.Offset(120,110));
    }
    void Revive(Player p,Body b){
        p.rescued=true;b.victim.alive=true;b.victim.pos=b.at;b.victim.path=null;bodies.Remove(b);
    }
    void Tick(long elapsed){
        if(phase=="discussion"&&now>=deadline)Vote();
        if(phase=="voting"&&now>=deadline)Resolve(-1);
        if(phase=="verdict"&&now>=deadline&&!Won()){Spawn();phase="live";}
        if(phase!="live")return;
        if(now>=sabotageEnd)ClearSabotage();
        foreach(var p in players)p.Walk(elapsed);
        for(int i=0;i<2;i++){
            if(pulls[i]>=6000)continue;
            int n=players.Count(p=>p.hold==i&&Near(p,Statues[i].at));
            if(n>=2)pulls[i]+=Math.Min(elapsed,1000);
            if(n==0)pulls[i]=0;
        }
        foreach(var bot in players.Skip(1)){
            Think(bot);
            if(phase!="live")return;
        }
        Won();
    }
}
