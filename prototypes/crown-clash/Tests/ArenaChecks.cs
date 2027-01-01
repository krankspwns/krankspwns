using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;

// The animated table model, streamed to Tests/arena.cjs, which runs the
// legacy src/arena.js functions on the same rows and compares.
partial class Parity {
    static object Pot(int v)=>v==CrownArena.NoPot?null:v==CrownArena.TiePot?"tie":(object)v;
    static object Inf(double v)=>double.IsInfinity(v)?null:(object)v;
    static void CheckArena(){
        var rng=new Random(77);
        var deck=CrownRules.Deck(12,true);
        double[] mults={.5,1,2,3};
        int plans=0;
        for(int n=0;n<900;n++){
            int size=2+n%11,row=n/11%4;
            CrownRules.Shuffle(deck,rng);
            var hands=Enumerable.Range(0,size).Select(i=>CrownRules.Slice(deck.Skip(i*7).Take(7).ToArray(),row)).ToArray();
            if(n%17==0)hands=hands.Select(_=>hands[0]).ToArray();           // a dead heat
            if(n%13==5)hands[rng.Next(size)]=hands[rng.Next(size)];         // a shared worst or best
            var ids=Enumerable.Range(0,size).Select(i=>i*3+1).ToArray();
            double mult=mults[rng.Next(4)];
            var res=CrownArena.Score(row,ids,hands,mult);
            var wasUp=ids.Where(_=>rng.Next(4)==0).ToArray();
            if(n%5==0)wasUp=Array.Empty<int>();
            string code=n%3==0?"practice":"R"+rng.Next(1000,9999);
            int round=1+rng.Next(40);
            var plan=CrownArena.PlanReveal(res,code,round,mult,wasUp);
            // Internal shape: every hidden seat flips once, in time order, best first.
            Check(plan.order.Length==ids.Length-wasUp.Length&&plan.order.Distinct().Count()==plan.order.Length);
            for(int i=1;i<plan.order.Length;i++)Check(plan.at[plan.order[i]]>plan.at[plan.order[i-1]]);
            Check(plan.steps.Length==plan.order.Length+1&&plan.steps[^1].pot==(res.tie?0:res.penalty));
            var spots=CrownArena.Spotlight(plan);
            foreach(var s in spots)Check(s.end>s.start);
            var danger=ids.ToDictionary(id=>id.ToString(),id=>CrownArena.DangerSpans(plan,id).Select(x=>new[]{x.a,x.b}).ToArray());
            var values=ids.ToDictionary(id=>id.ToString(),id=>{
                var v=CrownArena.Value(res,id);
                return v==null?null:new{v.Value.key,v.Value.n,v.Value.cls,v.Value.text};
            });
            Console.WriteLine(JsonSerializer.Serialize(new{arena="plan",row,ids,hands,mult,code,round,wasUp,
                res=new{res.losers,res.penalty,res.tie,entries=res.entries.Select(e=>new{e.id,e.val,e.total,e.bust,e.hand,e.effective,e.joker})},
                plan.order,at=plan.at.ToDictionary(k=>k.Key.ToString(),k=>k.Value),plan.end,
                steps=plan.steps.Select(s=>new{s.t,s.los,pot=Pot(s.pot),pid=s.pid<0?null:(object)s.pid}),
                danger,values,
                sounds=CrownArena.Sounds(plan).Select(s=>new object[]{s.t,s.name}),
                spans=CrownArena.PotSpans(plan).Select(s=>new[]{s.v==0?"tie":(object)s.v,s.a,Inf(s.b)}),
                spots=spots.Select(s=>new object[]{s.pid,s.start,s.end,s.best,s.danger})}));
            plans++;
        }
        int layouts=0;
        foreach(bool land in new[]{false,true})foreach(double ih in new double[]{320,390})
            for(int n=1;n<=11;n++)for(int row=0;row<4;row++)foreach(double W in new double[]{340,418,560,760,840,900}){
                var L=CrownArena.Arrange(n,row,W,land,ih);
                Check(L.frontN+L.backN==n&&L.cw>=18);
                Console.WriteLine(JsonSerializer.Serialize(new{arena="layout",n,row,W,land,ih,L=new{L.tiers,L.frontN,L.backN,L.sw,L.cw,L.overlap}}));
                layouts++;
            }
        int seatCases=0;
        for(int size=1;size<=12;size++)for(int row=0;row<4;row++)foreach(bool land in new[]{false,true}){
            var active=Enumerable.Range(0,size).Select(i=>10+i*7).ToList();
            int me=size==1?-5:active[rng.Next(size)];
            if(size>3&&row==2)me=-1;   // a spectator watching
            double W=land?840:rng.Next(300,900);
            var seats=CrownArena.Seats(active,me,row,W,land,390,out var L);
            Check(seats.Length==(active.Contains(me)?size-1:size));
            Console.WriteLine(JsonSerializer.Serialize(new{arena="seats",active,me,row,W,land,ih=390.0,
                seats=seats.Select(s=>new{s.id,s.back,s.x,s.dx,s.dy,s.rot,s.lift,s.tilt,s.cuff,s.cw}),
                hand=CrownArena.HandWidth(row,W,390,true,land),classic=CrownArena.HandWidth(row,W,390,false,false)}));
            seatCases++;
        }
        int pipCases=0;
        for(int n=0;n<60;n++){
            var results=new CrownArena.Result[4];
            int cur=rng.Next(5);
            for(int r=0;r<Math.Min(cur,4);r++){
                bool tie=rng.Next(5)==0;
                results[r]=new CrownArena.Result{row=r,tie=tie,losers=tie?Array.Empty<int>():new[]{rng.Next(4)}};
            }
            int pid=rng.Next(4);
            Console.WriteLine(JsonSerializer.Serialize(new{arena="pips",results=results.Select(r=>r==null?null:new{r.row,r.tie,r.losers}),pid,cur,
                pips=CrownArena.Pips(results,pid,cur)}));
            pipCases++;
        }
        foreach(string key in CrownArena.TextKeys)
            Console.WriteLine(JsonSerializer.Serialize(new{arena="words",key,names=Enumerable.Range(0,3).Select(l=>CrownArena.Text(key,l))}));
        // Motion curves: easing endpoints and the web keyframe shapes.
        Check(Math.Abs(CrownArena.EaseIn(.5)-0.3153)<.001&&Math.Abs(CrownArena.EaseOut(.5)-0.6847)<.001);
        for(double p=0;p<=1;p+=.05)Check(CrownArena.EaseIn(p)<=CrownArena.EaseIn(Math.Min(1,p+.05))+1e-9);
        var w=CrownArena.Window(100,500,90);Check(w.alpha==0);
        w=CrownArena.Window(100,500,400);Check(w.alpha==1&&w.scale==1);
        w=CrownArena.Window(100,500,700);Check(w.alpha==0);
        w=CrownArena.Window(100,double.PositiveInfinity,150);Check(w.alpha>0&&w.scale<1.35&&w.scale>.9);
        var back=CrownArena.OpponentCard(1000,1000,0,1);Check(!back.face&&back.squash==1);
        var edge=CrownArena.OpponentCard(1000+CrownArena.Flip*.5-1,1000,0,1);Check(!edge.face&&edge.squash<.2);
        var land2=CrownArena.OpponentCard(1000+CrownArena.Flip*1.2,1000,0,1);Check(land2.face&&land2.squash==1&&land2.dy==0);
        var toss=CrownArena.MyCard(1000+640*.2,1000);Check(toss.dy< -10);
        var gone=CrownArena.Release(1000+CrownArena.Flip,1000,false);Check(gone.alpha==0&&gone.dy==-14);
        var dropped=CrownArena.Release(2000,1000,true);Check(Math.Abs(dropped.alpha-.28)<1e-9&&dropped.dy==26);
        Check(CrownArena.Pulse(1270,1000)>1.05&&CrownArena.Pulse(1540,1000)==1);
        Check(CrownArena.Holding(false,false,double.NaN,0,false)&&!CrownArena.Holding(false,true,double.NaN,0,false));
        Check(CrownArena.Holding(true,true,1000,1000+CrownArena.Flip*.54,false)&&!CrownArena.Holding(true,true,1000,1000+CrownArena.Flip*.54,true));
        Check(CrownArena.Status(true,false,true,true,true)=="pending"&&CrownArena.Status(true,false,true,false,true)=="lost"&&
              CrownArena.Status(true,false,false,false,true)=="safe"&&CrownArena.Status(false,false,false,false,true)=="opened");
        Check(!CrownArena.CellVisible(true,false,true,1000,1100)&&CrownArena.CellVisible(true,false,true,1000,1220)&&CrownArena.CellVisible(true,true,false,1000,0));
    }
}
