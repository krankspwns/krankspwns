using System;
using System.Collections.Generic;
using System.Linq;

// What the 3D arena draws each frame, in practice or in a web room. The
// match holds everyone's place; the scene moves the local runner.
public abstract class BombScene {
    public BombMatch match;
    public int me;
    public bool online;
    public abstract long Now {get;}
    // Called every frame with the joystick, -1..1 on each axis.
    public abstract void Frame(double dx,double dz);
    // A pie or peel from the stands, aimed at an arena point.
    public abstract bool Throw(string kind,double x,double z);
    // The Pass button: who it would reach right now (-1 for nobody), and the press.
    public int PassTo=>match.Near(me,Now,BombRules.Reach,Place);
    public abstract bool Pass();
    // Pass was pressed and nobody came within reach: you stumble.
    public abstract void Miss();
    // A quick roll that Pass cannot catch, for runners without the Joker.
    public abstract bool Dodge(double dx,double dz);
    // The secret card: pick one before the round, use it once in it.
    public abstract bool Pick(string power);
    public abstract bool UsePower();
    public bool CanUse=>match.CanUse(me,Now);
    // Whether someone you can see is within reach, so a lit button never gives away a vanished runner.
    public bool PassLit{get{int to=PassTo;return to>=0&&Now>=match.players[to].vanishUntil;}}
    public int DodgeCooldown=>Math.Max(0,(int)(Me.dodgeReady-Now));
    public BombPlayer Me=>match.players[me];
    public bool Holding=>match.JokerOf(me)>=0;
    public int ThrowCooldown=>Math.Max(0,(int)(Me.throwReady-Now));
    // Where to draw each runner this frame. Practice draws the match itself.
    public virtual (double x,double z) Place(int seat)=>(match.players[seat].x,match.players[seat].z);
    // How high off the floor a trampoline has thrown them.
    public virtual double Lift(int seat)=>match.players[seat].Height(Now);
    // A line for the top of the screen.
    public string Banner(){
        var m=match;long t=Now;
        switch(m.phase){
            case "ready":return "Round "+m.round+" of "+m.rounds+"   /   Get ready";
            case "roundEnd":return m.winner>=0?(m.winner==me?"You win the round":m.players[m.winner].name+" wins the round"):"Round over";
            case "finished":return "Match over";
        }
        if(!Me.alive)return "You're out   /   Throw pies and peels from the stands";
        int mine=m.JokerOf(me);
        if(mine>=0){
            var j=m.jokers[mine];
            if(j.from>=0&&j.Blocks(j.from,t))return "You have the Joker!   /   Pass it on, but not back to "+m.players[j.from].name;
            return "You have the Joker!   /   Get close and press Pass";
        }
        return "Round "+m.round+" of "+m.rounds+"   /   "+m.Alive+" left   /   Keep away from the Joker";
    }
}

sealed class BombPlay : BombScene {
    readonly Func<long> clock;
    long offset;
    long? held;
    // Where everyone stood at the last two steps of the rules. They move 20 times
    // a second, so drawing goes smoothly from one to the other.
    (double x,double z,double h)[] was,now;
    public BombPlay(BombMatch match,Func<long> clock){this.match=match;this.clock=clock;me=0;was=new (double,double,double)[match.players.Length];now=Spots();was=now;}
    (double x,double z,double h)[] Spots()=>Enumerable.Range(0,match.players.Length).Select(i=>Spot(i,match.simAt)).ToArray();
    (double x,double z,double h) Spot(int seat,long t){
        var p=match.players[seat];
        if(!p.Airborne(t))return (p.x,p.z,0);
        double u=Math.Max(0,(t-p.hop.start)/(double)(p.hop.end-p.hop.start));
        return (p.hop.fx+(p.hop.tx-p.hop.fx)*u,p.hop.fz+(p.hop.tz-p.hop.fz)*u,p.Height(t));
    }
    (double x,double z,double h) Seen(int seat){
        if(held!=null)return Spot(seat,Now);
        var a=was[seat];var b=now[seat];
        // A new round puts everyone back at their start at once.
        if((a.x-b.x)*(a.x-b.x)+(a.z-b.z)*(a.z-b.z)>4)return b;
        double u=Math.Max(0,Math.Min(1,(Now-match.simAt)/(double)BombRules.Step));
        return (a.x+(b.x-a.x)*u,a.z+(b.z-a.z)*u,a.h+(b.h-a.h)*u);
    }
    public override (double x,double z) Place(int seat){var s=Seen(seat);return (s.x,s.z);}
    public override double Lift(int seat)=>Seen(seat).h;
    public override long Now=>held??clock()+offset;
    public override void Frame(double dx,double dz){
        if(held!=null)return;
        match.Steer(me,dx,dz);
        CatchUp();
    }
    // Play the steps that are due, keeping the last two for smooth drawing.
    internal void CatchUp(){
        if(held!=null)return;
        long t=Now;
        // After a long pause, catch up at once.
        if(t-match.simAt>1000){match.Advance(t);was=now=Spots();return;}
        while(match.simAt+BombRules.Step<=t){was=now;match.Advance(match.simAt+BombRules.Step);now=Spots();}
    }
    public override bool Throw(string kind,double x,double z)=>match.Throw(me,kind,x,z,Now);
    public override void Miss()=>match.Miss(me,Now);
    public override bool Dodge(double dx,double dz)=>match.Dodge(me,dx,dz,Now);
    public override bool Pick(string power)=>match.Pick(me,power,Now);
    public override bool UsePower()=>match.UsePower(me,Now);
    public override bool Pass(){
        int to=PassTo;
        if(to<0)return false;
        match.Pass(match.jokers[match.JokerOf(me)],to,Now);
        return true;
    }
    // The functional check moves practice time on and can hold a moment still
    // for a screenshot. Players never reach these.
    internal void Skip(long ms){Release();offset+=ms;match.Advance(Now);was=now=Spots();}
    internal void Hold(){held=Now;}
    internal void Release(){if(held!=null){offset=held.Value-clock();held=null;}}
}

// Staged moments for the functional check's screenshots.
public static class BombStage {
    public static readonly string[] Samples={"bomb-ring","bomb-holding","bomb-stands","bomb-casino","bomb-jump","bomb-finish"};
    public static bool Apply(BombScene scene,string sample){
        if(!(scene is BombPlay play))return false;
        var m=play.match;
        void Live(){if(m.phase=="ready"&&!play.Me.picked)play.Pick("shield");if(m.phase=="ready")play.Skip(Math.Max(0,m.deadline-play.Now)+BombRules.Step*2);}
        switch(sample){
            case "bomb-ring":
            case "bomb-casino":
                Live();play.Hold();
                return m.phase=="live"&&m.jokers.Count==BombRules.JokersFor(m.Alive)&&(sample=="bomb-ring")==(m.players.Length<=BombRules.SmallSeats);
            case "bomb-holding":{
                Live();
                var j=m.jokers[0];long t=play.Now;
                if(j.holder!=0){int other=m.JokerOf(0);if(other>=0)m.jokers[other].holder=j.holder;j.holder=0;}
                j.from=-1;j.apart=true;j.passedAt=t-BombRules.NoTagBack;j.startAt=t-7000;j.explodeAt=t+5000;
                play.Hold();
                return play.Holding&&j.Heat(play.Now)>=.5;
            }
            case "bomb-stands":{
                Live();
                var me=play.Me;long t=play.Now;
                int mine=m.JokerOf(0);
                if(mine>=0){int to=Array.FindIndex(m.players,p=>p!=me&&p.alive&&m.JokerOf(Array.IndexOf(m.players,p))<0);m.jokers[mine].holder=to;}
                me.alive=false;me.throwReady=t;
                var target=m.players.First(p=>p.alive);
                play.Throw("pie",target.x,target.z);
                play.Skip(BombRules.PieFlight/2);play.Hold();
                return !play.Me.alive&&m.pies.Count>0;
            }
            case "bomb-jump":{
                Live();
                var me=play.Me;var pad=m.arena.pads[0];
                me.x=pad.x;me.z=pad.z;me.padReady=0;
                play.Skip(BombRules.Step);
                play.Skip(BombRules.Flight/2-BombRules.Step);play.Hold();
                return me.Airborne(play.Now)&&me.Height(play.Now)>2;
            }
            case "bomb-finish":
                for(int i=0;i<900&&m.phase!="finished";i++)play.Skip(1000);
                return m.phase=="finished";
        }
        return false;
    }
}

// Local practice against bots. The web room (BombRoom) plays by the same rules.
public sealed class BombPractice {
    static readonly string[] BotNames={"Maple","Pip","Luna","Teddy","Mochi","Ray","Wren","Sage","Lou"};
    readonly string[] actors={"cat","fox","rabbit","owl","bear","panda","frog","dog","lion","koala"};
    readonly List<Action> actions=new();
    readonly Func<long> clock;
    readonly Action exit;
    readonly RoomLink web;
    readonly string chosen;
    readonly Random random=new();
    int count=6;
    int rounds=BombRules.Rounds;
    bool home=true;
    BombPlay play;
    string[] lastNames;
    BombRoom online;
    public BombPractice(string avatar,Func<long> now=null,Action exit=null){
        var watch=System.Diagnostics.Stopwatch.StartNew();
        clock=now??(()=>watch.ElapsedMilliseconds);
        PracticeSeats.Equip(actors,avatar);
        chosen=avatar;this.exit=exit;
        web=RoomLink.Open?.Invoke("joker-bomb");
        Home();
    }
    // The first screen. With a room service it is the room's own, which can create and join.
    void Home(){
        home=true;
        if(web!=null)online=new BombRoom(web,RoomLink.SavedName(),chosen??actors[0],()=>{online=null;home=false;},null,exit);
    }
    public BombScene Scene=>play;
    string[] Names(int n)=>new[]{"You"}.Concat(BotNames.Take(n-1)).ToArray();
    void Start(){
        var names=Names(count);
        var bots=names.Select((_,i)=>i>0).ToArray();
        var match=new BombMatch(BombArena.Named("casino",count),names,actors.Take(count).ToArray(),bots,(uint)random.Next(),clock(),rounds);
        play=new BombPlay(match,clock);
        lastNames=names;
    }
    int Add(List<string> labels,string label,Action fn){labels.Add(label);actions.Add(fn);return actions.Count-1;}
    public const string About="Don't be holding the Joker when it explodes. Get close to someone and press Pass, but never straight back. Without it, press Dodge to roll clear. "+
        "Before each round, pick a secret ability card to use once. The last one standing wins the round. Play 1, 3 or 5 rounds, with a different twist in every round after the first. Players who are out throw pies and peels from the stands.";
    public PartyTable.View Step(int index){
        if(online!=null){
            var room=online.Step(index);
            // Practice was chosen: show it now.
            return online!=null?room:Step(-1);
        }
        if(index>=0&&index<actions.Count)actions[index]();
        if(online!=null)return online.Step(-1);
        actions.Clear();
        var labels=new List<string>();
        var view=new PartyTable.View{game="joker-bomb",title="JOKER BOMB"};
        if(play!=null){
            var m=play.match;
            play.CatchUp();
            view.names=m.players.Select(p=>p.name).ToArray();
            view.actors=m.players.Select(p=>p.actor).ToArray();
            if(m.phase=="finished"){
                var order=m.Standings();
                view.phase="Joker Bomb   /   "+(order[0]==0?"You win the match!":m.players[order[0]].name+" wins the match");
                view.detail=string.Join("\n",order.Select((s,i)=>(i+1)+"    "+m.players[s].name+"    Rounds won "+m.players[s].wins+"    Points "+m.players[s].points));
                view.active=order[0];
                view.standings=order.Select(s=>new PartyTable.Standing{seat=s,name=m.players[s].name,wins=m.players[s].wins,points=m.players[s].points,me=s==0}).ToArray();
                view.goldPlusOne=Add(labels,"Play again",Start)+1;
                Add(labels,"Change setup",()=>play=null);
                if(exit!=null)Add(labels,"Card game",exit);
            }else{
                view.activity=play;
                view.poll=true;
                view.phase=play.Banner();
                view.detail=About;
                view.leavePlusOne=Add(labels,"End match",()=>play=null)+1;
            }
            view.options=labels.ToArray();
            return view;
        }
        if(home){
            view.names=new[]{"You"};view.actors=new[]{chosen??actors[0]};
            view.phase="Joker Bomb   /   3–10 players";view.detail=About;
            view.setup=new BombSetup{home=true,name="You"};
            view.goldPlusOne=Add(labels,"Practice",()=>home=false)+1;
            if(exit!=null)Add(labels,"Card game",exit);
            view.options=labels.ToArray();
            return view;
        }
        var seats=Names(count);
        view.setup=new BombSetup{rounds=rounds,host=true,seats=seats.Select((n,i)=>new BombSetup.Seat{name=n,bot=i>0,host=i==0,me=i==0}).ToArray()};
        view.names=seats;view.actors=actors.Take(count).ToArray();
        view.phase="Joker Bomb practice   /   "+count+" players   /   "+BombArena.Size(count);
        view.detail=About+"\nDrag the joystick to run. Drag anywhere else to turn.";
        view.goldPlusOne=Add(labels,"Start",Start)+1;
        if(count<10)Add(labels,"Add bot",()=>count++);
        if(count>3)Add(labels,"Remove bot",()=>count--);
        foreach(int n in BombRules.Lengths)Add(labels,BombSetup.Rounds(n),()=>rounds=n);
        Add(labels,"Back",Home);
        if(exit!=null)Add(labels,"Card game",exit);
        view.options=labels.ToArray();
        return view;
    }
}
