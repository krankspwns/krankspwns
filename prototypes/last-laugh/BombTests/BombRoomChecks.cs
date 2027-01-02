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
        public Client(string url,string name,string avatar,IRoomTransport net=null){
            link=new RoomLink(url,"joker-bomb",net??new HttpRooms(),()=>fake);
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
    // A connection with a delay on the test clock: half before the room hears a
    // request, half before the phone hears the reply.
    sealed class SlowRooms : IRoomTransport {
        public int delay;
        readonly HttpRooms real=new();
        readonly List<(long at,Action run)> waiting=new();
        public void Send(string method,string url,string body,string token,Action<int,string> done){
            if(delay==0){real.Send(method,url,body,token,done);return;}
            waiting.Add((fake+delay/2,()=>{
                int status=0;string text="";
                using var ready=new ManualResetEventSlim();
                real.Send(method,url,body,token,(s,t)=>{status=s;text=t;ready.Set();});
                ready.Wait();
                waiting.Add((fake+delay-delay/2,()=>done(status,text)));
            }));
        }
        public void Tick(){
            for(int i=0;i<waiting.Count;i++)if(waiting[i].at<=fake){var run=waiting[i].run;waiting.RemoveAt(i--);run();}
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
    // A different card each round, played as soon as it would do something.
    static int played;
    static void UseCard(BombScene s,int k){
        if(s.match.phase=="ready"&&!s.Me.picked)s.Pick(BombRules.Powers[(s.match.round+s.me)%5]);
        if(k%10==0&&s.CanUse&&s.UsePower())played++;
        // The room never says what anyone else holds, or that they set a return.
        foreach(var p in s.match.players)if(p!=s.Me)Need(string.IsNullOrEmpty(p.power)&&!p.used&&p.mirrorUntil==0,"others' cards stay secret");
    }
    // Press Pass in reach, and now and then out of it. Dodge a holder who comes close.
    static bool Act(BombScene s,double dx,double dz,int k){
        if(s.Holding){if(!s.Pass()&&k%40==0)s.Miss();return false;}
        foreach(var j in s.match.jokers){var (x,z)=s.Place(j.holder);if((x-s.Me.x)*(x-s.Me.x)+(z-s.Me.z)*(z-s.Me.z)<6)return s.Dodge(dx,dz);}
        return false;
    }
    // Two phones 400 ms from the room: their own runners never jump back, and Pass still passes the Joker.
    public static void Slow(){
        using var host=new RoomHost(RoomHost.Root(),testClock:true);
        var nets=new[]{new SlowRooms(),new SlowRooms()};
        var a=new Client(host.url,"Jeremy","fox",nets[0]);
        var b=new Client(host.url,"Ana","owl",nets[1]);
        a.Press("Create room");
        a.Wait(v=>v.phase.StartsWith("Room ",StringComparison.Ordinal),"room created");
        b.Press("Join room");b.view.draft=a.link.state.Text("code");b.Step(b.view.submitPlusOne-1);
        a.Wait(v=>v.names.Length==2,"host sees the guest");
        a.Press("Add bot");a.Wait(v=>v.names.Length==3,"first bot");
        a.Press("Add bot");a.Wait(v=>v.names.Length==4,"second bot");
        a.Press("Start");
        a.Wait(v=>v.activity is BombScene,"host in the arena");b.Wait(v=>v.activity is BombScene,"guest in the arena");
        var clients=new[]{a,b};
        foreach(var n in nets)n.delay=400;
        int passes=0,frames=0,jumps=0,open=0;var seen=new int[2];var flying=new BombPlayer.Hop[2];
        // 80 s, or longer until both a jump and a pass have happened.
        for(int k=0;k<1600||k<6000&&(passes==0||jumps==0&&open>=300);k++){
            fake+=50;host.Advance(50);
            for(int i=0;i<2;i++){
                nets[i].Tick();
                if(!(clients[i].view.activity is BombScene s))continue;
                var (dx,dz)=Steer(s);
                var me=s.Me;double x=me.x,z=me.z;int round=s.match.round;
                bool running=s.match.phase=="live"&&me.alive;
                UseCard(s,k);Act(s,dx,dz,k);s.Frame(dx,dz);
                if(running&&s.match.phase=="live"&&me.alive&&s.match.round==round){
                    frames++;if(s.match.twist!="tracks")open++;
                    // A trampoline always carries us all the way over.
                    if(flying[i]!=null&&me.hop==null){Need(Math.Abs(me.x-flying[i].tx)<.6&&Math.Abs(me.z-flying[i].tz)<.6,"a slow phone's jump is never cut short: "+s.match.twist+" edge "+s.match.edge.ToString("0.0")+" duel "+(s.match.duelAt==0?-1:s.Now-s.match.duelAt)+" flown "+(s.Now-flying[i].start)+" slip "+(me.slipUntil-s.Now)+" events "+string.Join(" ",s.match.events.Where(e=>e.a==s.me||e.b==s.me).Reverse().Take(4).Select(e=>e.kind+(e.t-s.Now))));jumps++;}
                    Need(flying[i]==null||me.hop==null||me.hop==flying[i],"nor started again");
                    flying[i]=me.hop;
                    double step=Math.Sqrt((me.x-x)*(me.x-x)+(me.z-z)*(me.z-z));
                    Need(step<1.2,"a slow phone's own runner never jumps: "+step.ToString("0.0")+" m in one frame, "+(flying[i]!=null?"flying":"running")+" then "+(me.hop!=null?"flying":"running")+" "+s.match.twist+" edge "+s.match.edge.ToString("0.0")+" from "+x.ToString("0.0")+","+z.ToString("0.0")+" to "+me.x.ToString("0.0")+","+me.z.ToString("0.0")+" slip "+(me.slipUntil-s.Now)+" dodge "+(me.dodgeUntil-s.Now)+" safe "+(me.safeUntil-s.Now)+" events "+string.Join(" ",s.match.events.Where(e=>e.a==s.me||e.b==s.me).Reverse().Take(4).Select(e=>e.kind+(e.t-s.Now))));
                }else flying[i]=null;
                foreach(var e in s.match.events)if(e.seq>seen[i]){seen[i]=e.seq;if(e.kind=="pass"&&e.a==s.me)passes++;}
            }
            if(k%5==0)foreach(var c in clients)c.Step();
            // A short match can end before either phone catches anyone. Play another.
            int again=passes==0&&k%5==0?Option(a.view,"Play again"):-1;
            if(again>=0){a.Step(again);seen=new int[2];}
            if(clients.All(c=>c.view.activity==null))break;
        }
        Need(frames>300,"both slow phones ran ("+frames+" frames)");
        Need(jumps>0||open<300,"slow phones used the trampolines");
        Need(passes>0,"a slow phone's press passes the Joker");
        Need(string.IsNullOrEmpty(a.link.error)&&string.IsNullOrEmpty(b.link.error),"no errors: "+a.link.error+" "+b.link.error);
        Console.WriteLine("Joker Bomb on a 400 ms connection passed: "+frames+" frames without a jolt, "+jumps+" whole trampoline jumps, "+passes+" passes by the two phones");
    }
    public static void Run(){
        using var host=new RoomHost(RoomHost.Root(),testClock:true);
        RoomLink.Open=game=>new RoomLink(host.url,game,new HttpRooms(),()=>fake);
        // With a service address, the first screen creates and joins rooms and still leads to practice.
        bool cards=false;var practice=new BombPractice("fox",()=>fake,()=>cards=true);
        var menu=practice.Step(-1);
        Need(menu.setup is BombSetup{home:true,rooms:true}&&Option(menu,"Create room")>=0&&Option(menu,"Join room")>=0&&menu.leavePlusOne==0,"the first screen offers rooms");
        menu=practice.Step(Option(menu,"Practice"));
        Need(menu.setup is BombSetup{home:false,online:false}&&Option(menu,"Start")>=0,"and practice");
        menu=practice.Step(Option(menu,"Back"));Need(Option(menu,"Create room")>=0,"back from practice");
        practice.Step(Option(menu,"Card game"));Need(cards,"card game from the first screen");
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
        Need(a.view.phase.EndsWith("Small ring",StringComparison.Ordinal)&&a.view.options[a.view.goldPlusOne-1]=="Start"&&b.Step().goldPlusOne<0,"a small ring, and only the host's Start is gold");
        BombSetup Setup(Client c)=>c.view.setup as BombSetup;
        Need(Setup(a).rounds==3&&Setup(a).online&&Setup(a).host&&!Setup(b).host&&Setup(a).code==code&&Setup(a).recovery.Length>0&&Setup(a).Bots==2&&Setup(b).seats.Count(s=>s.me)==1&&Option(b.view,"5 rounds")<0,"lobby: code, seats and three rounds");
        a.Press("1 round");b.Wait(v=>Setup(b)?.rounds==1,"the guest sees one round");
        a.Press("5 rounds");a.Wait(v=>Setup(a)?.rounds==5,"five rounds");b.Wait(v=>Setup(b)?.rounds==5,"five rounds on both phones");
        a.Press("Start");
        a.Wait(v=>v.activity is BombScene,"host in the arena");
        b.Wait(v=>v.activity is BombScene,"guest in the arena");
        var sa=(BombScene)a.view.activity;var sb=(BombScene)b.view.activity;
        Need(sa.match.arena.id=="casino"&&sa.match.players.Length==4&&sa.me!=sb.me,"both phones see the same four runners");
        Need(sa.match.rounds==5&&sb.match.WinAt==3&&a.view.setup==null,"both phones play five rounds");
        int reports=0,heldByPhone=0,throwsOk=0,dodges=0,stumbles=0;var twists=new HashSet<string>();var kinds=new HashSet<string>();
        long start=fake;
        for(int k=0;k<8000;k++){
            fake+=50;host.Advance(50);
            foreach(var c in new[]{a,b}){
                if(!(c.view.activity is BombScene s))continue;
                var (dx,dz)=Steer(s);
                int before=c.link.version;
                UseCard(s,k);if(Act(s,dx,dz,k))dodges++;if(s.match.round>1&&s.match.phase=="live"){Need(BombLook.Twist(s.match.twist).name!=null,"phones hear of the surprise");twists.Add(s.match.twist);}s.Frame(dx,dz);if(s.Me.missUntil>s.Now)stumbles++;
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
        Need(dodges>0&&stumbles>0&&kinds.Contains("dodge")&&kinds.Contains("miss")&&kinds.Contains("duel"),"dodges, stumbles and the last two: "+dodges+" "+stumbles+" "+string.Join(",",kinds));
        Need(twists.Count>0,"surprise rounds reached the phones");
        Need(played>1&&kinds.Contains("power"),"the phones' cards worked: "+played+" "+string.Join(",",kinds));
        Need(heldByPhone>0,"a phone held the Joker");
        Need(reports>500,"phones reported often ("+reports+")");
        Need(string.IsNullOrEmpty(a.link.error)&&string.IsNullOrEmpty(b.link.error),"no errors: "+a.link.error+" "+b.link.error);
        Need(Option(a.view,"Play again")>=0&&Option(b.view,"Play again")<0,"host plays again");
        b.Press("Change setup");Need(Setup(b)!=null&&b.view.standings==null&&Option(b.view,"Start")<0,"a guest can go back to the lobby");
        a.Press("Change setup");Need(Setup(a).rounds==5&&Option(a.view,"Start")>=0,"the host changes the match");
        a.Press("3 rounds");a.Wait(v=>Setup(a)?.rounds==3,"three rounds");
        a.Press("Start");
        a.Wait(v=>v.activity is BombScene s2&&s2.match.round==1&&s2.match.rounds==3,"rematch");
        b.Wait(v=>v.activity is BombScene,"guest in the rematch");
        b.Press("Leave room");
        b.Wait(v=>b.link.seat==null,"guest left");
        Console.WriteLine("Joker Bomb web room passed: two phones and two bots played "+((fake-start)/1000)+" s in the casino, "+
            reports+" reports, "+throwsOk+" throws from the stands, "+dodges+" dodges, "+played+" secret cards, surprise rounds ("+string.Join(", ",twists)+"), result, rematch and leave");
    }
}
