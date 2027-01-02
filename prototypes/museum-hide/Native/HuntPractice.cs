using System;
using System.Collections.Generic;
using System.Linq;

// What the 3D museum draws each frame, in practice or in a web room.
public abstract class HuntScene {
    public HuntMatch match;
    public int me;
    public bool online;
    public abstract long Now {get;}
    // Called every frame: the stick or keys, then the way the player looks.
    public abstract void Frame(double dx,double dz,double fx,double fz);
    // The one action button: hide, step out, or check an exhibit.
    public abstract bool Act();
    public HuntPlayer Me=>match.players[me];
    public virtual (double x,double z) Place(int seat)=>(match.players[seat].x,match.players[seat].z);
    public virtual (double x,double z) PropPlace(HuntProp o)=>(o.x,o.z);
    // Guards never see a hidden thief, on screen or in a name tag.
    public virtual bool Shown(int seat){
        var p=match.players[seat];
        if(p.prop!=0)return false;
        if(!p.thief||Me.thief||match.Over)return true;
        return match.phase=="live"&&match.Seen(p,Now);
    }
    // Guards wait with their eyes shut while the thieves hide.
    public bool Blind=>match.phase=="hide"&&!Me.thief;
    static readonly string[] names={"statue","vase","painting","suit of armour","globe"};
    public static string Called(int kind)=>names[Math.Max(0,Math.Min(names.Length-1,kind))];
    // The exhibit in front of a guard, close enough to check.
    public HuntProp Target(){
        if(Me.thief||match.phase!="live")return null;
        HuntProp best=null;double near=HuntRules.Touch;
        foreach(var o in match.props){
            double dx=o.x-Me.x,dz=o.z-Me.z,d=Math.Sqrt(dx*dx+dz*dz);
            if(d<near&&d>1e-6&&(dx*Me.fx+dz*Me.fz)/d>.35){near=d;best=o;}
        }
        return best;
    }
    // What the action button says, and whether it would work now.
    public (string label,bool ready) Action(){
        var p=Me;long t=Now;
        if(match.Over)return ("",false);
        if(p.thief){
            if(p.prop!=0){var mine=match.props.Find(o=>o.id==p.prop);return ("Step out"+(mine==null?"":" of the "+Called(mine.kind)),true);}
            if(t<p.propReady)return ("Hide again in "+(p.propReady-t+999)/1000+" s",false);
            if(match.museum.NearDoor(p.x,p.z,HuntRules.DoorClear))return ("Too close to a door to hide",false);
            var like=match.CopyOf(me);
            return like==null?("Move near an exhibit to hide",false):("Hide as a "+Called(like.kind),true);
        }
        if(match.phase=="hide")return ("",false);
        if(t<p.caughtUntil)return ("You're a guard in "+(p.caughtUntil-t+999)/1000+" s",false);
        if(t<p.frozenUntil)return ("Frozen for "+(p.frozenUntil-t+999)/1000+" s",false);
        var o2=Target();
        return o2==null?("Walk up to an exhibit to check it",false):("Check the "+Called(o2.kind),t>=p.touchReady);
    }
    public static string Clock(long ms){long s=Math.Max(0,(ms+999)/1000);return s/60+":"+(s%60).ToString("00");}
    public string TeamName(int team)=>team==Me.team?"Your team":"Other team";
    // One line for the top of the screen.
    public string Banner(){
        var m=match;var p=Me;long t=Now,left=m.deadline-t;
        switch(m.phase){
            case "hide":return p.thief?"You're a thief   /   Find a good spot, guards come in "+Math.Max(0,(left+999)/1000):"You're a guard   /   The thieves are hiding, "+Math.Max(0,(left+999)/1000);
            case "halfEnd":return (m.Thieves==0?"Every thief was caught":"Time's up")+"   /   "+(m.half==1?"Teams swap sides in "+Math.Max(1,(left+999)/1000):"Counting the treasure");
            case "finished":return "The night is over";
        }
        string clock=Clock(left);
        if(p.thief)return clock+"   /   "+(p.prop!=0?"Hidden. Creep slowly, or stay still":p.grab>0?"Taking the treasure, stay close":"Steal from the gold plinths");
        if(t<p.caughtUntil)return clock+"   /   You were caught. You join the guards now";
        if(t<p.frozenUntil)return clock+"   /   False alarm! That one was real";
        return clock+"   /   "+m.Thieves+(m.Thieves==1?" thief":" thieves")+" left   /   "+(p.turned?"You help the guards now":"Run into a thief, or check an exhibit");
    }
}

sealed class HuntPlay : HuntScene {
    readonly Func<long> clock;
    long offset;
    long? held;
    public HuntPlay(HuntMatch match,Func<long> clock){this.match=match;this.clock=clock;me=0;}
    public override long Now=>held??clock()+offset;
    public override void Frame(double dx,double dz,double fx,double fz){
        if(held!=null)return;
        match.Steer(me,dx,dz,fx,fz);
        match.Advance(Now);
    }
    public override bool Act(){
        if(Me.thief)return Me.prop!=0?match.Reveal(me,Now):match.Disguise(me,Now);
        var o=Target();
        return o!=null&&match.Touch(me,o.id,Now);
    }
    // The functional check moves practice time on and can hold a moment still
    // for a screenshot. Players never reach these.
    internal void Skip(long ms){Release();offset+=ms;match.Advance(Now);}
    internal void Hold(){held=Now;}
    internal void Release(){if(held!=null){offset=held.Value-clock();held=null;}}
}

// Staged moments for the functional check's screenshots.
public static class HuntStage {
    public static readonly string[] Samples={"hunt-rooms","hunt-hidden","hunt-steal","hunt-torch","hunt-alarm","hunt-museum","hunt-laser","hunt-finish"};
    public static bool Apply(HuntScene scene,string sample){
        if(!(scene is HuntPlay play))return false;
        var m=play.match;var me=play.Me;
        void Live(){if(m.phase=="hide")play.Skip(Math.Max(0,m.deadline-play.Now)+HuntRules.Step*2);}
        void Put(HuntPlayer p,double x,double z,double fx,double fz){p.x=x;p.z=z;p.vx=p.vz=0;(p.fx,p.fz)=HuntRules.Unit(fx,fz);}
        HuntPlayer Guard()=>m.players.First(p=>!p.thief&&p!=me);
        // Stand a player in front of a room's exhibit that is away from the corners, so the
        // camera has space. Also returns the way into the room and along the wall.
        (HuntProp o,double ix,double iz,double ax,double az) Beside(int room,HuntPlayer p,double gap){
            var a=m.museum.areas[room];
            double Side(HuntProp q)=>Math.Min(Math.Abs(q.x-a.x),Math.Abs(q.z-a.z));
            var o=m.props.Where(q=>q.seat<0&&m.museum.AreaOf(q.x,q.z)==room).OrderBy(Side).ThenBy(q=>q.id).First();
            bool end=Math.Abs(o.x-a.x)>Math.Abs(o.z-a.z);
            double ix=end?(o.x<a.x?1:-1):0,iz=end?0:(o.z<a.z?1:-1),ax=end?0:(o.x<a.x?-1:1),az=end?(o.z<a.z?-1:1):0;
            Put(p,o.x+ix*gap,o.z+iz*gap,-ix,-iz);
            return (o,ix,iz,ax,az);
        }
        void Side(bool thief){
            // The fixture chooses whose eyes the camera borrows, whichever half is running.
            Live();
            if(me.thief==thief)return;
            var other=m.players.First(p=>p!=me&&p.thief==thief);
            other.thief=!thief;me.thief=thief;
            foreach(var p in new[]{me,other})if(p.prop!=0){m.props.RemoveAll(o=>o.seat==p.seat);p.prop=0;}
        }
        switch(sample){
            case "hunt-rooms":
            case "hunt-museum":
                Side(true);
                if(sample=="hunt-museum"){var a=m.museum.areas[m.museum.hall];Put(me,a.x-7,a.z-.4,1,.1);}else{var a=m.museum.areas[1];Put(me,a.x-1.7,a.z+.9,.3,1);}
                play.Hold();
                return m.phase=="live"&&me.thief&&(sample=="hunt-museum")==(m.museum.id=="museum");
            case "hunt-hidden":{
                Side(true);
                if(me.prop!=0)m.Reveal(0,play.Now);
                me.propReady=0;
                var at=Beside(0,me,1.05);
                bool ok=m.Disguise(0,play.Now);
                // A guard shines a torch straight at the thief, who hopes for the best.
                me.fx=at.ax;me.fz=at.az;
                var g=Guard();g.frozenUntil=g.caughtUntil=0;
                Put(g,me.x+at.ax*2.1+at.ix*.9,me.z+at.az*2.1+at.iz*.9,-at.ax*2.1-at.ix*.9,-at.az*2.1-at.iz*.9);
                play.Hold();
                return ok&&me.prop!=0;
            }
            case "hunt-steal":{
                Side(true);
                if(me.prop!=0)m.Reveal(0,play.Now);
                if(m.loot.Count==0)return false;
                var a=m.museum.areas[m.loot[0].room];
                Put(me,a.x-1.15,a.z-.4,1,.3);me.grab=HuntRules.GrabTime*2/3;
                play.Hold();
                return me.grab>0&&me.prop==0;
            }
            case "hunt-torch":{
                Side(false);
                me.frozenUntil=me.caughtUntil=0;
                var a=m.museum.areas[2];
                Put(me,a.x-.6,a.z+1.9,1,-.05);
                var p=m.players.First(q=>q.thief);
                if(p.prop!=0)m.Reveal(p.seat,play.Now);
                Put(p,a.x+2.9,a.z+1.7,.6,.8);p.vx=3;
                play.Hold();
                return !me.thief&&play.Shown(p.seat);
            }
            case "hunt-alarm":{
                Side(false);
                me.frozenUntil=me.caughtUntil=me.touchReady=0;
                var o=Beside(1,me,1.3).o;
                play.Hold();
                return m.Touch(0,o.id,play.Now)&&me.frozenUntil>play.Now;
            }
            case "hunt-laser":{
                Side(true);
                int k=Array.FindIndex(m.museum.doors,d=>d.laser);
                if(k<0)return false;
                for(int i=0;i<160&&!m.LaserOn(k,play.Now);i++)play.Skip(HuntRules.Step);
                Side(true);
                var d=m.museum.doors[k];
                if(me.prop!=0)m.Reveal(0,play.Now);
                Put(me,d.x-3.2,d.z-.6,1,.1);
                play.Hold();
                return m.phase=="live"&&m.LaserOn(k,play.Now);
            }
            case "hunt-finish":
                for(int i=0;i<1200&&m.phase!="finished";i++)play.Skip(1000);
                return m.phase=="finished";
        }
        return false;
    }
}

// Local practice against bots. The web room (HuntRoom) plays by the same rules.
public sealed class HuntPractice {
    [UnityEngine.RuntimeInitializeOnLoadMethod(UnityEngine.RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void Register()=>PartyTable.Register("museum-hide",avatar=>new HuntPractice(avatar).Step);
    static readonly string[] BotNames={"Finn","Lex","Pip","Milo","Ollie","Sam","Jo","Kai","Bo","Lee","Sky"};
    readonly string[] actors={"cat","fox","ninja","rabbit","lion","owl","dog","panda","bear","frog","koala","tiger"};
    readonly List<Action> actions=new();
    readonly Func<long> clock;
    readonly RoomLink web;
    readonly string chosen;
    readonly Random random=new();
    int count=6;
    string museum="museum";
    bool guard;
    HuntPlay play;
    HuntRoom online;
    public HuntPractice(string avatar,Func<long> now=null){
        var watch=System.Diagnostics.Stopwatch.StartNew();
        clock=now??(()=>watch.ElapsedMilliseconds);
        PracticeSeats.Equip(actors,avatar);
        chosen=avatar;
        web=RoomLink.Open?.Invoke("museum-hide");
    }
    public HuntScene Scene=>play;
    string[] Names(int n)=>new[]{"You"}.Concat(BotNames.Take(n-1)).ToArray();
    void Start(){
        var names=Names(count);
        var match=new HuntMatch(HuntMuseum.Named(museum),names,actors.Take(count).ToArray(),names.Select((_,i)=>i>0).ToArray(),(uint)random.Next(),clock(),guard);
        play=new HuntPlay(match,clock);
    }
    public const string About="Thieves turn into exhibits and steal treasure. Guards search with torches. Checking a real exhibit rings the alarm and freezes the guard. "+
        "A caught thief joins the guards. Teams swap after three minutes, and the most treasure wins.";
    // Shared by practice and web rooms.
    internal static string Result(HuntMatch m,int me)=>m.winner<0?"A draw, "+m.score[0]+" treasures each":
        (me>=0&&m.players[me].team==m.winner?"Your team wins the night!":(me>=0?"The other team wins":"Team "+(m.winner+1)+" wins"))+"   /   "+m.score[m.winner]+" to "+m.score[1-m.winner]+
        (m.score[0]==m.score[1]?", with fewer thieves caught":"");
    internal static string Tally(HuntMatch m)=>string.Join("\n",m.Standings().Select((s,i)=>(i+1)+"    "+m.players[s].name+"    Stolen "+m.players[s].stolen+
        "    Caught "+m.players[s].catches+"    False alarms "+m.players[s].wrong+(i==0?"    Star of the night":"")));
    public PartyTable.View Step(int index){
        if(online!=null)return online.Step(index);
        if(index>=0&&index<actions.Count)actions[index]();
        if(online!=null)return online.Step(-1);
        actions.Clear();
        var labels=new List<string>();
        int Add(string label,Action fn){labels.Add(label);actions.Add(fn);return actions.Count-1;}
        var view=new PartyTable.View{game="museum-hide",title="MUSEUM HIDE AND SEEK"};
        if(play!=null){
            var m=play.match;
            m.Advance(play.Now);
            view.names=m.players.Select(p=>p.name).ToArray();
            view.actors=m.players.Select(p=>p.actor).ToArray();
            if(m.phase=="finished"){
                view.phase=Result(m,0);
                view.detail=Tally(m);
                view.active=m.Standings()[0];
                Add("Play again",Start);
                Add("Change setup",()=>play=null);
            }else{
                view.activity=play;
                view.poll=true;
                view.phase=play.Banner();
                view.detail=About;
                view.leavePlusOne=Add("End match",()=>play=null)+1;
            }
            view.options=labels.ToArray();
            return view;
        }
        view.names=Names(count);view.actors=actors.Take(count).ToArray();
        view.phase="Museum Hide and Seek practice   /   "+count+" players   /   "+HuntMuseum.Named(museum).name;
        view.detail=About+"\nMove with WASD or the arrow keys, or drag at the bottom left. Drag elsewhere or use Q and E to look around. Space or the gold button hides you or checks an exhibit.";
        Add("Start",Start);
        if(count<12)Add("Two more players",()=>count+=2);
        if(count>4)Add("Two fewer players",()=>count-=2);
        if(HuntMuseum.TestMaps)Add("Museum: "+HuntMuseum.Named(museum).name,()=>museum=museum=="plain"?"museum":"plain");
        Add(guard?"Start as: Guard":"Start as: Thief",()=>guard=!guard);
        if(web!=null)Add("Online room",()=>online=new HuntRoom(web,RoomLink.SavedName(),chosen??actors[0],()=>online=null));
        view.options=labels.ToArray();
        return view;
    }
}
