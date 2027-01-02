using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;

// Two C# phones and two room bots play a whole Museum Hide and Seek match
// through the unchanged api/museum-hide.js on a loopback host with a test
// clock. Each phone moves its own player, reports ten times a second and sends
// what it touched; the room decides every catch and theft.
static class HuntRoomChecks {
    static void Need(bool ok,string what){if(!ok)throw new Exception("Room check failed: "+what);}
    static int Option(PartyTable.View v,string label)=>Array.IndexOf(v.options,label);
    static long fake;
    sealed class Client {
        public readonly RoomLink link;
        public readonly HuntRoom room;
        public PartyTable.View view;
        public Client(string url,string name,string avatar){
            link=new RoomLink(url,"museum-hide",new HttpRooms(),()=>fake);
            room=new HuntRoom(link,name,avatar,()=>{},()=>fake);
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
    static int acts;
    // Thieves hide first, then walk to the treasures. Guards chase what their torch shows and check exhibits now and then.
    static (double,double) Play(HuntScene s,int k){
        var m=s.match;var me=s.Me;double tx=me.x,tz=me.z;
        if(me.thief){
            if(m.phase=="hide"){
                if(me.prop!=0)return (0,0);
                if(s.Action().ready&&s.Act()){acts++;return (0,0);}
                var o=m.props.Where(q=>q.seat<0).OrderBy(q=>HuntRules.Dist(q.x,q.z,me.x,me.z)).FirstOrDefault();
                if(o!=null){tx=o.x;tz=o.z;}
            }else if(me.prop!=0){if(k%20==0&&s.Act())acts++;return (0,0);}
            else if(m.loot.Count>0){
                var a=m.loot.Select(o=>m.museum.areas[o.room]).OrderBy(r=>HuntRules.Dist(r.x,r.z,me.x,me.z)).First();
                (tx,tz)=Through(m.museum,me,a.x+1.2,a.z+.3);
            }
        }else if(m.phase=="live"){
            double near=1e9;
            for(int i=0;i<m.players.Length;i++)if(m.players[i].thief&&s.Shown(i)){
                var (x,z)=s.Place(i);double d=HuntRules.Dist(x,z,me.x,me.z);
                if(d<near){near=d;tx=x;tz=z;}
            }
            if(near>1e8){
                if(k%60==0&&s.Target()!=null&&s.Act())acts++;
                var o=m.props[k/160%m.props.Count];(tx,tz)=Through(m.museum,me,o.x,o.z);
            }
        }
        return HuntRules.Unit(tx-me.x,tz-me.z);
    }
    static (double,double) Through(HuntMuseum mu,HuntPlayer p,double x,double z){
        int a=mu.AreaOf(p.x,p.z),b=mu.AreaOf(x,z);
        if(a==b)return (x,z);
        var d=mu.doors[mu.nextDoor[a][b]];double s=d.a==a?1:-1,along=d.v?p.z-d.z:p.x-d.x,step=Math.Abs(along)<.7?s*1.2:-s*.9;
        return d.v?(d.x+step,d.z):(d.x,d.z+step);
    }
    public static void Run(){
        using var host=new RoomHost(RoomHost.Root(),testClock:true);
        RoomLink.Open=game=>new RoomLink(host.url,game,new HttpRooms(),()=>fake);
        var menu=new HuntPractice("fox",()=>fake).Step(-1);
        Need(Option(menu,"Online room")>=0&&Option(menu,"Start")>=0,"practice setup offers rooms");
        RoomLink.Open=null;
        var a=new Client(host.url,"Jeremy","fox");
        var b=new Client(host.url,"Ana","owl");
        a.Press("Create room");
        a.Wait(v=>v.phase.StartsWith("Room ",StringComparison.Ordinal),"room created");
        b.Press("Join room");
        b.view.draft=a.link.state.Text("code");
        b.Step(b.view.submitPlusOne-1);
        b.Wait(v=>v.phase.StartsWith("Room ",StringComparison.Ordinal),"guest seated");
        a.Wait(v=>v.names.Length==2,"host sees the guest");
        Need(Option(a.view,"Start")<0,"two players cannot start");
        a.Press("Add bot");a.Wait(v=>v.names.Length==3,"first bot");
        Need(a.view.detail.Contains("A bot joins to make the teams even"),"odd teams explained");
        Need(Option(b.Step(),"Start")<0&&Option(b.view,"Add bot")<0,"only the host sets up");
        Need(a.view.phase.EndsWith("Museum at night",StringComparison.Ordinal)&&!a.view.options.Any(o=>o.StartsWith("Museum:",StringComparison.Ordinal)),"the museum, and no test map for players");
        a.Press("Start");
        a.Wait(v=>v.activity is HuntScene,"host in the museum");
        b.Wait(v=>v.activity is HuntScene,"guest in the museum");
        var sa=(HuntScene)a.view.activity;var sb=(HuntScene)b.view.activity;
        Need(sa.match.museum.id=="museum"&&sa.match.players.Length==4&&sa.Me.thief!=sb.Me.thief,"two people on opposite teams, teams made even");
        int reports=0,drift=0,hiddenChecks=0;var kinds=new HashSet<string>();long start=fake;
        for(int k=0;k<9000;k++){
            fake+=50;host.Advance(50);
            foreach(var c in new[]{a,b}){
                if(!(c.view.activity is HuntScene s))continue;
                var (dx,dz)=Play(s,k);
                s.Frame(dx,dz,dx,dz);
                if(c.link.busy)reports++;
                c.Settle();
                foreach(var e in s.match.events)kinds.Add(e.kind);
                if(!s.Me.thief&&!s.match.Over){
                    // Nothing on a guard's phone marks a disguised thief.
                    Need(s.match.props.All(o=>o.seat<0)&&s.match.players.All(p=>!p.thief||p.prop==0),"a guard's phone cannot tell");
                    foreach(var p in s.match.players)if(p.thief&&p.hidden){hiddenChecks++;Need(!s.Shown(p.seat),"hidden thieves are not drawn");}
                }
                var server=c.link.state.Map("hunt").List("players")[s.me] as Dictionary<string,object>;
                if(s.match.phase=="live"&&server.ContainsKey("x")){
                    double off=HuntRules.Dist((double)server["x"],(double)server["z"],s.Me.x,s.Me.z);
                    if(off>1.2)drift++;
                    Need(off<3.6,"player stays in step with the room: k="+k+" off "+off);
                }
            }
            if(k%5==0){a.Step();b.Step();}
            if(a.link.state.Text("phase")=="finished"&&b.link.state.Text("phase")=="finished")break;
        }
        bool Done(PartyTable.View v)=>v.activity==null&&(v.phase.Contains("wins")||v.phase.Contains("draw"));
        a.Wait(Done,"host sees the result");b.Wait(Done,"guest sees the result");
        Need(a.view.detail.Contains("Star of the night"),"tally");
        Need(kinds.Contains("catch")&&kinds.Contains("steal")&&kinds.Contains("end"),"catches, thefts and ends reached the phones: "+string.Join(",",kinds));
        Need(acts>3&&hiddenChecks>100&&reports>500,"phones hid, checked and reported ("+acts+", "+hiddenChecks+", "+reports+")");
        Need(drift<reports/20,"little drift ("+drift+" of "+reports+")");
        Need(string.IsNullOrEmpty(a.link.error)&&string.IsNullOrEmpty(b.link.error),"no errors: "+a.link.error+" "+b.link.error);
        Need(Option(a.view,"Play again")>=0&&Option(b.view,"Play again")<0,"host plays again");
        long length=(fake-start)/1000;
        a.Press("Play again");
        a.Wait(v=>v.activity is HuntScene s2&&s2.match.half==1&&s2.match.phase=="hide","rematch");
        b.Wait(v=>v.activity is HuntScene,"guest in the rematch");
        b.Press("Leave room");
        b.Wait(v=>b.link.seat==null,"guest left");
        Console.WriteLine("Museum Hide and Seek web room passed: two phones and two bots played "+length+" s in the museum, "+reports+" reports, "+acts+
            " disguises and checks, nothing hidden on a guard's phone, result, rematch and leave");
    }
}
