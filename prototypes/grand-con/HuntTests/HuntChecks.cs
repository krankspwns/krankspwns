using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

static class HuntChecks {
    static void Need(bool ok,string what){if(!ok)throw new Exception("Check failed: "+what);}
    static HuntMatch Bots(int n,string museum,uint seed){
        var names=Enumerable.Range(0,n).Select(i=>"P"+i).ToArray();
        return new HuntMatch(HuntMuseum.Named(museum),names,names,names.Select(_=>true).ToArray(),seed,0);
    }
    // One line per event, the same text hunt-parity.cjs builds from the room's rules.
    static string Trace(HuntMatch m){
        var b=new StringBuilder();
        long t=0;int last=0;
        while(m.phase!="finished"&&t<600000){
            t+=HuntRules.Step;m.Advance(t);
            foreach(var e in m.events)if(e.seq>last){b.Append(e.seq+" "+e.t+" "+e.kind+" "+e.a+" "+e.b+" "+e.x.ToString("F6")+" "+e.z.ToString("F6")+"\n");last=e.seq;}
            if(t%5000==0)b.Append("at "+t+" "+string.Join(" ",m.players.Select(p=>p.x.ToString("F6")+","+p.z.ToString("F6")))+"\n");
        }
        b.Append("end "+t+" "+m.winner+" "+string.Join(",",m.score)+" "+string.Join(",",m.Standings())+" "+string.Join(",",m.players.Select(p=>p.stolen+"/"+p.catches+"/"+p.wrong))+" rng "+m.rng.State+"\n");
        return b.ToString();
    }
    static int Main(string[] args){
        if(args.Length==1&&args[0]=="room"){HuntRoomChecks.Run();return 0;}
        if(args.Length==4&&args[0]=="trace"){Console.Write(Trace(Bots(int.Parse(args[1]),args[2],uint.Parse(args[3]))));return 0;}
        int matches=0,stolen=0,caught=0,alarms=0,hides=0,lasers=0,moved=0,early=0,halves=0;
        foreach(string museum in new[]{"plain","museum"})for(int n=4;n<=12;n+=2)for(uint seed=1;seed<=6;seed++){
            var m=Bots(n,museum,seed*7919+(uint)n);
            long t=0;int last=0;
            while(m.phase!="finished"&&t<900000){
                t+=HuntRules.Step;m.Advance(t);
                foreach(var p in m.players){
                    foreach(var w in m.museum.walls)Need(!(p.x>w.x0&&p.x<w.x1&&p.z>w.z0&&p.z<w.z1),"outside the walls");
                    var hall=m.museum;
                    Need(hall.areas.Any(a=>p.x>=a.x0&&p.x<=a.x1&&p.z>=a.z0&&p.z<=a.z1),"inside the museum");
                    Need((p.prop!=0)==m.props.Any(o=>o.seat==p.seat),"one exhibit per hidden thief");
                    Need(p.thief||p.prop==0,"guards never hide");
                }
                Need(m.loot.Select(o=>o.room).Distinct().Count()==m.loot.Count,"each treasure in a different room");
                Need(m.props.Select(o=>o.id).Distinct().Count()==m.props.Count,"exhibit ids are unique");
                foreach(var e in m.events)if(e.seq>last){last=e.seq;
                    switch(e.kind){case "hide":hides++;break;case "laser":lasers++;break;case "moved":moved++;break;case "end":halves++;early+=e.b==1||e.a==1?1:0;break;}}
            }
            Need(m.phase=="finished","match finishes ("+museum+" "+n+" "+seed+")");
            Need(m.players.Sum(p=>p.stolen)==m.score.Sum(),"every stolen treasure counts once");
            Need(m.players.Sum(p=>p.catches)==m.lost.Sum(),"every catch counts once");
            Need(m.winner<0?m.score[0]==m.score[1]:m.score[m.winner]>=m.score[1-m.winner],"most treasure wins");
            Need(m.players.Count(p=>p.team==0)==n/2,"even teams");
            matches++;stolen+=m.score.Sum();caught+=m.lost.Sum();alarms+=m.players.Sum(p=>p.wrong);
        }
        Need(stolen>0&&caught>0&&alarms>0&&hides>0&&lasers>0&&moved>0,"every rule came up");
        MuseumChecks();RuleChecks();PracticeChecks();StageChecks();
        Console.WriteLine(matches+" bot matches finished in both museums with 4 to 12 players: "+stolen+" treasures, "+caught+" catches, "+alarms+" false alarms, "+hides+" disguises, "+lasers+" laser trips, "+moved+" treasures moved away from guards, "+early+" of "+halves+" halves ended with every thief caught");
        return 0;
    }
    static void MuseumChecks(){
        foreach(string id in new[]{"plain","museum"}){
            var mu=HuntMuseum.Named(id);
            foreach(var d in mu.doors){
                // You can walk straight through every door.
                double nx=d.v?1.5:0,nz=d.v?0:1.5;
                Need(mu.Clear(d.x-nx,d.z-nz,d.x+nx,d.z+nz),"door open in "+id);
                Need(mu.AreaOf(d.x-nx,d.z-nz)==d.a&&mu.AreaOf(d.x+nx,d.z+nz)==d.b,"door joins its two areas in "+id);
                Need(!mu.Clear(d.x-nx+(d.v?0:2.2),d.z-nz+(d.v?2.2:0),d.x+nx+(d.v?0:2.2),d.z+nz+(d.v?2.2:0)),"wall beside the door in "+id);
            }
            // The camera never ends up inside or behind a wall, wherever a player stands or looks.
            var rng=new HuntRng(3);
            for(int k=0;k<4000;k++){
                var a=mu.areas[rng.Int(mu.areas.Length)];
                var p=new HuntPlayer{x=a.x0+.6+rng.Next()*(a.x1-a.x0-1.2),z=a.z0+.6+rng.Next()*(a.z1-a.z0-1.2)};
                if(mu.NearDoor(p.x,p.z,2)||HuntRules.Dist(p.x,p.z,a.x,a.z)<1)continue;
                double ang=rng.Next()*Math.PI*2,dx=Math.Cos(ang),dz=Math.Sin(ang),room=mu.CameraRoom(p.x,p.z,dx,dz,5);
                Need(room>=.5&&room<=5,"camera distance");
                if(room>.5)Need(mu.Clear(p.x,p.z,p.x+dx*(room+.1),p.z+dz*(room+.1)),"camera in front of the wall");
            }
        }
        Console.WriteLine("Doors, walls and the camera's place in front of them passed in both museums");
    }
    // Hand-built moments for each rule.
    static void RuleChecks(){
        var names=new[]{"A","B","C","D"};
        HuntMatch New(){return new HuntMatch(HuntMuseum.Named("plain"),names,names,new bool[4],7,0);}
        var m=New();
        var thieves=m.players.Where(p=>p.thief).ToArray();var guards=m.players.Where(p=>!p.thief).ToArray();
        Need(thieves.Length==2&&guards.Length==2,"two a side");
        var t1=thieves[0];var g1=guards[0];
        // Guards wait while the thieves hide.
        m.Steer(g1.seat,1,0,1,0);double gx=g1.x;m.Advance(1000);Need(g1.x==gx,"guards wait");
        // Hide: needs an exhibit within three metres, and never in a doorway.
        t1.x=0;t1.z=0.0;
        var near=m.props.First(o=>m.museum.AreaOf(o.x,o.z)==0);
        t1.x=-5.6;t1.z=.3;Need(!m.Disguise(t1.seat,1000),"no hiding in a doorway");
        var (ux,uz)=HuntRules.Unit(-10-near.x,-near.z);
        t1.x=near.x+ux;t1.z=near.z+uz;
        Need(m.Disguise(t1.seat,1000)&&m.props.Single(o=>o.seat==t1.seat).kind==m.CopyOf(t1.seat).kind,"copies the nearest exhibit");
        m.Steer(t1.seat,1,0,1,0);double tx=t1.x;m.Advance(2000);
        Need(t1.x-tx>.5&&t1.x-tx<1.2&&m.props.Single(o=>o.seat==t1.seat).x==t1.x,"a hidden thief only creeps");
        m.Steer(t1.seat,0,0,1,0);
        // Out come the guards. A real exhibit rings the alarm and freezes, longer each time.
        m.Advance(HuntRules.Hide);Need(m.phase=="live","guards come in");
        long t=m.simAt;
        foreach(var p in m.players)if(p!=t1){p.x=12;p.z=7;}
        m.players[thieves[1].seat].x=-12;
        var real=m.props.First(o=>o.seat<0&&m.museum.AreaOf(o.x,o.z)==2);
        var (vx,vz)=HuntRules.Unit(10-real.x,-real.z);
        g1.x=real.x+vx;g1.z=real.z+vz;
        Need(m.Touch(g1.seat,real.id,t)&&g1.frozenUntil==t+HuntRules.Freeze&&g1.wrong==1,"false alarm freezes");
        Need(!m.Touch(g1.seat,real.id,t+1000),"a frozen guard cannot check");
        m.Steer(g1.seat,1,0,1,0);double fx=g1.x;m.Advance(t+1000);Need(g1.x==fx,"a frozen guard cannot move");
        m.Steer(g1.seat,0,0,1,0);
        t=g1.frozenUntil;m.Advance(t);
        Need(m.Touch(g1.seat,real.id,t)&&g1.frozenUntil==t+HuntRules.Freeze+HuntRules.FreezeMore,"the second lasts longer");
        // The other guard finds the disguised thief, who joins the guards.
        var g2=guards[1];var fake=m.props.Single(o=>o.seat==t1.seat);
        g2.x=t1.x+1.2;g2.z=t1.z;
        Need(m.Touch(g2.seat,fake.id,t)&&!t1.thief&&t1.turned&&t1.prop==0&&g2.catches==1,"a touch catches the thief");
        Need(t1.caughtUntil==t+HuntRules.Turn&&m.lost[t1.team]==1,"caught thieves change sides after a pause");
        // The last thief steals: two seconds beside a treasure, standing in the open.
        var t2=thieves[1];var loot=m.loot[0];var room=m.museum.areas[loot.room];
        foreach(var p in m.players)if(p!=t2){p.x=0;p.z=7;}
        t2.x=room.x+1.2;t2.z=room.z;
        m.Advance(m.simAt+HuntRules.GrabTime-HuntRules.Step*2);Need(t2.stolen==0,"stealing takes two seconds");
        m.Advance(m.simAt+HuntRules.Step*3);Need(t2.stolen==1&&m.score[t2.team]==1,"treasure stolen");
        Need(!m.loot.Any(o=>o.room==loot.room),"the plinth is empty");
        int count=m.loot.Count;m.Advance(m.simAt+HuntRules.Restock+100);
        Need(m.loot.Count==count+1&&!m.loot.Any(o=>o.room==loot.room),"the next treasure is in another room");
        // Guarding a treasure for ten seconds sends it elsewhere.
        var kept=m.loot[0];var spot=m.museum.areas[kept.room];
        g2.x=spot.x+2;g2.z=spot.z+.5;t2.x=spot.x<0?12:-12;t2.z=7;
        m.Advance(m.simAt+HuntRules.ShyTime+200);Need(!m.loot.Any(o=>o.id==kept.id),"a guarded treasure moves");
        // Torches reach through a door, never through a wall.
        g2.frozenUntil=0;g2.x=-9;g2.z=0;g2.fx=1;g2.fz=0;t2.x=-3;t2.z=.2;
        Need(m.Sees(g2,t2.x,t2.z),"torch through the door");
        t2.z=3.4;g2.fz=.5;Need(!m.Sees(g2,t2.x,t2.z),"no torch through the wall");
        g2.fx=-1;g2.fz=0;t2.x=-5.5;t2.z=0;Need(!m.Sees(g2,t2.x,t2.z),"nothing behind the guard");
        // Running into the last thief ends the half, then the sides swap.
        t2.x=g2.x+.9;t2.z=g2.z;
        m.Advance(m.simAt+50);Need(m.phase=="halfEnd"&&m.Thieves==0,"every thief caught");
        m.Advance(m.simAt+HuntRules.HalfEnd+50);
        Need(m.half==2&&m.phase=="hide"&&guards.All(p=>p.thief)&&thieves.All(p=>!p.thief)&&m.players.All(p=>!p.turned),"sides swap");
        Console.WriteLine("Hiding, creeping, false alarms, catches, stealing, moved treasure, torches and the swap passed");
    }
    // A whole practice match from the local seat, played like a person would.
    static void PracticeChecks(){
        long fake=0;bool left=false;
        var game=new HuntPractice("fox",()=>fake,()=>left=true);
        var v=game.Step(-1);
        int Opt(string l)=>Array.IndexOf(v.options,l);
        Need(v.game=="museum-hide"&&v.actors[0]=="fox"&&Opt("Online room")<0&&v.names.Length==6,"practice setup without a room service");
        v=game.Step(Opt("Two fewer players"));Need(v.names.Length==4&&Opt("Two fewer players")<0,"four at least");
        v=game.Step(Opt("Start"));
        var scene=(HuntScene)v.activity;
        Need(scene.Me.thief,"the local player starts as a thief");
        int hid=0,shown=0;bool guarded=false,blind=false;
        for(int k=0;k<20000&&v.activity!=null;k++){
            fake+=50;
            var m=scene.match;var me=scene.Me;double dx=0,dz=0,tx=me.x,tz=me.z;
            if(scene.Blind){blind=true;for(int i=0;i<m.players.Length;i++)Need(!m.players[i].thief||!scene.Shown(i),"guards see nobody while thieves hide");}
            if(me.thief){
                if(m.phase=="hide"){if(me.prop==0&&scene.Action().ready&&scene.Act())hid++;else if(me.prop==0){var o=m.props.OrderBy(q=>HuntRules.Dist(q.x,q.z,me.x,me.z)).First();tx=o.x;tz=o.z;}}
                else{if(me.prop!=0)scene.Act();else if(m.loot.Count>0){var r=m.loot.Select(o=>m.museum.areas[o.room]).OrderBy(a=>HuntRules.Dist(a.x,a.z,me.x,me.z)).First();tx=r.x+1.2;tz=r.z+.3;}}
            }else if(m.phase=="live"){
                guarded=true;
                for(int i=0;i<m.players.Length;i++)if(m.players[i].thief&&scene.Shown(i)){Need(m.Seen(m.players[i],scene.Now),"only torches show a thief");shown++;}
                if(scene.Target()!=null&&k%40==0)scene.Act();
                var o=m.props[(k/120)%m.props.Count];tx=o.x;tz=o.z;
            }
            var (ax,az)=HuntRules.Unit(tx-me.x,tz-me.z);dx=ax;dz=az;
            scene.Frame(dx,dz,dx,dz);
            if(k%10==0){v=game.Step(-2);Need(v.activity==null||v.phase==scene.Banner(),"banner follows the match");}
        }
        Need(v.activity==null&&(v.phase.Contains("wins")||v.phase.Contains("draw"))&&v.detail.Split('\n').Length==4,"result after the match: "+v.phase);
        Need(hid>0&&guarded&&blind,"played both sides");
        Need(Opt("Play again")>=0&&Opt("Change setup")>=0&&Opt("The Grand Con")>=0,"result options");
        v=game.Step(Opt("Play again"));Need(v.activity is HuntScene s2&&s2!=scene,"play again");
        v=game.Step(v.leavePlusOne-1);Need(v.activity==null&&Opt("Start")>=0,"end match");
        v=game.Step(Opt("Start as: Thief"));v=game.Step(Opt("Start"));
        Need(v.activity is HuntScene s3&&!s3.Me.thief&&s3.Blind,"start as a guard");
        v=game.Step(v.leavePlusOne-1);
        game.Step(Opt("The Grand Con"));Need(left,"back to The Grand Con");
        foreach(var clip in new[]{HuntSounds.Alarm(),HuntSounds.Puff(),HuntSounds.Chime(),HuntSounds.Caught(),HuntSounds.Heart(),HuntSounds.Zap()})
            Need(clip.Length>0&&clip.Max(Math.Abs)>.05&&clip.All(x=>x>=-1&&x<=1),"sounds");
        Console.WriteLine("Practice match from the local seat as thief and guard, result, play again, end match and sounds passed");
    }
    // Every screenshot moment can be staged, whatever the random museum looks like.
    static void StageChecks(){
        for(int run=0;run<40;run++)foreach(string museum in new[]{"plain","museum"}){
            long fake=0;
            var names=Enumerable.Range(0,6).Select(i=>"P"+i).ToArray();
            var play=new HuntPlay(new HuntMatch(HuntMuseum.Named(museum),names,names,names.Select((_,i)=>i>0).ToArray(),(uint)(run*31+5),0),()=>fake);
            var list=museum=="plain"?new[]{"hunt-rooms","hunt-hidden","hunt-steal","hunt-torch","hunt-alarm","hunt-finish"}:new[]{"hunt-museum","hunt-laser","hunt-finish"};
            foreach(string sample in list)Need(HuntStage.Apply(play,sample),"stage "+sample+" run "+run);
        }
        Console.WriteLine("Every screenshot moment can be staged");
    }
}
