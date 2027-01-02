using System;
using System.Collections.Generic;
using System.Linq;

// A Joker Bomb seat in a web room. api/joker-bomb.js stays authoritative.
// This phone moves its own runner at once and reports it about ten times a
// second; everyone else is drawn from the room's replies, smoothed.
public sealed class BombRoom {
    static readonly string[] Fallback={"cat","fox","rabbit","owl","bear","panda","frog","dog","lion","koala"};
    readonly RoomLink link;
    readonly RoomEntry entry;
    readonly List<Action> actions=new();
    readonly Func<long> clock;
    PartyTable.View last;
    BombNet net;
    // Leaves the game altogether. The result makes way for the lobby when someone asks for it.
    readonly Action quit;
    bool lobby;
    // A press made while the room was still answering the last one. It is sent next.
    Action next;
    void Ask(string action,Dictionary<string,object> extra=null){next=link.Act(action,extra)?null:()=>link.Act(action,extra);}
    public BombRoom(RoomLink link,string name,string avatar,Action exit,Func<long> clock=null,Action quit=null){
        this.link=link;this.quit=quit;
        var watch=System.Diagnostics.Stopwatch.StartNew();
        this.clock=clock??(()=>watch.ElapsedMilliseconds);
        link.echo=new[]{"match"};
        entry=new RoomEntry(link,"joker-bomb","Create a room and share its four-letter code, or join a friend's room.",name,avatar,exit);
    }
    Dictionary<string,object> S=>link.state;
    int Add(List<string> labels,string label,Action fn){labels.Add(label);actions.Add(fn);return actions.Count-1;}
    public BombScene Scene=>net;
    public PartyTable.View Step(int index){
        if(index>=0&&index<actions.Count)actions[index]();
        link.Pump();
        if(link.seat==null)next=null;
        else if(next!=null&&!link.busy){var send=next;next=null;send();}
        actions.Clear();
        var labels=new List<string>();
        var view=new PartyTable.View{game="joker-bomb",title="JOKER BOMB",poll=true};
        if(!entry.Build(view,(l,a)=>Add(labels,l,a),last,"Joker Bomb room   /   3–10 players")){
            string phase=S.Text("phase");
            var bomb=S.Map("bomb");
            var ids=bomb?.Strings("ids")??Array.Empty<string>();
            if(phase=="playing"&&bomb!=null&&Array.IndexOf(ids,link.seat.pid)>=0){
                lobby=false;
                if(net==null||net.match.players.Length!=ids.Length||net.Match!=S.Int("match"))net=new BombNet(link,clock);
                net.Read();
                view.activity=net;
                view.names=net.match.players.Select(p=>p.name).ToArray();
                view.actors=net.match.players.Select(p=>p.actor).ToArray();
                view.phase=net.Banner();
                view.detail="Room "+S.Text("code")+"   •   Rejoin code "+S.Text("recoveryCode");
                view.leavePlusOne=Add(labels,"Leave room",entry.Leave)+1;
            }else Lobby(view,labels,phase,bomb,ids);
        }else{
            if(link.seat==null)view.leavePlusOne=0;
            view.setup=new BombSetup{home=true,rooms=true,busy=link.busy||link.seat!=null,name=entry.name,error=link.error};
            if(quit!=null&&link.seat==null&&!link.busy&&view.editor==null)Add(labels,"Card game",quit);
        }
        entry.Finish(view);
        view.options=labels.ToArray();
        last=view;
        return view;
    }
    void Lobby(PartyTable.View view,List<string> labels,string phase,Dictionary<string,object> bomb,string[] ids){
        net=null;
        var present=(S.List("players")??new List<object>()).Where(p=>!p.Flag("departed")).ToList();
        var seatIds=present.Select(p=>p.Text("id")).ToArray();
        bool host=link.IsHost;
        view.names=seatIds.Select(id=>link.NameOf(id)).ToArray();
        view.actors=seatIds.Select((id,i)=>link.Look(id,i,Fallback)).ToArray();
        view.active=Array.IndexOf(seatIds,link.seat.pid);
        bool over=phase=="finished"&&bomb!=null&&!lobby;
        int rounds=S.Map("settings").Int("rounds",BombRules.Rounds);
        if(over){
            var order=bomb.List("standings")?.Select(o=>o is double d?(int)d:0).ToArray()??Array.Empty<int>();
            var players=bomb.List("players")??new List<object>();
            view.phase="Joker Bomb   /   "+(order.Length>0&&order[0]<ids.Length?link.NameOf(ids[order[0]])+" wins the match":"Match over");
            view.detail=string.Join("\n",order.Where(s=>s<ids.Length&&s<players.Count).Select((s,i)=>(i+1)+"    "+link.NameOf(ids[s])+
                "    Rounds won "+players[s].Int("wins")+"    Points "+players[s].Int("points")))+
                "\nRoom "+S.Text("code")+"   •   Rejoin code "+S.Text("recoveryCode");
            view.standings=order.Where(s=>s<ids.Length&&s<players.Count).Select(s=>new PartyTable.Standing{seat=Array.IndexOf(seatIds,ids[s]),name=link.NameOf(ids[s]),
                wins=players[s].Int("wins"),points=players[s].Int("points"),me=ids[s]==link.seat.pid}).ToArray();
            // The winner lights up; your own row is marked in the list.
            if(view.standings.Length>0)view.active=view.standings[0].seat;
        }else{
            view.setup=new BombSetup{online=true,host=host,code=S.Text("code"),recovery=S.Text("recoveryCode"),rounds=rounds,error=link.error,
                seats=present.Select(p=>new BombSetup.Seat{name=link.NameOf(p.Text("id")),bot=p.Flag("bot"),host=p.Text("id")==S.Text("hostId"),me=p.Text("id")==link.seat.pid}).ToArray()};
            view.phase="Room "+S.Text("code")+"   /   "+present.Count+" of 10 seats   /   "+BombArena.Size(present.Count);
            view.detail=(host?"You are the host. Start when at least three players are seated.":"The host starts the game.")+
                "\nShare room code "+S.Text("code")+". Your rejoin code is "+S.Text("recoveryCode")+".\n"+BombPractice.About;
        }
        view.goldPlusOne=-1;
        if(host){
            if(present.Count>=3)view.goldPlusOne=Add(labels,over?"Play again":"Start",()=>Ask("start"))+1;
        }
        if(over)Add(labels,"Change setup",()=>lobby=true);
        else if(host){
            if(present.Count<10)Add(labels,"Add bot",()=>Ask("addBot"));
            if(present.Any(p=>p.Flag("bot")))Add(labels,"Remove bot",()=>Ask("removeBot"));
            foreach(int n in BombRules.Lengths)Add(labels,BombSetup.Rounds(n),()=>Ask("settings",new Dictionary<string,object>{["rounds"]=(double)n}));
        }
        view.leavePlusOne=Add(labels,"Leave room",entry.Leave)+1;
    }
}

// The room's match as this phone sees it.
sealed class BombNet : BombScene {
    const int ReportEvery=100;
    readonly RoomLink link;
    readonly Func<long> clock;
    readonly double[] rx,rz;
    readonly bool[] placed;
    readonly string[] ids;
    public readonly int Match;
    int version=-1,round=-1;
    string phase;
    long lastFrame,lastReport,tagUntil,tagSeen;
    // Where this phone has told the room it was. The room's copy of us is always
    // behind, by more on a slow connection, so an old spot of ours is no reason to jump back.
    readonly List<(long at,double x,double z)> sent=new();
    const int Remember=4000;
    // A trampoline throws us at once, before the room has heard. Until it has,
    // replies still show us on the ground: they must not pull us back.
    BombPlayer.Hop leap;
    long leapAt;
    int leapSent;
    bool leapHeard;
    // The wall may shut a trampoline by the time the room hears of a jump. Leave those to the room.
    const int LeapWait=2500,LeapEarly=1300;
    // A late reply corrects the room's time. Our own flight keeps to this phone's clock.
    void KeepFlying(){
        if(leap==null||Me.hop!=leap)return;
        long length=leap.end-leap.start;leap.start=Now-(clock()-leapAt);leap.end=leap.start+length;
    }
    bool Leaping(BombPlayer.Hop room){
        if(leap==null)return false;
        KeepFlying();
        bool same=room!=null&&room.tx==leap.tx&&room.tz==leap.tz;
        if(same)leapHeard=true;
        if(same||room==null&&(leapHeard?Me.hop==leap&&Me.Airborne(Now):(leapSent<2||link.busy)&&clock()-leapAt<LeapWait))return true;
        // The room has answered and did not throw us: back to where it has us.
        if(!leapHeard)placed[me]=false;
        // This reply came just as the flight ended: land before letting go of it.
        else if(Me.hop==leap){Me.x=leap.tx;Me.z=leap.tz;}
        // The room's trampolines rest from its own landing, which is later than ours.
        Me.padReady=Math.Max(Me.padReady,Now+BombRules.PadCool);
        leap=null;
        return false;
    }
    string tag,toss;
    bool dodge,miss;
    double tx,tz;
    public BombNet(RoomLink link,Func<long> clock){
        this.link=link;this.clock=clock;online=true;
        var bomb=link.state.Map("bomb");
        ids=bomb.Strings("ids");
        Match=link.state.Int("match");
        var players=ids.Select((id,i)=>new BombPlayer{id=id,name=link.NameOf(id),actor=link.Look(id,i,new[]{"cat","fox","rabbit","owl","bear","panda","frog","dog","lion","koala"}),remote=true}).ToArray();
        match=new BombMatch(BombArena.Named(bomb.Text("arena"),ids.Length),players);
        me=Array.IndexOf(ids,link.seat.pid);
        rx=new double[ids.Length];rz=new double[ids.Length];placed=new bool[ids.Length];
        lastFrame=clock();
    }
    public override long Now=>link.ServerNow();
    static double D(object o,string key,double fallback=0)=>o is Dictionary<string,object> m&&m.TryGetValue(key,out var v)&&v is double d?d:fallback;
    bool Known(double x,double z){
        foreach(var (_,sx,sz) in sent)if((x-sx)*(x-sx)+(z-sz)*(z-sz)<=9)return true;
        return false;
    }
    void Moved(double x,double z){sent.Clear();sent.Add((clock(),x,z));}
    // Copy the latest reply into the match. The local runner keeps its own
    // position unless the room has clearly moved it (a new round, a trampoline,
    // or a spot this phone never reported).
    public void Read(){
        var state=link.state;
        if(state==null||state.Int("version")==version)return;
        version=state.Int("version");
        var bomb=state.Map("bomb");
        if(bomb==null)return;
        long now=state.Long("now");
        var m=match;
        string nextPhase=bomb.Text("phase");
        int nextRound=bomb.Int("round");
        bool reset=nextRound!=round||nextPhase=="ready"&&phase!="ready";
        m.phase=nextPhase;m.round=nextRound;phase=nextPhase;round=nextRound;
        m.twist=bomb.Text("twist")??"";m.rounds=bomb.Int("rounds",m.rounds);
        m.deadline=bomb.Long("deadline");m.winner=bomb.Int("winner",-1);
        var list=bomb.List("players")??new List<object>();
        for(int i=0;i<m.players.Length&&i<list.Count;i++){
            var p=m.players[i];var o=list[i];
            bool wasAlive=p.alive;
            p.alive=o.Flag("alive");p.wins=o.Int("wins");p.points=o.Int("points");
            p.piedUntil=now+o.Long("pied");p.slipUntil=now+o.Long("slip");p.slipX=D(o,"sx");p.slipZ=D(o,"sz");
            p.throwReady=now+o.Long("cool");p.assists=o.Int("assists");
            p.safeUntil=now+o.Long("safe");
            // Our own dodge and stumble start on this phone, before the room has heard of them.
            p.shieldUntil=now+o.Long("shield");p.vanishUntil=now+o.Long("vanish");p.longUntil=now+o.Long("long");p.frozenUntil=now+o.Long("frozen");
            bool early=i==me&&!reset;
            p.dodgeReady=Math.Max(now+o.Long("dodge"),early?p.dodgeReady:0);p.missUntil=Math.Max(now+o.Long("miss"),early?p.missUntil:0);
            if(reset){p.dodgeUntil=0;if(i==me)p.vx=p.vz=0;}
            var hop=o.Map("hop");
            var flight=hop==null?null:new BombPlayer.Hop{fx=D(hop,"fx"),fz=D(hop,"fz"),tx=D(hop,"tx"),tz=D(hop,"tz"),
                end=now+hop.Long("left"),start=now+hop.Long("left")-hop.Long("of",BombRules.Flight)};
            double x=D(o,"x"),z=D(o,"z");
            if(i==me&&(reset||!p.alive)){leap=null;p.padReady=0;}
            if(i==me&&Leaping(flight))continue;
            if(i==me&&!reset&&placed[i]&&p.alive&&wasAlive&&flight!=null&&Now<flight.end){
                // The room threw us first. Take off from where we stand on this phone.
                long t=Now;
                leap=p.hop=new BombPlayer.Hop{fx=p.x,fz=p.z,tx=flight.tx,tz=flight.tz,start=t,end=Math.Max(flight.end,t+BombRules.Flight/2)};
                leapHeard=true;leapAt=clock();
                continue;
            }
            p.hop=flight;
            if(i==me){
                double dx=x-p.x,dz=z-p.z;
                if(reset||!placed[i]||p.hop!=null||!p.alive||!wasAlive||dx*dx+dz*dz>9&&!Known(x,z)){p.x=x;p.z=z;Moved(x,z);}
            }else{p.x=x;p.z=z;p.vx=D(o,"vx");p.vz=D(o,"vz");p.movedAt=clock();}
            if(reset||!placed[i]){rx[i]=x;rz[i]=z;placed[i]=true;}
        }
        ReadPower(bomb.Map("mine"),now,reset);m.picking=bomb.Int("picking");
        long duel=bomb.Long("duel",-1);m.duelAt=duel<0?0:now-duel;
        if(reset||m.duelAt==0)m.edge=m.arena.ring;
        m.jokers.Clear();
        foreach(var o in bomb.List("jokers")??new List<object>()){
            double heat=D(o,"heat");
            m.jokers.Add(new BombJoker{holder=o.Int("holder"),from=o.Int("from",-1),startAt=now-(long)(heat*10000),explodeAt=now-(long)(heat*10000)+10000,
                passedAt=now+Math.Max(o.Long("freeze")-BombRules.CatchFreeze,o.Long("back")-BombRules.NoTagBack),
                apart=!(o is Dictionary<string,object> jm&&jm.TryGetValue("apart",out var ap)&&ap is bool b&&!b)});
        }
        m.peels.Clear();
        foreach(var o in bomb.List("peels")??new List<object>())m.peels.Add((D(o,"x"),D(o,"z"),now+o.Long("land"),now+o.Long("left"),o.Int("by",-1)));
        m.pies.Clear();
        foreach(var o in bomb.List("pies")??new List<object>()){long land=now+o.Long("land");int by=o.Int("by",-1);m.pies.Add((D(o,"x"),D(o,"z"),land-(by<0?BombRules.RainFall:BombRules.PieFlight),land,by));}
        foreach(var o in bomb.List("events")??new List<object>()){
            int seq=o.Int("seq");
            if(m.events.Count>0&&seq<=m.events[m.events.Count-1].seq)continue;
            m.events.Add(new BombEvent{seq=seq,t=o.Long("t"),kind=o.Text("kind"),a=o.Int("a",-1),b=o.Int("b",-1),x=D(o,"x"),z=D(o,"z")});
            if(m.events.Count>60)m.events.RemoveAt(0);
        }
    }
    public override (double x,double z) Place(int seat){
        if(seat==me)return (match.players[seat].x,match.players[seat].z);
        var p=match.players[seat];
        if(p.hop!=null&&Now<p.hop.end){
            double u=Math.Max(0,Math.Min(1,(Now-p.hop.start)/(double)BombRules.Flight));
            return (p.hop.fx+(p.hop.tx-p.hop.fx)*u,p.hop.fz+(p.hop.tz-p.hop.fz)*u);
        }
        return (rx[seat],rz[seat]);
    }
    public override void Frame(double dx,double dz){
        long wall=clock();
        double dt=Math.Min(.1,Math.Max(0,(wall-lastFrame)/1000.0));
        lastFrame=wall;
        link.Pump();
        Read();
        long t=Now;
        var m=match;var p=Me;
        KeepFlying();
        // Others: head for where the room last saw them, a little ahead.
        for(int i=0;i<m.players.Length;i++){
            if(i==me)continue;
            var o=m.players[i];
            double age=Math.Min(.25,(wall-o.movedAt)/1000.0);
            var (cx,cz)=m.Carried(o.x,o.z,t);
            double gx=o.x+(o.vx+cx)*age,gz=o.z+(o.vz+cz)*age;
            double ex=gx-rx[i],ez=gz-rz[i];
            if(ex*ex+ez*ez>16){rx[i]=gx;rz[i]=gz;}
            else{double k=Math.Min(1,dt*12);rx[i]+=ex*k;rz[i]+=ez*k;}
        }
        // Us: move at once, with the same pace, carousel, posts and trampolines as the room.
        bool live=m.phase=="live"||m.phase=="ready";
        if(live)m.edge=m.Closing(t);
        if(p.alive&&live&&!p.Airborne(t)){
            if(p.hop!=null){p.x=p.hop.tx;p.z=p.hop.tz;p.hop=null;p.padReady=t+BombRules.PadCool;Moved(p.x,p.z);}
            double l=Math.Sqrt(dx*dx+dz*dz);if(l>1){dx/=l;dz/=l;}
            if(t<p.frozenUntil)p.vx=p.vz=0;
            else if(t<p.slipUntil){p.vx=p.slipX*BombRules.SlipRun;p.vz=p.slipZ*BombRules.SlipRun;}
            else if(t<p.dodgeUntil){p.vx=p.dodgeX*BombRules.DodgeRun;p.vz=p.dodgeZ*BombRules.DodgeRun;}
            else m.Stride(p,dx,dz,m.Pace(p,me,t),m.twist=="ice"?Math.Pow(BombRules.IceKeep,dt*1000/BombRules.Step):0);
            int slices=Math.Max(1,(int)Math.Ceiling(dt/.05));
            for(int s=0;s<slices;s++){
                p.x+=p.vx*dt/slices;p.z+=p.vz*dt/slices;
                var (bx,bz)=m.Carried(p.x,p.z,t);p.x+=bx*dt/slices;p.z+=bz*dt/slices;
                // The carousel turns .6 rad/s; this slice carries us its share.
                if(m.arena.carousel&&p.x*p.x+p.z*p.z<m.arena.carouselRadius*m.arena.carouselRadius){
                    double a=.6*dt/slices,c=1-a*a/2,sn=a;
                    double x=p.x*c-p.z*sn,z=p.x*sn+p.z*c;p.x=x;p.z=z;
                }
                bool carousel=m.arena.carousel;m.arena.carousel=false;
                m.Settle(p,t);
                m.arena.carousel=carousel;
            }
            if(m.twist=="ice")m.Graze(p);
            if(m.phase=="live"&&leap==null&&t>=p.frozenUntil){
                double edge=m.edge;m.edge=m.Closing(t+LeapEarly);
                if(m.Bounce(p,me,t)){leap=p.hop;leapAt=wall;leapSent=0;leapHeard=false;}
                m.edge=edge;
            }
        }else if(p.hop!=null&&t<p.hop.end){
            double u=Math.Max(0,Math.Min(1,(t-p.hop.start)/(double)(p.hop.end-p.hop.start)));
            p.x=p.hop.fx+(p.hop.tx-p.hop.fx)*u;p.z=p.hop.fz+(p.hop.tz-p.hop.fz)*u;p.vx=p.vz=0;
        }
        // A dodge or a press goes out as soon as the line is free.
        if((wall-lastReport>=ReportEvery||dodge||tag!=null||sayPower)&&!link.busy&&(m.phase=="ready"||m.phase=="live"||toss!=null))Report(wall,t);
    }
    public override bool Dodge(double dx,double dz){
        if(!match.Roll(me,dx,dz,Now))return false;
        return dodge=true;
    }
    public override void Miss(){
        // Not while the room is still answering a press that looked good from here.
        if(clock()<=tagUntil||!match.CanMiss(me,Now))return;
        Me.missUntil=Now+BombRules.Miss;miss=true;
    }
    // Passes to whoever is nearest on this phone. The room checks it against where
    // the target really was since the reply on screen.
    public override bool Pass(){
        int to=PassTo;
        if(to<0)return false;
        tag=ids[to];tagUntil=clock()+BombRules.MaxRewind;tagSeen=link.state.Long("now");
        return true;
    }
    // Our own card. A pick is sent until the room has it. A use shows at once, and if the
    // room has not agreed by the time the word is old, it never happened.
    string picked;
    bool sayPower;
    long usedUntil;
    BombPlayer shown;
    const int UseWait=2000;
    public override bool Pick(string power){
        if(match.phase!="ready"||Array.IndexOf(BombRules.Powers,power)<0)return false;
        Me.power=picked=power;Me.picked=sayPower=true;
        return true;
    }
    public override bool UsePower(){
        if(!match.Spend(me,Now))return false;
        usedUntil=clock()+UseWait;sayPower=true;
        shown=new BombPlayer{shieldUntil=Me.shieldUntil,vanishUntil=Me.vanishUntil,longUntil=Me.longUntil,mirrorUntil=Me.mirrorUntil};
        return true;
    }
    void ReadPower(Dictionary<string,object> mine,long now,bool reset){
        var p=Me;
        if(reset){usedUntil=0;if(phase!="ready")picked=null;}
        if(mine==null)return;
        bool heard=mine.Flag("used");
        if(picked!=null&&phase=="ready"&&(mine.Text("power")!=picked||!mine.Flag("picked"))){p.power=picked;p.picked=true;}
        else{picked=null;p.power=mine.Text("power")??"";p.picked=mine.Flag("picked");}
        if(heard)usedUntil=0;
        bool waiting=clock()<usedUntil&&phase=="live";
        p.used=heard||waiting;p.mirrorUntil=now+mine.Long("mirror");
        if(!waiting)return;
        p.shieldUntil=shown.shieldUntil;p.vanishUntil=shown.vanishUntil;p.longUntil=shown.longUntil;p.mirrorUntil=shown.mirrorUntil;
    }
    void Report(long wall,long t){
        var p=Me;
        // Report the trampoline we left from until the room has thrown us too, then where we
        // will land: a spot in mid-air would count if it arrived just after the landing.
        bool away=leap!=null&&!leapHeard,flying=p.hop!=null;
        double x=away?leap.fx:flying?p.hop.tx:p.x,z=away?leap.fz:flying?p.hop.tz:p.z;
        // Rounding a spot on a trampoline's edge could put it just outside, and the room would not throw us.
        int digits=away?9:3;
        var body=new Dictionary<string,object>{["x"]=Math.Round(x,digits),["z"]=Math.Round(z,digits),["vx"]=Math.Round(p.vx,3),["vz"]=Math.Round(p.vz,3)};
        if(tag!=null&&wall<=tagUntil){body["tag"]=tag;body["seen"]=tagSeen;body["press"]=true;}
        if(picked!=null&&match.phase=="ready")body["pick"]=picked;
        if(wall<usedUntil)body["power"]=true;
        if(dodge)body["dodge"]=true;
        if(miss)body["miss"]=true;
        if(toss!=null){body["toss"]=toss;body["tx"]=Math.Round(tx,3);body["tz"]=Math.Round(tz,3);}
        if(link.Act("move",body)){
            lastReport=wall;tag=null;toss=null;dodge=miss=sayPower=false;
            if(away)leapSent++;
            sent.Add((wall,x,z));
            while(sent.Count>1&&sent[0].at<wall-Remember)sent.RemoveAt(0);
        }
    }
    public override bool Throw(string kind,double x,double z){
        if(Me.alive||match.phase!="live"||Now<Me.throwReady||toss!=null)return false;
        toss=kind;tx=x;tz=z;
        Me.throwReady=Now+match.ThrowWait;
        return true;
    }
}
