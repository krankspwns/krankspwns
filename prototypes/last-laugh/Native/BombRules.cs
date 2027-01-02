using System;
using System.Collections.Generic;
using System.Linq;

// Joker Bomb: the new Last Laugh. Everyone runs around one arena while a
// ticking Joker is passed on by touch. Whoever holds it when it goes off is
// out. The last player standing wins the round, best of five.
//
// lib/joker-bomb-rules.js is the room's copy of these rules. Both step the
// world in 50 ms slices with the same mulberry32 numbers and literal
// constants (no trigonometry), so a bot-only match plays out identically in
// practice and in a web room. prototypes/last-laugh/bomb-parity.cjs checks it.
public static class BombRules {
    public const int Step=50;
    public const double Run=5.0,HolderRun=5.5,BotPace=.9,PieSlow=.55,SlipRun=6.0;
    public const double Body=.45,Tag=1.25,Reach=2.2,TagSlack=.35,SpawnRing=8,Apart=.3;
    public const int Rewind=300,MaxRewind=800,NoTagBack=2500,CatchFreeze=400;
    public const int FuseMin=8000,FuseMax=13000,Grace=250;
    public const int Ready=3000,RoundEnd=4000,Rounds=3;
    // How many rounds a match may have. Most wins takes it, so it ends once more than half are won.
    public static readonly int[] Lengths={1,3,5};
    public const int Flight=1100,PadCool=800;
    public const double PadRadius=1.0;
    public const int PieFlight=700,Pied=1500,PeelLife=9000,Slip=900,ThrowCool=3500,ThrowMore=750,MaxPeels=6;
    public const double PieRadius=1.4,PeelRadius=.7;
    // Three or four players get a ring three quarters the size, so the chase stays close.
    public const int SmallSeats=4;
    public const double SmallScale=.75;
    // A dodge: a quick roll that Pass cannot catch. BotDodge is a bot's chance each step with a holder close.
    public const int Dodge=300,DodgeSafe=450,DodgeCool=3000;
    public const double DodgeRun=10,BotDodge=.06,BotScare=3;
    // Pressing Pass with nobody in reach: a stumble. A hit from the stands this soon before a pass earns a point.
    public const int Miss=700,Assist=3000;
    public const double MissSlow=.4;
    // With two players left the wall waits, then closes in to this share of the ring.
    public const int CloseWait=1500,CloseTime=8000;
    public const double Close=.55;
    // Surprises, one a round from the second on. A quick fuse, a faster pace, how much speed ice keeps each
    // step, how far bots see in the dark (squared), and how often and how long pies fall from the roof.
    public static readonly string[] Twists={"dark","quick","turbo","ice","rain","tracks"};
    public const int TwistRead=2000,QuickMin=6000,QuickMax=9000,RainGap=100,RainSmall=200,RainFall=1200;
    public const double Turbo=1.25,IceRun=1.45,IceKeep=.92,IceBounce=.5,DarkSight=16;
    // A runner a roof pie has tripped gets this long on their feet before the next one can.
    public const int RainRest=1000;
    // Speed tracks: how fast they carry you, where they lie, and how often each turns round, one after another.
    public const double Track=6,TrackOut=7,TrackMid=1.9,TrackLong=7.3,TrackHalf=1.1;
    public const int TrackTurn=8000,TrackStagger=2000;
    // Four round the middle, each ending short of the next, so none cross: a side for each and the way it first runs.
    public static readonly (int x,int z,int dx,int dz)[] Tracks={(0,1,1,0),(1,0,0,-1),(0,-1,-1,0),(-1,0,0,1)};
    // Secret abilities, one use a round. Everyone gets Pick longer to choose a card, unless all have chosen.
    public static readonly string[] Powers={"shield","vanish","long","freeze","return"};
    public const int Pick=8000,Shield=5000,Vanish=3000,Long=5000,Freeze=1500,Return=3000;
    public const double LongReach=6.6,FreezeRadius=4;
    // A bot's chance each step to use its ability when the moment is right. It lets a long arm show for a moment first.
    public const double BotPower=.05;
    public const int BotWind=500;
    // One carousel step of .03 rad (0.6 rad/s), written out so every runtime agrees.
    public const double SpinCos=0.9995500337489875,SpinSin=0.02999550020249566;
    // Ten spawn points, 36 degrees apart.
    static readonly double[] Cos={1,0.80901699437494745,0.30901699437494745,-0.30901699437494745,-0.80901699437494745,-1,-0.80901699437494745,-0.30901699437494745,0.30901699437494745,0.80901699437494745};
    static readonly double[] Sin={0,0.58778525229247314,0.95105651629515353,0.95105651629515353,0.58778525229247314,0,-0.58778525229247314,-0.95105651629515353,-0.95105651629515353,-0.58778525229247314};
    public static (double x,double z) Spawn(int slot,int count,double ring=SpawnRing){
        int k=slot*10/count;
        return (Cos[k]*ring,Sin[k]*ring);
    }
    public static int JokersFor(int alive)=>Math.Max(0,Math.Min(alive>=6?2:1,alive-1));
}

// mulberry32, the same generator as the room's rules.
public sealed class BombRng {
    uint a;
    public BombRng(uint seed){a=seed;}
    public uint State=>a;
    public double Next(){
        unchecked{
            a+=0x6D2B79F5u;
            uint t=(a^(a>>15))*(1u|a);
            t=(t+((t^(t>>7))*(61u|t)))^t;
            return (t^(t>>14))/4294967296.0;
        }
    }
    public int Int(int n)=>(int)Math.Floor(Next()*n);
}

public sealed class BombArena {
    public sealed class Post {public double x,z,r;}
    public sealed class Pad {public double x,z,tx,tz;}
    public sealed class Card {public double x,z,dx,dz;}
    public string id,name;
    public double ring=13,spawn=BombRules.SpawnRing;
    public bool carousel;
    public double carouselRadius=3.2;
    public Post[] posts=Array.Empty<Post>();
    public Pad[] pads=Array.Empty<Pad>();
    public Card[] cards=Array.Empty<Card>();
    // The casino: a spinning roulette wheel in the middle, four trampolines that
    // throw you across the ring and three giant cards you can slip through to
    // break a chase. Cards only hide you, so they are not posts.
    public static BombArena Casino(){
        var a=new BombArena{id="casino",name="Joker's Casino",carousel=true,
            pads=new[]{
                new Pad{x=9.5,z=0,tx=-7,tz=0},new Pad{x=-9.5,z=0,tx=7,tz=0},
                new Pad{x=0,z=9.5,tx=0,tz=-7},new Pad{x=0,z=-9.5,tx=0,tz=7}},
            cards=new[]{
                new Card{x=4.330127018922193,z=2.5,dx=-.5,dz=0.86602540378443865},
                new Card{x=-4.330127018922193,z=2.5,dx=-.5,dz=-0.86602540378443865},
                new Card{x=0,z=-5,dx=1,dz=0}}};
        a.posts=new[]{new Post{x=0,z=0,r=.35}};
        return a;
    }
    // Everything moves in with the wall. Posts, pads and cards keep their own size.
    public static BombArena Named(string id,int seats){
        var a=Casino();
        const double k=BombRules.SmallScale;
        if(seats>BombRules.SmallSeats)return a;
        a.ring*=k;a.spawn*=k;a.carouselRadius*=k;
        foreach(var o in a.posts){o.x*=k;o.z*=k;}
        foreach(var o in a.cards){o.x*=k;o.z*=k;}
        foreach(var o in a.pads){o.x*=k;o.z*=k;o.tx*=k;o.tz*=k;}
        return a;
    }
    // What the setup screens call it.
    public static string Size(int seats)=>seats>BombRules.SmallSeats?"Full ring":"Small ring";
}

public sealed class BombPlayer {
    public sealed class Hop {public double fx,fz,tx,tz;public long start,end;}
    public string id,name,actor;
    public bool bot,alive=true,remote;
    public double x,z,vx,vz,ix,iz;
    public int wins,points;
    public long piedUntil,slipUntil,padReady,throwReady,wanderUntil,movedAt;
    public double slipX,slipZ,wx,wz,dodgeX,dodgeZ;
    public long dodgeUntil,safeUntil,dodgeReady,missUntil,hitAt;
    // Who last hit them from the stands, and whether it was a peel.
    public int hitBy=-1,assists;
    public bool hitPeel;
    // The card picked for this round, whether it has been used, and what is at work on them now.
    public string power="";
    public bool picked,used;
    public long shieldUntil,vanishUntil,longUntil,mirrorUntil,frozenUntil;
    public Hop hop;
    public bool Airborne(long t)=>hop!=null&&t<hop.end;
    public double Height(long t){
        if(hop==null||t>=hop.end)return 0;
        double u=(t-hop.start)/(double)(hop.end-hop.start);
        return 4*2.6*u*(1-u);
    }
    // Recent positions, newest last, for the room's fair tag check.
    public readonly List<(long t,double x,double z)> trail=new();
}

public sealed class BombJoker {
    public int holder,from=-1;
    // The player who passed it on must move away before it can come back,
    // so two runners standing together don't swap it back and forth.
    public bool apart=true;
    public bool Blocks(int seat,long t)=>seat==from&&(t<passedAt+BombRules.NoTagBack||!apart);
    public long startAt,explodeAt,passedAt;
    // The share of the fuse that has burned, in tenths. Players only ever see
    // the mood BombLook makes of it.
    public double Heat(long t)=>Math.Min(1,Math.Floor(Math.Max(0,t-startAt)*10.0/Math.Max(1,explodeAt-startAt))/10);
}

public sealed class BombEvent {
    public int seq;public long t;public string kind;public int a=-1,b=-1;public double x,z;
    public override string ToString()=>seq+" "+t+" "+kind+" "+a+" "+b;
}

public sealed class BombMatch {
    public readonly BombArena arena;
    public readonly BombPlayer[] players;
    public readonly List<BombJoker> jokers=new();
    public readonly List<(double x,double z,long land,long until,int by)> peels=new();
    public readonly List<(double x,double z,long at,long land,int by)> pies=new();
    public readonly List<BombEvent> events=new();
    public readonly BombRng rng;
    public string phase="ready";
    public int round=1,rounds=BombRules.Rounds,seq;
    public int WinAt=>(rounds+1)/2;
    public long deadline,simAt;
    public int winner=-1;
    // Where the wall is now, and when only two players were left (0 before that).
    public double edge;
    public long duelAt;
    // This round's surprise, or "" in the first round.
    public string twist="";
    readonly List<string> twists=new();
    long rainAt,openAt;
    // People who have not picked a card yet.
    public int picking;
    public BombMatch(BombArena arena,string[] names,string[] actors,bool[] bots,uint seed,long start,int rounds=BombRules.Rounds){
        if(names.Length<3||names.Length>10)throw new ArgumentOutOfRangeException(nameof(names));
        if(Array.IndexOf(BombRules.Lengths,rounds)<0)throw new ArgumentOutOfRangeException(nameof(rounds));
        this.rounds=rounds;
        this.arena=arena;edge=arena.ring;
        rng=new BombRng(seed);
        players=names.Select((n,i)=>new BombPlayer{id="p"+i,name=n,actor=actors[i],bot=bots[i]}).ToArray();
        simAt=start;
        BeginRound(start);
    }
    // A copy of a web room's match for drawing. The room's rules move it.
    internal BombMatch(BombArena arena,BombPlayer[] players){this.arena=arena;this.players=players;edge=arena.ring;rng=new BombRng(1);}
    public int Alive=>players.Count(p=>p.alive);
    public int JokerOf(int seat){for(int i=0;i<jokers.Count;i++)if(jokers[i].holder==seat)return i;return -1;}
    void Note(long t,string kind,int a=-1,int b=-1,double x=0,double z=0){
        events.Add(new BombEvent{seq=++seq,t=t,kind=kind,a=a,b=b,x=x,z=z});
        if(events.Count>60)events.RemoveAt(0);
    }
    void BeginRound(long t){
        // The first round is plain. Each one after it has a surprise this match has not had yet.
        twist="";
        if(round>1){var left=BombRules.Twists.Where(k=>!twists.Contains(k)).ToArray();twist=left[rng.Int(left.Length)];twists.Add(twist);}
        phase="ready";openAt=t+BombRules.Ready+(twist!=""?BombRules.TwistRead:0);deadline=openAt+BombRules.Pick;
        jokers.Clear();peels.Clear();pies.Clear();duelAt=0;edge=arena.ring;
        for(int i=0;i<players.Length;i++){
            var p=players[i];
            (p.x,p.z)=BombRules.Spawn(i,players.Length,arena.spawn);
            p.alive=true;p.vx=p.vz=0;p.hop=null;p.piedUntil=p.slipUntil=0;p.padReady=0;p.wanderUntil=0;
            p.throwReady=t;p.trail.Clear();
            p.dodgeUntil=p.safeUntil=p.dodgeReady=p.missUntil=0;p.hitBy=-1;
            p.used=false;p.shieldUntil=p.vanishUntil=p.longUntil=p.mirrorUntil=p.frozenUntil=0;
            // Bots draw a card. A person who picks nothing keeps the last one.
            p.picked=p.bot;if(p.bot)p.power=BombRules.Powers[rng.Int(BombRules.Powers.Length)];
        }
        Note(t,"round",round);
        Chosen(t);
    }
    // Once every person has picked a card, only the countdown is left.
    void Chosen(long t){
        picking=players.Count(p=>!p.picked&&!p.bot);
        if(phase=="ready"&&picking==0)deadline=Math.Min(deadline,Math.Max(openAt,t+BombRules.Ready));
    }
    // A card picked before the round. It can be changed until the round starts.
    public bool Pick(int seat,string power,long t){
        if(phase!="ready"||Array.IndexOf(BombRules.Powers,power)<0)return false;
        players[seat].power=power;players[seat].picked=true;Chosen(t);
        return true;
    }
    // Whether an ability would do anything now. A shield cannot save a holder, and a long arm needs a Joker.
    public bool CanUse(int seat,long t){
        var p=players[seat];bool holds=JokerOf(seat)>=0;
        if(phase!="live"||!p.alive||p.used||p.power==""||t<p.frozenUntil)return false;
        return p.power=="long"?holds:p.power=="shield"||p.power=="return"?!holds:true;
    }
    // Use it, once a round. Everyone hears of it, except a return: that stays secret until it springs.
    public bool UsePower(int seat,long t){
        if(!Spend(seat,t))return false;
        var p=players[seat];
        if(p.power!="return")Note(t,"power",seat,Array.IndexOf(BombRules.Powers,p.power),p.x,p.z);
        if(p.power!="freeze")return true;
        for(int i=0;i<players.Length;i++){
            var o=players[i];
            // Nobody in the air or in the middle of a dodge is caught by the cold.
            if(i==seat||!o.alive||o.Airborne(t)||t<o.safeUntil||t<o.frozenUntil)continue;
            double dx=o.x-p.x,dz=o.z-p.z;
            if(dx*dx+dz*dz>=BombRules.FreezeRadius*BombRules.FreezeRadius)continue;
            o.frozenUntil=t+BombRules.Freeze;o.slipUntil=o.dodgeUntil=0;o.vx=o.vz=0;Note(t,"chill",i,seat);
        }
        return true;
    }
    // The part a phone may show before the room has answered.
    internal bool Spend(int seat,long t){
        if(!CanUse(seat,t))return false;
        var p=players[seat];p.used=true;
        if(p.power=="shield")p.shieldUntil=t+BombRules.Shield;
        else if(p.power=="vanish")p.vanishUntil=t+BombRules.Vanish;
        else if(p.power=="long")p.longUntil=t+BombRules.Long;
        else if(p.power=="return")p.mirrorUntil=t+BombRules.Return;
        return true;
    }
    // Bots use theirs when it helps: with a holder close, or with someone to catch.
    void BotPower(int seat,long t,double scare){
        var me=players[seat];int mine=JokerOf(seat);
        if(me.used||!CanUse(seat,t))return;
        double near=scare;
        if(mine>=0){
            var j=jokers[mine];near=1e9;
            if(t<j.passedAt+BombRules.CatchFreeze)return;
            for(int i=0;i<players.Length;i++){
                var o=players[i];
                if(i==seat||!o.alive||JokerOf(i)>=0||o.Airborne(t)||j.Blocks(i,t))continue;
                double ox=o.x-me.x,oz=o.z-me.z,d=ox*ox+oz*oz;
                if(d<near)near=d;
            }
        }
        double far=me.power=="long"?BombRules.LongReach-1:me.power=="return"?BombRules.Reach:BombRules.BotScare;
        if(near<far*far&&rng.Next()<BombRules.BotPower)UsePower(seat,t);
    }
    void Arm(long t){
        var free=new List<int>();
        for(int i=0;i<players.Length;i++)if(players[i].alive&&JokerOf(i)<0)free.Add(i);
        while(jokers.Count<BombRules.JokersFor(Alive)&&free.Count>0){
            int pick=free[rng.Int(free.Count)];free.Remove(pick);
            int min=twist=="quick"?BombRules.QuickMin:BombRules.FuseMin,max=twist=="quick"?BombRules.QuickMax:BombRules.FuseMax;
            int fuse=min+rng.Int(max-min+1);
            jokers.Add(new BombJoker{holder=pick,startAt=t,explodeAt=t+fuse,passedAt=t-BombRules.CatchFreeze});
            Note(t,"joker",pick);
        }
    }
    // Local input for a seat the simulation moves: -1..1 on each axis.
    public void Steer(int seat,double dx,double dz){
        double d=Math.Sqrt(dx*dx+dz*dz);
        if(d>1){dx/=d;dz/=d;}
        players[seat].ix=dx;players[seat].iz=dz;
    }
    public double Pace(BombPlayer p,int seat,long t){
        double pace=JokerOf(seat)>=0?BombRules.HolderRun:BombRules.Run;
        pace*=twist=="turbo"?BombRules.Turbo:twist=="ice"?BombRules.IceRun:1;
        if(p.bot)pace*=BombRules.BotPace;
        if(t<p.piedUntil)pace*=BombRules.PieSlow;
        if(t<p.missUntil)pace*=BombRules.MissSlow;
        return pace;
    }
    // Run at this pace. On ice the old speed fades into the new one; keep is how much of it is left.
    public void Stride(BombPlayer p,double dx,double dz,double v,double keep=BombRules.IceKeep){
        if(twist!="ice"){p.vx=dx*v;p.vz=dz*v;return;}
        double l=Math.Sqrt(p.vx*p.vx+p.vz*p.vz);
        if(l>v){p.vx=p.vx/l*v;p.vz=p.vz/l*v;}
        p.vx=p.vx*keep+dx*v*(1-keep);p.vz=p.vz*keep+dz*v*(1-keep);
    }
    // On ice you bounce off the wall.
    public void Graze(BombPlayer p){
        double r=Math.Sqrt(p.x*p.x+p.z*p.z);
        if(r<edge-BombRules.Body-1e-6)return;
        double push=(p.vx*p.x+p.vz*p.z)/r;
        if(push>0){p.vx-=p.x/r*push*(1+BombRules.IceBounce);p.vz-=p.z/r*push*(1+BombRules.IceBounce);}
    }
    // Which way track k runs now, 1 or -1.
    public int TrackWay(int k,long t)=>(int)Math.Floor((t-deadline+k*BombRules.TrackStagger)/(double)BombRules.TrackTurn)%2==0?1:-1;
    public double TrackScale=>players.Length>BombRules.SmallSeats?1:BombRules.SmallScale;
    // How fast the tracks carry someone who stands here.
    public (double x,double z) Carried(double x,double z,long t){
        double bx=0,bz=0,k=TrackScale;
        if(twist!="tracks"||phase!="live")return (0,0);
        for(int i=0;i<BombRules.Tracks.Length;i++){
            var (ox,oz,dx,dz)=BombRules.Tracks[i];
            double rx=x-ox*BombRules.TrackOut*k,rz=z-oz*BombRules.TrackOut*k;
            if(Math.Abs(rx*dx+rz*dz-BombRules.TrackMid*k)>BombRules.TrackLong*k||Math.Abs(rx*dz-rz*dx)>BombRules.TrackHalf*k)continue;
            double v=BombRules.Track*TrackWay(i,t);bx+=dx*v;bz+=dz*v;
        }
        return (bx,bz);
    }
    // A runner without the Joker rolls aside. Nobody can pass to them until it is over.
    public bool Dodge(int seat,double dx,double dz,long t){
        if(!Roll(seat,dx,dz,t))return false;
        Note(t,"dodge",seat,-1,players[seat].x,players[seat].z);
        return true;
    }
    internal bool Roll(int seat,double dx,double dz,long t){
        var p=players[seat];
        if(phase!="live"||!p.alive||JokerOf(seat)>=0||p.Airborne(t)||t<p.frozenUntil||t<p.slipUntil||t<p.dodgeReady)return false;
        double l=Math.Sqrt(dx*dx+dz*dz);
        if(!(l>1e-6)){dx=1;dz=0;l=1;}
        p.dodgeX=dx/l;p.dodgeZ=dz/l;
        p.dodgeUntil=t+BombRules.Dodge;p.safeUntil=t+BombRules.DodgeSafe;p.dodgeReady=t+BombRules.DodgeCool;
        return true;
    }
    // Pass was pressed with nobody to take it: the holder stumbles. Names whoever dodged it, if anyone did.
    public bool CanMiss(int seat,long t){
        int k=JokerOf(seat);var p=players[seat];
        return phase=="live"&&k>=0&&p.alive&&!p.Airborne(t)&&t>=p.frozenUntil&&t>=jokers[k].passedAt+BombRules.CatchFreeze&&t>=p.missUntil;
    }
    public bool Miss(int seat,long t){
        if(!CanMiss(seat,t))return false;
        var p=players[seat];
        int by=-1;double near=(BombRules.Reach+BombRules.TagSlack)*(BombRules.Reach+BombRules.TagSlack);
        for(int i=0;i<players.Length;i++){
            var o=players[i];
            if(i==seat||!o.alive||t>=o.safeUntil&&t>=o.shieldUntil)continue;
            double dx=o.x-p.x,dz=o.z-p.z,d=dx*dx+dz*dz;
            if(d<near){near=d;by=i;}
        }
        p.missUntil=t+BombRules.Miss;Note(t,"miss",seat,by,by>=0&&t>=players[by].safeUntil?1:0);
        return true;
    }
    // The wall stands still for a moment, then closes in on the last two.
    public double Closing(long t){
        if(duelAt==0)return arena.ring;
        double u=Math.Max(0,Math.Min(1,(t-duelAt-BombRules.CloseWait)/(double)BombRules.CloseTime));
        return arena.ring*(1-(1-BombRules.Close)*u);
    }
    // Each extra player in the stands makes everyone there wait longer between throws.
    public int ThrowWait=>BombRules.ThrowCool+BombRules.ThrowMore*Math.Max(0,players.Length-Alive-1);
    // A pie or banana peel from the stands. Only players who are out may throw.
    public bool Throw(int seat,string kind,double x,double z,long t){
        var p=players[seat];
        if(phase!="live"||p.alive||t<p.throwReady||!(kind=="pie"||kind=="peel"))return false;
        double r=Math.Sqrt(x*x+z*z),far=edge-BombRules.Body;
        if(r>far){x=x/r*far;z=z/r*far;}
        p.throwReady=t+ThrowWait;
        if(kind=="pie"){pies.Add((x,z,t,t+BombRules.PieFlight,seat));Note(t,"pie",seat,-1,x,z);}
        else{
            if(peels.Count>=BombRules.MaxPeels)peels.RemoveAt(0);
            peels.Add((x,z,t+BombRules.PieFlight,t+BombRules.PieFlight+BombRules.PeelLife,seat));Note(t,"peel",seat,-1,x,z);
        }
        return true;
    }
    public void Advance(long now){
        int guard=0;
        while(simAt+BombRules.Step<=now&&guard++<2400)Tick(simAt+=BombRules.Step);
        if(simAt+BombRules.Step<=now)simAt=now-now%BombRules.Step;
    }
    void Tick(long t){
        if(phase=="finished")return;
        if(phase=="roundEnd"){
            if(t>=deadline){
                if(round>=rounds||players.Any(p=>p.wins>=WinAt))Finish(t);
                else{round++;BeginRound(t);}
            }
            return;
        }
        if(phase=="ready"){
            Move(t,false);
            // Someone may have left without picking.
            Chosen(t);
            if(t>=deadline){
                foreach(var p in players)if(p.power=="")p.power=BombRules.Powers[rng.Int(BombRules.Powers.Length)];
                phase="live";rainAt=deadline+1000;Arm(t);Note(t,"go");
            }
            return;
        }
        edge=Closing(t);
        Move(t,true);
        Hazards(t);
        Passes(t);
        Explosions(t);
        if(phase=="live")Stands(t);
        if(phase=="live"&&twist=="rain")Rain(t);
    }
    // Bots choose a heading, then everyone the simulation moves takes one step.
    void Move(long t,bool live){
        for(int i=0;i<players.Length;i++){
            var p=players[i];
            if(!p.alive)continue;
            if(p.hop!=null){
                if(t>=p.hop.end){p.x=p.hop.tx;p.z=p.hop.tz;p.padReady=t+BombRules.PadCool;p.hop=null;Note(t,"land",i,-1,p.x,p.z);}
                else continue;
            }
            if(p.remote){if(duelAt!=0)Clamp(p);Trail(p,t);continue;}
            double dx=p.ix,dz=p.iz;
            bool stuck=t<p.frozenUntil;
            if(stuck)(dx,dz)=(0,0);
            else if(p.bot&&live)(dx,dz)=Aim(i,t);
            else if(p.bot)(dx,dz)=(0,0);
            if(stuck)p.vx=p.vz=0;
            else if(t<p.slipUntil){dx=p.slipX;dz=p.slipZ;p.vx=dx*BombRules.SlipRun;p.vz=dz*BombRules.SlipRun;}
            else if(t<p.dodgeUntil){p.vx=p.dodgeX*BombRules.DodgeRun;p.vz=p.dodgeZ*BombRules.DodgeRun;}
            else Stride(p,dx,dz,Pace(p,i,t));
            p.x+=p.vx*BombRules.Step/1000;p.z+=p.vz*BombRules.Step/1000;
            if(live&&twist=="tracks"){var (bx,bz)=Carried(p.x,p.z,t);p.x+=bx*BombRules.Step/1000;p.z+=bz*BombRules.Step/1000;}
            Settle(p,t);
            if(twist=="ice")Graze(p);
            if(live)Bounce(p,i,t);
            Trail(p,t);
        }
    }
    static void Trail(BombPlayer p,long t){
        p.trail.Add((t,p.x,p.z));
        while(p.trail.Count>0&&p.trail[0].t<t-BombRules.Rewind-BombRules.Step)p.trail.RemoveAt(0);
    }
    // The carousel carries whoever stands on it, then posts and the ring wall push players out.
    public void Settle(BombPlayer p,long t){
        if(arena.carousel&&p.x*p.x+p.z*p.z<arena.carouselRadius*arena.carouselRadius){
            double x=p.x*BombRules.SpinCos-p.z*BombRules.SpinSin,z=p.x*BombRules.SpinSin+p.z*BombRules.SpinCos;
            p.x=x;p.z=z;
        }
        Clamp(p);
    }
    void Clamp(BombPlayer p){
        foreach(var o in arena.posts){
            double ox=p.x-o.x,oz=p.z-o.z,d=Math.Sqrt(ox*ox+oz*oz),min=o.r+BombRules.Body;
            if(d<min){
                if(d<1e-9){ox=1;oz=0;d=1;}
                p.x=o.x+ox/d*min;p.z=o.z+oz/d*min;
            }
        }
        double r=Math.Sqrt(p.x*p.x+p.z*p.z),far=edge-BombRules.Body;
        if(r>far){p.x=p.x/r*far;p.z=p.z/r*far;}
    }
    // Trampolines throw a player across the ring. Nobody can tag or be tagged in the air.
    public bool Bounce(BombPlayer p,int seat,long t){
        // The speed tracks take the trampolines' place.
        if(p.hop!=null||t<p.padReady||twist=="tracks")return false;
        foreach(var pad in arena.pads){
            // The closing wall covers a trampoline as it reaches it.
            if(Math.Sqrt(pad.x*pad.x+pad.z*pad.z)+BombRules.PadRadius>edge)continue;
            double dx=p.x-pad.x,dz=p.z-pad.z;
            if(dx*dx+dz*dz<BombRules.PadRadius*BombRules.PadRadius){
                p.hop=new BombPlayer.Hop{fx=p.x,fz=p.z,tx=pad.tx,tz=pad.tz,start=t,end=t+BombRules.Flight};
                Note(t,"jump",seat,-1,pad.x,pad.z);
                return true;
            }
        }
        return false;
    }
    (double,double) Aim(int seat,long t){
        var me=players[seat];
        int mine=JokerOf(seat);
        double dx=0,dz=0;
        if(mine>=0){
            var j=jokers[mine];
            int best=-1;double near=1e9;
            for(int i=0;i<players.Length;i++){
                var o=players[i];
                if(i==seat||!o.alive||JokerOf(i)>=0||o.Airborne(t))continue;
                if(j.Blocks(i,t))continue;
                // Nobody chases a shield or a shadow while there is someone else.
                double ox=o.x-me.x,oz=o.z-me.z,d=ox*ox+oz*oz+(t<o.shieldUntil||t<o.vanishUntil?400:0);
                if(d<near){near=d;best=i;}
            }
            BotPower(seat,t,1e9);
            if(best>=0){
                var o=players[best];
                dx=o.x+o.vx*.3-me.x;dz=o.z+o.vz*.3-me.z;
            }
        }else{
            double sight=twist=="dark"?BombRules.DarkSight:81;
            double scare=BombRules.BotScare*BombRules.BotScare;bool scared=false;
            for(int i=0;i<players.Length;i++){
                if(JokerOf(i)<0||!players[i].alive)continue;
                var o=players[i];
                double ox=me.x-o.x,oz=me.z-o.z,d=ox*ox+oz*oz;
                // A holder nobody can see gets close before anyone runs.
                if(t<o.vanishUntil&&d>=4)continue;
                if(d<sight&&d>1e-6){dx+=ox/d*4;dz+=oz/d*4;}
                if(d<scare&&!jokers[JokerOf(i)].Blocks(seat,t)){scare=d;scared=true;}
            }
            if(t>=me.wanderUntil){
                double rx=rng.Next()*2-1,rz=rng.Next()*2-1,l=Math.Sqrt(rx*rx+rz*rz);
                if(l<.1){rx=1;rz=0;l=1;}
                me.wx=rx/l;me.wz=rz/l;me.wanderUntil=t+800+rng.Int(900);
            }
            dx+=me.wx*.35;dz+=me.wz*.35;
            double r=Math.Sqrt(me.x*me.x+me.z*me.z),soft=edge-2.5;
            if(r>soft){dx-=me.x/r*(r-soft)*.6;dz-=me.z/r*(r-soft)*.6;}
            if(scared&&t>=me.shieldUntil){
                if(t>=me.dodgeReady&&rng.Next()<BombRules.BotDodge)Dodge(seat,dx,dz,t);
                if(t>=me.safeUntil)BotPower(seat,t,scare);
            }
        }
        double len=Math.Sqrt(dx*dx+dz*dz);
        if(len<1e-6)return (0,0);
        if(twist!="ice")return (dx/len,dz/len);
        // On ice, steer against the slide as well.
        dx=dx/len*BombRules.Run*BombRules.IceRun-me.vx*.7;dz=dz/len*BombRules.Run*BombRules.IceRun-me.vz*.7;len=Math.Sqrt(dx*dx+dz*dz);
        return len<1e-6?(0,0):(dx/len,dz/len);
    }
    void Hazards(long t){
        for(int k=0;k<pies.Count;k++){
            var pie=pies[k];
            if(pie.land>t)continue;
            pies.RemoveAt(k--);
            Note(t,"splat",pie.by,-1,pie.x,pie.z);
            for(int i=0;i<players.Length;i++){
                var p=players[i];
                // A roof pie trips whoever it hits, but a dodge rolls clear of it.
                if(!p.alive||p.Airborne(t)||pie.by<0&&t<p.safeUntil)continue;
                double dx=p.x-pie.x,dz=p.z-pie.z;
                if(dx*dx+dz*dz<BombRules.PieRadius*BombRules.PieRadius){p.piedUntil=t+BombRules.Pied;if(pie.by>=0)Hit(p,pie.by,t,false);else if(t>=p.missUntil+BombRules.RainRest)p.missUntil=t+BombRules.Miss;Note(t,"pied",i,pie.by);}
            }
        }
        peels.RemoveAll(p=>p.until<=t);
        for(int i=0;i<players.Length;i++){
            var p=players[i];
            if(!p.alive||p.Airborne(t)||t<p.slipUntil||t<p.frozenUntil)continue;
            for(int k=0;k<peels.Count;k++){
                if(peels[k].land>t)continue;
                double dx=p.x-peels[k].x,dz=p.z-peels[k].z;
                if(dx*dx+dz*dz>=BombRules.PeelRadius*BombRules.PeelRadius)continue;
                double vx=p.vx,vz=p.vz,l=Math.Sqrt(vx*vx+vz*vz);
                if(l<1e-6){vx=dx;vz=dz;l=Math.Sqrt(vx*vx+vz*vz);}
                if(l<1e-6){vx=1;vz=0;l=1;}
                p.slipX=vx/l;p.slipZ=vz/l;p.slipUntil=t+BombRules.Slip;
                Hit(p,peels[k].by,t,true);Note(t,"slip",i,peels[k].by);peels.RemoveAt(k);
                break;
            }
        }
    }
    static void Hit(BombPlayer p,int by,long t,bool peel){p.hitBy=by;p.hitAt=t;p.hitPeel=peel;}
    // People pass the Joker by pressing Pass. Only bots pass by getting close.
    // It never goes straight back to the player who just passed it.
    void Passes(long t){
        foreach(var j in jokers){
            if(!j.apart&&j.from>=0){
                var a=players[j.holder];var b=players[j.from];
                double ax=a.x-b.x,az=a.z-b.z,far=BombRules.Reach+BombRules.Apart;
                if(!b.alive||ax*ax+az*az>far*far)j.apart=true;
            }
        }
        foreach(var j in jokers){
            if(t>=j.explodeAt||t<j.passedAt+BombRules.CatchFreeze)continue;
            var h=players[j.holder];
            if(!h.bot||h.Airborne(t)||t<h.missUntil||t<h.frozenUntil)continue;
            double arm=t<h.longUntil&&t>=h.longUntil-BombRules.Long+BombRules.BotWind?BombRules.LongReach:BombRules.Tag;
            int best=-1;double near=arm*arm;bool dodged=false;
            for(int i=0;i<players.Length;i++){
                var o=players[i];
                if(i==j.holder||!o.alive||JokerOf(i)>=0||o.Airborne(t))continue;
                if(j.Blocks(i,t))continue;
                double dx=o.x-h.x,dz=o.z-h.z,d=dx*dx+dz*dz;
                // Bots can see a shield, so they never try one.
                if(t<o.shieldUntil)continue;
                if(t<o.safeUntil){if(d<BombRules.Tag*BombRules.Tag)dodged=true;}
                else if(d<near){near=d;best=i;}
            }
            if(best>=0)Pass(j,best,t);
            else if(dodged)Miss(j.holder,t);
        }
    }
    // The nearest runner this holder may pass to within reach, or -1. Everyone is where at() says.
    public int Near(int seat,long t,double reach,Func<int,(double x,double z)> at){
        int k=phase=="live"?JokerOf(seat):-1;
        if(k<0||t<jokers[k].passedAt+BombRules.CatchFreeze||!players[seat].alive||players[seat].Airborne(t)||t<players[seat].missUntil||t<players[seat].frozenUntil)return -1;
        if(t<players[seat].longUntil)reach*=BombRules.LongReach/BombRules.Reach;
        var (hx,hz)=at(seat);
        int best=-1;double near=reach*reach;
        for(int i=0;i<players.Length;i++){
            if(i==seat||!players[i].alive||JokerOf(i)>=0||players[i].Airborne(t)||t<players[i].safeUntil||t<players[i].shieldUntil||jokers[k].Blocks(i,t))continue;
            var (x,z)=at(i);
            double d=(x-hx)*(x-hx)+(z-hz)*(z-hz);
            if(d<near){near=d;best=i;}
        }
        return best;
    }
    public void Pass(BombJoker j,int to,long t){
        var h=players[j.holder];int far=t<h.longUntil?1:0;
        h.longUntil=0;
        // Return to sender: it comes straight back, and the one who passed it stumbles.
        if(t<players[to].mirrorUntil){h.missUntil=t+BombRules.Miss;j.passedAt=t;Note(t,"bounce",j.holder,to,far);return;}
        Note(t,"pass",j.holder,to,far);
        j.from=j.holder;j.holder=to;j.passedAt=t;j.apart=false;
        // A pie or peel that got them caught earns its thrower a point.
        var p=players[to];int by=p.hitBy;
        if(by>=0&&t-p.hitAt<=BombRules.Assist&&!players[by].alive){players[by].points++;players[by].assists++;Note(t,"assist",by,to,p.hitPeel?1:0);}
        p.hitBy=-1;
    }
    // The room waits a quarter second after the fuse ends before the blast
    // counts, so a press made in time on a slow phone still passes it.
    void Explosions(long t){
        for(int k=0;k<jokers.Count;k++){
            var j=jokers[k];
            if(t<j.explodeAt+BombRules.Grace)continue;
            var p=players[j.holder];
            jokers.RemoveAt(k--);
            int outs=players.Count(q=>!q.alive);
            p.alive=false;p.hop=null;p.vx=p.vz=0;p.points+=outs;p.throwReady=t+1500;
            Note(t,"boom",j.holder,-1,p.x,p.z);
        }
        int alive=Alive;
        if(alive<=1){
            phase="roundEnd";deadline=t+BombRules.RoundEnd;jokers.Clear();
            winner=Array.FindIndex(players,p=>p.alive);
            if(winner>=0){players[winner].wins++;players[winner].points+=players.Length-1;}
            Note(t,"win",winner);
        }else{
            if(duelAt==0&&alive==2){duelAt=t;Note(t,"duel");}
            Arm(t);
        }
    }
    // Bots who are out throw from the stands, like everyone else who is out.
    void Stands(long t){
        var alive=Enumerable.Range(0,players.Length).Where(i=>players[i].alive).ToList();
        for(int i=0;i<players.Length;i++){
            var p=players[i];
            if(p.alive||!p.bot||t<p.throwReady||alive.Count==0)continue;
            var target=players[alive[rng.Int(alive.Count)]];
            if(rng.Next()<.65)Throw(i,"pie",target.x+target.vx*.7,target.z+target.vz*.7,t);
            else Throw(i,"peel",target.x+target.vx*.7,target.z+target.vz*.7,t);
            p.throwReady+=rng.Int(2500);
        }
    }
    // Pies from the roof: half of them where someone is heading, the rest anywhere.
    void Rain(long t){
        if(t<rainAt)return;
        rainAt=t+(players.Length>BombRules.SmallSeats?BombRules.RainGap:BombRules.RainSmall);
        var live=Enumerable.Range(0,players.Length).Where(i=>players[i].alive).ToList();
        double x=0,z=0,far=edge;
        if(rng.Next()<.5){var p=players[live[rng.Int(live.Count)]];x=p.x+p.vx*.6;z=p.z+p.vz*.6;far=2;}
        x+=(rng.Next()*2-1)*far;z+=(rng.Next()*2-1)*far;
        double r=Math.Sqrt(x*x+z*z),max=edge-BombRules.Body;
        if(r>max){x=x/r*max;z=z/r*max;}
        pies.Add((x,z,t,t+BombRules.RainFall,-1));
    }
    void Finish(long t){
        phase="finished";
        Note(t,"finished",Standings()[0]);
    }
    // Most round wins, then most points, then seat order. Points: one for each player outlasted, one for each assist.
    public int[] Standings()=>Enumerable.Range(0,players.Length)
        .OrderByDescending(i=>players[i].wins).ThenByDescending(i=>players[i].points).ThenBy(i=>i).ToArray();
}
