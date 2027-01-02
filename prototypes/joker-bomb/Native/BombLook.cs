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
    // Whether this Joker could be passed to a runner now.
    public static bool Threatens(BombMatch m,BombJoker j,int seat,long t)=>
        m.phase=="live"&&m.players[seat].alive&&m.JokerOf(seat)<0&&!j.Blocks(seat,t);
}
