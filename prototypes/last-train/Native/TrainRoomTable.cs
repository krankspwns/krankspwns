#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
public sealed partial class PartyTable {
    public partial class View {
        public PatrolPacket patrol;
        public TrainQuestRow[] questRows;
        public JournalPacket journal;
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
    [System.Serializable] public sealed class JournalPacket {
        public int journey,seconds;
        public int teamRound,incoming,teamPlusOne;
        public string teamLog;
        public bool enabled;
        public int[] cabins;
        public JournalReport[] reports;
    }
    [System.Serializable] public sealed class JournalReport {
        public int night;
        public string kind,message;
        public string[] facts;
    }
    int roomJourney,readNight,readCount;
    static bool HasTeam(View view)=>view.notebook!=null&&view.journal?.teamRound>0&&
        (view.phase=="night"||view.phase=="Team chat")&&!string.IsNullOrEmpty(view.journal.teamLog);
    int UnreadTeam(View view){
        if(!HasTeam(view))return 0;
        var data=view.journal;
        return System.Math.Max(0,data.incoming-(readNight==data.teamRound?readCount:0));
    }
    void ReadTeam(View view){
        if(!HasTeam(view))return;
        readNight=view.journal.teamRound;readCount=view.journal.incoming;
    }
    TrainNotebook roomBook;
    void BindJournal(View v){
        var data=v.journal;
        if(v.game!="last-train"||!v.localRoom||data==null||data.journey<=0||v.phase=="lobby"||v.phase=="finished"){
            roomJourney=0;roomBook=null;return;
        }
        if(roomJourney!=data.journey){
            readNight=readCount=0;
            roomJourney=data.journey;roomBook=new TrainNotebook(12);
        }
        // Other private panels (including the letterbox) keep their own card.
        if(!data.enabled||data.reports==null||string.IsNullOrEmpty(v.secret)||data.cabins==null||
           data.cabins.Length!=v.names?.Length||!roomBook.SetCabins(data.cabins))return;
        roomBook.ReplaceReports(data.reports);
        roomBook.Attach(v);
        int slot=data.teamPlusOne-1,unread=UnreadTeam(v);
        if(unread>0&&slot>=0&&v.options!=null&&slot<v.options.Length&&v.options[slot]=="Team chat")
            v.options[slot]+=" ("+unread+")";
        v.notebookClock=data.seconds>0?v.phase+"    /    "+data.seconds+"s":v.phase;
    }
    string savedKey;
    TrainBalance roomMeter;
    TrainClimb roomCourse;

    partial void BindRoomActivity(View next){
        BindJournal(next);
        // A poll or temporary return to the table retains the current attempt.
        // A different room, night or course must never inherit its progress.
        if(savedKey!=next.activityKey){
            roomCourse=null;roomMeter=null;savedKey=next.activityKey;
        }
        if(next.game!="last-train")return;
        if(next.localRoom&&next.phase=="Side quests"&&next.options?.Length==1&&next.options[0]=="Back to results"){
            next.activity=TrainJourney.QuestBoard.From(next.questRows);
            return;
        }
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
sealed partial class TrainNotebook {
    internal void ReplaceReports(PartyTable.JournalReport[] records){
        // Each room poll is a complete per-seat projection, not an append event.
        history.Clear();
        foreach(var row in records){
            if(row==null||row.night<0||string.IsNullOrEmpty(row.message))continue;
            Record(row.night,row.kind,row.message,row.facts);
        }
    }
}
#endif
