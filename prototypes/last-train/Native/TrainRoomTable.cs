#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
public sealed partial class PartyTable {
    public partial class View {
        public PatrolPacket patrol;
    }
    [System.Serializable] public sealed class PatrolPacket {
        public int at,remaining;
        public bool hidden,empty,visiting;
        public bool[] available;
        public Sighting[] nearby;
    }
    [System.Serializable] public sealed class Sighting {
        public int seat,dir;
        public bool ally;
    }
    static void BindPatrol(View v){
        var data=v.patrol;
        if(v.phase!="night"||data?.available==null||v.actors==null||v.actors.Length==0)return;
        int n=data.available.Length,door=data.at-1;
        if(n<5||n>12||door<0||door>=n||data.remaining<=0||data.remaining>15000)return;
        var visible=new System.Collections.Generic.List<(int offset,int dir,string ally)>();
        if(!data.empty&&!data.visiting&&data.nearby!=null&&data.nearby.Length<n){
            foreach(var q in data.nearby){
                if(q==null||q.seat<1||q.seat>n||q.dir< -1||q.dir>1)continue;
                int offset=TrainPatrol.Offset(n,door,q.seat-1);
                if(System.Math.Abs(offset)<=3)visible.Add((offset,q.dir,q.ally?"Ally":null));
            }
        }
        new TrainPatrol{
            door=door,budget=data.remaining/15000f,hidden=data.hidden,empty=data.empty,
            inside=data.empty||data.visiting,figures=visible.ToArray()
        }.Attach(v,data.available);
    }
    string savedKey;
    TrainBalance roomMeter;
    TrainClimb roomCourse;

    partial void BindRoomActivity(View next){
        // A poll or temporary return to the table retains the current attempt.
        // A different room, night or course must never inherit its progress.
        if(savedKey!=next.activityKey){
            roomCourse=null;roomMeter=null;savedKey=next.activityKey;
        }
        if(next.game!="last-train")return;
        if(next.roomActivity=="patrol"){BindPatrol(next);return;}
        if(string.IsNullOrEmpty(savedKey))return;
        if(next.roomActivity=="climb"){
            roomCourse??=new TrainClimb((uint)next.courseSeed);
            next.activity=roomCourse;
        }else if(next.roomActivity=="balance"){
            roomMeter??=new TrainBalance(new System.Random());
            next.balance=roomMeter.Step;
        }
    }
}
#endif
