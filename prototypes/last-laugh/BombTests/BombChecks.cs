using System;
using System.Linq;
using System.Text;

static class BombChecks {
    static void Need(bool ok,string what){if(!ok)throw new Exception("Check failed: "+what);}
    static BombMatch Bots(int n,string arena,uint seed){
        var names=Enumerable.Range(0,n).Select(i=>"P"+i).ToArray();
        return new BombMatch(BombArena.Named(arena,n),names,names.Select(_=>"cat").ToArray(),names.Select(_=>true).ToArray(),seed,0);
    }
    // One line per event, the same text bomb-parity.cjs builds from the room's rules.
    static string Trace(BombMatch m){
        var b=new StringBuilder();
        long t=0;int last=0;
        while(m.phase!="finished"&&t<600000){
            t+=BombRules.Step;m.Advance(t);
            foreach(var e in m.events)if(e.seq>last){b.Append(e.seq+" "+e.t+" "+e.kind+" "+e.a+" "+e.b+" "+e.x.ToString("F6")+" "+e.z.ToString("F6")+"\n");last=e.seq;}
        }
        b.Append("end "+t+" "+string.Join(",",m.Standings())+" "+string.Join(",",m.players.Select(p=>p.wins+"/"+p.points))+" rng "+m.rng.State+"\n");
        return b.ToString();
    }
    static int Main(string[] args){
        if(args.Length==1&&args[0]=="room"){BombRoomChecks.Run();BombRoomChecks.Slow();return 0;}
        if(args.Length==4&&args[0]=="trace"){
            Console.Write(Trace(Bots(int.Parse(args[1]),args[2],uint.Parse(args[3]))));
            return 0;
        }
        // Random numbers match the room's mulberry32.
        var r=new BombRng(1);
        Need(Math.Abs(r.Next()-0.6270739405881613)<1e-15,"mulberry32 first value");
        int matches=0,rounds=0,booms=0,passes=0,pies=0,slips=0,jumps=0,maxLen=0,two=0;
        foreach(string arena in new[]{"ring","circus"})for(int n=3;n<=10;n++)for(uint seed=1;seed<=12;seed++){
            var m=Bots(n,arena,seed*7919+(uint)n);
            long t=0;int prevRound=1;long roundStart=0;
            while(m.phase!="finished"&&t<900000){
                t+=BombRules.Step;m.Advance(t);
                Need(m.jokers.Count<=Math.Max(1,BombRules.JokersFor(m.Alive)+1),"joker count");
                if(m.phase=="live"&&m.jokers.Count==2)two++;
                foreach(var p in m.players){
                    double rr=Math.Sqrt(p.x*p.x+p.z*p.z);
                    Need(rr<=m.arena.ring-BombRules.Body+1e-9,"inside the ring");
                    if(p.alive&&p.hop==null)foreach(var o in m.arena.posts)
                        Need(Math.Sqrt((p.x-o.x)*(p.x-o.x)+(p.z-o.z)*(p.z-o.z))>=o.r+BombRules.Body-1e-6||m.arena.carousel,"outside posts");
                }
                if(m.round!=prevRound){maxLen=Math.Max(maxLen,(int)(t-roundStart));roundStart=t;prevRound=m.round;}
            }
            Need(m.phase=="finished","match finishes ("+arena+" "+n+" "+seed+")");
            var wins=m.players.Sum(p=>p.wins);
            Need(wins==m.round,"one winner per round");
            Need(m.round<=BombRules.Rounds,"at most five rounds");
            Need(m.players.Max(p=>p.wins)>=BombRules.WinAt||m.round==BombRules.Rounds,"ends at three wins or five rounds");
            var st=m.Standings();
            Need(m.players[st[0]].wins==m.players.Max(p=>p.wins),"winner has most wins");
            matches++;rounds+=m.round;
            foreach(var e in m.events){}
            booms+=m.players.Sum(p=>0);
        }
        // Count events over a longer bot match with a full event log.
        foreach(string arena in new[]{"ring","circus"}){
            var m=Bots(10,arena,4242);
            long t=0;int last=0;
            while(m.phase!="finished"){t+=BombRules.Step;m.Advance(t);
                foreach(var e in m.events)if(e.seq>last){last=e.seq;
                    if(e.kind=="boom")booms++;if(e.kind=="pass")passes++;if(e.kind=="splat")pies++;if(e.kind=="slip")slips++;if(e.kind=="jump")jumps++;}}
        }
        Need(passes>20,"bots pass the Joker");Need(pies>0,"the stands throw pies");Need(jumps>0,"trampolines launch players");
        Need(two>0,"big groups get two Jokers");
        RuleChecks();
        SizeChecks();
        PracticeChecks();
        TouchChecks();
        LookChecks();
        Console.WriteLine(matches+" bot matches finished across both arenas and 3–10 seats ("+rounds+" rounds, longest round "+maxLen/1000+" s)");
        Console.WriteLine("10-seat matches: "+passes+" passes, "+booms+" blasts, "+pies+" pies, "+slips+" slips, "+jumps+" trampoline jumps");
        return 0;
    }
    // A whole practice match from the local player's seat, steered like a person would.
    static void PracticeChecks(){
        long fake=0;bool left=false;
        var game=new BombPractice("fox",()=>fake,()=>left=true);
        var v=game.Step(-1);
        int Opt(string l)=>Array.IndexOf(v.options,l);
        Need(v.game=="joker-bomb"&&v.actors[0]=="fox"&&Opt("Online room")<0,"practice lobby without a room service");
        v=game.Step(Opt("Remove bot"));v=game.Step(Opt("Remove bot"));v=game.Step(Opt("Remove bot"));
        Need(v.names.Length==3&&Opt("Remove bot")<0,"three seats at least");
        v=game.Step(Opt("Start"));
        var scene=(BombScene)v.activity;
        int held=0;
        for(int k=0;k<20000&&v.activity!=null;k++){
            fake+=50;
            var m=scene.match;var me=scene.Me;double dx=0,dz=0;
            if(scene.Holding){foreach(var p in m.players)if(p!=me&&p.alive){dx=p.x-me.x;dz=p.z-me.z;break;}held++;}
            else foreach(var j in m.jokers){var h=m.players[j.holder];dx+=me.x-h.x;dz+=me.z-h.z;}
            scene.Frame(dx,dz);
            if(!me.alive&&m.phase=="live"&&scene.ThrowCooldown==0)scene.Throw("pie",0,0);
            if(k%10==0)v=game.Step(-2);
            Need(v.activity==null||v.phase==scene.Banner()||k%10!=0,"banner follows the match");
        }
        v=game.Step(-2);
        Need(v.activity==null&&(v.phase.Contains("wins the match")||v.phase.Contains("You win the match"))&&v.detail.Split('\n').Length==3,"standings after the match");
        Need(held>0,"the local player held the Joker at least once");
        Need(Opt("Play again")>=0&&Opt("Change setup")>=0&&Opt("Card game")>=0,"result options");
        v=game.Step(Opt("Play again"));Need(v.activity is BombScene s2&&s2!=scene,"play again");
        v=game.Step(v.leavePlusOne-1);Need(v.activity==null&&Opt("Start")>=0,"end match");
        game.Step(Opt("Card game"));Need(left,"back to the card game");
        var tick=BombSounds.Tick();var boom=BombSounds.Boom();
        Need(tick.Length>0&&boom.Length>0&&BombSounds.Laugh().Max(Math.Abs)<=1&&BombSounds.TickGap(1)<BombSounds.TickGap(0),"sounds");
        Console.WriteLine("Practice match from the local seat, result, play again, end match, card game and sounds passed");
    }
    // The danger arrow and the fuse moods.
    static void LookChecks(){
        bool Near(double a,double b)=>Math.Abs(a-b)<1e-6;
        Need(Near(BombLook.Danger(0,0,0,5,0).bearing,0)&&Near(BombLook.Danger(0,0,5,0,0).bearing,90)&&Near(BombLook.Danger(0,0,-5,0,0).bearing,-90),"ahead, right and left");
        Need(Near(Math.Abs(BombLook.Danger(0,0,0,-5,0).bearing),180)&&Near(BombLook.Danger(2,3,2,8,90).bearing,-90)&&Near(BombLook.Danger(0,0,5,0,810).bearing,0),"behind, and after turning the camera");
        Need(BombLook.Danger(0,0,0,1,0).near==1&&BombLook.Danger(0,0,0,20,0).near==0&&BombLook.Danger(0,0,0,4,0).near>BombLook.Danger(0,0,0,9,0).near,"grows as the Joker comes near");
        Need(BombLook.Mood(0)==0&&BombLook.Mood(.44)==0&&BombLook.Mood(.45)==1&&BombLook.Mood(.8)==2&&BombLook.Mood(1)==2,"moods");
        Need(BombLook.Mood(.2)==0&&BombLook.Mood(.6)==1&&BombLook.Mood(.9)==2&&BombSounds.TickGap(2)<BombSounds.TickGap(1),"moods from the room");
        var m=Bots(4,"ring",5);m.Advance(BombRules.Ready);
        var j=m.jokers[0];int o=(j.holder+1)%4;long t=m.simAt;
        Need(BombLook.Threatens(m,j,o,t)&&!BombLook.Threatens(m,j,j.holder,t),"the holder is the danger");
        j.from=o;j.passedAt=t;j.apart=false;
        Need(!BombLook.Threatens(m,j,o,t),"no alarm from someone who cannot tag you back");
        // Curtains hide runners but never stop them.
        var runner=new BombPlayer();
        foreach(var one in new[]{Bots(3,"circus",1),Bots(5,"circus",1)})foreach(var c in one.arena.curtains)for(double u=-1.5;u<=1.5;u+=.1){
            runner.x=c.x-c.dz*u;runner.z=c.z+c.dx*u;double x=runner.x,z=runner.z;
            if(Math.Sqrt(x*x+z*z)<one.arena.carouselRadius+.1)continue;
            one.Settle(runner,0);Need(runner.x==x&&runner.z==z,"slip through a curtain");
        }
        Console.WriteLine("Danger bearings, nearness, fuse moods, who threatens whom and open curtains passed");
    }
    // Fingers keep the job they started with.
    static void TouchChecks(){
        var pad=new BombTouch();
        void Frame(bool alive,params (int id,double x,double y,bool began,bool ended)[] fingers){
            pad.BeginFrame();
            foreach(var f in fingers)pad.Pointer(f.id,f.x,f.y,f.began,f.ended,alive);
            pad.EndFrame();
        }
        Frame(true,(1,BombTouch.X,BombTouch.Y-43,true,false));
        Need(pad.x==0&&Math.Abs(pad.y-.5)<1e-9,"half stick forward");
        Frame(true,(1,700,BombTouch.Y,false,false));
        Need(pad.x==1&&pad.y==0&&pad.turn==0,"the stick keeps working when the thumb slides off it");
        Frame(true,(1,700,BombTouch.Y,false,false),(2,900,300,true,false));
        Frame(true,(1,700,BombTouch.Y,false,false),(2,930,310,false,false));
        Need(pad.x==1&&pad.turn==30&&pad.tilt==10,"run and look with two thumbs");
        Frame(true,(2,200,600,false,false));
        Need(pad.x==0&&pad.y==0&&pad.turn==-730,"lifting the run thumb stops, and the look thumb never takes the stick");
        Frame(true);
        Need(pad.turn==0&&!pad.tapped,"all fingers up");
        // In the stands a button press never reaches the arena.
        foreach(var (bx,by) in new[]{(BombTouch.PieX+5,BombTouch.ButtonY+5),(BombTouch.PeelX+BombTouch.PeelW-5,BombTouch.ButtonY+BombTouch.ButtonH-5)}){
            Frame(false,(1,bx,by,true,false));Frame(false,(1,bx,by,false,true));
            Need(!pad.tapped,"Pie and Banana peel only choose");
        }
        Frame(false,(1,600,400,true,false));Frame(false,(1,606,404,false,false));Need(!pad.tapped,"not before the finger lifts");
        Frame(false,(1,607,404,false,true));
        Need(pad.tapped&&pad.tapX==607&&pad.tapY==404,"a slightly shaky tap still throws");
        Frame(false,(1,600,400,true,true));Need(pad.tapped,"a tap inside one frame throws");
        Frame(false,(1,600,400,true,false));Frame(false,(1,700,400,false,false));Frame(false,(1,601,400,false,true));
        Need(!pad.tapped,"looking around and back is not a throw");
        Frame(false,(1,600,400,true,false));Frame(false);Need(!pad.tapped,"a cancelled touch throws nothing");
        Frame(true,(1,600,400,true,false));Frame(false,(1,600,400,false,true));Need(!pad.tapped,"a touch from before you were out throws nothing");
        Frame(true,(1,BombTouch.X+86,BombTouch.Y,true,false));Need(pad.x==1,"stick held");
        Frame(false,(1,BombTouch.X+86,BombTouch.Y,false,false));Need(pad.x==0,"the stick lets go when you are out");
        Frame(true,(1,600,40,true,false));Frame(true,(1,600,300,false,false));Need(pad.turn==0&&pad.tilt==0,"the top bar never turns the view");
        Frame(true,(1,BombTouch.X+86,BombTouch.Y,true,false));pad.Clear();Need(pad.x==0,"opening a menu lets go");
        Console.WriteLine("Two-thumb run and look, sliding off the stick, stand buttons, taps and cancelled touches passed");
    }
    // Small groups get a small ring, and a full stand throws slowly.
    static void SizeChecks(){
        foreach(string id in new[]{"ring","circus"}){
            var four=BombArena.Named(id,4);var five=BombArena.Named(id,5);
            Need(four.ring==9.75&&five.ring==13&&four.posts.Length==five.posts.Length&&four.pads.Length==five.pads.Length,"three or four players share a smaller ring");
            foreach(var p in four.pads)Need(Math.Sqrt(p.x*p.x+p.z*p.z)+BombRules.PadRadius<four.ring-BombRules.Body&&Math.Sqrt((p.x-p.tx)*(p.x-p.tx)+(p.z-p.tz)*(p.z-p.tz))>four.ring,"trampolines still cross the small ring");
            var m=Bots(4,id,1);
            foreach(var p in m.players)Need(Math.Abs(Math.Sqrt(p.x*p.x+p.z*p.z)-6)<1e-9,"runners start inside the small ring");
        }
        var ten=Bots(10,"circus",1);
        int[] waits=new int[9];
        for(int k=0;k<9;k++){ten.players[k].alive=false;waits[k]=ten.ThrowWait;}
        Need(waits[0]==3500&&waits[1]==4250&&waits[7]==8750,"throws slow down as the stands fill: "+string.Join(",",waits));
        Need(BombArena.Title("circus",4)=="Small ring   /   Circus"&&BombArena.Title("circus",5)=="Circus","setup names a small ring");
        Console.WriteLine("Small ring for three or four players and slower throws from a full stand passed");
    }
    // Hand-built moments: tag range, no tag-back, catch freeze, grace, pies, peels.
    static void RuleChecks(){
        var names=new[]{"A","B","C","D"};
        var m=new BombMatch(BombArena.Plain(),names,names,new[]{false,false,false,false},99,0);
        m.Advance(BombRules.Ready);
        Need(m.phase=="live"&&m.jokers.Count==1,"one Joker at four seats");
        var j=m.jokers[0];int h=j.holder,o=(h+1)%4;
        // Put everyone far apart, then walk the target into reach.
        for(int i=0;i<4;i++){m.players[i].x=-9+i*6;m.players[i].z=-9;}
        m.players[h].x=0;m.players[h].z=0;m.players[o].x=1.3;m.players[o].z=0;
        long t=m.simAt;
        m.Advance(t+=50);Need(j.holder==h,"1.3 m is out of reach");
        m.players[o].x=1.2;m.Advance(t+=50);Need(j.holder==o&&j.from==h,"1.2 m passes the Joker");
        // The new holder cannot pass for 400 ms and never straight back within 2.5 s.
        m.players[h].x=.5;m.Advance(t+=50);Need(j.holder==o,"catch freeze");
        m.Advance(t+=500);Need(j.holder==o,"no tag-back");
        m.Advance(t+=2600);Need(j.holder==o&&!j.apart,"standing together never swaps it back");
        int third=(o+1)%4==h?(o+2)%4:(o+1)%4;
        m.players[third].x=m.players[o].x;m.players[third].z=m.players[o].z+1;
        m.Advance(t+=50);Need(j.holder==third,"passes to someone else");
        // The blast counts a quarter second after the fuse ends.
        foreach(var p in m.players){p.x=-11+Array.IndexOf(m.players,p)*7;p.z=8;}
        long boom=j.explodeAt;
        m.Advance(boom+BombRules.Grace-1);Need(m.players[third].alive,"grace window");
        m.Advance(boom+BombRules.Grace+BombRules.Step);Need(!m.players[third].alive,"blast after grace");
        Need(m.jokers.Count==1&&m.jokers[0].holder!=third,"a new Joker starts at once");
        // The player who is out throws a pie that slows whoever it lands on.
        t=m.simAt+1500;m.Advance(t);
        var target=m.players[m.jokers[0].holder];
        Need(m.Throw(third,"pie",target.x,target.z,t),"out players throw pies");
        Need(!m.Throw(third,"pie",target.x,target.z,t+100),"throw cooldown");
        Need(!m.Throw(m.jokers[0].holder,"pie",0,0,t),"players still in cannot throw");
        m.Advance(t+BombRules.PieFlight);Need(target.piedUntil>t,"pie slows the runner");
        t=m.simAt+BombRules.ThrowCool;m.Advance(t);
        var runner=m.players.First(p=>p.alive&&m.JokerOf(Array.IndexOf(m.players,p))<0);
        Need(m.Throw(third,"peel",runner.x,runner.z,t),"out players drop peels");
        m.Steer(Array.IndexOf(m.players,runner),1,0);
        m.Advance(t+50);Need(runner.slipUntil>t,"a peel makes the runner slide");
        Console.WriteLine("Tag reach, catch freeze, no tag-back until apart, fuse grace, new Joker, pies, peels and cooldowns passed");
    }
}
