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
    // Called every frame with the stick or keys, -1..1 on each axis.
    public abstract void Frame(double dx,double dz);
    // A pie or peel from the stands, aimed at an arena point.
    public abstract bool Throw(string kind,double x,double z);
    public BombPlayer Me=>match.players[me];
    public bool Holding=>match.JokerOf(me)>=0;
    public int ThrowCooldown=>Math.Max(0,(int)(Me.throwReady-Now));
    // Where to draw each runner this frame. Practice draws the match itself.
    public virtual (double x,double z) Place(int seat)=>(match.players[seat].x,match.players[seat].z);
    // A line for the top of the screen.
    public string Banner(){
        var m=match;long t=Now;
        switch(m.phase){
            case "ready":return "Round "+m.round+" of "+BombRules.Rounds+"   /   Get ready   "+Math.Max(1,(m.deadline-t+999)/1000);
            case "roundEnd":return m.winner>=0?(m.winner==me?"You win the round":m.players[m.winner].name+" wins the round"):"Round over";
            case "finished":return "Match over";
        }
        if(!Me.alive)return "You're out   /   Throw pies and peels from the stands";
        int mine=m.JokerOf(me);
        if(mine>=0){
            var j=m.jokers[mine];
            if(j.from>=0&&t<j.passedAt+BombRules.NoTagBack)return "You have the Joker!   /   Pass it on, but not back to "+m.players[j.from].name;
            return "You have the Joker!   /   Touch someone to pass it on";
        }
        return "Round "+m.round+" of "+BombRules.Rounds+"   /   "+m.Alive+" left   /   Keep away from the Joker";
    }
}

sealed class BombPlay : BombScene {
    readonly Func<long> clock;
    public BombPlay(BombMatch match,Func<long> clock){this.match=match;this.clock=clock;me=0;}
    public override long Now=>clock();
    public override void Frame(double dx,double dz){
        match.Steer(me,dx,dz);
        match.Advance(clock());
    }
    public override bool Throw(string kind,double x,double z)=>match.Throw(me,kind,x,z,Now);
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
    string arena="ring";
    BombPlay play;
    string[] lastNames;
    BombRoom online;
    public BombPractice(string avatar,Func<long> now=null,Action exit=null){
        var watch=System.Diagnostics.Stopwatch.StartNew();
        clock=now??(()=>watch.ElapsedMilliseconds);
        PracticeSeats.Equip(actors,avatar);
        chosen=avatar;this.exit=exit;
        web=RoomLink.Open?.Invoke("joker-bomb");
    }
    public BombScene Scene=>play;
    string[] Names(int n)=>new[]{"You"}.Concat(BotNames.Take(n-1)).ToArray();
    void Start(){
        var names=Names(count);
        var bots=names.Select((_,i)=>i>0).ToArray();
        var match=new BombMatch(BombArena.Named(arena),names,actors.Take(count).ToArray(),bots,(uint)random.Next(),clock());
        play=new BombPlay(match,clock);
        lastNames=names;
    }
    int Add(List<string> labels,string label,Action fn){labels.Add(label);actions.Add(fn);return actions.Count-1;}
    public const string About="Don't be holding the Joker when it explodes. Touch someone to pass it on, but never straight back. "+
        "The last one standing wins the round. Best of five. Players who are out throw pies and banana peels from the stands.";
    public PartyTable.View Step(int index){
        if(online!=null)return online.Step(index);
        if(index>=0&&index<actions.Count)actions[index]();
        if(online!=null)return online.Step(-1);
        actions.Clear();
        var labels=new List<string>();
        var view=new PartyTable.View{game="joker-bomb",title="JOKER BOMB"};
        if(play!=null){
            var m=play.match;
            m.Advance(clock());
            view.names=m.players.Select(p=>p.name).ToArray();
            view.actors=m.players.Select(p=>p.actor).ToArray();
            if(m.phase=="finished"){
                var order=m.Standings();
                view.phase="Joker Bomb   /   "+(order[0]==0?"You win the match!":m.players[order[0]].name+" wins the match");
                view.detail=string.Join("\n",order.Select((s,i)=>(i+1)+"    "+m.players[s].name+"    Rounds won "+m.players[s].wins+"    Players outlasted "+m.players[s].points));
                view.active=order[0];
                Add(labels,"Play again",Start);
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
        var seats=Names(count);
        view.names=seats;view.actors=actors.Take(count).ToArray();
        view.phase="Joker Bomb practice   /   "+count+" players   /   "+BombArena.Named(arena).name;
        view.detail=About+"\nMove with WASD or the arrow keys, or drag on the left of the screen. Drag on the right or use Q and E to turn.";
        Add(labels,"Start",Start);
        if(count<10)Add(labels,"Add bot",()=>count++);
        if(count>3)Add(labels,"Remove bot",()=>count--);
        Add(labels,"Arena: "+BombArena.Named(arena).name,()=>arena=arena=="ring"?"circus":"ring");
        if(web!=null)Add(labels,"Online room",()=>online=new BombRoom(web,RoomLink.SavedName(),chosen??actors[0],()=>online=null));
        if(exit!=null)Add(labels,"Card game",exit);
        view.options=labels.ToArray();
        return view;
    }
}
