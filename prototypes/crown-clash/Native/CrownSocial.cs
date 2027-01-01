using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

// Emotes, gifts, renames and single-card flips, ported from the legacy web
// table: src/social.js, src/gifts.js, src/avatars.js, src/players.js,
// src/styles.css (emofly / emoflyseat), lib/catalog.js and the api/game.js
// actions emote, throw, rename and flip. Pure C#: Tests/social.cjs checks
// these tables and rules against the JavaScript sources.
public static class CrownSocial {
    // lib/catalog.js EMOTES: what the server accepts.
    public static readonly string[] Emotes={"laugh","wow","cry","cool","fire","gg","ez","gl","wp","rip","angry","think","heart","trophy","oof","faster","aiyo","steady"};
    // src/social.js EMOTE_ART order: the picker's three-column grid.
    public static readonly string[] Tray={"laugh","wow","cry","cool","fire","gg","ez","gl","wp","faster","aiyo","steady","oof","rip","angry","think","heart","trophy"};
    public const int EmoteGapMs=900,EmoteLifeMs=2800,EmoteAnimMs=2700,EmoteReplayMs=6000,EmoteLanes=5;
    // src/avatars.js GIFT_ART: [effect, colour] in picker order, lib/catalog.js GIFTS prices.
    public static readonly string[] Gifts={"tomato","rose","snowball","popper","pie","rocket","bomb","fireworks","balloon","kiss","ghost","zap","disco","cash"};
    public static readonly string[] GiftKinds={"splat","petals","splat","confetti","splat","rocket","boom","fireworks","splash","kiss","ghost","zap","disco","cash"};
    // -1 means the web's default white.
    public static readonly int[] GiftColors={0xe8352e,0xff4d6d,0xdff3ff,-1,0xfff1d0,-1,-1,-1,0x3aa8ff,0xff3d7f,0xeef2ff,0xffd23f,0xc8d4ff,0x3fbf6a};
    public static readonly int[] GiftPrices={10,10,10,10,15,20,20,25,10,10,15,20,25,25};
    // src/gifts.js GIFT_MS: how long each full show keeps the queue.
    public static readonly int[] GiftShowMs={2900,4400,3900,3300,2900,3600,5200,5200,3400,3500,3800,3200,4600,4300};
    public const int GiftUses=3,GiftGapMs=1500,GiftReplayMs=8000,GiftQueueMax=4,GiftQueueGap=250,
        GiftMiniMs=1900,GiftVolleyStep=140,GiftDefaultMs=3000,GiftBannerMs=3600,GiftBannerOut=450,GiftBanners=3,
        GiftProjectile=34,GiftTrail=5,GiftVolleyTrail=2,GiftTrailMs=320;
    public static int GiftIndex(string key)=>Array.IndexOf(Gifts,key);
    public static int GiftColor(string key){int i=GiftIndex(key);return i<0||GiftColors[i]<0?0xffffff:GiftColors[i];}
    public static string GiftKind(string key){int i=GiftIndex(key);return i<0?"splat":GiftKinds[i];}
    public static int ShowMs(string key){int i=GiftIndex(key);return i<0?GiftDefaultMs:GiftShowMs[i];}
    public static string ImpactSound(string kind)=>kind=="boom"?"boom":kind=="petals"||kind=="kiss"||kind=="disco"?"chime":
        kind=="splat"||kind=="splash"?"splat":kind=="zap"?"thunder":kind=="ghost"?"whoosh":"pop";

    // ---- text: the web's own i18n keys (en, zh, zht) ----
    static readonly Dictionary<string,string[]> text=new(){
        ["emoteTitle"]=new[]{"Send a reaction","发送表情","傳送表情"},
        ["giftTitle"]=new[]{"Consumables","消耗品","消耗品"},
        ["giftWho"]=new[]{"Throw {name} at…","把{name}扔向…","把{name}丟向…"},
        ["giftEveryone"]=new[]{"Everyone","所有人","所有人"},
        ["giftEveryoneCost"]=new[]{"Uses {n} Throws","用掉全部 {n} 次","用掉全部 {n} 次"},
        ["giftEveryoneNeed"]=new[]{"Needs {n} Throws","需要满 {n} 次","需要滿 {n} 次"},
        ["giftBanner"]=new[]{"{from} threw something at {to}!","{from} 向 {to} 扔了东西！","{from} 向 {to} 丟了東西！"},
        ["giftBannerAll"]=new[]{"{from} threw something at everyone!","{from} 向所有人扔了东西！","{from} 向所有人丟了東西！"},
        ["giftYou"]=new[]{"you","你","你"},
        ["invEmpty"]=new[]{"Nothing here yet — visit the shop.","还没有——去商店看看吧。","還沒有——去商店看看吧。"},
        ["you"]=new[]{" (You)","（你）","（你）"},
        ["renameTip"]=new[]{"Change Name","改名","改名"},
        ["renameSave"]=new[]{"Save","保存","儲存"},
        ["gClose"]=new[]{"Close","关闭","關閉"},
        ["e_name"]=new[]{"Enter a name","请输入名字","請輸入名字"},
        ["e_taken"]=new[]{"Name already taken","这个名字已被使用","這個名字已被使用"},
        ["s4d"]=new[]{"Flip cards face up when you’re ready to show the table.","准备好后翻开牌，向大家展示。","準備好後翻開牌，向大家展示。"},
        ["flipUp"]=new[]{"Flip up","翻开","翻開"},
        ["chatSysGift"]=new[]{"{from} threw {item} at {to}","{from} 向 {to} 扔了{item}","{from} 向 {to} 丟了{item}"},
        ["chatSysGiftAll"]=new[]{"{from} threw {item} at everyone","{from} 向所有人扔了{item}","{from} 向所有人丟了{item}"},
        ["chatSysRename"]=new[]{"{from} is now {to}","{from} 改名为 {to}","{from} 改名為 {to}"},
        ["chatSysJoin"]=new[]{"{name} joined","{name} 加入了","{name} 加入了"},
        ["chatSysLeave"]=new[]{"{name} left","{name} 离开了","{name} 離開了"},
        ["chatSysTie"]=new[]{"Row {n} was a tie","第 {n} 行平局","第 {n} 行平手"},
        ["chatSysLose"]=new[]{"{names} lost Row {n} (×{pen})","{names} 输掉了第 {n} 行（×{pen}）","{names} 輸掉了第 {n} 行（×{pen}）"},
        ["chatSysCalled"]=new[]{"🎯 {names} called it (+{wp} C)","🎯 {names} 猜中了（+{wp} C）","🎯 {names} 猜中了（+{wp} C）"},
        ["chatSysMissed"]=new[]{"✗ {names} guessed wrong (−{pen} C)","✗ {names} 猜错了（−{pen} C）","✗ {names} 猜錯了（−{pen} C）"},
        ["chatQ1"]=new[]{"👏 GG","👏 GG","👏 GG"},
        ["chatQ2"]=new[]{"🔥 Nice One!","🔥 漂亮！","🔥 漂亮！"},
        ["chatQ3"]=new[]{"⏰ Hurry Up!","⏰ 快点！","⏰ 快點！"},
        ["chatQ4"]=new[]{"😅 Oops!","😅 哎呀！","😅 哎呀！"},
        ["chatStickers"]=new[]{"Stickers","贴纸","貼圖"},
        ["gift_tomato"]=new[]{"Tomato","番茄","番茄"},["gift_rose"]=new[]{"Roses","玫瑰","玫瑰"},
        ["gift_snowball"]=new[]{"Snowball","雪球","雪球"},["gift_popper"]=new[]{"Party popper","彩带炮","彩帶砲"},
        ["gift_pie"]=new[]{"Cream pie","奶油派","奶油派"},["gift_rocket"]=new[]{"Rocket","火箭","火箭"},
        ["gift_bomb"]=new[]{"Bomb","炸弹","炸彈"},["gift_fireworks"]=new[]{"Fireworks","烟花","煙火"},
        ["gift_balloon"]=new[]{"Water balloon","水球","水球"},["gift_kiss"]=new[]{"Kiss","飞吻","飛吻"},
        ["gift_ghost"]=new[]{"Ghost","幽灵","幽靈"},["gift_zap"]=new[]{"Lightning","闪电","閃電"},
        ["gift_disco"]=new[]{"Disco ball","迪斯科球","迪斯可球"},["gift_cash"]=new[]{"Money rain","撒钱","撒錢"},
    };
    public static IEnumerable<string> TextKeys=>text.Keys;
    public static string Text(string key,int language,params (string k,object v)[] vars){
        if(!text.TryGetValue(key,out var copy))return key;
        string s=copy[Math.Max(0,Math.Min(2,language))];
        foreach(var (k,v) in vars)s=s.Replace("{"+k+"}",Convert.ToString(v,System.Globalization.CultureInfo.InvariantCulture));
        return s;
    }
    public static string GiftName(string key,int language)=>Text("gift_"+key,language);
    // src/social.js chatSysLine: the short table line for a system chat entry.
    public static string SysLine(string kind,int language,string from,string to,string item,string[] names=null,int row=0,int pen=0,int wp=0){
        switch(kind){
            case "gift":return to=="*"?Text("chatSysGiftAll",language,("from",from),("item",GiftName(item,language))):
                Text("chatSysGift",language,("from",from),("to",to),("item",GiftName(item,language)));
            case "rename":return Text("chatSysRename",language,("from",from),("to",to));
            case "lose":return Text("chatSysLose",language,("names",string.Join(", ",names??Array.Empty<string>())),("n",row+1),("pen",pen));
            case "tie":return Text("chatSysTie",language,("n",row+1));
            case "join":return Text("chatSysJoin",language,("name",from));
            default:return Text("chatSysLeave",language,("name",from));
        }
    }

    // ---- names: api/game.js cleanName and the client checks in src/players.js saveRename ----
    public const int NameMax=12;
    static bool Removed(char c)=>c<=0x1f||c>=0x7f&&c<=0x9f||c>=0x200b&&c<=0x200f||c>=0x202a&&c<=0x202e||c>=0x2060&&c<=0x2064||c==0xfeff;
    // JavaScript's \s and String.prototype.trim set.
    public static bool JsSpace(char c)=>c==' '||c>='\t'&&c<='\r'||c==0xa0||c==0x1680||c>=0x2000&&c<=0x200a||
        c==0x2028||c==0x2029||c==0x202f||c==0x205f||c==0x3000||c==0xfeff;
    static string Trim(string s){int a=0,b=s.Length;while(a<b&&JsSpace(s[a]))a++;while(b>a&&JsSpace(s[b-1]))b--;return s.Substring(a,b-a);}
    // String.prototype.normalize keeps a lone surrogate; .NET refuses the whole string.
    static string Nfc(string s){
        try{return s.Normalize(NormalizationForm.FormC);}
        catch(ArgumentException){
            var sb=new StringBuilder();int from=0;
            for(int i=0;i<=s.Length;i++){
                bool pair=i<s.Length-1&&char.IsHighSurrogate(s[i])&&char.IsLowSurrogate(s[i+1]);
                if(pair){i++;continue;}
                if(i<s.Length&&!char.IsSurrogate(s[i]))continue;
                sb.Append(s.Substring(from,i-from).Normalize(NormalizationForm.FormC));
                if(i<s.Length)sb.Append(s[i]);
                from=i+1;
            }
            return sb.ToString();
        }
    }
    public static string CleanName(string n){
        string s=Nfc(n??"");
        var sb=new StringBuilder();bool space=false;
        foreach(char c in s){
            if(Removed(c))continue;
            if(JsSpace(c)){if(!space)sb.Append(' ');space=true;continue;}
            space=false;sb.Append(c);
        }
        string clean=Trim(sb.ToString());
        // Array.from counts code points: a surrogate pair is one character.
        var cut=new StringBuilder();int count=0;
        for(int i=0;i<clean.Length&&count<NameMax;i++,count++){
            cut.Append(clean[i]);
            if(char.IsHighSurrogate(clean[i])&&i+1<clean.Length&&char.IsLowSurrogate(clean[i+1]))cut.Append(clean[++i]);
        }
        return Trim(cut.ToString());
    }
    // The client's own check before it sends: the web's e_name / e_taken keys, or null.
    public static string NameError(string name,string target,IEnumerable<(string id,string name)> players){
        if(string.IsNullOrEmpty(name))return "e_name";
        string low=name.ToLowerInvariant();
        return players.Any(p=>p.id!=target&&(p.name??"").ToLowerInvariant()==low)?"e_taken":null;
    }
    // Guests rename themselves; the host renames any guest seat. Account seats use the profile.
    public static bool CanRename(string me,string host,string target,bool member)=>!member&&(target==me||me==host);

    // ---- floating reactions: src/styles.css @keyframes emofly (lane) and emoflyseat (seat) ----
    public struct Pose {public float x,y,scale,rotate,opacity,blur;}
    public sealed class Frames {
        public float[] at,x,y,scale,rotate,opacity;
        // One easing per segment: 0 ease-out, 1 ease-in-out, 2 the overshoot bezier of the first segment.
        public int[] ease;
        // The blur is set on fewer keyframes, so it has segments of its own (all ease-out).
        public float[] blurAt,blur;
    }
    public static readonly Frames Lane=new Frames{at=new[]{0f,.14f,.40f,.65f,1f},x=new[]{0f,0,6,-5,3},y=new[]{24f,0,-60,-120,-190},
        scale=new[]{.5f,1,1,1,.92f},rotate=new[]{0f,0,2,-2,0},opacity=new[]{0f,1,1,1,0},ease=new[]{2,1,0,0},blurAt=new[]{0f,.65f,1},blur=new[]{0f,0,3}};
    public static readonly Frames Seat=new Frames{at=new[]{0f,.16f,.70f,1f},x=new[]{0f,0,0,0},y=new[]{10f,-6,-58,-96},
        scale=new[]{.55f,1,1,.92f},rotate=new[]{0f,0,0,0},opacity=new[]{0f,1,1,0},ease=new[]{0,0,0},blurAt=new[]{0f,1},blur=new[]{0f,2}};
    // CSS cubic-bezier(x1,y1,x2,y2) at progress t.
    public static double Bezier(double x1,double y1,double x2,double y2,double t){
        if(t<=0)return 0;if(t>=1)return 1;
        double cx=3*x1,bx=3*(x2-x1)-cx,ax=1-cx-bx,cy=3*y1,by=3*(y2-y1)-cy,ay=1-cy-by;
        double X(double u)=>((ax*u+bx)*u+cx)*u;
        double u0=t;
        for(int i=0;i<8;i++){
            double e=X(u0)-t;if(Math.Abs(e)<1e-7)break;
            double d=(3*ax*u0+2*bx)*u0+cx;if(Math.Abs(d)<1e-6)break;
            u0-=e/d;
        }
        if(Math.Abs(X(u0)-t)>1e-6){
            double lo=0,hi=1;u0=t;
            for(int i=0;i<40;i++){double v=X(u0);if(Math.Abs(v-t)<1e-7)break;if(v<t)lo=u0;else hi=u0;u0=(lo+hi)/2;}
        }
        return ((ay*u0+by)*u0+cy)*u0;
    }
    public static double Ease(int kind,double t)=>kind==2?Bezier(.2,1.5,.4,1,t):kind==1?Bezier(.42,0,.58,1,t):Bezier(0,0,.58,1,t);
    public static Pose Float(float ms,bool seat){
        var f=seat?Seat:Lane;
        float k=Math.Max(0,Math.Min(1,ms/EmoteAnimMs));
        int s=0;while(s<f.at.Length-2&&k>f.at[s+1])s++;
        float local=(k-f.at[s])/(f.at[s+1]-f.at[s]);
        float e=(float)Ease(f.ease[s],local);
        float L(float[] a)=>a[s]+(a[s+1]-a[s])*e;
        int b=0;while(b<f.blurAt.Length-2&&k>f.blurAt[b+1])b++;
        float blur=f.blur[b]+(f.blur[b+1]-f.blur[b])*(float)Ease(0,(k-f.blurAt[b])/(f.blurAt[b+1]-f.blurAt[b]));
        return new Pose{x=L(f.x),y=L(f.y),scale=L(f.scale),rotate=L(f.rotate),opacity=Math.Max(0,Math.Min(1,L(f.opacity))),blur=blur};
    }

    // ---- a thrown gift: src/gifts.js playGiftMini ----
    public static int FlightMs(float dist)=>(int)Math.Round(Math.Min(760,Math.Max(440,dist*.9)),MidpointRounding.AwayFromZero);
    public static float Arc(float dist,float y0,float y1)=>-Math.Min(110,Math.Min(dist*.3f,Math.Max(0,(y0+y1)/2-24)));
    public static float EaseInOut(float k)=>k<.5f?2*k*k:1-(float)Math.Pow(-2*k+2,2)/2;
    // Position, scale and rotation of the projectile at k in 0..1 (screen units, y down).
    public static (float x,float y,float scale,float rotate) Flight(float x0,float y0,float x1,float y1,float k){
        k=Math.Max(0,Math.Min(1,k));
        float dist=(float)Math.Sqrt((x1-x0)*(x1-x0)+(y1-y0)*(y1-y0)),e=EaseInOut(k),arc=Arc(dist,y0,y1);
        float scale=(float)Math.Round(.55+.55*Math.Sin(Math.PI*Math.Min(1,k*1.1)),2,MidpointRounding.AwayFromZero);
        return (x0+(x1-x0)*e,y0+(y1-y0)*e+arc*4*e*(1-e),scale,(float)Math.Round(k*380));
    }
    // One particle or shape of an impact, in milliseconds from the hit.
    public struct Bit {
        public int kind; // 0 dot, 1 ring, 2 blob, 3 art (gift drawing), 4 word
        public int color;public float size,dx,dy,spin,life,width;public bool round;public string art;
    }
    sealed class Spray {public int n;public int[] cols;public float s0=60,s1=150,l0=500,l1=900,z0=4,z1=8,g=140;public bool round=true,rect;}
    // The impact of a thrown gift, with the web's counts, colours and timings.
    public static List<Bit> Impact(string item,bool volley,int seed){
        var r=new Random(seed);var bits=new List<Bit>();
        string kind=GiftKind(item);int color=GiftColor(item);
        float Rnd(float a,float b)=>a+(float)r.NextDouble()*(b-a);
        void Ring(int c,float size,float ms)=>bits.Add(new Bit{kind=1,color=c,size=size,life=ms});
        void Blob(int c,float size=46,float stay=1300)=>bits.Add(new Bit{kind=2,color=c,size=size,life=stay});
        void Art(string art,float size,float ms)=>bits.Add(new Bit{kind=3,art=art,size=size,life=ms});
        void Go(Spray o){
            int n=volley?Math.Min(5,o.n):o.n;
            for(int i=0;i<n;i++){
                double a=Rnd(0,(float)(Math.PI*2));float v=Rnd(o.s0,o.s1),life=Rnd(o.l0,o.l1),size=Rnd(o.z0,o.z1);
                int c=o.cols[r.Next(o.cols.Length)];
                bits.Add(new Bit{kind=0,color=c,size=size,width=o.rect?size*1.6f:size,round=o.round,life=life,
                    dx=(float)Math.Cos(a)*v,dy=(float)Math.Sin(a)*v+o.g*.5f,spin=Rnd(-360,360)});
            }
        }
        switch(kind){
            case "splat":Blob(color);Go(new Spray{n=7,cols=new[]{color},s0=50,s1=110,z0=3,z1=7,g=120});break;
            case "petals":Go(new Spray{n=9,cols=new[]{0xff4d6d,0xff8fb8,0xffc2d4},s0=30,s1=80,l0=900,l1=1400,z0=5,z1=9,g=90,round=false});Art("heart",22,1000);break;
            case "confetti":Go(new Spray{n=16,cols=new[]{0xffd23f,0xff5a8a,0x4fc3ff,0x7be08f,0xb77bff},s0=70,s1=170,l0=800,l1=1300,z0=4,z1=7,g=160,rect=true,round=false});break;
            case "boom":Ring(0xffb02e,80,380);Blob(0xff7a1f,44,500);Go(new Spray{n=9,cols=new[]{0xffd23f,0xff7a1f,0x555555},s0=70,s1=150,g=80});break;
            case "rocket":Ring(0xffd23f,70,420);Go(new Spray{n=10,cols=new[]{0xffd23f,0xff9a1f,0xffffff},s0=60,s1=160,g=100});break;
            case "fireworks":Ring(0xffffff,56,380);Go(new Spray{n=14,cols=new[]{0xff4d8d,0xffd23f,0x4fc3ff,0xffffff},s0=70,s1=140,g=60,z0=3,z1=6});break;
            case "splash":Ring(0x8fd0ff,74,420);Go(new Spray{n=14,cols=new[]{0x3aa8ff,0x8fd0ff,0xffffff},s0=60,s1=150,g=220,z0=3,z1=7});break;
            case "kiss":Art("kiss",26,1300);Go(new Spray{n=8,cols=new[]{0xff3d7f,0xff8fb8},s0=40,s1=90,z0=4,z1=7});break;
            case "ghost":Go(new Spray{n=10,cols=new[]{0xffffff,0xdfe5ff},s0=40,s1=100,g=-40,z0=6,z1=11});bits.Add(new Bit{kind=4,art="BOO!",size=16,life=1100,color=0xffffff});break;
            case "zap":Ring(0xfff6b0,66,300);Go(new Spray{n=12,cols=new[]{0xffd23f,0xfff6b0,0x8fd0ff},s0=80,s1=180,g=40,z0=2,z1=5});break;
            case "disco":Ring(0xff8fe0,60,420);Ring(0x7fe3ff,80,520);Go(new Spray{n=14,cols=new[]{0xff8fe0,0x7fe3ff,0xffe27a,0xffffff},s0=60,s1=140,g=40,z0=3,z1=6});break;
            case "cash":Go(new Spray{n=14,cols=new[]{0x3fbf6a,0x8fe3a6,0xffcf40},s0=60,s1=150,l0=900,l1=1400,z0=5,z1=8,g=180,rect=true,round=false});break;
            default:Go(new Spray{n=8,cols=new[]{color}});break;
        }
        return bits;
    }
    // Where a bit is, how big and how opaque, t milliseconds after the hit (relative to the target centre).
    public static (float x,float y,float scale,float opacity,float rotate) BitAt(Bit b,float t){
        if(t<0||t>b.life)return (0,0,0,0,0);
        float k=t/b.life;
        switch(b.kind){
            case 0:{float e=(float)Bezier(.2,.7,.4,1,k);return (b.dx*e,b.dy*e,1,1-e,b.spin*e);}
            case 1:{float e=(float)Bezier(0,0,.58,1,k);return (0,0,.2f+.8f*e,.9f*(1-e),0);}
            case 2:{
                if(k<.22f)return (0,0,.2f+(1.15f-.2f)*k/.22f,1,0);
                if(k<.75f){float u=(k-.22f)/.53f;return (0,6*u,1.15f-.15f*u,1,0);}
                float w=(k-.75f)/.25f;return (0,6+8*w,1-.05f*w,1-w,0);
            }
            case 3:
                if(b.art=="heart"){float e=(float)Bezier(0,0,.58,1,k);return (0,-35*e,.3f+.8f*e,1-e,0);}
                if(k<.25f)return (0,0,1.8f-.8f*k/.25f,k/.25f,0);
                return k<.75f?(0,0,1,1,0):(0,0,1,1-(k-.75f)/.25f,0);
            default:
                if(k<.3f){float u=k/.3f;return (0,-10*u,.4f+.7f*u,u,0);}
                {float u=(k-.3f)/.7f;return (0,-10-10*u,1.1f-.1f*u,1-u,0);}
        }
    }
}

// One reaction or gift seen in the room state.
public struct SocialEmote {public string id,e;public long at;public int n;}
public struct SocialGift {public string from,to,item;public long at;public int n;}

// The seen counters of handleEmotes and handleGifts: the first look at a room
// replays nothing; later, only fresh items from other seats play.
public sealed class SocialFeed {
    int? emoteSeen,giftSeen;
    public void Reset(){emoteSeen=giftSeen=null;}
    public List<SocialEmote> Emotes(IEnumerable<SocialEmote> list,int emoteN,string me,long serverNow){
        var fresh=new List<SocialEmote>();
        if(emoteSeen==null){emoteSeen=emoteN;return fresh;}
        foreach(var x in list)if(x.n>emoteSeen&&x.id!=me&&serverNow-x.at<CrownSocial.EmoteReplayMs)fresh.Add(x);
        emoteSeen=Math.Max(emoteSeen.Value,emoteN);
        return fresh;
    }
    public List<SocialGift> Gifts(IEnumerable<SocialGift> list,int giftN,string me,long serverNow){
        var fresh=new List<SocialGift>();
        if(list==null)return fresh;
        if(giftSeen==null){giftSeen=giftN;return fresh;}
        foreach(var g in list)if(g.n>giftSeen&&g.from!=me&&serverNow-g.at<CrownSocial.GiftReplayMs)fresh.Add(g);
        giftSeen=Math.Max(giftSeen.Value,giftN);
        return fresh;
    }
}

// src/gifts.js queueGift / runGiftQ: throws that arrive together play one
// after another; a flood drops the oldest waiting one.
public sealed class GiftQueue {
    public enum Show {Volley,Lead,Mini,Full}
    public struct Play {public SocialGift gift;public Show show;public string to;public long at;public int lead;}
    readonly Queue<SocialGift> waiting=new();
    public readonly List<Play> started=new();
    public readonly List<(SocialGift gift,long at)> banners=new();
    long busyUntil=-1;
    public int Waiting=>waiting.Count;
    public bool Running=>busyUntil>=0;
    // me, the seated players, and the projectile time to a seat (null when that seat is not on screen).
    public string me;
    public Func<IList<string>> players=()=>Array.Empty<string>();
    public Func<SocialGift,string,int?> flight=(g,to)=>null;
    public void Enqueue(SocialGift g,long now){
        if(waiting.Count>=CrownSocial.GiftQueueMax)waiting.Dequeue();
        waiting.Enqueue(g);Tick(now);
    }
    public void Tick(long now){
        while(true){
            // The web's timer fires at the end of the previous show, not at our next frame.
            long start=now;
            if(busyUntil>=0){if(now<busyUntil)return;start=busyUntil;busyUntil=-1;}
            if(waiting.Count==0)return;
            Run(waiting.Dequeue(),start);
        }
    }
    void Run(SocialGift g,long now){
        bool all=g.to=="all";
        var others=all?players().Where(p=>p!=g.from).ToList():new List<string>();
        bool mini=g.to!="all"&&g.to!=me,atMe=g.from!=me&&(g.to==me||all&&others.Contains(me));
        banners.Add((g,now));
        int ms;
        if(all&&g.from==me&&others.Count>0){
            for(int i=0;i<others.Count;i++)started.Add(new Play{gift=g,show=Show.Volley,to=others[i],at=now+i*CrownSocial.GiftVolleyStep});
            ms=CrownSocial.GiftMiniMs+(others.Count-1)*CrownSocial.GiftVolleyStep;
        }else if(atMe){
            int lead=flight(g,me)??0;
            if(lead>0)started.Add(new Play{gift=g,show=Show.Lead,to=me,at=now,lead=lead});
            started.Add(new Play{gift=g,show=Show.Full,to=g.to,at=now+lead});
            ms=lead+CrownSocial.ShowMs(g.item);
        }else if(mini){started.Add(new Play{gift=g,show=Show.Mini,to=g.to,at=now});ms=CrownSocial.GiftMiniMs;}
        else{started.Add(new Play{gift=g,show=Show.Full,to=g.to,at=now});ms=CrownSocial.ShowMs(g.item);}
        busyUntil=now+ms+(waiting.Count>0?CrownSocial.GiftQueueGap:0);
    }
    // What the gift tray offers: owned items in catalog order, the seats that can be aimed at,
    // and whether a throw at everyone is open (it costs the whole pack).
    public static List<(string item,int count)> Owned(IDictionary<string,int> wallet)=>
        CrownSocial.Gifts.Where(k=>wallet!=null&&wallet.TryGetValue(k,out int n)&&n>0).Select(k=>(k,wallet[k])).ToList();
    public static bool Visible(int total,int players,bool test)=>total>0&&(players>1||test);
    public static bool AllOpen(int have,int uses)=>have>=uses;
    public static bool CanThrow(int have,string target,int uses,long now,long last)=>now-last>=CrownSocial.GiftGapMs&&have>=(target=="all"?uses:1);
}

// api/game.js case 'flip', with the web client's own offer (src/cards.js: a
// tap on your own placed card flips it once you are ready).
public static class CrownFlip {
    static readonly int[] sizes={1,1,2,3};
    public static int RowOf(int slot){int acc=0;for(int r=0;r<4;r++){acc+=sizes[r];if(slot<acc)return r;}return 4;}
    public static int First(int row){int s=0;for(int r=0;r<row&&r<4;r++)s+=sizes[r];return s;}
    // The server's refusal message, or null when the flip is allowed.
    public static string Check(bool dealt,bool guessing,bool card,bool up,bool everyoneReady,int slot,int currentRow,int drinkRow,bool lateDrink){
        if(!dealt)return "No cards dealt";
        if(guessing)return "Wait for the guesses";
        if(slot<0||slot>=7)return "Bad slot";
        if(!card)return "Nothing there";
        if(up&&everyoneReady)return "Revealed cards stay face up";
        int row=RowOf(slot);
        if(row>currentRow)return "Not this row yet";
        if(!up&&(lateDrink||!(drinkRow<0||drinkRow>=row)))return "Finish the drinks first";
        return null;
    }
    // The table only offers the tap on your own cards after you pressed Ready.
    public static bool Offered(bool meReady,bool spectator,bool dealt)=>dealt&&meReady&&!spectator;
}
