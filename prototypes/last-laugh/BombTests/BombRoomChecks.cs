using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;

// Two C# seats and two room bots play a whole Joker Bomb match through the
// unchanged api/joker-bomb.js on a loopback host with a test clock. Each
// phone moves its own runner, reports ten times a second and claims touches
// it sees; the room decides every pass and blast.
static class BombRoomChecks {
    static void Need(bool ok,string what){if(!ok)throw new Exception("Room check failed: "+what);}
    static int Option(PartyTable.View v,string label)=>Array.IndexOf(v.options,label);
    static long fake;
    sealed class Client {
        public readonly RoomLink link;
        public readonly BombRoom room;
        public PartyTable.View view;
        public bool exited;
        public Client(string url,string name,string avatar){
            link=new RoomLink(url,"joker-bomb",new HttpRooms(),()=>fake);
            room=new BombRoom(link,name,avatar,()=>exited=true,()=>fake);
            view=room.Step(-1);
        }
        public PartyTable.View Step(int i=-2)=>view=room.Step(i);
        public PartyTable.View Press(string label){
            int i=Option(view,label);
            Need(i>=0,"option "+label+" in "+string.Join(" | ",view.options));
            return Step(i);
        }
        public PartyTable.View Wait(Func<PartyTable.View,bool> ok,string what)=>RoomWait.Until(()=>{fake+=200;Settle();return Step();},ok,what);
        public void Settle(){
            var until=DateTime.UtcNow.AddSeconds(8);
            while(link.busy&&DateTime.UtcNow<until){link.Pump();Thread.Sleep(1);}
            link.Pump();
        }
    }
    // Chase the nearest runner with the Joker, otherwise run from it.
    static (double,double) Steer(BombScene s){
        var m=s.match;var me=s.Me;
        double dx=0,dz=0;
        if(s.Holding){
            double near=1e9;
            for(int i=0;i<m.players.Length;i++){
                if(i==s.me||!m.players[i].alive||m.JokerOf(i)>=0)continue;
                var (x,z)=s.Place(i);double d=(x-me.x)*(x-me.x)+(z-me.z)*(z-me.z);
                if(d<near){near=d;dx=x-me.x;dz=z-me.z;}
            }
        }else foreach(var j in m.jokers){
            var (x,z)=s.Place(j.holder);double ox=me.x-x,oz=me.z-z,d=ox*ox+oz*oz+.01;
            dx+=ox/d;dz+=oz/d;
        }
        dx-=me.x*.02;dz-=me.z*.02;
        double l=Math.Sqrt(dx*dx+dz*dz);
        return l<1e-6?(0,0):(dx/l,dz/l);
    }
    public static void Run(){
        using var host=new RoomHost(RoomHost.Root(),testClock:true);
        RoomLink.Open=game=>new RoomLink(host.url,game,new HttpRooms(),()=>fake);
        // The practice lobby offers a room only when a service address exists.
        var practice=new BombPractice("fox",()=>fake);
        var menu=practice.Step(-1);
        Need(Option(menu,"Online room")>=0&&Option(menu,"Start")>=0,"practice lobby offers rooms");
        RoomLink.Open=null;
        var a=new Client(host.url,"Jeremy","fox");
        var b=new Client(host.url,"Ana","owl");
        a.Press("Create room");
        var lobby=a.Wait(v=>v.phase.StartsWith("Room ",StringComparison.Ordinal),"room created");
        string code=a.link.state.Text("code");
        b.Press("Join room");
        b.view.draft=code;
        b.Step(b.view.submitPlusOne-1);
        b.Wait(v=>v.phase.StartsWith("Room ",StringComparison.Ordinal),"guest seated");
        a.Wait(v=>v.names.Length==2,"host sees the guest");
        Need(Option(a.view,"Start")<0,"two players cannot start");
        a.Press("Add bot");a.Wait(v=>v.names.Length==3,"first bot");
        a.Press("Add bot");a.Wait(v=>v.names.Length==4,"second bot");
        Need(Option(b.Step(),"Start")<0&&Option(b.view,"Add bot")<0,"only the host sets up");
        a.Press("Arena: Test ring");a.Wait(v=>v.phase.EndsWith("Circus",StringComparison.Ordinal),"circus chosen");
        a.Press("Start");
        a.Wait(v=>v.activity is BombScene,"host in the arena");
        b.Wait(v=>v.activity is BombScene,"guest in the arena");
        var sa=(BombScene)a.view.activity;var sb=(BombScene)b.view.activity;
        Need(sa.match.arena.id=="circus"&&sa.match.players.Length==4&&sa.me!=sb.me,"both phones see the same four runners");
        int reports=0,heldByPhone=0,throwsOk=0;var kinds=new HashSet<string>();
        long start=fake;
        for(int k=0;k<8000;k++){
            fake+=50;host.Advance(50);
            foreach(var c in new[]{a,b}){
                if(!(c.view.activity is BombScene s))continue;
                var (dx,dz)=Steer(s);
                int before=c.link.version;
                s.Frame(dx,dz);
                if(c.link.busy)reports++;
                if(!s.Me.alive&&s.match.phase=="live"&&s.ThrowCooldown==0){
                    var target=s.match.players.FirstOrDefault(p=>p.alive);
                    if(target!=null&&s.Throw(k%2==0?"pie":"peel",target.x,target.z))throwsOk++;
                }
                if(s.Holding)heldByPhone++;
                c.Settle();
                foreach(var e in s.match.events)kinds.Add(e.kind);
                // The phone's own runner never drifts far from what the room keeps.
                if(s.match.phase=="live"&&s.Me.alive&&s.Me.hop==null){
                    var server=c.link.state.Map("bomb").List("players")[s.me];
                    if(server.Map("hop")!=null)continue;
                    double sx=(double)((Dictionary<string,object>)server)["x"],sz=(double)((Dictionary<string,object>)server)["z"];
                    Need(Math.Sqrt((sx-s.Me.x)*(sx-s.Me.x)+(sz-s.Me.z)*(sz-s.Me.z))<3.5,"runner stays in step with the room: k="+k+" server "+sx+","+sz+" local "+s.Me.x+","+s.Me.z+" v "+s.Me.vx+","+s.Me.vz+" now "+s.Now+" "+RoomJson.Write(server));
                }
            }
            if(k%5==0){a.Step();b.Step();}
            if(a.link.state.Text("phase")=="finished"&&b.link.state.Text("phase")=="finished")break;
        }
        a.Wait(v=>v.activity==null&&v.phase.Contains("wins the match"),"host sees the result");
        b.Wait(v=>v.activity==null&&v.phase.Contains("wins the match"),"guest sees the result");
        Need(kinds.Contains("pass")&&kinds.Contains("boom")&&kinds.Contains("win"),"passes, blasts and round wins reached the phones: "+string.Join(",",kinds));
        Need(heldByPhone>0,"a phone held the Joker");
        Need(reports>500,"phones reported often ("+reports+")");
        Need(string.IsNullOrEmpty(a.link.error)&&string.IsNullOrEmpty(b.link.error),"no errors: "+a.link.error+" "+b.link.error);
        Need(Option(a.view,"Play again")>=0&&Option(b.view,"Play again")<0,"host plays again");
        a.Press("Play again");
        a.Wait(v=>v.activity is BombScene s2&&s2.match.round==1,"rematch");
        b.Wait(v=>v.activity is BombScene,"guest in the rematch");
        b.Press("Leave room");
        b.Wait(v=>b.link.seat==null,"guest left");
        Console.WriteLine("Joker Bomb web room passed: two phones and two bots played "+((fake-start)/1000)+" s on the circus, "+
            reports+" reports, "+throwsOk+" throws from the stands, result, rematch and leave");
    }
}
