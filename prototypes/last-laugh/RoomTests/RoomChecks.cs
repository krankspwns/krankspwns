using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;

// Two C# seats and a room bot play Last Laugh through the unchanged
// api/hot-joker.js rules on a loopback host. Checks privacy, lost replies,
// rejoin codes, seat swaps, hand moves, standings and a second deal.
class RoomChecks {
    static void Check(bool ok,string what){if(!ok)throw new Exception("Room check failed: "+what);}
    static int Option(PartyTable.View v,string label)=>Array.IndexOf(v.options,label);
    static int OptionStarting(PartyTable.View v,string prefix)=>Array.FindIndex(v.options,o=>o.StartsWith(prefix,StringComparison.Ordinal));
    static readonly Stopwatch watch=Stopwatch.StartNew();
    static long Now()=>watch.ElapsedMilliseconds;
    sealed class Client {
        public readonly HttpRooms net=new();
        public RoomLink link;
        public JokerRoom room;
        public PartyTable.View view;
        public bool exited;
        public Client(string url,string name,string avatar){
            link=new RoomLink(url,"hot-joker",net,Now);
            room=new JokerRoom(link,name,avatar,()=>exited=true);
            view=room.Step(-1);
        }
        public PartyTable.View Step(int i=-2)=>view=room.Step(i);
        public PartyTable.View Press(string label){
            int i=Option(view,label);
            Check(i>=0,"option "+label+" in "+string.Join(" | ",view.options));
            return Step(i);
        }
        public PartyTable.View Wait(Func<PartyTable.View,bool> ok,string what)=>RoomWait.Until(()=>Step(),ok,what);
    }
    static void Main(){
        using var host=new RoomHost(RoomHost.Root());
        // The practice lobby offers rooms only when a service address exists.
        RoomLink.Open=game=>new RoomLink(host.url,game,new HttpRooms(),Now);
        var practice=new LastLaugh("fox");
        var menu=practice.Step(-1);
        int online=Option(menu,"Online room");
        Check(online>=0,"practice lobby offers rooms");
        Check(Option(practice.Step(online),"Create room")>=0,"online room opens at once");
        RoomLink.Open=null;
        Check(Option(new LastLaugh("fox").Step(-1),"Online room")<0,"no rooms without an address");
        var ann=new Client(host.url,"Ann","fox");
        var bo=new Client(host.url,"Bo","cat");
        Check(Option(ann.view,"Create room")>=0&&Option(ann.view,"Practice")>=0,"entry options");
        ann.Press("Create room");
        var lobby=ann.Wait(v=>v.phase!=null&&v.phase.StartsWith("Room "),"Ann's room");
        string code=ann.link.seat.code;
        Check(code.Length==4&&lobby.names.Length==1,"host seat");
        ann.Wait(v=>v.actors[0]=="fox","chosen character worn in the room");
        Check(OptionStarting(lobby,"Start")<0,"Start needs three seats");

        // Join through the code editor.
        bo.Press("Join room");
        Check(bo.view.editor=="joker-code"&&bo.view.textLimit==4,"code editor");
        bo.view.draft=code.ToLowerInvariant();
        bo.Step(bo.view.submitPlusOne-1);
        bo.Wait(v=>v.phase!=null&&v.phase.StartsWith("Room "),"Bo joined");
        Check(OptionStarting(bo.view,"Add bot")<0&&OptionStarting(bo.view,"Turn time")<0,"guests have no host controls");

        ann.Wait(v=>v.names.Length==2,"Ann sees Bo");
        ann.Press("Add bot");
        ann.Wait(v=>v.names.Length==3,"bot seated");
        int turnIndex=OptionStarting(ann.view,"Turn time");
        ann.Step(turnIndex);
        ann.Wait(v=>v.phase.Contains("60s per turn"),"turn time 60");

        // Bo swaps his own seat with the bot by tapping two seats.
        var before=bo.Wait(v=>v.names.Length==3,"Bo sees three").names.ToArray();
        bo.Press(before[0]);
        Check(bo.view.phase.StartsWith("Swap "),"swap prompt");
        bo.Press(before[1]);
        bo.Wait(v=>v.names[1]==before[2]&&v.names[2]==before[1],"seats exchanged");
        bo.Press(before[0]);bo.Press(before[1]);
        bo.Wait(v=>v.names[1]==before[1],"seats restored");

        ann.Wait(v=>OptionStarting(v,"Start")>=0,"Start available");
        ann.Press("Start");
        var clients=new[]{ann,bo};
        foreach(var c in clients)c.Wait(v=>v.activity is JokerLocalTable,"table for "+c.link.NameOf(c.link.seat.pid));

        int picks=0,moves=0,watched=0,draws=0,interrupts=0;
        bool replay=false,lost=false,rejoined=false;
        int lastTurn=-1;
        for(int guard=0;guard<4000;guard++){
            foreach(var c in clients){
                var v=c.Step();
                if(v.activity is JokerFinal)continue;
                if(!(v.activity is JokerLocalTable t))continue;
                // Privacy: only the local hand has faces unless the seat is safe.
                var me=c.link.state.Map("me");
                Check(!c.link.state.ContainsKey("hands"),"no other hands in the room view");
                Check(c.link.state.Map("reveal")==null||me.Strings("hand").Length==0,"faces shown only to safe seats");
                if(t.watch!=null){
                    watched++;
                    Check(v.cards.Length==0,"only safe seats watch");
                }
                int turn=c.link.state.Int("turn");
                if(turn!=lastTurn){draws++;lastTurn=turn;}
                int card=OptionStarting(v,"Card ");
                if(card>=0){
                    if(!replay){c.net.dropAction="take";c.net.dropCount=1;replay=true;}
                    else if(!lost&&picks>=1){c.net.dropAction="take";c.net.dropCount=2;lost=true;}
                    int start=c.link.state.Int("turn");
                    c.Step(card+Math.Min(1,v.hiddenCount-1));
                    picks++;
                    var after=RoomWait.Until(()=>c.Step(),x=>c.link.state.Int("turn")!=start||c.link.state.Text("phase")!="playing"||c.link.error.Length>0,"pick applied");
                    if(c.link.error.StartsWith("The connection stopped")){
                        Check(after.unconfirmedAction,"interrupted move is flagged");
                        interrupts++;
                        RoomWait.Until(()=>c.Step(),x=>c.link.state.Int("turn")!=start,"poll shows the saved pick");
                    }
                    Check(c.link.state.Int("turn")<=start+3,"a lost reply never draws twice");
                    continue;
                }
                if(v.handActions!=null&&v.handActions.Length>1&&moves<6){
                    var hand=v.cards.ToArray();
                    c.Step(v.handActions[0]);c.Step(c.view.handActions?.LastOrDefault()??-1);
                    moves++;
                }
                if(!rejoined&&c==bo&&picks>=2){
                    // Bo reinstalls: the stored seat is gone, so he rejoins by name and code.
                    string recovery=bo.link.state.Text("recoveryCode");
                    string pid=bo.link.seat.pid;
                    var fresh=new Client(host.url,"Bo","cat");
                    fresh.Press("Join room");fresh.view.draft=code;fresh.Step(fresh.view.submitPlusOne-1);
                    RoomWait.Until(()=>fresh.Step(),x=>OptionStarting(x,"Enter rejoin code")>=0,"rejoin prompt");
                    fresh.Press("Enter rejoin code");
                    Check(fresh.view.editor=="joker-rejoin","rejoin editor");
                    fresh.view.draft=recovery;fresh.Step(fresh.view.submitPlusOne-1);
                    RoomWait.Until(()=>fresh.Step(),x=>fresh.link.seat!=null&&fresh.link.state!=null,"rejoined");
                    Check(fresh.link.seat.pid==pid,"same seat after rejoin");
                    RoomWait.Until(()=>bo.Step(),x=>bo.link.seat==null,"old token refused");
                    bo=fresh;clients[1]=fresh;rejoined=true;
                }
            }
            if(clients.All(c=>c.view.activity is JokerFinal))break;
            System.Threading.Thread.Sleep(10);
        }
        Check(clients.All(c=>c.view.activity is JokerFinal),"game finished for both seats");
        var final=ann.view;
        Check(final.phase.EndsWith("held the Joker"),"standings title");
        Check(final.detail.Contains("Losses"),"standings rows");
        Check(replay&&lost&&interrupts>0&&rejoined&&moves>0,"recovery paths exercised: replay "+replay+" lost "+lost+" rejoined "+rejoined+" moves "+moves+" picks "+picks);
        // History and a second deal from the host.
        ann.Press("Draw history");
        Check(ann.view.phase.StartsWith("Draw history"),"history view");
        ann.Press("Standings");
        Check(Option(bo.view,"Deal again")<0,"only the host deals again");
        int match=ann.link.state.Int("match");
        ann.Press("Deal again");
        ann.Wait(v=>ann.link.state.Int("match")==match+1&&v.activity is JokerLocalTable,"second deal");
        ann.Press("Leave room");
        ann.Wait(v=>ann.link.seat==null&&Option(v,"Create room")>=0,"left the room");
        Console.WriteLine("Last Laugh web room passed "+picks+" local picks, "+moves+" hand moves, "+watched+" safe views, "+
            interrupts+" interrupted picks, rejoin and a second deal");
    }
}
