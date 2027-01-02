using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;

namespace UnityEngine {
    public enum RuntimeInitializeLoadType {BeforeSceneLoad}
    public class RuntimeInitializeOnLoadMethodAttribute : Attribute {
        public RuntimeInitializeOnLoadMethodAttribute(RuntimeInitializeLoadType _) {}
    }
}
public sealed partial class PartyTable {
    static void Main(){TrainRoomChecks.Run();}
    static readonly PartyTable binder=new PartyTable();
    // Run the player's own room binding, as the Unity table does for each view.
    public static void Bind(View v)=>binder.BindRoomActivity(v);
}
// Two C# seats and four room bots ride Last Train through the unchanged
// api/last-train.js rules on a loopback host, with no Node helper in the client.
static class TrainRoomChecks {
    static void Check(bool ok,string what){if(!ok)throw new Exception("Train room check failed: "+what);}
    static int Option(PartyTable.View v,string label)=>Array.IndexOf(v.options,label);
    static readonly Stopwatch watch=Stopwatch.StartNew();
    static long offset;
    static long Now()=>watch.ElapsedMilliseconds+offset;
    sealed class Client {
        public readonly HttpRooms net=new();
        public readonly RoomLink link;
        public readonly TrainWebRoom room;
        public PartyTable.View view;
        public Client(string url,string name,string avatar){
            link=new RoomLink(url,"last-train",net,Now);
            room=new TrainWebRoom(link,name,avatar,()=>{});
            view=room.Step(-2);
        }
        public PartyTable.View Step(int i=-2){view=room.Step(i);PartyTable.Bind(view);return view;}
        public PartyTable.View Press(string label){
            // The table ignores presses while an action is in flight, as the web table does.
            RoomWait.Until(()=>Step(),_=>!link.busy,"idle before "+label);
            int i=Option(view,label);
            Check(i>=0,"option "+label+" in "+string.Join(" | ",view.options));
            return Step(i);
        }
        public PartyTable.View Wait(Func<PartyTable.View,bool> ok,string what,int ms=20000)=>RoomWait.Until(()=>Step(),ok,what,ms);
    }
    public static void Run(){
        using var host=new RoomHost(RoomHost.Root(),testClock:true);
        void Advance(int ms){host.Advance(ms);offset+=ms;}
        // The practice menu offers rooms only when a service address exists.
        RoomLink.Open=game=>new RoomLink(host.url,game,new HttpRooms(),Now);
        var practice=new TrainMatch("fox");
        var menu=practice.Step(-2);
        int online=Option(menu,"Online room");
        Check(online>=0,"practice menu offers rooms");
        Check(Option(practice.Step(online),"Create room")>=0,"online room opens at once");
        RoomLink.Open=null;
        Check(Option(new TrainMatch("fox").Step(-2),"Online room")<0,"no rooms without an address");
        var ann=new Client(host.url,"Ann","fox");
        var bo=new Client(host.url,"Bo","panda");
        ann.Press("Create room");
        ann.Wait(v=>v.localRoom&&v.phase=="lobby","Ann's carriage");
        string code=ann.link.seat.code;
        bo.Press("Join room");bo.view.draft=code;bo.Step(bo.view.submitPlusOne-1);
        bo.Wait(v=>v.localRoom&&v.phase=="lobby","Bo joined");
        Check(Option(bo.view,"Start")<0&&Option(bo.view,"Shuffle roles")<0,"guest controls");
        ann.Wait(v=>v.names.Length==2,"two travellers");
        for(int i=0;i<4;i++){int n=ann.view.names.Length;ann.Press("Add bot");ann.Wait(v=>v.names.Length==n+1,"bot "+(i+1));}
        // A private letter before boarding.
        ann.Press("Letters");ann.Press("Write to Bo");
        Check(ann.view.editor!=null&&ann.view.phase=="Letterbox","letter editor");
        ann.view.draft="See you aboard";ann.Step(ann.view.submitPlusOne-1);
        ann.Press("Close letters");
        bo.Wait(v=>v.options.Contains("Letters (1)"),"letter arrives unread");
        bo.Press("Letters (1)");
        Check(bo.view.secret.Contains("See you aboard")&&bo.view.secret.Contains("NEW"),"letter text");
        bo.Press("Mark page read");bo.Wait(v=>!v.secret.Contains("NEW"),"letter read");
        bo.Press("Close letters");
        ann.Press("Quick play off");ann.Wait(v=>v.options.Contains("Quick play on"),"quick play: "+ann.link.error);
        ann.Press("Start");
        var clients=new[]{ann,bo};
        foreach(var c in clients)c.Wait(v=>v.phase!="lobby","journey started");
        var phases=new HashSet<string>();
        int nights=0,votes=0,patrols=0,journals=0,quiet=0;string lastKey="";
        string[] skips={"Pass night action","Skip attack","Skip medicine","Ready"};
        var counted=new HashSet<string>();
        int walks=0;
        var limit=Stopwatch.StartNew();
        while(limit.ElapsedMilliseconds<240000){
            bool acted=false;
            foreach(var c in clients){
                var v=c.Step();
                var s=c.link.state;
                string phase=s.Text("phase");phases.Add(phase);
                if(phase=="finished")continue;
                if(v.journal!=null&&v.journal.enabled){
                    journals++;
                    Check(v.journal.cardRole==s.Map("me").Text("role")&&(v.journal.cardRole==null?string.IsNullOrEmpty(v.secret):v.secret.StartsWith(v.journal.cardRole)),"private card belongs to this seat");
                }
                if(v.patrol!=null){
                    patrols++;
                    // Walk one door along the corridor, then go home.
                    if(walks%2==0&&Option(v,"Right")>=0){c.Press("Right");walks++;acted=true;continue;}
                    if(Option(v,"Return")>=0){c.Press("Return");walks++;acted=true;continue;}
                }
                if(walks<4&&Option(v,"Enter hall")>=0){c.Press("Enter hall");acted=true;continue;}
                foreach(string label in skips){
                    int i=Option(v,label);if(i<0)continue;
                    string once=c.link.seat.pid+"/"+s.Int("round")+"/"+label;
                    if(counted.Add(once)&&label!="Ready")nights++;
                    c.Step(i);acted=true;break;
                }
                if(phase=="voting"&&s.Map("me").Flag("alive")&&!s.Map("me").Has("vote")&&Option(v,"Skip")>=0){c.Press("Skip");votes++;acted=true;}
                if(c==ann){
                    if(Option(v,"End discussion")>=0){c.Press("End discussion");acted=true;}
                    else if(Option(v,"Continue")>=0){c.Press("Continue");acted=true;}
                }
            }
            if(ann.link.state.Text("phase")=="finished")break;
            string key=ann.link.state.Text("phase")+"/"+ann.link.state.Int("step")+"/"+ann.link.state.Int("round");
            if(key==lastKey&&!acted){if(++quiet>3){Advance(5000);quiet=0;}}else quiet=0;
            lastKey=key;
            System.Threading.Thread.Sleep(20);
        }
        Check(ann.link.state.Text("phase")=="finished","journey finished; phases "+string.Join(",",phases)+" now "+ann.view.phase+" | "+string.Join(" | ",ann.view.options)+" | "+ann.view.detail?.Replace("\n"," / ")+" || bo "+bo.view.phase+" | "+string.Join(" | ",bo.view.options)+" err "+ann.link.error+"/"+bo.link.error);
        foreach(var c in clients)c.Wait(v=>v.phase=="finished","finished view");
        Check(phases.Contains("night")&&phases.Contains("voting"),"night and vote phases");
        ann.Press("Journey summary");
        Check(ann.view.phase=="Results"&&ann.view.detail.Length>0,"results panel");
        foreach(string tab in new[]{"Ballots","Nights","Session"}){ann.Press(tab);Check(ann.view.phase==tab,"tab "+tab);}
        ann.Press("Back to table");
        Check(Option(bo.view,"Start")<0,"only the host restarts");
        bo.Press("Leave");
        bo.Wait(v=>bo.link.seat==null,"Bo left");
        Console.WriteLine("Last Train web room passed "+phases.Count+" phases, "+nights+" night choices, "+votes+" votes, "+patrols+" patrol views, "+
            journals+" private cards, a letter and the journey summary");
    }
}
