using System;
using System.Collections.Generic;
using System.Linq;

// A Museum Hide and Seek seat in a web room. api/museum-hide.js stays
// authoritative. This phone moves its own player at once and reports it about
// ten times a second; everyone else is drawn from the room's replies, smoothed.
// A guard's replies never say where an unseen thief is, or which exhibit is one.
public sealed class HuntRoom {
    internal static readonly string[] Fallback={"cat","fox","ninja","rabbit","lion","owl","dog","panda","bear","frog","koala","tiger"};
    readonly RoomLink link;
    readonly RoomEntry entry;
    readonly List<Action> actions=new();
    readonly Func<long> clock;
    PartyTable.View last;
    HuntNet net;
    public HuntRoom(RoomLink link,string name,string avatar,Action exit,Func<long> clock=null){
        this.link=link;
        var watch=System.Diagnostics.Stopwatch.StartNew();
        this.clock=clock??(()=>watch.ElapsedMilliseconds);
        link.echo=new[]{"match"};
        entry=new RoomEntry(link,"museum-hide","Create a room and share its four-letter code, or join a friend's room.",name,avatar,exit);
    }
    Dictionary<string,object> S=>link.state;
    int Add(List<string> labels,string label,Action fn){labels.Add(label);actions.Add(fn);return actions.Count-1;}
    public HuntScene Scene=>net;
    public PartyTable.View Step(int index){
        if(index>=0&&index<actions.Count)actions[index]();
        link.Pump();
        actions.Clear();
        var labels=new List<string>();
        var view=new PartyTable.View{game="museum-hide",title="MUSEUM HIDE AND SEEK",poll=true};
        if(!entry.Build(view,(l,a)=>Add(labels,l,a),last,"Museum Hide and Seek room   /   3–12 players")){
            string phase=S.Text("phase");
            var hunt=S.Map("hunt");
            var ids=hunt?.Strings("ids")??Array.Empty<string>();
            bool seated=hunt!=null&&Array.IndexOf(ids,link.seat.pid)>=0;
            if(seated&&(phase=="playing"||phase=="finished")){
                if(net==null||net.match.players.Length!=ids.Length||net.Match!=S.Int("match"))net=new HuntNet(link,clock);
                net.Read();
            }
            if(phase=="playing"&&seated){
                view.activity=net;
                view.names=net.match.players.Select(p=>p.name).ToArray();
                view.actors=net.match.players.Select(p=>p.actor).ToArray();
                view.phase=net.Banner();
                view.detail="Room "+S.Text("code")+"   •   Rejoin code "+S.Text("recoveryCode");
                view.leavePlusOne=Add(labels,"Leave room",entry.Leave)+1;
            }else Lobby(view,labels,phase,seated);
        }
        entry.Finish(view);
        view.options=labels.ToArray();
        last=view;
        return view;
    }
    void Lobby(PartyTable.View view,List<string> labels,string phase,bool seated){
        var present=(S.List("players")??new List<object>()).Where(p=>!p.Flag("departed")).ToList();
        var seatIds=present.Select(p=>p.Text("id")).ToArray();
        string museum=S.Map("settings").Text("museum")??"museum";
        bool host=link.IsHost;
        view.names=seatIds.Select(id=>link.NameOf(id)).ToArray();
        view.actors=seatIds.Select((id,i)=>link.Look(id,i,Fallback)).ToArray();
        view.active=Array.IndexOf(seatIds,link.seat.pid);
        if(phase=="finished"&&seated&&net!=null){
            view.phase=HuntPractice.Result(net.match,net.me);
            view.detail=HuntPractice.Tally(net.match)+"\nRoom "+S.Text("code")+"   •   Rejoin code "+S.Text("recoveryCode");
        }else{
            net=null;
            view.phase="Room "+S.Text("code")+"   /   "+present.Count+" of 12 seats   /   "+HuntMuseum.Named(museum).name;
            view.detail=(host?"You are the host. Start when at least three players are seated.":"The host starts the game.")+
                (present.Count%2==1?" A bot joins to make the teams even.":"")+
                "\nShare room code "+S.Text("code")+". Your rejoin code is "+S.Text("recoveryCode")+".\n"+HuntPractice.About;
        }
        if(host){
            if(present.Count>=3)Add(labels,phase=="finished"?"Play again":"Start",()=>link.Act("start"));
            if(present.Count<12)Add(labels,"Add bot",()=>link.Act("addBot"));
            if(present.Any(p=>p.Flag("bot")))Add(labels,"Remove bot",()=>link.Act("removeBot"));
            // A room already on the test rooms can still leave them.
            if(HuntMuseum.TestMaps||museum=="plain")Add(labels,"Museum: "+HuntMuseum.Named(museum).name,()=>link.Act("settings",new Dictionary<string,object>{["museum"]=museum=="plain"?"museum":"plain"}));
        }
        view.leavePlusOne=Add(labels,"Leave room",entry.Leave)+1;
    }
}

// The room's match as this phone sees it.
sealed class HuntNet : HuntScene {
    const int ReportEvery=100;
    readonly RoomLink link;
    readonly Func<long> clock;
    readonly double[] rx,rz;
    readonly bool[] placed;
    readonly string[] ids;
    readonly Dictionary<int,(double x,double z)> drawn=new();
    public readonly int Match;
    int version=-1,half=-1,touch;
    string phase,act,grabbed;
    long lastFrame,lastReport,grabbedUntil,actUntil;
    public HuntNet(RoomLink link,Func<long> clock){
        this.link=link;this.clock=clock;online=true;
        var hunt=link.state.Map("hunt");
        ids=hunt.Strings("ids");
        Match=link.state.Int("match");
        var players=ids.Select((id,i)=>new HuntPlayer{id=id,seat=i,name=link.NameOf(id),actor=link.Look(id,i,HuntRoom.Fallback),remote=true}).ToArray();
        match=new HuntMatch(HuntMuseum.Named(hunt.Text("museum")),players);
        me=Array.IndexOf(ids,link.seat.pid);
        rx=new double[ids.Length];rz=new double[ids.Length];placed=new bool[ids.Length];
        lastFrame=clock();
    }
    public override long Now=>link.ServerNow();
    static double D(object o,string key)=>o is Dictionary<string,object> m&&m.TryGetValue(key,out var v)&&v is double d?d:0;
    static void Pair(List<object> from,int[] to){for(int i=0;i<2&&from!=null&&i<from.Count;i++)if(from[i] is double d)to[i]=(int)d;}
    public void Read(){
        var state=link.state;
        if(state==null||state.Int("version")==version)return;
        version=state.Int("version");
        var hunt=state.Map("hunt");
        if(hunt==null)return;
        long now=state.Long("now");
        var m=match;
        string nextPhase=hunt.Text("phase");
        bool reset=hunt.Int("half")!=half;
        m.phase=phase=nextPhase;m.half=half=hunt.Int("half");
        m.deadline=hunt.Long("deadline");m.began=hunt.Long("began");m.winner=hunt.Int("winner",-1);
        Pair(hunt.List("score"),m.score);Pair(hunt.List("lost"),m.lost);
        m.props.Clear();
        foreach(var o in hunt.List("props")??new List<object>())
            m.props.Add(new HuntProp{id=o.Int("id"),kind=o.Int("kind"),yaw=o.Int("yaw"),x=D(o,"x"),z=D(o,"z"),seat=o.Int("seat",-1)});
        foreach(int gone in drawn.Keys.Where(id=>!m.props.Any(o=>o.id==id)).ToArray())drawn.Remove(gone);
        foreach(var o in m.props)if(reset||!drawn.ContainsKey(o.id))drawn[o.id]=(o.x,o.z);
        var list=hunt.List("players")??new List<object>();
        for(int i=0;i<m.players.Length&&i<list.Count;i++){
            var p=m.players[i];var o=list[i];
            p.team=o.Int("team");p.thief=o.Text("role")=="thief";p.turned=o.Flag("turned");
            p.stolen=o.Int("stolen");p.catches=o.Int("catches");p.wrong=o.Int("wrong");
            bool was=p.hidden;
            p.hidden=o.Flag("hidden");
            if(p.hidden){p.prop=0;p.vx=p.vz=0;placed[i]=false;continue;}
            bool held=m.Held(p,Now);
            p.prop=o.Int("prop");p.grab=o.Int("grab");
            p.frozenUntil=Until(now,o.Long("frozen"));p.caughtUntil=Until(now,o.Long("caught"));p.litUntil=Until(now,o.Long("lit"));
            double x=D(o,"x"),z=D(o,"z");
            if(i==me){
                if(act=="hide"&&p.prop!=0||act=="drop"&&p.prop==0)act=null;
                p.propReady=Until(now,o.Long("propReady"));p.touchReady=Until(now,o.Long("touchReady"));
                double dx=x-p.x,dz=z-p.z;
                // Keep our own position unless the room has clearly moved us.
                if(reset||!placed[i]||held||dx*dx+dz*dz>9){p.x=x;p.z=z;}
            }else{p.x=x;p.z=z;p.vx=D(o,"vx");p.vz=D(o,"vz");p.fx=D(o,"fx");p.fz=D(o,"fz");p.movedAt=clock();}
            if(reset||was||!placed[i]){rx[i]=x;rz[i]=z;placed[i]=true;}
        }
        m.loot.Clear();
        foreach(var o in hunt.List("loot")??new List<object>())m.loot.Add(new HuntLoot{id=o.Int("id"),room=o.Int("room"),kind=o.Int("kind")});
        foreach(var o in hunt.List("events")??new List<object>()){
            int seq=o.Int("seq");
            if(m.events.Count>0&&seq<=m.events[m.events.Count-1].seq)continue;
            m.events.Add(new HuntEvent{seq=seq,t=o.Long("t"),kind=o.Text("kind"),a=o.Int("a",-1),b=o.Int("b",-1),x=D(o,"x"),z=D(o,"z")});
            if(m.events.Count>60)m.events.RemoveAt(0);
        }
    }
    static long Until(long now,long left)=>left>0?now+left:0;
    public override bool Shown(int seat){
        var p=match.players[seat];
        return !p.hidden&&p.prop==0&&(!p.thief||Me.thief||match.Over||match.phase=="live");
    }
    public override (double x,double z) Place(int seat)=>seat==me?(Me.x,Me.z):(rx[seat],rz[seat]);
    public override (double x,double z) PropPlace(HuntProp o)=>o.seat==me?(Me.x,Me.z):drawn.TryGetValue(o.id,out var at)?at:(o.x,o.z);
    public override void Frame(double dx,double dz,double fx,double fz){
        long wall=clock();
        double dt=Math.Min(.1,Math.Max(0,(wall-lastFrame)/1000.0));
        lastFrame=wall;
        link.Pump();
        Read();
        long t=Now;
        var m=match;var p=Me;
        double k=Math.Min(1,dt*12);
        for(int i=0;i<m.players.Length;i++){
            if(i==me||m.players[i].hidden)continue;
            var o=m.players[i];
            double age=Math.Min(.25,(wall-o.movedAt)/1000.0);
            double gx=o.x+o.vx*age,gz=o.z+o.vz*age,ex=gx-rx[i],ez=gz-rz[i];
            if(ex*ex+ez*ez>16){rx[i]=gx;rz[i]=gz;}
            else{rx[i]+=ex*k;rz[i]+=ez*k;}
        }
        foreach(var o in m.props){var at=drawn[o.id];drawn[o.id]=(at.x+(o.x-at.x)*k,at.z+(o.z-at.z)*k);}
        var (ux,uz)=HuntRules.Unit(fx,fz);
        if(ux!=0||uz!=0){p.fx=ux;p.fz=uz;}
        p.vx=p.vz=0;
        bool playing=m.phase=="live"||m.phase=="hide";
        // Us: move at once, with the same pace, walls and exhibits as the room.
        // Hold still while the room answers a press of Hide.
        if(playing&&!m.Held(p,t)&&!(act=="hide"&&wall<actUntil)){
            double l=Math.Sqrt(dx*dx+dz*dz);if(l>1){dx/=l;dz/=l;}
            double pace=m.Pace(p);p.vx=dx*pace;p.vz=dz*pace;
            int slices=Math.Max(1,(int)Math.Ceiling(dt/.05));
            for(int s=0;s<slices;s++){p.x+=p.vx*dt/slices;p.z+=p.vz*dt/slices;m.Settle(p);}
            if(!p.thief&&m.phase=="live")Bump(wall,t);
        }
        if(wall>=actUntil)act=null;
        if(wall-lastReport>=ReportEvery&&!link.busy&&playing)Report(wall);
    }
    // A guard running into a thief, as this phone sees it. The room checks it
    // against the last 300 ms of where the thief really was.
    void Bump(long wall,long t){
        for(int i=0;i<match.players.Length;i++){
            var o=match.players[i];
            if(i==me||!o.thief||!Shown(i))continue;
            var (x,z)=Place(i);
            if(HuntRules.Dist(x,z,Me.x,Me.z)<HuntRules.Catch&&match.museum.Clear(x,z,Me.x,Me.z)){grabbed=ids[i];grabbedUntil=wall+HuntRules.Rewind;return;}
        }
    }
    bool sent;
    void Report(long wall){
        var p=Me;
        var body=new Dictionary<string,object>{["x"]=Math.Round(p.x,3),["z"]=Math.Round(p.z,3),["vx"]=Math.Round(p.vx,3),["vz"]=Math.Round(p.vz,3),
            ["fx"]=Math.Round(p.fx,3),["fz"]=Math.Round(p.fz,3)};
        if(act!=null&&!sent)body["act"]=act;
        if(touch!=0)body["touch"]=touch;
        if(grabbed!=null&&wall<=grabbedUntil)body["grabbed"]=grabbed;
        if(link.Act("move",body)){lastReport=wall;touch=0;grabbed=null;sent=act!=null;}
    }
    public override bool Act(){
        long wall=clock();
        if(!Action().ready||act!=null||touch!=0)return false;
        if(Me.thief){act=Me.prop!=0?"drop":"hide";sent=false;actUntil=wall+700;}
        else{touch=Target().id;Me.touchReady=Now+HuntRules.TouchCool;}
        lastReport=0;
        return true;
    }
}
