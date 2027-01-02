using System;
using System.Linq;
using System.Text;

static class BombChecks {
    static void Need(bool ok,string what){if(!ok)throw new Exception("Check failed: "+what);}
    // An empty ring, for moments set up by hand.
    static BombArena Bare()=>new BombArena();
    static BombMatch Bots(int n,uint seed,int rounds=5){
        var names=Enumerable.Range(0,n).Select(i=>"P"+i).ToArray();
        return new BombMatch(BombArena.Named("casino",n),names,names.Select(_=>"cat").ToArray(),names.Select(_=>true).ToArray(),seed,0,rounds);
    }
    static BombMatch Picked(BombMatch m,string power="shield"){for(int i=0;i<m.players.Length;i++)m.Pick(i,power,0);return m;}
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
        if(args.Length==3&&args[0]=="trace"){
            Console.Write(Trace(Bots(int.Parse(args[1]),uint.Parse(args[2]))));
            return 0;
        }
        // Random numbers match the room's mulberry32.
        var r=new BombRng(1);
        Need(Math.Abs(r.Next()-0.6270739405881613)<1e-15,"mulberry32 first value");
        int matches=0,rounds=0,booms=0,passes=0,pies=0,slips=0,jumps=0,maxLen=0,two=0;
        for(int n=3;n<=10;n++)for(uint seed=1;seed<=24;seed++){
            var m=Bots(n,seed*7919+(uint)n);
            long t=0;int prevRound=1;long roundStart=0;
            while(m.phase!="finished"&&t<900000){
                t+=BombRules.Step;m.Advance(t);
                Need(m.jokers.Count<=Math.Max(1,BombRules.JokersFor(m.Alive)+1),"joker count");
                if(m.phase=="live"&&m.jokers.Count==2)two++;
                foreach(var p in m.players){
                    double rr=Math.Sqrt(p.x*p.x+p.z*p.z);
                    Need(rr<=m.arena.ring-BombRules.Body+1e-9&&(!p.alive||p.hop!=null||rr<=m.edge-BombRules.Body+1e-9),"inside the wall");
                    if(p.alive&&p.hop==null)foreach(var o in m.arena.posts)
                        Need(Math.Sqrt((p.x-o.x)*(p.x-o.x)+(p.z-o.z)*(p.z-o.z))>=o.r+BombRules.Body-1e-6||m.arena.carousel,"outside posts");
                }
                if(m.round!=prevRound){maxLen=Math.Max(maxLen,(int)(t-roundStart));roundStart=t;prevRound=m.round;}
            }
            Need(m.phase=="finished","match finishes ("+n+" "+seed+")");
            var wins=m.players.Sum(p=>p.wins);
            Need(wins==m.round,"one winner per round");
            Need(m.round<=5,"at most five rounds");
            Need(m.players.Max(p=>p.wins)>=3||m.round==5,"ends at three wins or five rounds");
            var st=m.Standings();
            Need(m.players[st[0]].wins==m.players.Max(p=>p.wins),"winner has most wins");
            matches++;rounds+=m.round;
            foreach(var e in m.events){}
            booms+=m.players.Sum(p=>0);
        }
        // Bots play every card, and never more than once a round.
        var played=new System.Collections.Generic.HashSet<string>();
        for(uint seed=1;seed<=6;seed++){
            var m=Bots(6,seed);int round=0;var used=new bool[6];
            for(long t=0;m.phase!="finished"&&t<900000;){
                m.Advance(t+=BombRules.Step);if(m.round!=round){round=m.round;used=new bool[6];}
                for(int i=0;i<6;i++){if(m.players[i].used)played.Add(m.players[i].power);Need(!used[i]||m.players[i].used||m.phase=="ready","spent for the round");used[i]=m.players[i].used;}
            }
        }
        Need(played.SetEquals(BombRules.Powers),"bots play every card: "+string.Join(",",played));
        // Count events over a longer bot match with a full event log.
        foreach(uint seed in new uint[]{4242,77}){
            var m=Bots(10,seed);
            long t=0;int last=0;
            while(m.phase!="finished"){t+=BombRules.Step;m.Advance(t);
                foreach(var e in m.events)if(e.seq>last){last=e.seq;
                    if(e.kind=="boom")booms++;if(e.kind=="pass")passes++;if(e.kind=="splat")pies++;if(e.kind=="slip")slips++;if(e.kind=="jump")jumps++;}}
        }
        Need(passes>20,"bots pass the Joker");Need(pies>0,"the stands throw pies");Need(jumps>0,"trampolines launch players");
        Need(two>0,"big groups get two Jokers");
        RuleChecks();
        LengthChecks();
        DodgeChecks();
        PowerChecks();
        TwistChecks();
        SizeChecks();
        PracticeChecks();PassChecks();
        SmoothChecks();
        TouchChecks();
        LookChecks();
        Console.WriteLine(matches+" bot matches finished with 3–10 seats ("+rounds+" rounds, longest round "+maxLen/1000+" s)");
        Console.WriteLine("10-seat matches: "+passes+" passes, "+booms+" blasts, "+pies+" pies, "+slips+" slips, "+jumps+" trampoline jumps");
        return 0;
    }
    // A match is 1, 3 or 5 rounds: three unless asked, over once more than half are won.
    static void LengthChecks(){
        foreach(int length in BombRules.Lengths)for(uint seed=1;seed<=6;seed++){
            var m=Bots(4,seed,length);
            for(long t=0;m.phase!="finished"&&t<2000000;){t+=BombRules.Step;m.Advance(t);}
            int most=m.players.Max(p=>p.wins);
            Need(m.phase=="finished"&&m.round<=length&&(most==m.WinAt||m.round==length),length+" rounds, ended after "+m.round+" with "+most);
        }
        bool refused=false;try{Bots(4,1,2);}catch(ArgumentOutOfRangeException){refused=true;}
        Need(refused&&BombRules.Rounds==3,"only 1, 3 or 5 rounds");
        Console.WriteLine("Matches of 1, 3 and 5 rounds passed");
    }
    // A whole practice match from the local player's seat, steered like a person would.
    static void PracticeChecks(){
        long fake=0;bool left=false;
        var game=new BombPractice("fox",()=>fake,()=>left=true);
        var v=game.Step(-1);
        int Opt(string l)=>Array.IndexOf(v.options,l);
        Need(v.game=="joker-bomb"&&v.actors[0]=="fox"&&Opt("Create room")<0&&v.setup is BombSetup first&&first.home&&!first.rooms,"first screen without a room service");
        v=game.Step(Opt("Practice"));
        BombSetup Setup()=>(BombSetup)v.setup;
        Need(!Setup().home&&Setup().rounds==3&&Setup().seats.Length==6&&Setup().Bots==5&&Setup().host&&v.options[v.goldPlusOne-1]=="Start","practice lobby: three rounds, five bots");
        v=game.Step(Opt("Back"));Need(Setup().home,"back to the first screen");v=game.Step(Opt("Practice"));
        foreach(int length in new[]{5,1,3}){v=game.Step(Opt(BombSetup.Rounds(length)));Need(Setup().rounds==length,"pick "+length);}
        v=game.Step(Opt("1 round"));
        v=game.Step(Opt("Remove bot"));v=game.Step(Opt("Remove bot"));v=game.Step(Opt("Remove bot"));
        Need(v.names.Length==3&&Opt("Remove bot")<0,"three seats at least");
        v=game.Step(Opt("Start"));
        var scene=(BombScene)v.activity;
        Need(scene.match.rounds==1&&scene.match.WinAt==1,"the match has the rounds picked");
        v=game.Step(v.leavePlusOne-1);v=game.Step(Opt("5 rounds"));v=game.Step(Opt("Start"));scene=(BombScene)v.activity;
        Need(scene.match.rounds==5&&scene.match.WinAt==3&&v.setup==null,"five rounds, first to three");
        int held=0,cards=0;
        for(int k=0;k<20000&&v.activity!=null;k++){
            fake+=50;
            var m=scene.match;var me=scene.Me;double dx=0,dz=0;
            if(m.phase=="ready"&&!me.picked)scene.Pick(BombRules.Powers[m.round%5]);
            if(k%60==0&&scene.CanUse){Need(scene.UsePower()&&me.used&&!scene.CanUse,"play the card");cards++;}
            if(scene.Holding){foreach(var p in m.players)if(p!=me&&p.alive){dx=p.x-me.x;dz=p.z-me.z;break;}held++;scene.Pass();}
            else foreach(var j in m.jokers){var h=m.players[j.holder];dx+=me.x-h.x;dz+=me.z-h.z;}
            scene.Frame(dx,dz);
            if(!me.alive&&m.phase=="live"&&scene.ThrowCooldown==0)scene.Throw("pie",0,0);
            if(k%10==0)v=game.Step(-2);
            Need(v.activity==null||v.phase==scene.Banner()||k%10!=0,"banner follows the match");
        }
        v=game.Step(-2);
        Need(v.activity==null&&(v.phase.Contains("wins the match")||v.phase.Contains("You win the match"))&&v.detail.Split('\n').Length==3,"standings after the match");
        Need(held>0,"the local player held the Joker at least once");Need(cards>0,"and played a card");
        Need(Opt("Play again")>=0&&Opt("Change setup")>=0&&Opt("Card game")>=0,"result options");
        v=game.Step(Opt("Play again"));Need(v.activity is BombScene s2&&s2!=scene,"play again");
        v=game.Step(v.leavePlusOne-1);Need(v.activity==null&&Opt("Start")>=0,"end match");
        game.Step(Opt("Card game"));Need(left,"back to the card game");
        var tick=BombSounds.Tick();var boom=BombSounds.Boom();
        Need(tick.Length>0&&boom.Length>0&&BombSounds.Laugh().Max(Math.Abs)<=1&&BombSounds.TickGap(1)<BombSounds.TickGap(0),"sounds");
        Console.WriteLine("Practice match from the local seat, result, play again, end match, card game and sounds passed");
    }
    // Pass reaches the nearest runner, but not across the ring, through the catch pause or straight back.
    static void PassChecks(){
        long fake=0;
        var m=Picked(new BombMatch(Bare(),new[]{"You","A","B","C"},new[]{"cat","fox","owl","dog"},new bool[4],7,0));
        var s=new BombPlay(m,()=>fake);
        s.Skip(BombRules.Ready+BombRules.Step*2);s.Hold();
        var j=m.jokers[0];long t=s.Now;
        void Stand(double ax,double bx){
            j.holder=0;j.from=-1;j.apart=true;j.passedAt=t-BombRules.CatchFreeze;
            for(int i=0;i<4;i++){m.players[i].hop=null;m.players[i].x=i==0?0:i==1?ax:i==2?bx:-9;m.players[i].z=-4;}
        }
        Stand(2.3,5);Need(s.PassTo==-1&&!s.Pass()&&j.holder==0,"too far");
        Stand(2.1,1.9);Need(s.PassTo==2,"the nearest runner");
        j.passedAt=t-BombRules.CatchFreeze+1;Need(s.PassTo==-1,"not during the catch pause");
        Stand(1.9,2.1);j.from=1;j.apart=false;Need(s.PassTo==2,"never straight back");
        Stand(1.9,5);Need(s.Pass()&&j.holder==1&&j.from==0&&s.PassTo==-1&&!s.Pass(),"one press passes it once");
        Console.WriteLine("Pass button reach, nearest runner, catch pause and no pass back passed");
    }
    // Surprise rounds and what a phone feels.
    static void TwistChecks(){
        var seen=new System.Collections.Generic.HashSet<string>();
        for(uint seed=1;seed<=12;seed++){
            var m=Bots(4,seed);var had=new System.Collections.Generic.List<string>();
            for(long t=0;m.phase!="finished"&&t<2000000;){int was=m.round;m.Advance(t+=BombRules.Step);if(m.round==1)Need(m.twist=="","the first round is plain");else if(m.round!=was)had.Add(m.twist);}
            Need(had.Distinct().Count()==had.Count&&had.Count==m.round-1,"no surprise comes twice");
            foreach(var k in had)seen.Add(k);
        }
        Need(seen.SetEquals(BombRules.Twists),"every surprise turns up");
        foreach(var k in BombRules.Twists)Need(BombLook.Twist(k).name!=null&&BombLook.Twist(k).line!=null,"a card for "+k);
        Need(BombLook.Twist("").name==null,"no card in a plain round");
        // Ice feels the same at any frame rate.
        double Slide(int step){
            var m=Picked(new BombMatch(Bare(),new string[5],new string[5],new bool[5],1,0){twist="ice"});var p=m.players[0];p.vx=5;double x=0;
            for(int t=0;t<2000;t+=step){m.Stride(p,0,0,5,Math.Pow(BombRules.IceKeep,step/(double)BombRules.Step));x+=p.vx*step/1000;}
            return x;
        }
        Need(Math.Abs(Slide(50)-Slide(10))<.2,"ice is as slippery on a fast phone: "+Slide(50)+" "+Slide(10));
        // The four tracks carry a runner, and only while the round is on.
        {
            var m=Picked(new BombMatch(BombArena.Named("casino",5),new string[5],new string[5],new bool[5],1,0){twist="tracks"});var p=m.players[0];
            Need(m.Carried(0,7,0)==(0,0),"tracks wait for the round");
            m.Advance(BombRules.Ready);p.x=-5;p.z=7;m.Advance(BombRules.Ready+1000);
            Need(Math.Abs(p.x-1)<.01&&p.z==7,"a track carries you 6 m a second: "+p.x+", "+p.z);
            Need(m.TrackWay(3,m.deadline+1900)==1&&m.TrackWay(3,m.deadline+2000)==-1&&m.TrackWay(2,m.deadline+2000)==1&&m.TrackWay(0,m.deadline+8000)==-1,"they turn round one after another");
            foreach(int n in new[]{4,5}){
                var a=Picked(new BombMatch(BombArena.Named("casino",n),new string[n],new string[n],new bool[n],1,0){twist="tracks"});a.Advance(BombRules.Ready);
                for(double x=-12.5;x<=12.5;x+=.25)for(double z=-12.5;z<=12.5;z+=.25){var (cx,cz)=a.Carried(x,z,a.simAt);Need(cx==0||cz==0,"no two tracks cross");}
                foreach(var pad in a.arena.pads){var q=a.players[0];q.x=pad.x;q.z=pad.z;Need(!a.Bounce(q,0,a.simAt),"no trampolines on a track round");}
                foreach(var o in a.arena.posts)Need(a.Carried(o.x,o.z,a.simAt)==(0,0),"no track through a pillar");
            }
        }
        int B(string kind,int a,int b=-1)=>BombLook.Buzz(new BombEvent{kind=kind,a=a,b=b},0);
        Need(B("pass",2,0)==3&&B("pass",0,2)==1&&B("pass",1,2)==0,"catching the Joker shakes hardest, others' passes not at all");
        Need(B("boom",0)==3&&B("boom",1)==2&&B("slip",0)==2&&B("slip",1)==0&&B("miss",0)==2&&B("joker",1)==0,"only what happens to you");
        Need(BombLook.Pulse(0)==0&&BombLook.Pulse(2)>BombLook.Pulse(1),"the Joker's ticks grow");
        Console.WriteLine("Surprise rounds, ice at any frame rate and vibration passed");
    }
    // Dodging, stumbling, points from the stands and the closing ring.
    static void DodgeChecks(){
        var names=new[]{"A","B","C","D","E"};
        BombMatch New(out long t){
            var m=Picked(new BombMatch(BombArena.Named("casino",5),names,names,new bool[5],3,0));
            m.Advance(t=BombRules.Ready+BombRules.Step);
            var j=m.jokers[0];j.holder=0;j.from=-1;j.passedAt=t-1000;j.explodeAt=t+60000;
            for(int i=0;i<5;i++){var p=m.players[i];p.hop=null;p.padReady=t+999999;p.x=i==1?1.5:i==0?0:-9+i;p.z=-4;}
            return m;
        }
        int To(BombMatch m,long t)=>m.Near(0,t,BombRules.Reach,i=>(m.players[i].x,m.players[i].z));
        var a=New(out long at);var you=a.players[1];
        Need(!a.Dodge(0,1,0,at)&&To(a,at)==1,"no dodging with the Joker");
        Need(a.Dodge(1,0,-2,at)&&!a.Dodge(1,0,-2,at+2900)&&To(a,at)==-1,"a dodging runner cannot be passed to");
        Need(a.Miss(0,at)&&a.events.Last().b==1&&!a.Miss(0,at+600)&&Math.Abs(a.Pace(a.players[0],0,at)-BombRules.HolderRun*BombRules.MissSlow)<1e-9,"the holder stumbles");
        a.Advance(at+400);Need(Math.Abs(you.z+7)<.51&&you.x==1.5,"a dodge goes 3 m: "+you.z);
        you.z=-4;Need(To(a,at+800)==1,"then they can be caught again");
        // A bot presses too early and stumbles as well.
        var b=New(out at);b.players[0].bot=true;b.players[1].x=1;b.Dodge(1,0,1,at);b.Advance(at+BombRules.Step);
        Need(b.jokers[0].holder==0&&b.players[0].missUntil>at&&b.events.Any(e=>e.kind=="miss"&&e.b==1),"bots can be dodged");
        // A pie that got someone caught.
        var c=New(out at);c.players[4].alive=false;c.players[4].throwReady=0;c.Throw(4,"pie",1.5,-4,at);c.Advance(at+BombRules.PieFlight);
        c.Pass(c.jokers[0],1,at+2000);Need(c.players[4].points==1&&c.players[4].assists==1&&c.events.Last().kind=="assist","a pie earns a point");
        c.Pass(c.jokers[0],2,at+2100);Need(c.players[4].points==1,"only for the runner it hit");
        // The last two.
        {
            var d=New(out at);d.players[3].alive=d.players[4].alive=false;d.players[1].x=12.5;d.players[1].z=0;
            d.jokers[0].explodeAt=at-BombRules.Grace;d.Advance(at+BombRules.Step);d.jokers[0].explodeAt=at+60000;
            Need(d.Alive==2&&d.duelAt>0&&d.edge==13,"two players left");
            d.Advance(at+12000);double to=13*BombRules.Close;
            Need(Math.Abs(d.edge-to)<1e-9&&Math.Abs(d.players[1].x-(to-BombRules.Body))<1e-6,"the wall closes in and pushes");
        }
        Console.WriteLine("Dodging, stumbling, points from the stands and the closing ring passed");
    }
    // The five secret cards.
    static void PowerChecks(){
        var names=new[]{"A","B","C","D"};
        var w=new BombMatch(Bare(),names,names,new bool[4],3,0);long all=BombRules.Ready+BombRules.Pick;
        Need(w.deadline==all&&w.picking==4&&!w.Pick(0,"extra",0)&&w.Pick(0,"shield",100)&&w.Pick(0,"vanish",200)&&w.picking==3,"a pick can be changed");
        w.Pick(1,"long",300);w.Pick(2,"long",300);Need(w.deadline==all,"waiting for the last one");w.Pick(3,"return",5000);
        Need(w.deadline==5000+BombRules.Ready&&w.picking==0,"then the countdown");
        w.Advance(8000);Need(w.phase=="live"&&!w.Pick(0,"shield",8000)&&w.players[0].power=="vanish","no changing it in the round");
        foreach(var id in BombRules.Powers){var c=BombLook.Power(id);Need(c.name!=null&&c.line!=null&&c.hint!=null,"a card for "+id);}
        // Seat 0 holds the Joker, seat 1 stands 1.5 m away.
        long t=0;
        BombMatch New(int seat,string power){
            var m=Picked(new BombMatch(Bare(),names,names,new bool[4],3,0));m.Advance(t=BombRules.Ready+BombRules.Step);
            var j=m.jokers[0];j.holder=0;j.from=-1;j.apart=true;j.passedAt=t-1000;j.explodeAt=t+20000;
            for(int i=0;i<4;i++){var p=m.players[i];p.hop=null;p.x=i==1?1.5:i==0?0:-7+i;p.z=i>1?4:-4;}
            m.players[seat].power=power;return m;
        }
        int To(BombMatch m,long at)=>m.Near(0,at,BombRules.Reach,i=>(m.players[i].x,m.players[i].z));
        var s=New(1,"shield");
        Need(s.UsePower(1,t)&&!s.UsePower(1,t+1)&&To(s,t+4999)==-1&&To(s,t+5000)==1,"a shield lasts five seconds, once a round");
        Need(s.events.Last().kind=="power"&&s.events.Last().b==0&&s.Miss(0,t+50)&&s.events.Last().b==1&&s.events.Last().x==1,"and we hear that it held");
        s=New(0,"shield");Need(!s.UsePower(0,t)&&!s.players[0].used,"it is not wasted on a holder");
        var v=New(1,"vanish");Need(v.UsePower(1,t)&&v.players[1].vanishUntil==t+BombRules.Vanish&&To(v,t)==1,"an invisible runner can still be caught");
        var l=New(0,"long");l.players[1].x=6;Need(To(l,t)==-1&&l.UsePower(0,t)&&To(l,t)==1,"a long arm reaches 6 m");
        l.Pass(l.jokers[0],1,t);Need(l.events.Any(e=>e.kind=="pass"&&e.x==1)&&l.players[0].longUntil==0,"for one pass");
        Need(!New(1,"long").UsePower(1,t),"and needs the Joker");
        var f=New(1,"freeze");f.players[2].x=3;f.players[2].z=-4;f.players[2].safeUntil=t+300;f.UsePower(1,t);
        Need(f.players[0].frozenUntil==t+BombRules.Freeze&&f.players[1].frozenUntil<=t&&f.players[2].frozenUntil<=t&&f.players[3].frozenUntil<=t,"the cold catches whoever is near, but no dodge");
        double was=f.players[0].x;f.Steer(0,-1,0);f.Advance(t+1400);Need(f.players[0].x==was&&!f.Miss(0,t+1400),"frozen stiff");
        f.Advance(t+2200);Need(f.players[0].x<was-1,"then off again");
        var r=New(1,"return");int heard=r.events.Count;
        Need(r.UsePower(1,t)&&r.events.Count==heard&&To(r,t)==1,"a return is set in secret");
        r.Pass(r.jokers[0],1,t+100);Need(r.jokers[0].holder==0&&r.events.Last().kind=="bounce"&&r.events.Last().b==1&&r.players[0].missUntil>t+100,"and sends the Joker back");
        Console.WriteLine("Picking a card, shield, vanish, long arm, freeze and return to sender passed");
    }
    // Runners glide between the rules' 50 ms steps, on the ground and through the air.
    static void SmoothChecks(){
        long fake=0;int frames=0,stalls=0,high=0;
        var m=Bots(6,11);var scene=new BombPlay(m,()=>fake);
        var last=Enumerable.Range(0,6).Select(scene.Place).ToArray();int round=m.round;
        for(int k=0;k<6000&&m.phase!="finished";k++){
            fake+=16;scene.Frame(0,0);
            for(int i=0;i<6;i++){
                var p=m.players[i];var at=scene.Place(i);
                double dx=at.x-last[i].x,dz=at.z-last[i].z,d=Math.Sqrt(dx*dx+dz*dz);last[i]=at;
                if(m.phase!="live"||m.round!=round||!p.alive)continue;
                // A trampoline covers 16.5 m in 1.1 s. The step that lands adds the first stride: .33 m a frame, the most anyone moves.
                Need(d<.34,"no jumps between frames: "+d.ToString("0.00")+" m");
                if(scene.Lift(i)>1)high++;
                if(p.hop==null&&t0(p)){frames++;if(d<.01)stalls++;}
            }
            round=m.round;
        }
        bool t0(BombPlayer p)=>p.vx*p.vx+p.vz*p.vz>9;
        Need(frames>1000&&stalls<frames/50,"runners move on every frame: "+stalls+" of "+frames+" stood still");
        Need(high>0,"jumps rise and cross the ring");
        Console.WriteLine("Smooth running and jumping between the rules' steps passed");
    }
    // The danger arrow and the fuse moods.
    static void LookChecks(){
        bool Near(double a,double b)=>Math.Abs(a-b)<1e-6;
        Need(Near(BombLook.Danger(0,0,0,5,0).bearing,0)&&Near(BombLook.Danger(0,0,5,0,0).bearing,90)&&Near(BombLook.Danger(0,0,-5,0,0).bearing,-90),"ahead, right and left");
        Need(Near(Math.Abs(BombLook.Danger(0,0,0,-5,0).bearing),180)&&Near(BombLook.Danger(2,3,2,8,90).bearing,-90)&&Near(BombLook.Danger(0,0,5,0,810).bearing,0),"behind, and after turning the camera");
        Need(BombLook.Danger(0,0,0,1,0).near==1&&BombLook.Danger(0,0,0,20,0).near==0&&BombLook.Danger(0,0,0,4,0).near>BombLook.Danger(0,0,0,9,0).near,"grows as the Joker comes near");
        Need(BombLook.Mood(0)==0&&BombLook.Mood(.44)==0&&BombLook.Mood(.45)==1&&BombLook.Mood(.8)==2&&BombLook.Mood(1)==2,"moods");
        Need(BombLook.Mood(.2)==0&&BombLook.Mood(.6)==1&&BombLook.Mood(.9)==2&&BombSounds.TickGap(2)<BombSounds.TickGap(1),"moods from the room");
        var m=Bots(4,5);m.Advance(BombRules.Ready);
        var j=m.jokers[0];int o=(j.holder+1)%4;long t=m.simAt;
        Need(BombLook.Threatens(m,j,o,t)&&!BombLook.Threatens(m,j,j.holder,t),"the holder is the danger");
        j.from=o;j.passedAt=t;j.apart=false;
        Need(!BombLook.Threatens(m,j,o,t),"no alarm from someone who cannot tag you back");
        // Cards hide runners but never stop them.
        var runner=new BombPlayer();
        foreach(var one in new[]{Bots(3,1),Bots(5,1)})foreach(var c in one.arena.cards)for(double u=-1.5;u<=1.5;u+=.1){
            runner.x=c.x-c.dz*u;runner.z=c.z+c.dx*u;double x=runner.x,z=runner.z;
            if(Math.Sqrt(x*x+z*z)<one.arena.carouselRadius+.1)continue;
            one.Settle(runner,0);Need(runner.x==x&&runner.z==z,"slip through a card");
        }
        Console.WriteLine("Danger bearings, nearness, fuse moods, who threatens whom and open cards passed");
    }
    // Fingers keep the job they started with.
    static void TouchChecks(){
        var pad=new BombTouch();
        void Frame(bool alive,params (int id,double x,double y,bool began,bool ended)[] fingers){
            pad.BeginFrame();
            foreach(var f in fingers)pad.Pointer(f.id,f.x,f.y,f.began,f.ended,alive);
            pad.EndFrame();
        }
        Frame(true,(1,BombTouch.X,BombTouch.Y-10,true,false));
        Need(pad.x==0&&pad.y==0&&pad.knobY>0&&pad.baseX==BombTouch.X,"a resting thumb does not creep");
        Frame(true,(1,BombTouch.X,BombTouch.Y-BombTouch.Radius*.46,false,false));
        Need(pad.x==0&&Math.Abs(pad.y-.5)<1e-9,"half stick forward");
        Frame(true,(1,BombTouch.X,BombTouch.Y-BombTouch.Radius*.85,false,false));
        Need(pad.x==0&&pad.y==1,"full speed just before the rim");
        Frame(true,(1,700,BombTouch.Y,false,false));
        Need(pad.x==1&&pad.y==0&&pad.turn==0,"the stick keeps working when the thumb slides off it");
        Frame(true,(1,700,BombTouch.Y,false,false),(2,900,300,true,false));
        Frame(true,(1,700,BombTouch.Y,false,false),(2,930,310,false,false));
        Need(pad.x==1&&pad.turn==30&&pad.tilt==10,"run and look with two thumbs");
        Frame(true,(2,200,600,false,false));
        Need(pad.x==0&&pad.y==0&&pad.turn==-730,"lifting the run thumb stops, and the look thumb never takes the stick");
        Frame(true);
        Need(pad.turn==0&&!pad.looking&&!pad.running,"all fingers up");
        // A thumb that lands beside the joystick brings it along, and it goes home afterwards.
        Frame(true,(1,400,420,true,false));
        Need(pad.baseX==400&&pad.baseY==420&&pad.x==0&&pad.y==0,"the joystick comes to the thumb");
        Frame(true,(1,520,420,false,false));
        Need(pad.x==1&&pad.y==0,"and runs from there");
        Frame(true);
        Need(pad.baseX==BombTouch.X&&pad.baseY==BombTouch.Y&&pad.knobX==0,"then goes home");
        Frame(true,(1,5,795,true,false));
        Need(pad.baseX-BombTouch.Radius>=0&&pad.baseY+BombTouch.Radius<=800,"the whole joystick stays on the screen");
        Frame(true);
        pad.left=-225;Frame(true,(1,BombTouch.X-225,BombTouch.Y,true,false));
        Need(pad.baseX==BombTouch.X-225&&pad.x==0,"by the edge of a wide phone");
        Frame(true);pad.left=0;
        // Pass works under the other thumb, and only while there is something to pass.
        pad.canPass=true;
        Frame(true,(1,BombTouch.X+110,BombTouch.Y,true,false));
        Frame(true,(1,BombTouch.X+110,BombTouch.Y,false,false),(2,pad.right-BombTouch.PassX,BombTouch.PassY,true,false));
        Need(pad.passed&&pad.x==1,"run and press Pass with two thumbs");
        Frame(true,(1,BombTouch.X+110,BombTouch.Y,false,false),(2,pad.right-BombTouch.PassX-60,BombTouch.PassY,false,false));
        Need(!pad.passed&&pad.turn==0&&pad.x==1,"one press each time, and it never turns the view");
        Frame(true);
        pad.right=1506;Frame(true,(1,1506-BombTouch.PassX,BombTouch.PassY,true,false));
        Need(pad.passed,"Pass by the right edge of a wide phone");
        Frame(true);pad.right=1280;pad.canPass=false;
        Frame(true,(1,pad.right-BombTouch.PassX,BombTouch.PassY,true,false));
        Need(!pad.passed&&pad.looking,"without the Joker that corner looks around");
        Frame(true);
        // In the stands the Throw pad takes the joystick's place: drag to aim, let go to throw.
        void Drag(double x,double y,bool end=false)=>Frame(false,(1,BombTouch.X+x,BombTouch.Y-y,false,end));
        void Press()=>Frame(false,(1,BombTouch.X,BombTouch.Y,true,false));
        Press();Need(pad.running&&!pad.aiming&&!pad.thrown,"a press alone does not aim");
        Drag(0,0,true);Need(!pad.thrown,"a tap never throws");Frame(false);
        Press();Drag(75,75);Need(pad.aiming&&pad.aimX==.5&&pad.aimY==.5&&!pad.thrown&&pad.x==0&&pad.y==0,"dragging aims, and moves nobody");
        Frame(false,(1,BombTouch.X-60,BombTouch.Y-90,false,false),(2,pad.right-BombTouch.PickX,BombTouch.PeelY,true,false));
        Need(pad.picked==2&&pad.aiming&&Math.Abs(pad.aimX+.4)<1e-9&&Math.Abs(pad.aimY-.6)<1e-9,"choose Peel while aiming");
        Drag(0,400,true);Need(pad.thrown&&pad.aimX==0&&pad.aimY==1&&!pad.running,"letting go throws at the last aim, inside the ring");
        Frame(false);Need(!pad.thrown&&!pad.aiming&&pad.knobY==0,"once");
        Press();Drag(0,90);Drag(5,5);Need(pad.cancelling&&!pad.aiming,"back to the middle");
        Drag(5,5,true);Need(!pad.thrown,"cancels");Frame(false);
        Press();Drag(0,90);Frame(false);Need(!pad.thrown&&!pad.running,"a lost touch never throws");
        Press();Drag(0,90);pad.Clear();Need(!pad.thrown,"nor does opening a menu");
        Press();Drag(0,90);Frame(true,(1,BombTouch.X,BombTouch.Y-90,false,true));Need(!pad.thrown,"nor does a new round");Frame(true);
        Frame(false,(1,BombTouch.X+110,BombTouch.Y-60,true,false));Frame(false,(1,BombTouch.X+110,BombTouch.Y-60,false,true));
        Need(!pad.thrown,"a tap beside the button never throws");Frame(false);
        Frame(false,(2,pad.right-BombTouch.PickX,BombTouch.PieY,true,false));Need(pad.picked==1&&!pad.looking,"Pie only chooses");
        Frame(false);Need(pad.picked==0,"one choice each press");
        pad.canPass=true;Frame(false,(1,pad.right-BombTouch.PassX-60,BombTouch.PassY,true,false));Need(!pad.passed,"no Pass in the stands");Frame(false);pad.canPass=false;
        Frame(true,(1,pad.right-BombTouch.PickX,BombTouch.PieY,true,false));Need(pad.picked==0&&pad.looking,"runners have no pies");
        Frame(true);
        Frame(true,(1,BombTouch.X+110,BombTouch.Y,true,false));Need(pad.x==1,"stick held");
        Frame(false,(1,BombTouch.X+110,BombTouch.Y,false,false));Need(pad.x==0&&!pad.running&&!pad.aiming,"the stick lets go when you are out");
        Frame(false,(1,BombTouch.X+110,BombTouch.Y,false,true));Need(!pad.thrown,"and never turns into a throw");
        Frame(false);
        Frame(true,(1,600,40,true,false));Frame(true,(1,600,300,false,false));Need(pad.turn==0&&pad.tilt==0,"the top bar never turns the view");
        // The secret card stands over the button, and takes one press.
        Frame(true,(1,1280-BombTouch.PowerX,BombTouch.PowerY,true,false));Need(!pad.played,"no card to play yet");pad.Clear();pad.canPower=true;
        Frame(true,(1,1280-BombTouch.PowerX,BombTouch.PowerY,true,false));Need(pad.played&&!pad.passed&&!pad.looking,"the card button");
        Frame(true,(1,1280-BombTouch.PowerX,BombTouch.PowerY,false,false));Need(!pad.played,"once a press");pad.Clear();
        Frame(true,(1,1160-BombTouch.PowerX,BombTouch.PowerY,true,false));Need(!pad.played&&pad.looking,"beside the card is the view");pad.Clear();
        Frame(false,(1,1280-BombTouch.PowerX,BombTouch.PowerY,true,false));Need(!pad.played,"not from the stands");pad.Clear();
        Need(!pad.OnPass(1280-BombTouch.PowerX,BombTouch.PowerY+BombTouch.PowerHalfY),"it does not cover Pass");pad.canPower=false;
        Frame(true,(1,BombTouch.X+110,BombTouch.Y,true,false));pad.Clear();Need(pad.x==0,"opening a menu lets go");
        Console.WriteLine("Joystick dead zone, floating and wide screens, two-thumb run and look, sliding off the joystick, Pass, the Throw pad, Pie and Peel passed");
    }
    // Small groups get a small ring, and a full stand throws slowly.
    static void SizeChecks(){
        {
            var four=BombArena.Named("casino",4);var five=BombArena.Named("casino",5);
            Need(four.ring==9.75&&five.ring==13&&four.posts.Length==five.posts.Length&&four.pads.Length==five.pads.Length,"three or four players share a smaller ring");
            foreach(var p in four.pads)Need(Math.Sqrt(p.x*p.x+p.z*p.z)+BombRules.PadRadius<four.ring-BombRules.Body&&Math.Sqrt((p.x-p.tx)*(p.x-p.tx)+(p.z-p.tz)*(p.z-p.tz))>four.ring,"trampolines still cross the small ring");
            var m=Bots(4,1);
            foreach(var p in m.players)Need(Math.Abs(Math.Sqrt(p.x*p.x+p.z*p.z)-6)<1e-9,"runners start inside the small ring");
        }
        var ten=Bots(10,1);
        int[] waits=new int[9];
        for(int k=0;k<9;k++){ten.players[k].alive=false;waits[k]=ten.ThrowWait;}
        Need(waits[0]==3500&&waits[1]==4250&&waits[7]==8750,"throws slow down as the stands fill: "+string.Join(",",waits));
        Need(BombArena.Size(4)=="Small ring"&&BombArena.Size(5)=="Full ring","setup names a small ring");
        Console.WriteLine("Small ring for three or four players and slower throws from a full stand passed");
    }
    // Hand-built moments: tag range, no tag-back, catch freeze, grace, pies, peels.
    static void RuleChecks(){
        var names=new[]{"A","B","C","D"};
        var m=Picked(new BombMatch(Bare(),names,names,new[]{false,false,false,false},99,0));
        m.Advance(BombRules.Ready);
        Need(m.phase=="live"&&m.jokers.Count==1,"one Joker at four seats");
        var j=m.jokers[0];int h=j.holder,o=(h+1)%4;
        // Put everyone far apart, then walk the target into reach.
        for(int i=0;i<4;i++){m.players[i].x=-9+i*6;m.players[i].z=-9;}
        m.players[h].x=0;m.players[h].z=0;m.players[o].x=1.3;m.players[o].z=0;
        long t=m.simAt;
        // A person never passes by running into someone. A press does.
        m.players[o].x=.5;m.Advance(t+=500);Need(j.holder==h,"bumping never passes the Joker");
        int To(int seat)=>m.Near(seat,t,BombRules.Reach,i=>(m.players[i].x,m.players[i].z));
        Need(To(h)==o,"but they are in reach");m.Pass(j,o,t);Need(j.holder==o&&j.from==h,"a press passes it");
        // The new holder cannot pass for 400 ms and never straight back within 2.5 s.
        int third=(o+1)%4==h?(o+2)%4:(o+1)%4;
        m.players[third].x=m.players[o].x;m.players[third].z=m.players[o].z+1.5;
        Need(To(o)==-1,"catch freeze");
        m.Advance(t+=500);Need(To(o)==third,"no pass straight back");
        m.players[third].z=-9;m.Advance(t+=2600);Need(To(o)==-1&&!j.apart,"standing together never swaps it back");
        // Bots have no button: they pass when they get close.
        m.players[third].x=m.players[o].x;m.players[third].z=m.players[o].z+1;m.players[o].bot=true;
        m.Advance(t+=50);Need(j.holder==third,"a bot passes to someone close");
        m.players[o].bot=false;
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
        m.Advance(t+50);Need(runner.slipUntil<=t,"a peel in the air trips nobody");
        m.Advance(t+BombRules.PieFlight+50);Need(runner.slipUntil>t,"a peel makes the runner slide");
        Console.WriteLine("Passing only on a press, catch freeze, no tag-back until apart, fuse grace, new Joker, pies, peels and cooldowns passed");
    }
}
