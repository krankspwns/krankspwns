using System;
using System.Diagnostics;
using System.Linq;

// Two C# seats and two room bots play Hidden Alliance through the unchanged
// api/bridge.js rules on a loopback host. Checks host controls, private hands,
// the hidden partner, lost replies, results, deal review and a rematch.
class RoomChecks {
    static void Check(bool ok,string what){if(!ok)throw new Exception("Room check failed: "+what);}
    static int Option(PartyTable.View v,string label)=>Array.IndexOf(v.options,label);
    static readonly Stopwatch watch=Stopwatch.StartNew();
    static long Now()=>watch.ElapsedMilliseconds;
    sealed class Client {
        public readonly HttpRooms net=new();
        public readonly RoomLink link;
        public readonly BridgeRoom room;
        public PartyTable.View view;
        public Client(string url,string name){
            link=new RoomLink(url,"bridge",net,Now);
            room=new BridgeRoom(link,name,"rabbit",Now,()=>{});
            view=room.Step(-2);
        }
        public PartyTable.View Step(int i=-2)=>view=room.Step(i);
        public PartyTable.View Press(string label){
            int i=Option(view,label);
            Check(i>=0,"option "+label+" in "+string.Join(" | ",view.options));
            return Step(i);
        }
        public PartyTable.View Wait(Func<PartyTable.View,bool> ok,string what,int ms=20000)=>RoomWait.Until(()=>Step(),ok,what,ms);
    }
    static void Main(){
        using var host=new RoomHost(RoomHost.Root());
        // The practice setup offers rooms only when a service address exists.
        RoomLink.Open=game=>new RoomLink(host.url,game,new HttpRooms(),Now);
        var practice=new BridgeMatch("rabbit");
        var menu=practice.Step(-2);
        int online=Option(menu,"Online room");
        Check(online>=0,"practice setup offers rooms");
        Check(Option(practice.Step(online),"Create room")>=0,"online room opens at once");
        RoomLink.Open=null;
        Check(Option(new BridgeMatch("rabbit").Step(-2),"Online room")<0,"no rooms without an address");
        var ann=new Client(host.url,"Ann");
        var bo=new Client(host.url,"Bo");
        ann.Press("Create room");
        ann.Wait(v=>v.phase!=null&&v.phase.StartsWith("Room "),"room");
        string code=ann.link.seat.code;
        bo.Press("Join room");bo.view.draft=code;bo.Step(bo.view.submitPlusOne-1);
        bo.Wait(v=>v.phase!=null&&v.phase.StartsWith("Room "),"Bo joined");
        Check(Option(bo.view,"Add bot")<0&&Option(bo.view,"Shuffle seats")<0,"guest controls");
        ann.Wait(v=>v.names.Length==2,"two seats");
        ann.Press("Add bot");ann.Wait(v=>v.names.Length==3,"bot 1");
        ann.Press("Add bot");ann.Wait(v=>v.names.Length==4,"bot 2");
        Check(Option(ann.view,"Add bot")<0,"table full");
        ann.Press("4 deals");ann.Wait(v=>Option(v,"6 deals")>=0,"6 deals");
        ann.Press("6 deals");ann.Wait(v=>Option(v,"8 deals")>=0,"8 deals");
        ann.Press("8 deals");ann.Wait(v=>Option(v,"2 deals")>=0,"2 deals");
        ann.Press("Turn    60s");ann.Wait(v=>Option(v,"Turn    90s")>=0,"90s");
        ann.Press("Start");
        var clients=new[]{ann,bo};
        foreach(var c in clients)c.Wait(v=>v.activity is BridgeTable,"table");
        int calls=0,partnerCalls=0,plays=0,results=0;
        bool dropped=false,lostBoth=false,hiddenPartnerSeen=false;
        for(int guard=0;guard<20000;guard++){
            foreach(var c in clients){
                var v=c.Step();
                var d=c.link.state.Map("deal");
                if(d!=null){
                    Check(!d.ContainsKey("hands")&&!d.ContainsKey("original"),"only the private hand is sent");
                    // The partner stays hidden unless revealed or held by this seat.
                    if(c.link.state.Text("phase")=="playing"&&!d.Has("partner")){
                        hiddenPartnerSeen=true;
                        var t=v.activity as BridgeTable;
                        if(t!=null)Check(t.partner==-1,"table does not show a hidden partner");
                    }
                }
                if(v.activity is BridgeResults r){
                    if(c==ann&&!r.final){results++;ann.Step(0);}
                    continue;
                }
                if(!(v.activity is BridgeTable table)||table.choice==null)continue;
                string phase=c.link.state.Text("phase");
                int pick=0;
                if(phase=="bidding"){pick=calls%3==0&&v.options.Length>1?1:0;calls++;}
                else if(phase=="calling"){pick=Array.IndexOf(v.options,"A"+"S");if(pick<0)pick=0;partnerCalls++;}
                else plays++;
                if(phase=="playing"&&!dropped){c.net.dropAction="play";c.net.dropCount=1;dropped=true;}
                else if(phase=="playing"&&!lostBoth&&plays>5){c.net.dropAction="play";c.net.dropCount=2;lostBoth=true;}
                string before=c.link.state.Text("dealStep");
                c.Step(pick);
                RoomWait.Until(()=>c.Step(),x=>c.link.state.Text("dealStep")!=before||c.link.error.Length>0,"action applied");
                if(c.link.error.StartsWith("The connection stopped"))
                    RoomWait.Until(()=>c.Step(),x=>c.link.state.Text("dealStep")!=before,"poll shows the saved play");
            }
            if(ann.link.state.Text("phase")=="finished"&&ann.view.activity is BridgeResults f&&f.final)break;
            System.Threading.Thread.Sleep(10);
        }
        var final=ann.view.activity as BridgeResults;
        Check(final!=null&&final.final,"match finished");
        Check(ann.view.phase.StartsWith("Winners"),"winners title");
        Check(Option(ann.view,"Review deal 1")==final.ReviewAction(1),"review buttons where the renderer expects them");
        Check(Option(bo.Step(),"Rematch")<0,"only the host rematches");
        ann.Press("Review deal 1");
        Check(ann.view.activity is BridgeReview rv&&rv.Current.hands.All(h=>h.Length==13),"review shows all original hands");
        ann.Press("Back");
        Check(calls>0&&plays>0&&dropped&&lostBoth&&hiddenPartnerSeen,"paths exercised");
        int match=ann.link.state.Int("match");
        ann.Press("Rematch");
        ann.Wait(v=>ann.link.state.Int("match")==match+1&&v.activity is BridgeTable,"rematch");
        bo.Press("Leave room");
        bo.Wait(v=>bo.link.seat==null,"Bo left");
        Console.WriteLine("Hidden Alliance web room passed "+calls+" calls, "+partnerCalls+" partner calls, "+plays+" plays, "+
            results+" deal results, "+(ann.net.dropped+bo.net.dropped)+" dropped replies, review and a rematch");
    }
}
