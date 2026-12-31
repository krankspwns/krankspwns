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
        public int journey,seconds,cardStart;
        public string cardRole,questKey;
        public int questCount;
        public int teamRound,incoming,teamPlusOne;
        public string teamLog,teamStatus,teamZh,teamTw;
        public int sent;
        internal string Status(int lang)=>lang==1?teamZh:lang==2?teamTw:teamStatus;
        internal string TeamText(int lang){
            string translated=Status(lang);
            if(lang==0||string.IsNullOrEmpty(translated)||string.IsNullOrEmpty(teamStatus)||teamLog==null)return teamLog;
            string prefix="Team only    /    "+sent+" of 6 sent\n"+teamStatus;
            if(teamLog!=prefix&&!teamLog.StartsWith(prefix+"\n",System.StringComparison.Ordinal))return teamLog;
            return (lang==1?"仅队友可见    /    已发送 ":"僅隊友可見    /    已傳送 ")+sent+" / 6\n"+
                translated+teamLog.Substring(prefix.Length);
        }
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
        roomBook.LocalizeGuest(v,data);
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
    internal void LocalizeGuest(PartyTable.View view,PartyTable.JournalPacket data){
        // Only translate a complete, matching projection. Never search names,
        // chat or quest text for strings that resemble report entries.
        var role=data.cardRole;
        int start=data.cardStart;
        var card=view.secret;
        if(string.IsNullOrEmpty(role)||start<role.Length||start>card.Length||
           !card.StartsWith(role+"\n",System.StringComparison.Ordinal)&&card!=role||
           history.Count!=data.reports.Length)return;
        if(!TrainNight.Bad(role)&&role!="passenger"&&System.Array.IndexOf(TrainNight.Crew,role)<0&&
           System.Array.IndexOf(TrainNight.Passengers,role)<0)return;
        string Rows(int lang){
            var text=new System.Text.StringBuilder();
            for(int i=history.Count-1;i>=0;i--){
                var r=history[i];
                text.Append("\n").Append(lang==0?"Night "+r.night:"第 "+r.night+" 夜")
                    .Append("   /   ").Append(lang==0?r.kind:Heading(r.kind,lang))
                    .Append("   /   ").Append(r.Text(lang));
            }
            return text.ToString();
        }
        var expected=Rows(0);
        if(expected.Length>card.Length-start||string.CompareOrdinal(card,start,expected,0,expected.Length)!=0)return;
        string header=card.Substring(role.Length,start-role.Length);
        string tail=card.Substring(start+expected.Length);
        var quest=TrainJourney.QuestBoard.GuestCard(data.questKey,data.questCount,0);
        bool matching=quest!=null&&tail.StartsWith(quest,System.StringComparison.Ordinal);
        string Copy(int lang){
            string extra=matching?TrainJourney.QuestBoard.GuestCard(data.questKey,data.questCount,lang)+
                tail.Substring(quest.Length):tail;
            string details=role=="medic"?MedicHeader(header,lang):header;
            if(TrainNight.Bad(role)&&!string.IsNullOrEmpty(data.Status(lang))&&header=="\n"+data.teamStatus)
                details="\n"+data.Status(lang);
            return TrainManifest.Describe(role,lang).name+details+Rows(lang)+extra;
        }
        view.SetPrivateCopy(Copy(1),Copy(2));
    }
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
