using System;

// What a player may know about the Joker, apart from Unity so the checks cover it.
public static class BombLook {
    // The fuse shows as a mood, never as a countdown. lib/joker-bomb-rules.js
    // sends .2, .6 or .9 for these.
    public static readonly string[] Moods={"Calm","Angry","About to blow!"};
    public static int Mood(double heat)=>heat>=.8?2:heat>=.45?1:0;
    // Where a Joker is from a runner whose camera faces yaw degrees: the bearing
    // (0 ahead, 90 right, 180 behind) and how near it is, 0 to 1.
    public const double Far=15,Touching=2;
    public static (double bearing,double near) Danger(double x,double z,double jokerX,double jokerZ,double yaw){
        double dx=jokerX-x,dz=jokerZ-z,d=Math.Sqrt(dx*dx+dz*dz);
        double bearing=Math.Atan2(dx,dz)*180/Math.PI-yaw;
        bearing-=360*Math.Floor((bearing+180)/360);
        return (bearing,Math.Max(0,Math.Min(1,(Far-d)/(Far-Touching))));
    }
    // What each round's mode is called, and what to do about it.
    public static (string name,string line) Twist(string id)=>id switch{
        "dark"=>("Lights out","You only see what is near you. Listen for the Joker."),
        "quick"=>("Quick fuse","Every Joker blows much sooner."),
        "turbo"=>("Turbo","Everyone runs faster."),
        "ice"=>("Ice rink","Everyone is faster but can hardly stop. Turn early."),
        "rain"=>("Pie rain","It is pouring pies! Keep off the shadows or you stumble."),
        "tracks"=>("Speed tracks","Ride the arrows across the ring. Watch them flip!"),
        _=>(null,null)};
    // The secret cards: a name, what it does in few words, and what to do with it.
    public static (string name,string line,string hint) Power(string id)=>id switch{
        "shield"=>("Shield","Nobody can pass to you for 5 seconds","You are shielded"),
        "vanish"=>("Vanish","Turn invisible for 3 seconds","Nobody can see you"),
        "long"=>("Long Arm","Your next pass reaches 3 times as far","Pass reaches much further"),
        "freeze"=>("Freeze","Everyone near you is stuck for 1.5 seconds","Frozen!"),
        "return"=>("Return to Sender","For 3 seconds, a pass to you bounces back","A pass to you will bounce back"),
        _=>(null,null,null)};
    // How long it lasts, and how much is left.
    public static (long left,int whole) Lasting(BombPlayer p,long t)=>p.power switch{
        "shield"=>(Math.Max(0,p.shieldUntil-t),BombRules.Shield),"vanish"=>(Math.Max(0,p.vanishUntil-t),BombRules.Vanish),
        "long"=>(Math.Max(0,p.longUntil-t),BombRules.Long),"return"=>(Math.Max(0,p.mirrorUntil-t),BombRules.Return),_=>(0,1)};
    // How hard the phone shakes for an event, 0 to 3. Only for what happens to you.
    public static int Buzz(BombEvent e,int me){
        bool mine=e.a==me;
        switch(e.kind){
            case "joker":case "win":return mine?3:0;
            case "boom":return mine?3:2;
            case "pass":return e.b==me?3:mine?1:0;
            case "miss":return mine?2:e.b==me?1:0;
            case "bounce":return mine?3:e.b==me?2:0;
            case "chill":return mine?3:0;
            case "pied":case "slip":return mine?2:0;
            case "jump":case "land":case "assist":return mine?1:0;
            case "duel":return 2;
        }
        return 0;
    }
    // While you hold the Joker its ticks can be felt, harder as the fuse burns.
    public static int Pulse(int mood)=>mood;
    public const float PulseGap=.38f;
    // Whether this Joker could be passed to a runner now.
    public static bool Threatens(BombMatch m,BombJoker j,int seat,long t)=>
        m.phase=="live"&&m.players[seat].alive&&m.JokerOf(seat)<0&&!j.Blocks(seat,t);
}
