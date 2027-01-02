using System;
using System.Collections.Generic;
using System.Linq;

// Museum Hide and Seek: Thieves turn into exhibits and
// steal treasure while guards search the dark museum with torches. Touching a
// real exhibit rings the alarm and freezes the guard. A caught thief joins the
// guards. Teams swap after three minutes, and most treasure stolen wins.
//
// lib/museum-hide-rules.js is the room's copy of these rules. Both step the
// world in 50 ms slices with the same mulberry32 numbers and only + - * / and
// square roots, so a bot-only match plays out identically in practice and in
// a web room. prototypes/museum-hide/hunt-parity.cjs checks it.
public static class HuntRules {
    public const int Step=50,Hide=12000,Half=180000,HalfEnd=7000;
    public const double ThiefRun=4.9,GuardRun=4.5,Creep=1.0,BotPace=.92;
    public const double Body=.4,Prop=.45,Plinth=.55,Door=1.3,Wall=.15;
    public const double Copy=3.0,DoorClear=1.9;
    public const int DisguiseCool=2500;
    public const double Touch=1.7,TouchSlack=.5;
    public const int TouchCool=900,Freeze=4000,FreezeMore=2000,FreezeMax=10000,Gone=400;
    public const double Catch=1.05,CatchSlack=.45;
    public const int Rewind=300,Turn=4000;
    public const double Grab=1.5;
    public const int GrabTime=2000,Restock=4000,ShyTime=10000;
    public const double Shy=4.0,Torch=8.0,TorchCos=.88,Near=2.2;
    public const int Laser=3000,LaserGap=1500,Lit=3000;
    public static readonly string[] Kinds={"statue","vase","painting","armour","globe"};
    public static readonly string[] Loot={"Harbour painting","Golden record","Royal crown","Mantel clock","Carnival mask","Champion's medal","Star comic","Lucky football"};
    public static int LootCount(HuntMuseum mu,int thieves)=>Math.Min(mu.rooms-1,Math.Max(2,thieves));
    public static double Dist(double ax,double az,double bx,double bz)=>Math.Sqrt((ax-bx)*(ax-bx)+(az-bz)*(az-bz));
    public static (double x,double z) Unit(double dx,double dz){
        double l=Math.Sqrt(dx*dx+dz*dz);
        return l<1e-6?(0,0):(dx/l,dz/l);
    }
}

// mulberry32, the same generator as the room's rules.
public sealed class HuntRng {
    uint a;
    public HuntRng(uint seed){a=seed;}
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

// Areas are rectangles between wall centre lines. A door joins areas a and b,
// and a is always the one on the lower-coordinate side.
public sealed class HuntMuseum {
    public sealed class Area {public string name;public double x0,z0,x1,z1,x,z;}
    public sealed class Door {public double x,z;public bool v,laser;public int a,b;}
    public sealed class Box {public double x0,z0,x1,z1;}
    public string id,name;
    public int kinds,fill,rooms,hall;
    public Area[] areas;
    public Door[] doors;
    public Box[] walls;
    public int[][] nextDoor;
    static Area A(string name,double x0,double z0,double x1,double z1)=>new Area{name=name,x0=x0,z0=z0,x1=x1,z1=z1,x=(x0+x1)/2,z=(z0+z1)/2};
    static Door D(double x,double z,int v,int a,int b,int laser=0)=>new Door{x=x,z=z,v=v!=0,a=a,b=b,laser=laser!=0};
    HuntMuseum Build(double[][] across,double[][] down){
        const double W=HuntRules.Wall;
        var list=new List<Box>();
        void Pieces(double[] d,Action<double,double> add){
            double at=d[1];
            for(int i=3;i<d.Length;i++){add(at,d[i]-HuntRules.Door);at=d[i]+HuntRules.Door;}
            add(at,d[2]);
        }
        foreach(var d in across)Pieces(d,(p,q)=>list.Add(new Box{x0=p-W,z0=d[0]-W,x1=q+W,z1=d[0]+W}));
        foreach(var d in down)Pieces(d,(p,q)=>list.Add(new Box{x0=d[0]-W,z0=p-W,x1=d[0]+W,z1=q+W}));
        walls=list.ToArray();
        // First door on the shortest way from every area to every other.
        nextDoor=new int[areas.Length][];
        for(int from=0;from<areas.Length;from++){
            var via=new int[areas.Length];Array.Fill(via,-1);
            var found=new bool[areas.Length];found[from]=true;
            var queue=new Queue<int>();queue.Enqueue(from);
            while(queue.Count>0){
                int at=queue.Dequeue();
                for(int k=0;k<doors.Length;k++){
                    int to=doors[k].a==at?doors[k].b:doors[k].b==at?doors[k].a:-1;
                    if(to<0||found[to])continue;
                    found[to]=true;via[to]=at==from?k:via[at];queue.Enqueue(to);
                }
            }
            nextDoor[from]=via;
        }
        return this;
    }
    // Three plain rooms and a hallway: the test the proposal asks for first.
    static readonly HuntMuseum plain=new HuntMuseum{id="plain",name="Test rooms",kinds=3,fill=7,rooms=3,hall=3,
        areas=new[]{A("West room",-15,-5,-5,5),A("Middle room",-5,-5,5,5),A("East room",5,-5,15,5),A("Hallway",-15,5,15,9)},
        doors=new[]{D(-5,0,1,0,1),D(5,0,1,1,2),D(-10,5,0,0,3),D(0,5,0,1,3),D(10,5,0,2,3)}}.Build(
        new[]{new double[]{-5,-15,15},new double[]{5,-15,15,-10,0,10},new double[]{9,-15,15}},
        new[]{new double[]{-15,-5,9},new double[]{-5,-5,5,0},new double[]{5,-5,5,0},new double[]{15,-5,9}});
    // The museum at night: six rooms off a grand hall, with lasers that switch
    // on and off across the doors between neighbouring rooms.
    static readonly HuntMuseum full=new HuntMuseum{id="museum",name="Museum at night",kinds=5,fill=7,rooms=6,hall=6,
        areas=new[]{A("Statue Court",-19.5,2.5,-6.5,12.5),A("Crown Room",-6.5,2.5,6.5,12.5),A("Painting Gallery",6.5,2.5,19.5,12.5),
            A("Armoury",-19.5,-12.5,-6.5,-2.5),A("Map Room",-6.5,-12.5,6.5,-2.5),A("Vase Room",6.5,-12.5,19.5,-2.5),
            A("Grand Hall",-19.5,-2.5,19.5,2.5)},
        doors=new[]{D(-13,2.5,0,6,0),D(0,2.5,0,6,1),D(13,2.5,0,6,2),D(-13,-2.5,0,3,6),D(0,-2.5,0,4,6),D(13,-2.5,0,5,6),
            D(-6.5,7.5,1,0,1,1),D(6.5,7.5,1,1,2,1),D(-6.5,-7.5,1,3,4,1),D(6.5,-7.5,1,4,5,1)}}.Build(
        new[]{new double[]{-12.5,-19.5,19.5},new double[]{-2.5,-19.5,19.5,-13,0,13},new double[]{2.5,-19.5,19.5,-13,0,13},new double[]{12.5,-19.5,19.5}},
        new[]{new double[]{-19.5,-12.5,12.5},new double[]{-6.5,-12.5,-2.5,-7.5},new double[]{-6.5,2.5,12.5,7.5},
            new double[]{6.5,-12.5,-2.5,-7.5},new double[]{6.5,2.5,12.5,7.5},new double[]{19.5,-12.5,12.5}});
    // The plain rooms are for checks. Players only ever see the museum.
    public static bool TestMaps;
    public static HuntMuseum Named(string id)=>id=="museum"?full:plain;
    public int AreaOf(double x,double z){
        for(int i=0;i<areas.Length;i++){var a=areas[i];if(x>=a.x0&&x<=a.x1&&z>=a.z0&&z<=a.z1)return i;}
        return hall;
    }
    // How far along a line the first wall stands, 0..1. Above 1 means none.
    public double Hit(double ax,double az,double bx,double bz){
        double dx=bx-ax,dz=bz-az,first=2;
        foreach(var w in walls){
            double lo=0,hi=1;bool miss=false;
            if(dx>-1e-9&&dx<1e-9){if(ax<w.x0||ax>w.x1)miss=true;}
            else{
                double p=(w.x0-ax)/dx,q=(w.x1-ax)/dx;
                if(Math.Min(p,q)>lo)lo=Math.Min(p,q);
                if(Math.Max(p,q)<hi)hi=Math.Max(p,q);
            }
            if(dz>-1e-9&&dz<1e-9){if(az<w.z0||az>w.z1)miss=true;}
            else{
                double p=(w.z0-az)/dz,q=(w.z1-az)/dz;
                if(Math.Min(p,q)>lo)lo=Math.Min(p,q);
                if(Math.Max(p,q)<hi)hi=Math.Max(p,q);
            }
            if(!miss&&lo<=hi&&lo<first)first=lo;
        }
        return first;
    }
    public bool Clear(double ax,double az,double bx,double bz)=>Hit(ax,az,bx,bz)>1;
    public bool NearDoor(double x,double z,double range){
        foreach(var d in doors){double ox=x-d.x,oz=z-d.z;if(ox*ox+oz*oz<range*range)return true;}
        return false;
    }
    // Exhibits face the middle of their room, in eighths of a turn from +z.
    public int Facing(double x,double z){
        var a=areas[AreaOf(x,z)];double dx=a.x-x,dz=a.z-z;
        double ax=dx<0?-dx:dx,az=dz<0?-dz:dz;
        if(ax<az*.4142)return dz>=0?0:4;
        if(az<ax*.4142)return dx>=0?2:6;
        return dz>=0?(dx>=0?1:7):(dx>=0?3:5);
    }
    // How far back a camera can sit from a player before a wall gets in the
    // way. It keeps a little clearance on both sides so no wall fills the view.
    public double CameraRoom(double x,double z,double dx,double dz,double want){
        double best=want;
        for(int side=-1;side<=1;side++){
            double ox=x-dz*.22*side,oz=z+dx*.22*side;
            double hit=Hit(ox,oz,ox+dx*(want+.35),oz+dz*(want+.35));
            if(hit<=1)best=Math.Min(best,hit*(want+.35)-.35);
        }
        return Math.Max(.5,best);
    }
}

public sealed class HuntProp {public int id,kind,yaw,seat=-1;public double x,z;}
public sealed class HuntLoot {public int id,room,kind,watched;}
public sealed class HuntEvent {
    public int seq,a=-1,b=-1;public long t;public string kind;public double x,z;
}

public sealed class HuntPlayer {
    public string id,name,actor;
    public int seat,team,prop,stolen,catches,wrong,alarms;
    public bool bot,remote,turned,hidden;
    public bool thief;
    public double x,z,vx,vz,ix,iz,fx,fz=1;
    public long propReady,touchReady,frozenUntil,caughtUntil,litUntil,movedAt;
    public int grab;
    // What a bot has in mind.
    public int goal,check,stuck;
    public double px,pz,cx,cz,sx,sz;
    public long calmAt,spookedUntil,fleeUntil,clueUntil,sideUntil;
    public int Star=>stolen*2+catches;
}

public sealed partial class HuntMatch {
    public readonly HuntMuseum museum;
    public readonly HuntPlayer[] players;
    public readonly List<HuntProp> props=new();
    public readonly List<HuntLoot> loot=new();
    public readonly List<HuntEvent> events=new();
    public readonly int[] score=new int[2],lost=new int[2];
    readonly List<(long at,int not)> restock=new();
    readonly List<(int id,int seat,long until)> gone=new();
    public readonly HuntRng rng;
    public string phase="hide";
    public int half=1,winner=-1;
    public long deadline,began,simAt;
    int seq,lootId;
    public HuntMatch(HuntMuseum museum,string[] names,string[] actors,bool[] bots,uint seed,long start,bool guardFirst=false){
        if(names.Length<4||names.Length>12||names.Length%2!=0)throw new ArgumentOutOfRangeException(nameof(names));
        this.museum=museum;
        rng=new HuntRng(seed);
        players=names.Select((n,i)=>new HuntPlayer{id="p"+i,seat=i,name=n,actor=actors[i],bot=bots[i],movedAt=start}).ToArray();
        // Deal people first and bots second, so both teams get their share of each.
        int k=0;
        foreach(bool bot in new[]{false,true}){
            var some=players.Where(p=>p.bot==bot).ToList();
            while(some.Count>0){int pick=rng.Int(some.Count);some[pick].team=(k+++(guardFirst?1:0))%2;some.RemoveAt(pick);}
        }
        simAt=start;
        BeginHalf(start);
    }
    // A copy of a web room's match for drawing. The room's rules move it.
    internal HuntMatch(HuntMuseum museum,HuntPlayer[] players){this.museum=museum;this.players=players;rng=new HuntRng(1);}
    public bool Over=>phase=="halfEnd"||phase=="finished";
    public int Thieves=>players.Count(p=>p.thief);
    void Note(long t,string kind,int a=-1,int b=-1,double x=0,double z=0){
        events.Add(new HuntEvent{seq=++seq,t=t,kind=kind,a=a,b=b,x=x,z=z});
        if(events.Count>60)events.RemoveAt(0);
    }
    int PropId(){
        while(true){int id=1000+rng.Int(900000);if(!props.Any(o=>o.id==id)&&!gone.Any(o=>o.id==id))return id;}
    }
    // Twelve places to stand an exhibit in each room, clear of the doors and the plinth.
    static readonly double[,] Spots={{-.36,-.36},{.36,-.36},{-.36,.36},{.36,.36},{-.2,-.37},{.2,-.37},{-.2,.37},{.2,.37},{-.38,-.19},{-.38,.19},{.38,-.19},{.38,.19}};
    void BeginHalf(long t){
        phase="hide";deadline=t+HuntRules.Hide;began=deadline;
        props.Clear();loot.Clear();restock.Clear();gone.Clear();
        for(int r=0;r<museum.rooms;r++){
            var a=museum.areas[r];
            var free=Enumerable.Range(0,Spots.GetLength(0)).ToList();
            for(int k=0;k<museum.fill;k++){
                int pick=rng.Int(free.Count),spot=free[pick];free.RemoveAt(pick);
                double x=a.x+Spots[spot,0]*(a.x1-a.x0)+rng.Next()*.5-.25;
                double z=a.z+Spots[spot,1]*(a.z1-a.z0)+rng.Next()*.5-.25;
                int id=PropId(),kind=rng.Int(museum.kinds);
                props.Add(new HuntProp{id=id,kind=kind,x=x,z=z,yaw=museum.Facing(x,z)});
            }
        }
        int thieves=half==1?0:1,g=0,h=0,count=players.Length/2;
        var hall=museum.areas[museum.hall];
        foreach(var p in players){
            p.thief=p.team==thieves;p.turned=p.hidden=false;
            p.vx=p.vz=p.ix=p.iz=0;p.prop=0;p.propReady=p.touchReady=p.frozenUntil=p.caughtUntil=p.litUntil=0;
            p.grab=0;p.alarms=0;p.movedAt=t;p.goal=0;p.check=0;p.clueUntil=0;p.calmAt=0;p.spookedUntil=0;p.fleeUntil=0;p.stuck=0;p.sideUntil=0;
            if(!p.thief){
                p.x=hall.x+((g+.5)/count-.5)*12;p.z=hall.z;p.fx=0;p.fz=-1;g++;
                p.px=p.x;p.pz=p.z;
            }else{
                var a=museum.areas[h%museum.rooms];
                p.x=a.x+(h<museum.rooms?-1.8:1.8);p.z=a.z;p.fx=0;p.fz=1;h++;
                var room=museum.areas[rng.Int(museum.rooms)];p.px=room.x;p.pz=room.z;
            }
        }
        int want=HuntRules.LootCount(museum,count);
        for(int k=0;k<want;k++)Stock(-1,t);
        Note(t,"half",half);
    }
    // Put a treasure in a room that has none, and never straight back in the last one.
    int Stock(int not,long t){
        var free=new List<int>();
        for(int r=0;r<museum.rooms;r++)if(r!=not&&!loot.Any(o=>o.room==r))free.Add(r);
        if(free.Count==0)return -1;
        int room=free[rng.Int(free.Count)];
        loot.Add(new HuntLoot{id=++lootId,room=room,kind=rng.Int(8)});
        Note(t,"stock",room);
        return room;
    }
    public void Settle(HuntPlayer p){
        HitWalls(p);
        for(int i=0;i<museum.rooms;i++)HitRound(p,museum.areas[i].x,museum.areas[i].z,HuntRules.Plinth);
        // A disguised thief is as solid as the real thing, so bumping into it gives nothing away.
        foreach(var o in props)if(o.seat!=p.seat)HitRound(p,o.x,o.z,HuntRules.Prop);
        HitWalls(p);
    }
    void HitWalls(HuntPlayer p){
        foreach(var w in museum.walls){
            double cx=p.x<w.x0?w.x0:p.x>w.x1?w.x1:p.x,cz=p.z<w.z0?w.z0:p.z>w.z1?w.z1:p.z;
            double ox=p.x-cx,oz=p.z-cz,d=Math.Sqrt(ox*ox+oz*oz);
            if(d>=HuntRules.Body)continue;
            if(d>1e-9){p.x=cx+ox/d*HuntRules.Body;p.z=cz+oz/d*HuntRules.Body;continue;}
            double l=p.x-w.x0,r=w.x1-p.x,b=p.z-w.z0,f=w.z1-p.z;
            if(l<=r&&l<=b&&l<=f)p.x=w.x0-HuntRules.Body;
            else if(r<=b&&r<=f)p.x=w.x1+HuntRules.Body;
            else if(b<=f)p.z=w.z0-HuntRules.Body;
            else p.z=w.z1+HuntRules.Body;
        }
    }
    static void HitRound(HuntPlayer p,double x,double z,double r){
        double ox=p.x-x,oz=p.z-z,d=Math.Sqrt(ox*ox+oz*oz),min=r+HuntRules.Body;
        if(d>=min)return;
        if(d<1e-9){ox=1;oz=0;d=1;}
        p.x=x+ox/d*min;p.z=z+oz/d*min;
    }
    // --- Seeing ---
    // A guard sees what is close, and what the torch reaches with no wall between.
    public bool Sees(HuntPlayer g,double x,double z){
        double dx=x-g.x,dz=z-g.z,d=Math.Sqrt(dx*dx+dz*dz);
        if(d>HuntRules.Torch)return false;
        if(d>HuntRules.Near&&(dx*g.fx+dz*g.fz)/d<HuntRules.TorchCos)return false;
        return museum.Clear(g.x,g.z,x,z);
    }
    public bool Seen(HuntPlayer p,long t){
        if(t<p.litUntil)return true;
        foreach(var g in players)if(!g.thief&&t>=g.caughtUntil&&Sees(g,p.x,p.z))return true;
        return false;
    }
    // Lasers take turns: three seconds on, three seconds off.
    public bool LaserOn(int k,long t)=>phase=="live"&&(t-began+k*HuntRules.LaserGap)%(HuntRules.Laser*2)<HuntRules.Laser;
    // --- What a player can do ---
    // The exhibit a thief would copy from here, or null with nothing close enough.
    public HuntProp CopyOf(int seat){
        var p=players[seat];HuntProp best=null;double near=HuntRules.Copy;
        foreach(var o in props){
            if(o.seat>=0)continue;
            double d=HuntRules.Dist(p.x,p.z,o.x,o.z);
            if(d<near&&museum.Clear(p.x,p.z,o.x,o.z)){near=d;best=o;}
        }
        return best;
    }
    public bool Disguise(int seat,long t){
        var p=players[seat];
        if(!p.thief||p.prop!=0||t<p.propReady||!(phase=="live"||phase=="hide"))return false;
        if(museum.NearDoor(p.x,p.z,HuntRules.DoorClear))return false;
        var like=CopyOf(seat);
        if(like==null)return false;
        int id=PropId();
        props.Add(new HuntProp{id=id,kind=like.kind,x=p.x,z=p.z,yaw=museum.Facing(p.x,p.z),seat=seat});
        p.prop=id;p.grab=0;p.vx=p.vz=0;
        Note(t,"hide",seat,like.kind,p.x,p.z);
        return true;
    }
    public bool Reveal(int seat,long t){
        var p=players[seat];
        if(p.prop==0)return false;
        gone.Add((p.prop,seat,t+HuntRules.Gone));
        props.RemoveAll(o=>o.seat==seat);
        p.prop=0;p.propReady=t+HuntRules.DisguiseCool;
        Note(t,"drop",seat,-1,p.x,p.z);
        return true;
    }
    bool CatchThief(int guard,int seat,long t){
        var p=players[seat];
        if(!p.thief)return false;
        if(p.prop!=0){props.RemoveAll(o=>o.seat==seat);p.prop=0;}
        p.thief=false;p.turned=true;p.caughtUntil=t+HuntRules.Turn;p.touchReady=p.caughtUntil;p.grab=0;p.vx=p.vz=0;
        p.px=p.x;p.pz=p.z;p.check=0;p.clueUntil=0;
        players[guard].catches++;lost[p.team]++;
        Note(t,"catch",guard,seat,p.x,p.z);
        return true;
    }
    // A guard touches an exhibit: a thief is caught, the real thing rings the alarm.
    public bool Touch(int seat,int id,long t){
        var g=players[seat];
        if(phase!="live"||g.thief||t<g.frozenUntil||t<g.caughtUntil||t<g.touchReady)return false;
        double reach=HuntRules.Touch+(g.remote?HuntRules.TouchSlack:0);
        var o=props.Find(q=>q.id==id);
        if(o==null){
            // The thief moved off as this touch was on its way.
            int late=gone.FindIndex(q=>q.id==id&&t<=q.until);
            if(late<0)return false;
            var p=players[gone[late].seat];
            if(!p.thief||HuntRules.Dist(g.x,g.z,p.x,p.z)>reach+1.2)return false;
            g.touchReady=t+HuntRules.TouchCool;
            return CatchThief(seat,p.seat,t);
        }
        if(HuntRules.Dist(g.x,g.z,o.x,o.z)>reach)return false;
        g.touchReady=t+HuntRules.TouchCool;
        if(o.seat>=0)return CatchThief(seat,o.seat,t);
        // Every false alarm this half lasts two seconds longer, so trying everything never pays.
        g.frozenUntil=t+Math.Min(HuntRules.FreezeMax,HuntRules.Freeze+HuntRules.FreezeMore*g.alarms);
        g.touchReady=g.frozenUntil;g.wrong++;g.alarms++;g.vx=g.vz=0;
        Note(t,"wrong",seat,id,o.x,o.z);
        return true;
    }
    // --- The clock ---
    public void Steer(int seat,double dx,double dz,double fx,double fz){
        var p=players[seat];
        double d=Math.Sqrt(dx*dx+dz*dz);
        if(d>1){dx/=d;dz/=d;}
        p.ix=dx;p.iz=dz;
        var (ux,uz)=HuntRules.Unit(fx,fz);
        if(ux!=0||uz!=0){p.fx=ux;p.fz=uz;}
    }
    public void Advance(long now){
        int guard=0;
        while(simAt+HuntRules.Step<=now&&guard++<2400)Tick(simAt+=HuntRules.Step);
        if(simAt+HuntRules.Step<=now)simAt=now-now%HuntRules.Step;
    }
    void Tick(long t){
        if(phase=="finished")return;
        if(phase=="halfEnd"){
            if(t>=deadline){if(half>=2)Finish(t);else{half=2;BeginHalf(t);}}
            return;
        }
        gone.RemoveAll(o=>o.until<t);
        Move(t);
        if(phase=="hide"){
            if(t>=deadline){phase="live";deadline=t+HuntRules.Half;began=t;Note(t,"go");}
            return;
        }
        Lasers(t);Catches(t);Grabs(t);Watched(t);
        if(t>=deadline||Thieves==0){
            phase="halfEnd";deadline=t+HuntRules.HalfEnd;
            Note(t,"end",Thieves>0?0:1);
        }
    }
    public double Pace(HuntPlayer p){
        double v=!p.thief?HuntRules.GuardRun:p.prop!=0?HuntRules.Creep:HuntRules.ThiefRun;
        return p.bot?v*HuntRules.BotPace:v;
    }
    public bool Held(HuntPlayer p,long t)=>t<p.frozenUntil||t<p.caughtUntil||phase=="hide"&&!p.thief;
    void Move(long t){
        for(int i=0;i<players.Length;i++){
            var p=players[i];
            if(!p.remote){
                double dx=p.ix,dz=p.iz;
                if(Held(p,t))dx=dz=0;
                else if(p.bot)(dx,dz)=p.thief?ThiefBot(i,t):GuardBot(i,t);
                double v=Pace(p),ox=p.x,oz=p.z;
                p.vx=dx*v;p.vz=dz*v;
                p.x+=p.vx*HuntRules.Step/1000;p.z+=p.vz*HuntRules.Step/1000;
                Settle(p);
                if(p.bot)Unstick(p,ox,oz,t);
            }
            Carry(p,t);
        }
    }
    // A creeping exhibit moves with its thief, and falls apart in a doorway.
    void Carry(HuntPlayer p,long t){
        if(p.prop==0)return;
        if(museum.NearDoor(p.x,p.z,HuntRules.Door+.2)){Reveal(p.seat,t);return;}
        var o=props.Find(q=>q.seat==p.seat);
        o.x=p.x;o.z=p.z;
    }
    void Lasers(long t){
        for(int k=0;k<museum.doors.Length;k++){
            var d=museum.doors[k];
            if(!d.laser||!LaserOn(k,t))continue;
            foreach(var p in players){
                if(!p.thief||t<p.litUntil)continue;
                double across=d.v?p.x-d.x:p.z-d.z,along=d.v?p.z-d.z:p.x-d.x;
                if(across>-.4&&across<.4&&along>-HuntRules.Door&&along<HuntRules.Door){p.litUntil=t+HuntRules.Lit;Note(t,"laser",p.seat,k,d.x,d.z);}
            }
        }
    }
    // Running into a thief who is not disguised catches them.
    void Catches(long t){
        foreach(var g in players){
            if(g.thief||t<g.frozenUntil||t<g.caughtUntil)continue;
            foreach(var p in players){
                if(!p.thief||p.prop!=0)continue;
                if(HuntRules.Dist(g.x,g.z,p.x,p.z)<HuntRules.Catch&&museum.Clear(g.x,g.z,p.x,p.z))CatchThief(g.seat,p.seat,t);
            }
        }
    }
    // Stand by a treasure for two seconds, out of disguise, to take it.
    void Grabs(long t){
        foreach(var p in players){
            if(!p.thief||p.prop!=0){p.grab=0;continue;}
            int k=loot.FindIndex(q=>HuntRules.Dist(p.x,p.z,museum.areas[q.room].x,museum.areas[q.room].z)<HuntRules.Grab);
            if(k<0){p.grab=0;continue;}
            p.grab+=HuntRules.Step;
            if(p.grab<HuntRules.GrabTime)continue;
            var o=loot[k];loot.RemoveAt(k);
            var a=museum.areas[o.room];
            p.grab=0;p.stolen++;score[p.team]++;
            restock.Add((t+HuntRules.Restock,o.room));
            Note(t,"steal",p.seat,o.room,a.x,a.z);
            foreach(var g in players){
                if(g.thief||!g.bot||rng.Next()>=.6)continue;
                g.cx=a.x;g.cz=a.z;g.clueUntil=t+7000;g.check=0;
            }
        }
        for(int k=0;k<restock.Count;k++){
            if(restock[k].at>t)continue;
            var r=restock[k];restock.RemoveAt(k--);
            Stock(r.not,t);
        }
    }
    // A treasure guarded for ten seconds is carried off to another room, so
    // standing beside one is never the best plan.
    void Watched(long t){
        for(int k=0;k<loot.Count;k++){
            var o=loot[k];var a=museum.areas[o.room];
            bool near=players.Any(g=>!g.thief&&museum.AreaOf(g.x,g.z)==o.room&&HuntRules.Dist(g.x,g.z,a.x,a.z)<HuntRules.Shy);
            o.watched=near?o.watched+HuntRules.Step:0;
            if(o.watched<HuntRules.ShyTime)continue;
            int from=o.room;
            loot.RemoveAt(k--);
            int to=Stock(from,t);
            Note(t,"moved",from,to,a.x,a.z);
        }
    }
    void Finish(long t){
        phase="finished";
        winner=score[0]!=score[1]?(score[0]>score[1]?0:1):lost[0]!=lost[1]?(lost[0]<lost[1]?0:1):-1;
        Note(t,"finished",winner);
    }
    // Star of the night: two points a treasure, one a catch. Ties go to fewer
    // false alarms, then seat order.
    public int[] Standings()=>Enumerable.Range(0,players.Length).OrderByDescending(i=>players[i].Star).ThenBy(i=>players[i].wrong).ThenBy(i=>i).ToArray();
}
