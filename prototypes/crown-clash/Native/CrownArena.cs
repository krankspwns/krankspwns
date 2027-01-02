using System;
using System.Collections.Generic;
using System.Linq;

// The legacy animated table (src/arena.js): reveal plan, danger windows,
// penalty pot, seat arcs, hands and card motion. Pure C#, so Tests/ compares
// it with the web functions in Node. Times are milliseconds after the row
// was scored, like the web revealPlan. Ids are table seat indices.
public static class CrownArena {
    public const double Flip=440;   // AR_FLIP: one card turning over
    public static readonly int[] Rows={1,1,2,3};
    public static readonly string[] Hands={"none","pair","straight","flush","triple","sflush","royal"};
    public static int HandPenalty(string hand)=>hand switch{"flush"=>2,"triple"=>3,"sflush"=>4,"royal"=>5,_=>0};
    public static int Start(int row){int s=0;for(int i=0;i<row&&i<4;i++)s+=Rows[i];return s;}
    public sealed class Entry {
        public int id,val;
        public double total;
        public bool bust,joker;
        public string hand;
        public string[] cards,effective;
    }
    public sealed class Result {
        public int row,penalty;
        public bool tie;
        public Entry[] entries;
        public int[] losers;
        public Entry Find(int id){foreach(var e in entries)if(e.id==id)return e;return null;}
        public bool Lost(int id)=>!tie&&Array.IndexOf(losers,id)>=0;
    }
    static int Rank(string c){
        if(c=="JK")return 14;
        string r=c.Substring(0,c.Length-1);
        return r=="A"?14:r=="K"?13:r=="Q"?12:r=="J"?11:int.Parse(r);
    }
    static int Pts2(string c){string r=c.Substring(0,c.Length-1);return r=="A"?2:r=="J"||r=="Q"||r=="K"?1:int.Parse(r)*2;}
    static string HandOf(string[] cs){
        var rs=cs.Select(Rank).OrderBy(x=>x).ToArray();
        bool flush=cs.All(c=>c[c.Length-1]==cs[0][cs[0].Length-1]);
        bool straight=rs[1]==rs[0]+1&&rs[2]==rs[1]+1||rs[0]==2&&rs[1]==3&&rs[2]==14;
        if(straight&&flush)return rs[0]>=10?"royal":"sflush";
        if(rs[0]==rs[2])return "triple";
        return flush?"flush":straight?"straight":rs[0]==rs[1]||rs[1]==rs[2]?"pair":"none";
    }
    // api/game.js evaluateRow, with the room's Math.ceil(penalty * mult).
    public static Result Score(int row,int[] ids,string[][] hands,double mult){
        var r=CrownRules.Evaluate(row,hands);
        var entries=new Entry[hands.Length];
        for(int i=0;i<hands.Length;i++){
            var eff=r.effective[i];
            var e=new Entry{id=ids[i],cards=hands[i],effective=eff,joker=Array.IndexOf(hands[i],"JK")>=0};
            if(row<2)e.val=Rank(eff[0]);
            else if(row==2){int t=eff.Sum(Pts2);e.total=t/2.0;e.bust=t>21;}
            else e.hand=HandOf(eff);
            entries[i]=e;
        }
        bool tie=r.losers.Length==0;
        return new Result{row=row,entries=entries,tie=tie,losers=r.losers.Select(i=>ids[i]).ToArray(),
            penalty=tie?0:(int)Math.Ceiling(r.penalty*mult)};
    }
    // src/showdown.js strengthOf: bigger is stronger for whatever the row rewards.
    public static double Strength(int row,Entry e)=>row==0?e.val:row==1?-e.val:row==2?(e.bust?-100-e.total:e.total):Array.IndexOf(Hands,e.hand);
    // arLosers: who would lose if only these entries were on the table.
    public static int[] Losers(int row,IList<Entry> list){
        if(list.Count<2)return Array.Empty<int>();
        List<Entry> output;
        if(row==2){
            var bust=list.Where(e=>e.bust).ToList();
            double lo=list.Min(x=>x.total);
            output=bust.Count>0?bust:list.Where(e=>e.total==lo).ToList();
        }else{double lo=list.Min(e=>Strength(row,e));output=list.Where(e=>Strength(row,e)==lo).ToList();}
        return output.Count==list.Count?Array.Empty<int>():output.Select(e=>e.id).ToArray();
    }
    // arPot: the penalty the cards on show have built so far. -1 when nothing shows.
    public static int Pot(int row,IList<Entry> list,double mult){
        if(list.Count==0)return -1;
        if(row==3){
            var los=Losers(3,list);
            int bonus=list.Sum(e=>Array.IndexOf(los,e.id)>=0?0:HandPenalty(e.hand));
            return (int)Math.Ceiling((bonus==0?1:bonus)*mult);
        }
        int n=row==0?list.Count(e=>e.val==14):row==1?list.Count(e=>e.val==2):list.Count(e=>e.total==10.5);
        return (int)Math.Ceiling((n>0?n*2:1)*mult);
    }
    // arSeeded: Park-Miller over a string hash, as the web does.
    public sealed class Seeded {
        long h=7;
        public Seeded(string s){
            for(int i=0;i<s.Length;i++){
                h=(h*31+s[i])%2147483647;
                if(char.IsHighSurrogate(s[i])&&i+1<s.Length&&char.IsLowSurrogate(s[i+1]))i++;
            }
            if(h<=0)h+=2147483646;
        }
        public double Next(){h=h*16807%2147483647;return h/2147483647.0;}
    }
    public const int NoPot=-1,TiePot=0;
    public sealed class Step {public double t;public int[] los;public int pot=NoPot,pid=-1;}
    public sealed class Plan {
        public int round,row;
        public int[] order;
        public readonly Dictionary<int,double> at=new Dictionary<int,double>();
        public double end;
        public Step[] steps;
        public Result res;
        public bool Has(int id)=>at.ContainsKey(id);
        public double At(int id)=>at.TryGetValue(id,out var v)?v:double.NaN;
        public Step StepOf(int id){foreach(var s in steps)if(s.pid==id)return s;return null;}
    }
    // planReveal: best card first, a seeded shuffle for the rest, one
    // eventual loser nudged late at larger tables. Cards already up stay put.
    public static Plan PlanReveal(Result r,string code,int round,double mult,ICollection<int> wasUp){
        wasUp??=Array.Empty<int>();
        var hidden=r.entries.Where(e=>!wasUp.Contains(e.id)).ToList();
        Entry best=null;
        foreach(var e in hidden)if(best==null||Strength(r.row,e)>Strength(r.row,best))best=e;
        var rest=hidden.Where(e=>e!=best).ToList();
        var rnd=new Seeded(code+":"+round+":"+r.row);
        for(int i=rest.Count-1;i>0;i--){int j=(int)Math.Floor(rnd.Next()*(i+1));(rest[i],rest[j])=(rest[j],rest[i]);}
        if(!r.tie&&rest.Count>=4){
            int half=rest.Count/2;
            if(!rest.Skip(half).Any(e=>r.losers.Contains(e.id))){
                int early=rest.FindIndex(e=>r.losers.Contains(e.id));
                if(early>=0){int to=half+(int)Math.Floor(rnd.Next()*(rest.Count-half));(rest[early],rest[to])=(rest[to],rest[early]);}
            }
        }
        var order=best!=null?new[]{best}.Concat(rest).ToList():new List<Entry>();
        double step=Math.Max(280,Math.Min(540,2600.0/Math.Max(1,rest.Count)));
        var plan=new Plan{round=round,row=r.row,res=r,order=order.Select(e=>e.id).ToArray()};
        double tt=650;
        for(int i=0;i<order.Count;i++){plan.at[order[i].id]=tt;tt+=i==0?820:step;}
        plan.end=order.Count>0?plan.at[order[order.Count-1].id]+Flip+420:400;
        var shown=r.entries.Where(e=>wasUp.Contains(e.id)).ToList();
        var steps=new List<Step>{new Step{t=0,los=Losers(r.row,shown),pot=shown.Count>0?Pot(r.row,shown,mult):NoPot}};
        foreach(var e in order){shown.Add(e);steps.Add(new Step{t=plan.at[e.id]+Flip/2,los=Losers(r.row,shown),pot=Pot(r.row,shown,mult),pid=e.id});}
        steps[steps.Count-1].pot=r.tie?TiePot:r.penalty;
        plan.steps=steps.ToArray();
        return plan;
    }
    // arSounds: the moments a sound helper should play, in plan time.
    public static List<(double t,string name)> Sounds(Plan plan){
        var list=new List<(double,string)>{(60,"whoosh")};
        for(int i=0;i<plan.order.Length;i++){
            int id=plan.order[i];double at=plan.at[id];
            list.Add((at,i==0?"flip":"tick"));
            var e=plan.res?.Find(id);
            if(e!=null&&e.joker)list.Add((at+Flip+80,"morph"));
        }
        for(int i=1;i<plan.steps.Length;i++){
            int was=plan.steps[i-1].pot,now=plan.steps[i].pot;
            if(now>0&&was>0&&now>was)list.Add((plan.steps[i].t+60,"chime"));
        }
        return list;
    }
    // arDangerSpans: the intervals in which a seat is the one losing so far.
    public static List<(double a,double b)> DangerSpans(Plan plan,int pid){
        var output=new List<(double,double)>();double from=double.NaN;
        for(int i=0;i<plan.steps.Length;i++){
            var s=plan.steps[i];bool on=Array.IndexOf(s.los,pid)>=0;
            if(on&&double.IsNaN(from))from=s.t;
            if(!on&&!double.IsNaN(from)){output.Add((from,s.t));from=double.NaN;}
            if(i==plan.steps.Length-1&&!double.IsNaN(from))output.Add((from,plan.end));
        }
        return output;
    }
    // arValue: the row 3 total or the row 4 hand once a seat's cards are known.
    public struct Label {public string key,text,cls;public double n;}
    public static Label? Value(Result res,int pid,int lang=0){
        var e=res?.Find(pid);
        if(e==null)return null;
        string num=e.total.ToString(System.Globalization.CultureInfo.InvariantCulture);
        if(res.row==2)return e.bust?new Label{key="arBust",n=e.total,cls="bad",text=Format("arBust",lang,num)}:
            new Label{key="",n=e.total,cls=e.total==10.5?"top":"",text=num};
        if(res.row==3)return new Label{key="gh_"+e.hand,cls=HandPenalty(e.hand)>0?"top":e.hand=="none"?"dim":"",text=Text("gh_"+e.hand,lang)};
        return null;
    }
    // arLayout: one arc up to five opponents (always in landscape), else two.
    public struct Layout {public int tiers,frontN,backN,cw;public double sw;public bool overlap;}
    public static Layout Arrange(int n,int row,double W,bool land,double innerHeight){
        int k=Rows[row];
        int tiers=n<=5||land?1:2;
        int frontN=tiers==1?n:(n+1)/2,backN=tiers==1?0:n-frontN;
        int maxPer=Math.Max(Math.Max(frontN,backN),1);
        double cap=(land?(innerHeight<360?new double[]{32,32,28,25}:new double[]{46,46,38,32}):
            W>700?new double[]{74,74,58,48}:new double[]{56,56,44,36})[row];
        double gap=land?4:W<420?5:8;
        double sw=Math.Min(182,(W-(maxPer-1)*gap)/maxPer);
        double full=(sw-12-(k-1)*3)/k,ov=(sw-12)/(1+.54*(k-1));
        bool overlap=k>1&&full<26;
        return new Layout{tiers=tiers,frontN=frontN,backN=backN,sw=sw,overlap=overlap,
            cw=(int)Math.Max(18,Math.Floor(Math.Min(cap,overlap?ov:full)))};
    }
    static int JsRound(double v)=>(int)Math.Floor(v+.5);
    // One opponent seat in the arcs, plus its toss vector into the spotlight.
    public struct Seat {public int id,index,of,cuff,cw,dx,dy,rot;public bool back;public double x,lift,tilt;}
    // Opponents clockwise from your left; back arc first, as the web draws it.
    public static Seat[] Seats(IList<int> active,int me,int row,double W,bool land,double innerHeight,out Layout L){
        int meI=active.IndexOf(me);
        var others=meI>=0?active.Skip(meI+1).Concat(active.Take(meI)).ToList():active.ToList();
        L=Arrange(Math.Max(1,others.Count),row,W,land,innerHeight);
        var lists=L.tiers==1?new[]{others}:new[]{others.Take(L.backN).ToList(),others.Skip(L.backN).ToList()};
        lists=lists.Where(x=>x.Count>0).ToArray();
        var output=new List<Seat>();int seatIdx=0;
        for(int ti=0;ti<lists.Length;ti++){
            bool back=ti<lists.Length-1;
            int cw=(int)Math.Max(18,Math.Floor(L.cw*(back?.92:1)));
            var list=lists[ti];int m=list.Count;
            for(int i=0;i<m;i++){
                double x=m>1?(i-(m-1)/2.0)/((m-1)/2.0):0;
                output.Add(new Seat{id=list[i],index=i,of=m,back=back,x=x,cw=cw,cuff=++seatIdx%6,
                    dx=JsRound(x*110),dy=back?-78:-54,rot=JsRound(x*12),
                    lift=(1-x*x)*(land?8:back?12:24),tilt=x*(land?3:back?5:8)});
            }
        }
        return output.ToArray();
    }
    public static (int dx,int dy,int rot) MeVector=>(0,72,0);
    // Your own card width in the landscape (docked) table.
    public static int HandWidth(int row,double W,double usableHeight,bool dock,bool land){
        int k=Rows[row];
        return land?(int)Math.Floor(Math.Min(Math.Min(new double[]{72,72,62,54}[row],usableHeight*(dock?.145:.19)),(W*(dock?.32:.42)-(k-1)*10)/k)):
            (int)Math.Floor(Math.Min(new double[]{106,106,88,76}[row],(W-52-(k-1)*10)/k*.9));
    }
    // arRowPips: tie, lose, safe, now or "" for rows 1-4. results[r] may be null.
    public static string[] Pips(Result[] results,int pid,int curRow){
        var output=new string[4];
        for(int r=0;r<4;r++){
            var rr=results!=null&&r<results.Length?results[r]:null;
            output[r]=rr!=null?(rr.tie?"tie":Array.IndexOf(rr.losers,pid)>=0?"lose":"safe"):r==curRow?"now":"";
        }
        return output;
    }
    // The escalating pot: one span per distinct value, then the ×? lead-in.
    public static List<(int v,double a,double b)> PotSpans(Plan plan){
        var spans=new List<(int v,double a,double b)>();
        foreach(var s in plan.steps){
            if(s.pot==NoPot)continue;
            if(spans.Count>0&&spans[spans.Count-1].v==s.pot)continue;
            if(spans.Count>0){var l=spans[spans.Count-1];spans[spans.Count-1]=(l.v,l.a,s.t);}
            spans.Add((s.pot,s.t,double.PositiveInfinity));
        }
        return spans;
    }
    public struct Spot {public int pid,index;public double start,end;public bool best,danger;}
    // Spotlight: each revealed seat is tossed into the centre in turn.
    public static List<Spot> Spotlight(Plan plan){
        var output=new List<Spot>();
        for(int i=0;i<plan.order.Length;i++){
            int pid=plan.order[i];
            var step=plan.StepOf(pid);
            output.Add(new Spot{pid=pid,index=i,start=plan.at[pid]+Flip*.25,
                end=i+1<plan.order.Length?plan.at[plan.order[i+1]]+Flip*.18:plan.end+100,
                best=i==0,danger=step!=null&&Array.IndexOf(step.los,pid)>=0});
        }
        return output;
    }
    // Seat footer: lost, safe, pending (dots), opened or hidden.
    public static string Status(bool hasRes,bool tie,bool loseReal,bool held,bool up){
        if(hasRes)return loseReal&&!held?"lost":!tie&&!loseReal&&!held?"safe":"pending";
        return up?"opened":"hidden";
    }
    // Call votes on a seat: right once the verdict shows, wrong otherwise.
    public static string Verdict(Result res,bool held,int pid)=>res!=null&&!res.tie&&!held?(Array.IndexOf(res.losers,pid)>=0?"right":"wrong"):"";
    // arCellVisible, for the whole table and seat peeks.
    public static bool CellVisible(bool known,bool mine,bool up,double at,double lag){
        if(!known)return false;
        if(mine)return true;
        if(!up)return false;
        return double.IsNaN(at)||lag>=at+Flip/2;
    }
    public static bool Flipping(double at,double lag)=>!double.IsNaN(at)&&lag<at+Flip+80;
    // Opponents hold their cards until 55% of the flip, you until 50%.
    public static bool Holding(bool hasRes,bool up,double at,double lag,bool mine)=>
        !hasRes&&!up||Flipping(at,lag)&&lag<at+Flip*(mine?.5:.55);

    // ---- motion, the same curves as the web's Web Animations ----
    public static double Bezier(double x1,double y1,double x2,double y2,double x){
        if(x<=0)return 0;
        if(x>=1)return 1;
        double lo=0,hi=1,t=x;
        for(int i=0;i<40;i++){
            double cx=Cub(x1,x2,t);
            if(Math.Abs(cx-x)<1e-9)break;
            if(cx<x)lo=t;else hi=t;
            t=(lo+hi)/2;
        }
        return Cub(y1,y2,t);
    }
    static double Cub(double a,double b,double t){double u=1-t;return 3*a*u*u*t+3*b*u*t*t+t*t*t;}
    public static double EaseIn(double p)=>Bezier(.42,0,1,1,p);
    public static double EaseOut(double p)=>Bezier(0,0,.58,1,p);
    static double Snap(double p)=>Bezier(.2,.9,.3,1,p);
    static double Flick(double p)=>Bezier(.2,.85,.3,1,p);
    static double Pop(double p)=>Bezier(.2,1.35,.4,1,p);
    // Linear keyframes at offsets; an overshooting easing extrapolates the end segment.
    public static double Key(double p,double[] offs,double[] vals){
        int n=offs.Length;
        if(p<=offs[0])return vals[0]+(n>1&&p<0?(vals[1]-vals[0])/(offs[1]-offs[0])*(p-offs[0]):0);
        for(int i=1;i<n;i++)if(p<=offs[i])return vals[i-1]+(vals[i]-vals[i-1])*(p-offs[i-1])/(offs[i]-offs[i-1]);
        return vals[n-1]+(p>1?(vals[n-1]-vals[n-2])/(offs[n-1]-offs[n-2])*(p-1):0);
    }
    public struct Pose {
        public double dx,dy,scale,rot,alpha,squash;public bool face;
        public static Pose Rest=>new Pose{scale=1,alpha=1,squash=1,face=true};
    }
    static readonly double[] two={0,1},front3={0,.72,1};
    // An opponent's card turning over in its hands: back half, then face half.
    public static Pose OpponentCard(double lag,double at,int i,int k){
        double tilt=(i-(k-1)/2.0)*7+(i%2==1?4:-4);
        var pose=Pose.Rest;
        if(double.IsNaN(at))return pose;
        if(lag<at+Flip*.5){
            pose.face=false;
            if(lag<at)return pose;
            double p=EaseIn(Math.Min(1,(lag-at)/(Flip*.52)));
            pose.dy=Key(p,two,new double[]{0,14});pose.scale=Key(p,two,new double[]{1,1.16});
            pose.squash=Math.Abs(Math.Cos(Key(p,two,new double[]{0,90})*Math.PI/180));pose.rot=Key(p,two,new double[]{0,tilt});
            return pose;
        }
        double q=(lag-at-Flip*.5)/(Flip*.62);
        if(q>=1)return pose;
        q=Snap(q);
        pose.dy=Key(q,front3,new double[]{14,5,0});pose.scale=Key(q,front3,new double[]{1.16,.96,1});
        pose.squash=Math.Abs(Math.Cos(Key(q,front3,new double[]{-90,0,0})*Math.PI/180));pose.rot=Key(q,front3,new double[]{tilt,0,0});
        return pose;
    }
    // Your own card flicked forward out of your hands onto the felt.
    public static Pose MyCard(double lag,double at){
        var pose=Pose.Rest;
        if(double.IsNaN(at)||lag<at||lag>=at+640)return pose;
        double p=Flick((lag-at)/640);
        double[] o={0,.36,.72,1};
        pose.dy=Key(p,o,new double[]{0,-30,-6,0});pose.scale=Key(p,o,new double[]{1,1.09,.97,1});
        return pose;
    }
    // Hands letting go: opponents reach forward and vanish, yours drop back.
    public static Pose Release(double lag,double at,bool mine){
        var pose=Pose.Rest;
        if(double.IsNaN(at)||lag<at)return pose;
        if(mine){
            double p=Flick(Math.Min(1,(lag-at)/560));double[] o={0,.32,1};
            pose.dy=Key(p,o,new double[]{0,-16,26});pose.scale=Key(p,o,new double[]{1,1.04,.92});pose.alpha=Key(p,o,new double[]{1,1,.28});
        }else{
            double p=EaseOut(Math.Min(1,(lag-at)/(Flip*.9)));double[] o={0,.36,1};
            pose.dy=Key(p,o,new double[]{0,9,-14});pose.scale=Key(p,o,new double[]{1,1.06,.86});pose.alpha=Key(p,o,new double[]{1,1,0});
        }
        return pose;
    }
    // The seat pulses as its cards turn over.
    public static double Pulse(double lag,double at){
        if(double.IsNaN(at)||lag<at||lag>=at+540)return 1;
        return Key(EaseOut((lag-at)/540),new double[]{0,.5,1},new double[]{1,1.1,1});
    }
    // arWindow: pop in at a (scale 1.35 to 1), fade out at b. Alpha and scale.
    public static (double alpha,double scale) Window(double a,double b,double lag,bool pop=true){
        if(!double.IsInfinity(b)&&lag>=b+160||lag<a)return (0,1);
        double alpha=1,scale=1;
        if(lag<a+240){
            double p=(lag-a)/240;
            if(pop){double e=Pop(p);alpha=Math.Min(1,Math.Max(0,e));scale=1.35+(1-1.35)*e;}
            else alpha=p;
        }
        if(!double.IsInfinity(b)&&lag>=b)alpha*=Math.Max(0,1-(lag-b)/150);
        return (alpha,scale);
    }
    // A spotlight item tossed in from the seat's direction, faded at its end.
    public static Pose SpotToss(double lag,Spot s,int dx,int dy,int rot){
        var pose=Pose.Rest;
        if(lag<s.start||lag>=s.end+160){pose.alpha=0;return pose;}
        double p=Snap(Math.Min(1,(lag-s.start)/340));
        pose.alpha=Math.Min(1,Key(p,front3,new double[]{0,1,1}));
        pose.dx=Key(p,front3,new double[]{dx,0,0});pose.dy=Key(p,front3,new double[]{dy,4,0});
        pose.scale=Key(p,front3,new double[]{.55,1.04,1});pose.rot=Key(p,front3,new double[]{rot,0,0});
        if(lag>=s.end){double f=Math.Min(1,(lag-s.end)/150);pose.alpha*=1-f;pose.scale*=1-.08*f;}
        return pose;
    }

    // ---- words, from src/i18n.js (English, Simplified, Traditional) ----
    static readonly Dictionary<string,string[]> words=new Dictionary<string,string[]>{
        {"setTable",new[]{"Animated table","动画牌桌","動畫牌桌"}},
        {"viewTable",new[]{"Table view","牌桌视图","牌桌視圖"}},
        {"viewClassic",new[]{"Classic view","经典视图","經典視圖"}},
        {"arWhole",new[]{"Whole table","整张牌桌","整張牌桌"}},
        {"arWholeHint",new[]{"Everyone’s rows. Rows not yet opened stay face down; only you can see your own.","所有人的每一行。还没翻开的行保持背面朝上；你自己的牌只有你能看到。","所有人的每一行。還沒翻開的行保持背面朝上；你自己的牌只有你能看到。"}},
        {"arMyRows",new[]{"My 4 rows","我的 4 行","我的 4 行"}},
        {"arTapSeat",new[]{"Tap a seat to inspect","点座位查看详情","點座位查看詳情"}},
        {"arBestCard",new[]{"Strongest!","最强牌！","最強牌！"}},
        {"arInDanger",new[]{"In danger!","危险！","危險！"}},
        {"arYou",new[]{"You","你","你"}},
        {"arOnlyYou",new[]{"Only you can see","只有你能看到","只有你能看到"}},
        {"stageWaiting",new[]{"Waiting for host","等待房主翻牌","等待房主翻牌"}},
        {"stageFlipOrWait",new[]{"Flip up or wait for host","翻牌或等待房主","翻牌或等待房主"}},
        {"stageWaitHost",new[]{"Open your own cards, or wait for the host to open them all","翻开你自己的牌，或等房主一起翻开","翻開你自己的牌，或等房主一起翻開"}},
        {"hiddenState",new[]{"Hidden","未翻开","未翻開"}},
        {"openedState",new[]{"Opened","已翻开","已翻開"}},
        {"lostTag",new[]{"LOST","输了","輸了"}},
        {"safeTag",new[]{"SAFE","安全","安全"}},
        {"atkSkip",new[]{"Skip","跳过","跳過"}},
        {"pickedBy",new[]{"Picked To Lose By","被猜会输","被猜會輸"}},
        {"tptsTip",new[]{"Penalty points so far this round","本回合目前的罚分","本回合目前的罰分"}},
        {"penalty",new[]{"Penalty","惩罚","懲罰"}},
        {"tie",new[]{"Tie","平局","平局"}},
        {"flipUp",new[]{"Flip up","翻开","翻開"}},
        {"tipClose",new[]{"Got it","知道了","知道了"}},
        {"host",new[]{"host","房主","房主"}},
        {"gh_none",new[]{"No Pattern","散牌","散牌"}},
        {"gh_pair",new[]{"Pair","对子","對子"}},
        {"gh_straight",new[]{"Straight","顺子","順子"}},
        {"gh_flush",new[]{"Three Of One Suit","同花","同花"}},
        {"gh_triple",new[]{"Three Of A Kind","三条","三條"}},
        {"gh_sflush",new[]{"Straight Flush","同花顺","同花順"}},
        {"gh_royal",new[]{"Royal Flush","皇家同花顺","皇家同花順"}},
        {"arBust",new[]{"{n} · BUST","{n} · 爆了","{n} · 爆了"}},
        {"stageRowOf",new[]{"Row {n} of 4","第 {n} / 4 行","第 {n} / 4 行"}},
        {"stageHost",new[]{"OPEN ROW {n} FOR EVERYONE","为所有人翻开第 {n} 行","為所有人翻開第 {n} 行"}},
        {"openedN",new[]{"{n}/{total} Opened","{n}/{total} 已翻开","{n}/{total} 已翻開"}},
    };
    public static IEnumerable<string> TextKeys=>words.Keys;
    public static string Text(string key,int lang){
        if(!words.TryGetValue(key,out var w))return key;
        return w[lang==1||lang==2?lang:0];
    }
    public static string Format(string key,int lang,object n,object total=null)=>
        Text(key,lang).Replace("{n}",Convert.ToString(n,System.Globalization.CultureInfo.InvariantCulture))
            .Replace("{total}",Convert.ToString(total,System.Globalization.CultureInfo.InvariantCulture));
}
