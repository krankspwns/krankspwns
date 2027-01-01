using System;
using System.Diagnostics;
using System.Linq;

namespace UnityEngine {
    public enum RuntimeInitializeLoadType {BeforeSceneLoad}
    public class RuntimeInitializeOnLoadMethodAttribute : Attribute {
        public RuntimeInitializeOnLoadMethodAttribute(RuntimeInitializeLoadType _) {}
    }
}
public sealed partial class PartyTable {
    static void Main(){Console.WriteLine("Row openings passed on "+CheckOpenings()+" rows");CrownRoomChecks.Run();}
    // Run the player's own packet binding on a room view, as the Unity table does.
    public static object Bind(View v){var t=new PartyTable();t.BindCrownRoom(v);return v.activity;}
}
// Two C# seats and a room bot play Crown Clash through the unchanged
// api/game.js rules on a loopback host, with no Node helper in the client.
static class CrownRoomChecks {
    static void Check(bool ok,string what){if(!ok)throw new Exception("Crown room check failed: "+what);}
    static int Option(PartyTable.View v,string label)=>Array.IndexOf(v.options,label);
    static readonly Stopwatch watch=Stopwatch.StartNew();
    static long Now()=>watch.ElapsedMilliseconds;
    sealed class Client {
        public readonly HttpRooms net=new();
        public readonly RoomLink link;
        public readonly CrownWebRoom room;
        public PartyTable.View view;
        public Client(string url,string name,string avatar){
            link=new RoomLink(url,"game",net,Now);
            room=new CrownWebRoom(link,name,avatar,Now,()=>{});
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
    // Face-down cards of other seats must arrive masked.
    static void Private(Client c){
        foreach(var p in c.link.state.List("players")??new System.Collections.Generic.List<object>()){
            if(p.Text("id")==c.link.seat.pid)continue;
            foreach(var card in p.List("board")??new System.Collections.Generic.List<object>())
                if(card!=null&&!card.Flag("up"))Check(card.Text("c")==null||card.Text("c")=="?","hidden card masked");
        }
    }
    // Binding edits options and cards, so check a shallow copy.
    static PartyTable.View Copy(PartyTable.View v){
        var c=(PartyTable.View)typeof(object).GetMethod("MemberwiseClone",System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.NonPublic).Invoke(v,null);
        c.options=v.options.ToArray();c.cards=v.cards?.ToArray();c.activity=null;
        return c;
    }
    public static void Run(){
        using var host=new RoomHost(RoomHost.Root());
        // Practice settings offer rooms only when a service address exists.
        RoomLink.Open=game=>new RoomLink(host.url,game,new HttpRooms(),Now);
        var practice=new CrownMatch("fox");
        var deal=practice.Step(-1);
        var setup=practice.Step(Option(deal,"Settings"));
        Check(setup.phase=="Practice settings"&&Option(setup,"Online room")==7,"practice settings offer rooms");
        Check(Option(practice.Step(7),"Create room")>=0,"online room opens at once");
        RoomLink.Open=null;
        var plain=new CrownMatch("fox");var d2=plain.Step(-1);
        Check(Option(plain.Step(Option(d2,"Settings")),"Online room")<0,"no rooms without an address");
        var ann=new Client(host.url,"Ann","fox");
        var bo=new Client(host.url,"Bo","panda");
        ann.Press("Create room");
        ann.Wait(v=>v.localRoom&&v.phase=="lobby","Ann's table");
        string code=ann.link.seat.code;
        Check(ann.view.actors[0]=="fox","chosen character");
        bo.Press("Join room");bo.view.draft=code;bo.Step(bo.view.submitPlusOne-1);
        bo.Wait(v=>v.localRoom&&v.phase=="lobby","Bo joined");
        Check(bo.view.actors[0]=="panda"&&Option(bo.view,"Start")<0&&Option(bo.view,"Settings")<0,"guest view");
        ann.Wait(v=>v.names.Length==2,"two seats");
        ann.Press("Add bot");ann.Wait(v=>v.names.Length==3,"bot seated");
        ann.Press("Settings");Check(ann.view.phase=="Table settings","settings panel");
        ann.Press("Calls 7s");ann.Wait(v=>v.detail.Contains("Calls 7s"),"seven second calls");
        ann.Press("Back to table");
        ann.Press("Start");
        var clients=new[]{ann,bo};
        foreach(var c in clients)c.Wait(v=>v.crown!=null,"arrangement");
        // Bo's first placement loses its reply. The retry carries the same request.
        bo.net.dropAction="place";bo.net.dropCount=1;
        int moves=0;
        foreach(var c in clients){
            for(int guard=0;guard<40&&c.view.crown!=null&&c.view.crown.pocket.Length>0;guard++){
                int before=c.view.crown.pocket.Length;
                Check(c.view.crown.moves.Length==112&&c.view.crown.buttons>=7,"arrangement packet");
                Check(PartyTable.Bind(Copy(c.view)) is CrownArrange,"table binds the arrangement");
                c.Step(0);
                c.Wait(v=>v.crown==null||v.crown.pocket.Length<before,"card placed");
                Private(c);
            }
            // Drag slot 1 onto slot 2 through the packet's move index.
            int drag=c.view.crown.moves[0*8+1];
            Check(drag>0,"drag index");
            var faces=c.view.cards.ToArray();
            c.Step(drag-1);
            c.Wait(v=>v.cards!=null&&v.cards[0]==faces[1]&&v.cards[1]==faces[0],"slots swapped");
            moves++;
            c.Press("Lock hand");
            c.Wait(v=>v.crown==null,"hand locked");
        }
        Check(bo.net.dropped==1,"one dropped reply");
        // Predictions for every row, then reveals by the host.
        int calls=0,reveals=0,strikes=0,grids=0,bound=0;
        for(int guard=0;guard<3000;guard++){
            foreach(var c in clients){
                var v=c.Step();Private(c);
                if(v.prediction!=null){Check(PartyTable.Bind(Copy(v)) is CrownCalls,"table binds the call grid");grids++;}
                if(v.reveal!=null)bound+=PartyTable.Bind(Copy(v))!=null?1:0;
                if(v.phase!=null&&v.phase.StartsWith("Predict the loser")){
                    var other=c.view.names[1];
                    int i=Option(v,other);
                    if(i>=0){c.Step(i);calls++;}
                }
                if(v.reveal!=null){reveals++;if(v.reveal.strike!=null)strikes++;}
            }
            int row=ann.link.state.Int("currentRow");
            if(row==4)break;
            var pw=ann.link.state.Map("predWin");
            bool window=pw!=null&&ann.link.ServerNow()<pw.Long("until");
            if(!window&&Option(ann.view,"Reveal next")>=0){ann.Press("Reveal next");System.Threading.Thread.Sleep(30);}
            System.Threading.Thread.Sleep(40);
        }
        Check(ann.link.state.Int("currentRow")==4,"all rows revealed");
        ann.Wait(v=>v.phase.StartsWith("Winner")||v.phase=="Draw","results");
        Check(ann.view.detail.Contains("Penalty totals"),"penalty totals");
        ann.Press("Table predictions");
        Check(ann.view.phase=="Table predictions"&&PartyTable.Bind(Copy(ann.view)) is CrownCallSheet,"table binds the prediction sheet");
        ann.Press("Back to table");
        // Chat and a reaction.
        ann.Press("Table chat");
        Check(ann.view.editor!=null,"chat editor");
        ann.view.draft="Good game";ann.Step(ann.view.submitPlusOne-1);
        bo.Press("Table chat");
        bo.Wait(v=>v.detail.Contains("Good game"),"chat reached Bo");
        int react=Array.FindIndex(bo.view.options,o=>o.StartsWith("React #"));
        bo.Step(react);bo.Press("heart");
        ann.Wait(v=>v.detail.Contains("heart ×1"),"reaction reached Ann");
        ann.Press("Back to table");bo.Press("Back to table");
        int round=ann.link.state.Int("round");
        ann.Press("Deal again");
        ann.Wait(v=>ann.link.state.Int("round")!=round&&v.crown!=null,"second deal");
        bo.Wait(v=>v.crown!=null,"Bo dealt");
        bo.Step(bo.view.leavePlusOne>0?bo.view.leavePlusOne-1:-3);
        bo.Wait(v=>bo.link.seat==null,"Bo left");
        Console.WriteLine("Crown Clash web room passed "+moves+" drags, "+calls+" calls, "+reveals+" reveal views, "+strikes+" strike packets, "+grids+" bound call grids, "+bound+" bound reveals, chat, a reaction and a second deal");
        Check(grids>0&&bound>0,"bindings exercised");
    }
}
