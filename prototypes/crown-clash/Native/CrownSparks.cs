#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using UnityEngine;

// The web showdown's effects canvas (src/showdown.js atkEngine): sparks, painted fire, brushed rings, lightning,
// beams, slashes, card chips and the shards of each attack, with the same numbers, blending and drawing order.
sealed class CrownSparks {
    struct Spark {public float x,y,vx,vy,g,drag,life,max,s,s1,a,rot,spin,asp;public Color col,col1;public bool add,streak,shard;}
    struct Loop {public float x,y,r,life,max,w,turn;public Color col;}
    sealed class Bolt {public float x0,y0,x1,y1,w,life,max,next;public int branches;public Color col;public List<Vector2> core;public List<List<Vector2>> forks=new();}
    struct Ray {public float x0,y0,x1,y1,w,life,max;public Color col;}
    struct Bloom {public float x,y,r,turn,life,max;public Color rim,heart;}
    struct Cut {public float x,y,angle,length,w,life,max;public Color col;}
    sealed class Wedge {public float x,y,age;public int count;public float[] length;public Color col;}
    sealed class Shards {public float x,y,age;public string style;public int tier;public Color col;public Vector3[] bits;}
    struct Veil {public Color col;public float a,life,max;}
    readonly List<Spark> parts=new();readonly List<Loop> rings=new();readonly List<Bolt> bolts=new();readonly List<Ray> rays=new();
    readonly List<Bloom> blooms=new();readonly List<Cut> cuts=new();readonly List<Wedge> wedges=new();readonly List<Shards> shards=new();readonly List<Veil> veils=new();
    struct Jolt {public float amp,life,max,a,b,c;}
    struct Zoom {public float x,y,s,life,max;}
    sealed class Ice {public Vector2 at;public float age;public int tier;public float[] vx,vy,len,spin;}
    readonly List<Jolt> jolts=new();readonly List<Zoom> zooms=new();readonly List<Ice> ices=new();
    float frozen,slow,slowMax=1;
    readonly HashSet<string> fired=new();
    readonly System.Random dice=new(7);
    object fight;
    public object Fight{get=>fight;set{if(fight!=value){fight=value;Clear();}}}
    public void Clear(){parts.Clear();rings.Clear();bolts.Clear();rays.Clear();blooms.Clear();cuts.Clear();wedges.Clear();shards.Clear();veils.Clear();fired.Clear();jolts.Clear();zooms.Clear();ices.Clear();frozen=slow=0;}
    public bool Busy=>parts.Count+rings.Count+bolts.Count+rays.Count+blooms.Count+cuts.Count+wedges.Count+shards.Count+ices.Count>0;
    // True the first time `age` is reached; a moment already long past (a resumed page) is not replayed.
    public bool Once(string name,float age)=>age>=0&&fired.Add(name)&&age<.25f;
    public float Any(float a,float b)=>a+(b-a)*(float)dice.NextDouble();
    public static Color C(int r,int g,int b)=>new(r/255f,g/255f,b/255f,1);
    public static Color C(int hex)=>C(hex>>16&255,hex>>8&255,hex&255);

    void Add(Spark p){p.max=p.life;if(p.a==0)p.a=1;parts.Add(p);if(parts.Count>700)parts.RemoveAt(0);}
    public void Burst(float x,float y,float n,float v0,float v1,float l0,float l1,float s0,float s1,Color col,Color col1,float g=120,bool add=true,float up=0){
        for(int i=0;i<n;i++){
            float a=Any(0,6.283f),v=Any(v0,v1);
            Add(new Spark{x=x,y=y,vx=Mathf.Cos(a)*v,vy=Mathf.Sin(a)*v-up,g=g,life=Any(l0,l1),s=Any(s0,s1),col=col,col1=col1,add=add,drag=.94f,streak=s1<=6});
        }
    }
    public void Flame(float x,float y,float dx,float dy,int n,float speed,float spread,float s0,float s1,float l0,float l1,Color col,Color col1){
        float a0=Mathf.Atan2(dy,dx);
        for(int i=0;i<n;i++){
            float a=a0+Any(-spread,spread),v=speed*Any(.6f,1.1f);
            Add(new Spark{x=x+Any(-4,4),y=y+Any(-4,4),vx=Mathf.Cos(a)*v,vy=Mathf.Sin(a)*v,g=-60,life=Any(l0,l1),s=Any(s0*.6f,s0),s1=Any(s1*.8f,s1),col=col,col1=col1,add=true,drag=.96f});
        }
    }
    public void Smoke(float x,float y,float n,float s0=26,float s1=60,float l0=900,float l1=1600){
        for(int i=0;i<n;i++)Add(new Spark{x=x+Any(-30,30),y=y+Any(-20,20),vx=Any(-40,40),vy=Any(-90,-20),g=-20,life=Any(l0,l1),s=s0,s1=s1*Any(.8f,1.4f),col=C(70,66,78),col1=C(30,28,36),a=.55f,drag=.97f});
    }
    public void Embers(Rect r,int n){
        for(int i=0;i<n;i++)Add(new Spark{x=Any(r.x,r.xMax),y=Any(r.y,r.yMax),vx=Any(-30,30),vy=Any(-160,-50),g=-10,life=Any(700,1500),s=Any(2,5),col=C(255,200,90),col1=C(255,80,20),add=true,drag=.99f});
    }
    static readonly Color[] chips={C(246,240,226),C(214,52,64),C(40,36,52)};
    public void Debris(float x,float y,int n){
        for(int i=0;i<n;i++){
            float a=Any(0,6.283f),v=Any(160,520);
            Add(new Spark{x=x,y=y,vx=Mathf.Cos(a)*v,vy=Mathf.Sin(a)*v-220,g=1100,life=Any(650,1150),s=Any(4,11),col=chips[i%3],col1=chips[i%3],drag=.985f,shard=true,rot=Any(0,6.283f),spin=Any(-14,14),asp=Any(.35f,.8f)});
        }
    }
    public void Ring(float x,float y,float r,Color col,float ms=520,float w=6)=>rings.Add(new Loop{x=x,y=y,r=r,col=col,life=ms,max=ms,w=w,turn=Any(0,6.283f)});
    public void Lightning(float x0,float y0,float x1,float y1,float w,float ms,int branches,Color col)=>bolts.Add(new Bolt{x0=x0,y0=y0,x1=x1,y1=y1,w=w,life=ms,max=ms,branches=branches,col=col});
    public void Beam(float x0,float y0,float x1,float y1,float w,Color col,float ms)=>rays.Add(new Ray{x0=x0,y0=y0,x1=x1,y1=y1,w=w,col=col,life=ms,max=ms});
    public void Slash(float x,float y,float angle,float length,float ms,float w,Color col)=>cuts.Add(new Cut{x=x,y=y,angle=angle,length=length,life=ms,max=ms,w=w,col=col});
    public void Flash(Color col,float a,float ms)=>veils.Add(new Veil{col=col,a=a*.56f,life=ms,max=ms});
    public void Freeze(float ms){frozen=Mathf.Max(frozen,ms);slowMax=slow=Mathf.Round(ms*1.8f);}
    public void Shake(float amp,float ms)=>jolts.Add(new Jolt{amp=amp,life=ms,max=ms,a=Any(0,6.3f),b=Any(0,6.3f),c=Any(0,6.3f)});
    public void Punch(float x,float y,float s,float ms=340){zooms.Clear();zooms.Add(new Zoom{x=x,y=y,s=s-1,life=ms*1.25f,max=ms*1.25f});}
    // How far the table itself is thrown this frame; the effects above it stay put, as on the page.
    public Matrix4x4 Thrown(){
        var m=Matrix4x4.identity;
        foreach(var j in jolts){
            float q=1-j.life/j.max,d=(1-q)*(1-q)*j.amp,w=q*16*1.9f;if(q*16<1)d*=q*16;
            var mid=new Vector3(422,195,0);
            m*=Matrix4x4.Translate(new Vector3(Mathf.Sin(w+j.a)*d,Mathf.Sin(w*1.3f+j.b)*d*.8f,0)+mid)*Matrix4x4.Rotate(Quaternion.Euler(0,0,Mathf.Sin(w*.9f+j.c)*d*.05f))*Matrix4x4.Translate(-mid);
        }
        foreach(var z in zooms){
            float q=1-z.life/z.max;static float Ease(float k)=>1-(1-k)*(1-k);
            float s=q<.14f?Ease(q/.14f):q<.46f?Mathf.Lerp(1,-.3f,Ease((q-.14f)/.32f)):q<.72f?Mathf.Lerp(-.3f,.1f,Ease((q-.46f)/.26f)):Mathf.Lerp(.1f,0,Ease((q-.72f)/.28f));
            var at=new Vector3(z.x,z.y,0);float size=1+z.s*s;
            m*=Matrix4x4.Translate(at)*Matrix4x4.Scale(new Vector3(size,size,1))*Matrix4x4.Translate(-at);
        }
        return m;
    }
    // Streaks left behind something moving fast.
    public void Rush(float x,float y,float dx,float dy,int n){
        float l=Mathf.Sqrt(dx*dx+dy*dy);if(l<=0)return;
        for(int i=0;i<n;i++)Add(new Spark{x=x+Any(-90,90),y=y+Any(-90,90),vx=-dx/l*900,vy=-dy/l*900,life=260,s=3,s1=1,col=C(230,240,255),col1=C(150,190,255),add=true,drag=1});
    }
    public void Gather(float x,float y,string style,int tier,int n,float near,float far){
        bool two=tier==2,three=tier==3;
        var (a,b)=style switch{
            "ice"=>three?(0xb9fcff,0x8e62ff):two?(0xb8f8ff,0x3b8bff):(0xd6ffff,0x39c2ff),
            "thunder"=>three?(0xfff099,0xc685ff):(0xe3f4ff,0x7e9cff),
            "ufo"=>three?(0x9efbff,0xb678ff):two?(0xfff1a8,0xff9038):(0xd2ffee,0x3ef0b4),
            "shark" or "kraken"=>three?(0xa8ffff,0x58b4ff):two?(0xffd4b8,0xff6470):(0xb8ffff,0x38c7e0),
            "katana" or "ninja"=>(0xfff4fa,three?0x9763ff:two?0xff5a30:0xff477f),
            "kitsune"=>three?(0x9bfdff,0xa87dff):two?(0xfff3a8,0xff8a2b):(0xaaf5ff,0xff78aa),
            "blackhole"=>three?(0xa8f6ff,0xb06aff):(0xffd8a8,0xb34eff),
            "wolf"=>three?(0x9efbff,0x9f6cff):two?(0xffd6b0,0xff4f5c):(0xe3f7ff,0x6bb8ff),
            "eagle" or "swords" or "cards"=>three?(0xfff3a8,0xc480ff):two?(0xfff2a0,0xff7b24):(0xfff6c2,0xffbf3b),
            _=>three?(0xa5fcff,0xa950ff):(0xffe875,0xff5c18)};
        for(int i=0;i<n;i++){
            float q=Any(0,6.283f),d=Any(near,far),life=Any(180,290),ox=Mathf.Cos(q)*d,oy=Mathf.Sin(q)*d;
            Add(new Spark{x=x+ox,y=y+oy,vx=-ox/life*1000,vy=-oy/life*1000,life=life,s=Any(2.6f,5.2f),s1=1,col=C(a),col1=C(b),add=true,drag=1,streak=true});
        }
    }
    public void Shatter(Vector2 at,int tier){
        int n=28+tier*6;var s=new Ice{at=at,tier=tier,vx=new float[n],vy=new float[n],len=new float[n],spin=new float[n]};
        for(int i=0;i<n;i++){float v=Any(145,590);s.vx[i]=Mathf.Cos(i*2.4f)*v;s.vy[i]=Mathf.Sin(i*2.4f)*v-150;s.len[i]=Any(12,48);s.spin[i]=Any(-10,10);}
        ices.Add(s);
    }
    void Pieces(Ice s){
        float age=s.age/1000,fade=(1.15f-age)*2;var deep=C(s.tier==3?0x9a50ff:s.tier==2?0x434eff:0x079eed);var gilt=C(0xefc56c);
        for(int i=0;i<s.len.Length;i++){
            var p=s.at+new Vector2(s.vx[i]*(.06f+age),s.vy[i]*(.06f+age)+490*age*age);
            float a=i*2.4f+s.spin[i]*age,l=s.len[i],h=l*Mathf.Cos(i*2.4f+age*7);
            var u=new Vector2(Mathf.Cos(a),Mathf.Sin(a));var v=new Vector2(-u.y,u.x)*h;u*=l;
            Vector2 P(float x,float y)=>p+u*x+v*y;
            Vector2 q0=P(-.5f,0),q1=P(-.14f,-.31f),q2=P(.54f,.02f),q3=P(-.26f,.23f);
            Quad(q0,q1,q2,q3,White,Fade(deep,fade));
            Line(q0,q1,l*.05f,Fade(gilt,fade));Line(q1,q2,l*.05f,Fade(gilt,fade));Line(q2,q3,l*.05f,Fade(gilt,fade));Line(q3,q0,l*.05f,Fade(gilt,fade));
            Triangle(q0,q1,q2,Fade(C(0xbcffff),fade));Triangle(q1,q2,P(-.06f,-.1f),Fade(Color.white,fade));
        }
    }
    // Hit stop, shake and the camera's lunge for each style: (freeze, shake, its length, punch, its length).
    void Impact(string style,int tier,float x,float y){
        int d=tier-1;bool three=tier==3;
        var (hold,amp,ms,zoom,len)=style switch{
            "dragon"=>(52+10*tier,10+tier*3,390,1.04f+tier*.015f,340),"eagle"=>(three?115:95,15+d*5,520,1.06f+d*.025f,340),
            "katana"=>(105,12+tier*3,420,1.08f,340),"kitsune"=>(three?115:85,16+d*5,540,1.07f+d*.025f,340),
            "wolf"=>(three?120:90,17+d*5,540,1.07f+d*.025f,340),"cards"=>(three?115:85,16+d*5,520,1.07f+d*.025f,340),
            "kraken"=>(three?115:90,18+d*5,560,1.07f+d*.025f,340),"swords"=>(three?125:95,19+d*5,580,1.08f+d*.025f,340),
            "thunder"=>(three?115:85,19+d*5,620,1.06f+d*.025f,340),"meteors"=>(three?130:100,24+d*5,700,1.1f+d*.02f,430),
            "shark"=>(120,18+tier*2,360,1.06f+d*.02f,300),"ninja"=>(110,18+d*4,540,1.07f+d*.02f,340),
            "blackhole"=>(three?130:100,20+d*5,640,1.08f+d*.025f,440),"fist"=>(three?150:130,28+d*5,720,1.12f+d*.02f,460),
            "ice"=>(106,14+tier*2,410,1.085f,340),"cannon"=>(three?130:110,22+d*5,660,1.1f+d*.025f,440),
            "ufo"=>(three?130:110,26+d*5,720,1.1f+d*.025f,460),"comet"=>(three?135:110,24+d*6,720,1.1f+d*.03f,460),_=>(85,14,420,1.06f,340)};
        Freeze(hold);Shake(amp,ms);Punch(x,y,zoom,len);
    }
    public void Explosion(float x,float y,float power,Color? heart=null,Color? rim=null,Color? wave=null){
        Color c0=heart??C(255,200,80),c1=rim??C(190,30,0),cr=wave??C(255,220,140);
        blooms.Add(new Bloom{x=x,y=y,r=92*power,heart=c0,rim=c1,turn=Any(0,6.283f),life=420,max=420});
        Burst(x,y,4,0,30,90,170,55*power,95*power,C(255,250,235),c0,0);
        Burst(x,y,46*power,120,560,500,1100,14,34,c0,c1,160);
        Burst(x,y,30*power,200,700,350,800,2,5,C(255,245,220),c0,260);
        Smoke(x,y,12*power);
        Ring(x,y,220*power,cr,560,10);Ring(x,y,140*power,c0,420,6);
        Debris(x,y,Mathf.RoundToInt(9*power));
        if(power>=1.2f){Ring(x-4,y,150*power,C(255,60,90),300,7);Ring(x+4,y,150*power,C(70,230,255),300,7);}
    }
    // attackBreak and BattleArt.aftermath: wedges from the point of contact, then the attack's own shards.
    public void Break(float x,float y,Color col,string style,int tier){
        var w=new Wedge{x=x,y=y,col=col,count=12+tier*3};w.length=new float[w.count];
        for(int i=0;i<w.count;i++)w.length[i]=Any(80,150)*(i%3!=0?1:1.6f);
        wedges.Add(w);
        var s=new Shards{x=x,y=y,style=style,tier=tier,col=col,bits=new Vector3[12+tier*3]};
        for(int i=0;i<s.bits.Length;i++)s.bits[i]=new Vector3(Any(140,460),Any(.5f,1.25f),Any(-6,6));
        shards.Add(s);
    }

    // ---- time ----
    public void Step(float ms){
        ms=Mathf.Min(48,ms);
        if(ms<=0)return;
        // Flashes, shakes and the camera run on the page's clock; a hit holds everything else, then eases it back.
        for(int i=veils.Count-1;i>=0;i--){var r=veils[i];r.life-=ms;if(r.life<=0)veils.RemoveAt(i);else veils[i]=r;}
        for(int i=jolts.Count-1;i>=0;i--){var r=jolts[i];r.life-=ms;if(r.life<=0)jolts.RemoveAt(i);else jolts[i]=r;}
        for(int i=zooms.Count-1;i>=0;i--){var r=zooms[i];r.life-=ms;if(r.life<=0)zooms.RemoveAt(i);else zooms[i]=r;}
        if(frozen>0){frozen-=ms;return;}
        if(slow>0){float k=1-slow/slowMax;slow-=ms;ms*=.3f+.7f*k*k;}
        for(int i=ices.Count-1;i>=0;i--)if((ices[i].age+=ms)>=1150)ices.RemoveAt(i);
        float f=ms/1000;int live=0;
        for(int i=0;i<parts.Count;i++){
            var p=parts[i];p.life-=ms;if(p.life<=0)continue;
            float d=Mathf.Pow(p.drag,ms/16);
            p.vx*=d;p.vy=p.vy*d+p.g*f;p.x+=p.vx*f;p.y+=p.vy*f;if(p.shard)p.rot+=p.spin*f;
            parts[live++]=p;
        }
        parts.RemoveRange(live,parts.Count-live);
        for(int i=rings.Count-1;i>=0;i--){var r=rings[i];r.life-=ms;if(r.life<=0)rings.RemoveAt(i);else rings[i]=r;}
        for(int i=rays.Count-1;i>=0;i--){var r=rays[i];r.life-=ms;if(r.life<=0)rays.RemoveAt(i);else rays[i]=r;}
        for(int i=blooms.Count-1;i>=0;i--){var r=blooms[i];r.life-=ms;if(r.life<=0)blooms.RemoveAt(i);else blooms[i]=r;}
        for(int i=cuts.Count-1;i>=0;i--){var r=cuts[i];r.life-=ms;if(r.life<=0)cuts.RemoveAt(i);else cuts[i]=r;}
        for(int i=wedges.Count-1;i>=0;i--)if((wedges[i].age+=ms)>=360)wedges.RemoveAt(i);
        for(int i=shards.Count-1;i>=0;i--)if((shards[i].age+=ms)>=880)shards.RemoveAt(i);
        for(int i=bolts.Count-1;i>=0;i--){
            var b=bolts[i];b.life-=ms;if(b.life<=0){bolts.RemoveAt(i);continue;}
            b.next-=ms;if(b.next>0&&b.core!=null)continue;
            b.next=55;
            Vector2 from=new(b.x0,b.y0),to=new(b.x1,b.y1);float len=(to-from).magnitude;
            b.core=Jag(from,to,len*.12f,len<140?4:5);b.forks.Clear();
            for(int j=0;j<b.branches;j++){
                var at=b.core[Mathf.Min(b.core.Count-1,(int)Any(3,b.core.Count-3))];float a=Mathf.Atan2(to.y-from.y,to.x-from.x)+Any(-1.1f,1.1f),l=Any(60,160);
                b.forks.Add(Jag(at,at+new Vector2(Mathf.Cos(a),Mathf.Sin(a))*l,l*.2f,4));
            }
        }
    }
    List<Vector2> Jag(Vector2 a,Vector2 b,float shift,int depth){
        var pts=new List<Vector2>{a,b};
        for(int d=0;d<depth;d++){
            var n=new List<Vector2>(pts.Count*2);
            for(int i=0;i<pts.Count-1;i++){
                var v=pts[i+1]-pts[i];float l=v.magnitude;if(l==0)l=1;
                n.Add(pts[i]);n.Add((pts[i]+pts[i+1])/2+new Vector2(v.y,-v.x)/l*Any(-shift,shift));
            }
            n.Add(pts[^1]);pts=n;shift*=.55f;
        }
        return pts;
    }

    // ---- drawing ----
    readonly List<Vector3> at=new();readonly List<Color> ink=new();readonly List<Vector4> uv=new(),heart=new();readonly List<int> tri=new();
    Mesh[] plates;int laid;Texture2D pad;Material paint;RenderTexture canvas;
    static readonly Vector4 White=new(400/1024f,1-144/512f,432/1024f,1-112/512f),Dot=new(320/1024f,1-160/512f,384/1024f,1-96/512f),Blast=new(0,1-320/512f,320/1024f,1);
    static Vector4 Puff(int n)=>new((320+96*n)/1024f,1-96/512f,(416+96*n)/1024f,1);
    static Vector4 Bit(int i)=>new((320+i%6*96)/1024f,1-(i<6?256:320)/512f,(416+i%6*96)/1024f,1-(i<6?192:256)/512f);
    void Quad(Vector2 a,Vector2 b,Vector2 c,Vector2 d,Vector4 t,Color col,Color? core=null){
        int n=at.Count;var h=core??Color.white;float z=core.HasValue?1:0;
        at.Add(a);at.Add(b);at.Add(c);at.Add(d);
        for(int i=0;i<4;i++){ink.Add(col);heart.Add(h);}
        uv.Add(new Vector4(t.x,t.w,z));uv.Add(new Vector4(t.z,t.w,z));uv.Add(new Vector4(t.z,t.y,z));uv.Add(new Vector4(t.x,t.y,z));
        tri.Add(n);tri.Add(n+1);tri.Add(n+2);tri.Add(n);tri.Add(n+2);tri.Add(n+3);
    }
    void Picture(Vector2 c,float w,float h,float turn,Vector4 t,Color col,Color? core=null){
        var x=new Vector2(Mathf.Cos(turn),Mathf.Sin(turn));var y=new Vector2(-x.y,x.x);x*=w;y*=h;
        Quad(c-x-y,c+x-y,c+x+y,c-x+y,t,col,core);
    }
    void Triangle(Vector2 a,Vector2 b,Vector2 c,Color col)=>Quad(a,b,c,c,White,col);
    void Line(Vector2 a,Vector2 b,float w,Color col){
        var d=b-a;float l=d.magnitude;if(l<.001f)return;
        d/=l;var n=new Vector2(-d.y,d.x)*w/2;d*=w*.3f;
        Quad(a-d-n,b+d-n,b+d+n,a-d+n,White,col);
    }
    // One joined ribbon: overlapping pieces of a see-through line would show as beads.
    void Trail(List<Vector2> p,float w,Color col){
        Vector2 Side(int i){var d=(p[Mathf.Min(p.Count-1,i+1)]-p[Mathf.Max(0,i-1)]).normalized;return new Vector2(-d.y,d.x)*w/2;}
        for(int i=0;i<p.Count-1;i++){var s=Side(i);var e=Side(i+1);Quad(p[i]-s,p[i+1]-e,p[i+1]+e,p[i]+s,White,col);}
    }
    // Pieces for the painted attacks: a strip fading along its length, or across it, a straight stroke, a halo and a disc.
    public void Shade(Vector2 a,Vector2 b,Vector2 c,Vector2 d,Color col,float a0,float a1){Quad(a,b,c,d,White,col);int n=ink.Count;ink[n-4]=ink[n-3]=Fade(col,a0);ink[n-2]=ink[n-1]=Fade(col,a1);}
    public void Across(Vector2 a,Vector2 b,Vector2 c,Vector2 d,Color col,float a0,float a1){Quad(a,b,c,d,White,col);int n=ink.Count;ink[n-4]=ink[n-1]=Fade(col,a0);ink[n-3]=ink[n-2]=Fade(col,a1);}
    public void Stretch(Vector2 a,Vector2 b,float w,Color col,float alpha){var d=(b-a).normalized;var s=new Vector2(-d.y,d.x)*w/2;Quad(a-s,b-s,b+s,a+s,White,Fade(col,alpha));}
    public void Stamp(Vector2 a,Vector2 b,Vector2 c,Vector2 d,Color col,float alpha)=>Quad(a,b,c,d,new Vector4(0,0,1,1),Fade(col,alpha));
    // A canvas radial gradient, flattened to rx by ry.
    public void Radial(Vector2 c,float rx,float ry,params (float at,Color col,float a)[] stops){
        for(int s=0;s<stops.Length-1;s++){
            var p=stops[s];var q=stops[s+1];
            for(int i=0;i<40;i++){
                float u=i*.15708f,v=(i+1)*.15708f;Vector2 a=new(Mathf.Cos(u)*rx,Mathf.Sin(u)*ry),b=new(Mathf.Cos(v)*rx,Mathf.Sin(v)*ry);
                Quad(c+a*p.at,c+b*p.at,c+b*q.at,c+a*q.at,White,Color.white);
                int n=ink.Count;ink[n-4]=ink[n-3]=Fade(p.col,p.a);ink[n-2]=ink[n-1]=Fade(q.col,q.a);
            }
        }
    }
    public void Dashes(Vector2 c,float r,float turn,float on,float off,float w,Color col,float alpha){
        float step=(on+off)/r,len=on/r;
        for(float a=0;a<6.2832f;a+=step){
            float end=Mathf.Min(6.2832f,a+len);
            for(int i=0;i<3;i++){float u=turn+Mathf.Lerp(a,end,i/3f),v=turn+Mathf.Lerp(a,end,(i+1)/3f);Stretch(c+new Vector2(Mathf.Cos(u),Mathf.Sin(u))*r,c+new Vector2(Mathf.Cos(v),Mathf.Sin(v))*r,w,col,alpha);}
        }
    }
    public void Cord(Vector2 a,Vector2 b,float w,Color c0,float a0,Color c1,float a1){
        var d=(b-a).normalized;var s=new Vector2(-d.y,d.x)*w/2;
        Quad(a-s,a+s,b+s,b-s,White,Color.white);int n=ink.Count;ink[n-4]=ink[n-3]=Fade(c0,a0);ink[n-2]=ink[n-1]=Fade(c1,a1);
    }
    public void Drawn(Vector2 from,Vector2 to,Color c0,Color c1)=>Add(new Spark{x=from.x+Any(-12,12),y=from.y+Any(-10,10),vx=(to.x-from.x)*1.4f+Any(-35,35),vy=(to.y-from.y)*1.4f+Any(-35,35),life=280,s=Any(4,10),col=c0,col1=c1,add=true,drag=.94f});
    static readonly Vector4 Round=new(520/1024f,1-136/512f,648/1024f,1-8/512f);
    public void Halo(Vector2 c,Vector2 u,Vector2 v,float rx,float ry,Color col,float alpha)=>Quad(c-u*rx-v*ry,c+u*rx-v*ry,c+u*rx+v*ry,c-u*rx+v*ry,Round,Fade(col,alpha));
    public void Disc(Vector2 c,Vector2 u,Vector2 v,float rx,float ry,Color col,float alpha){
        for(int i=0;i<24;i++){float a=i*.261799f,b=(i+1)*.261799f;Triangle(c,c+u*(Mathf.Cos(a)*rx)+v*(Mathf.Sin(a)*ry),c+u*(Mathf.Cos(b)*rx)+v*(Mathf.Sin(b)*ry),Fade(col,alpha));}
    }
    // Motes the saucer's beam draws up from the cards.
    public void Lift(float x,float y,float width,Color col){
        float a=Any(0,6.283f),r=width*Any(.35f,.6f);
        Add(new Spark{x=x+Mathf.Cos(a)*r,y=y+Any(-6,6),vx=-Mathf.Sin(a)*160,vy=-Any(160,340),life=Any(500,900),s=Any(3,7),s1=1,col=Color.Lerp(col,Color.white,.5f),col1=col,add=true,drag=.98f});
    }
    static Color Fade(Color c,float a){c.a=Mathf.Clamp01(a);return c;}
    void Draw(in Spark p){
        float k=1-p.life/p.max;var c=Color.Lerp(p.col,p.col1,Mathf.Min(1,k*1.4f));
        if(p.shard){Picture(new Vector2(p.x,p.y),p.s/2,p.s*p.asp/2,p.rot,White,Fade(c,p.a*(1-k)));return;}
        if(p.streak){
            float v=Mathf.Sqrt(p.vx*p.vx+p.vy*p.vy),len=Mathf.Min(46,Mathf.Max(p.s*2,v*.045f));if(v<=0)return;
            Line(new Vector2(p.x-p.vx/v*len,p.y-p.vy/v*len),new Vector2(p.x,p.y),Mathf.Max(1,p.s*(1-k*.6f)),Fade(c,p.a*(1-k)));return;
        }
        float size=Mathf.Max(.5f,p.s+(p.s1-p.s)*k),al=p.a*Mathf.Pow(1-k,p.add?1.2f:.8f),turn=p.rot+(p.max*7.13f)%6.283f;
        if(p.s<12&&p.s1<12)Picture(new Vector2(p.x,p.y),size,size,0,Dot,Fade(c,al));
        else Picture(new Vector2(p.x,p.y),size,size,turn+k*.8f,Puff(turn>3.14f?1:0),Fade(c*(255/220f),al));
    }
    Vector2 curveAt,curveX,curveY;
    void Stroke(in Cut s){
        float k=1-s.life/s.max,reveal=Mathf.Max(.02f,Mathf.Min(1,k/.35f)),fade=k<.35f?1:1-(k-.35f)/.65f,bend=s.length*.09f,width=s.w*1.15f,len=s.length;
        curveX=new Vector2(Mathf.Cos(s.angle),Mathf.Sin(s.angle));curveY=new Vector2(-curveX.y,curveX.x);curveAt=new Vector2(s.x,s.y)-curveX*len/2;
        Vector2 At(float t,float side,float more){
            float v=Mathf.Sin(Mathf.PI*Mathf.Pow(Mathf.Clamp01(t/reveal),1.25f))*.5f;
            return curveAt+curveX*(t*len)+curveY*(4*bend*t*(1-t)+side*width*v+more*Mathf.Min(1,v*8));
        }
        void Body(float from,float to,float wide,float more,Color col){
            for(int i=0;i<20;i++){float a=from+(to-from)*i/20,b=from+(to-from)*(i+1)/20;Quad(At(a,-wide,-more),At(b,-wide,-more),At(b,wide,more),At(a,wide,more),White,col);}
        }
        Body(0,reveal,1.35f,1.7f,Fade(C(0x0b0a22),fade*.9f));Body(0,reveal,1.35f,.65f,Fade(C(0xefc56c),fade));Body(0,reveal,1.35f,-.65f,Fade(s.col*.9f,fade));
        Body(.06f*reveal,reveal,.72f,0,Fade(Color.Lerp(s.col,Color.white,.55f),fade));Body(.2f*reveal,reveal,.3f,0,Fade(Color.white,fade));
        foreach(var (side,from,to) in new[]{(-2.1f,.10f,.62f),(1.9f,.2f,.8f),(2.7f,.05f,.45f)})
            for(int i=0;i<10;i++)Line(At((from+(to-from)*i/10)*reveal,side,0),At((from+(to-from)*(i+1)/10)*reveal,side,0),1.1f,Fade(s.col,.8f*fade));
    }
    void Brush(in Loop r){
        float k=1-r.life/r.max,R=r.r*(1-Mathf.Pow(1-k,3)),w=Mathf.Max(1,r.w*(1-k)*1.5f),inner=Mathf.Max(0,R-w*.6f);
        var c=new Vector2(r.x,r.y);var c2=c+new Vector2(Mathf.Cos(r.turn),Mathf.Sin(r.turn))*w*.42f;var col=Fade(r.col,(1-k)*.9f);
        for(int i=0;i<72;i++){
            Vector2 a=new(Mathf.Cos(i*.0872665f),Mathf.Sin(i*.0872665f)),b=new(Mathf.Cos((i+1)*.0872665f),Mathf.Sin((i+1)*.0872665f));
            Quad(c+a*R,c+b*R,c2+b*inner,c2+a*inner,White,col);
        }
        if(r.w<6||R<=12)return;
        float g=Mathf.Max(0,R-w*1.1f-2);var gold=Fade(C(239,197,108),(1-k)*.7f);
        for(int i=0;i<56;i++){
            float p=r.turn+.4f+4.8f*i/56,q=r.turn+.4f+4.8f*(i+1)/56;
            Vector2 a=new(Mathf.Cos(p),Mathf.Sin(p)),b=new(Mathf.Cos(q),Mathf.Sin(q));
            Quad(c+a*(g+.6f),c+b*(g+.6f),c+b*(g-.6f),c+a*(g-.6f),White,gold);
        }
    }
    void Shard(Shards s){
        float k=s.age/880;
        bool water=s.style is "shark" or "kraken",fire=s.style is "dragon" or "kitsune",feathers=s.style is "eagle" or "swords",singular=s.style=="blackhole",rock=s.style is "fist" or "cannon" or "meteors";
        int cell=feathers?0:water?1:fire?s.style=="kitsune"?5:1+s.tier:rock?6:s.style=="cards"?7:s.style is "wolf" or "ninja"?8:9;
        var tint=cell is 0 or 8 or 9?s.col:Color.white;
        for(int i=0;i<s.bits.Length;i++){
            var p=s.bits[i];float a=i*2.4f+(singular?k*5:fire?k*1.2f:0),d=singular?p.x*.8f*(1-k)*(1-k):p.x*(1-(1-k)*(1-k))*.76f;
            float drift=singular?0:water?k*(360*k-240):fire?-k*145:k*(190*k-80),size=p.y*(1-.38f*k)/1.45f,turn=a+k*p.z*(water||fire?.1f:1);
            Picture(new Vector2(s.x+Mathf.Cos(a)*d,s.y+Mathf.Sin(a)*d+drift),48*size*(cell==7?Mathf.Cos(k*8+i*2.4f):1),32*size,turn,Bit(cell),Fade(tint,Mathf.Min(1,(1-k)*2)));
        }
    }
    void Wedges(Wedge w){
        float k=w.age/360,s=(.25f+.85f*(1-Mathf.Pow(1-k,4)))*1.3f,alpha=Mathf.Pow(1-k,1.4f);
        void Fan(float scale,float turn,Color col){
            for(int i=0;i<w.count;i++){
                float a=i*Mathf.PI*2/w.count;
                Vector2 P(float angle,float r)=>new Vector2(w.x+Mathf.Cos(angle+turn)*r*scale,w.y+Mathf.Sin(angle+turn)*r*scale);
                Triangle(P(a-.16f,34),P(a,w.length[i]),P(a+.08f,38),Fade(col,alpha));
            }
        }
        Fan(s,0,w.col);Fan(s*.74f,.08f,C(0xffffe6));
    }
    // Draws what has been placed so far, over (false) or lighter (true), from the sheet or a picture of its own.
    public void Flush(bool lighter,Texture own=null){if(own)paint.mainTexture=own;Lay(lighter?1:0);if(own)paint.mainTexture=pad;}
    void Lay(int i){
        plates??=new Mesh[24];
        if(at.Count==0)return;
        int turn=laid++%24;
        var m=plates[turn]??=new Mesh{name="Sparks",indexFormat=UnityEngine.Rendering.IndexFormat.UInt32,hideFlags=HideFlags.HideAndDontSave};
        m.Clear();
        if(at.Count>0){m.SetVertices(at);m.SetColors(ink);m.SetUVs(0,uv);m.SetUVs(1,heart);m.SetTriangles(tri,0,false);}
        at.Clear();ink.Clear();uv.Clear();heart.Clear();tri.Clear();
        if(m.vertexCount==0)return;
        // 10: one minus source alpha, a plain canvas stroke. 1: the canvas's 'lighter'.
        paint.SetFloat("_To",i==0?10:1);paint.SetPass(0);Graphics.DrawMeshNow(m,Matrix4x4.identity);
    }
    public float Veiled(out Color col){
        float a=0;col=Color.white;
        foreach(var v in veils){float k=1-v.life/v.max,now=v.a*(1-k)*(1-k);if(now>a){a=now;col=v.col;}}
        return a;
    }
    // The finished canvas, coverage multiplied in. Two pixels to a point, a little sharper than the web's.
    public RenderTexture Canvas(Texture2D sheet,Action under=null){
        if(!Busy&&under==null||!sheet)return null;
        if(!paint){var s=Resources.Load<Shader>("CrownSparks");if(!s||!s.isSupported)return null;paint=new Material(s){hideFlags=HideFlags.HideAndDontSave};}
        paint.mainTexture=pad=sheet;laid=0;
        if(!canvas){
            canvas=new RenderTexture(1688,780,0,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Linear){name="Sparks"};
            canvas.antiAliasing=SystemInfo.GetRenderTextureSupportedMSAASampleCount(new RenderTextureDescriptor(1688,780,RenderTextureFormat.ARGB32,0){msaaSamples=4})>=4?4:1;
        }
        var before=RenderTexture.active;
        RenderTexture.active=canvas;GL.Clear(false,true,Color.clear);
        if(under!=null){under();Lay(2);}
        foreach(var w in wedges)Wedges(w);
        foreach(var s in shards)Shard(s);
        foreach(var s in ices)Pieces(s);
        for(int i=parts.Count-1;i>=0;i--)if(!parts[i].add)Draw(parts[i]);
        foreach(var b in blooms){
            float k=1-b.life/b.max,r=b.r*(.35f+.75f*(1-Mathf.Pow(1-k,3)));
            Picture(new Vector2(b.x,b.y),r,r,b.turn+k*.25f,Blast,Fade(b.rim,(1-k)*2.1f),b.heart);
        }
        foreach(var c in cuts)Stroke(c);
        Lay(0);
        for(int i=parts.Count-1;i>=0;i--)if(parts[i].add)Draw(parts[i]);
        foreach(var b in rays){
            float k=b.life/b.max;Vector2 p=new(b.x0,b.y0),q=new(b.x1,b.y1);
            Line(p,q,b.w*2.2f,Fade(b.col,.18f*k));Line(p,q,b.w,Fade(b.col,.5f*k));Line(p,q,b.w*.4f,Fade(C(255,250,230),.95f*k));
        }
        foreach(var b in bolts){
            if(b.core==null)continue;float k=Mathf.Min(1,b.life/(b.max*.5f));
            Trail(b.core,b.w*3.2f,Fade(b.col,.16f*k));Trail(b.core,b.w*1.4f,Fade(b.col,.5f*k));Trail(b.core,b.w*.5f,Fade(Color.white,k));
            foreach(var f in b.forks){Trail(f,b.w*.9f,Fade(b.col,.45f*k));Trail(f,b.w*.3f,Fade(Color.white,.9f*k));}
        }
        foreach(var r in rings)Brush(r);
        Lay(1);
        RenderTexture.active=before;
        return canvas;
    }
    public void Close(){
        Clear();if(canvas){canvas.Release();UnityEngine.Object.Destroy(canvas);canvas=null;}
        if(plates!=null)foreach(var m in plates)if(m)UnityEngine.Object.Destroy(m);
        if(paint)UnityEngine.Object.Destroy(paint);plates=null;paint=null;
    }

    // ---- what each attack throws when it lands (the E.* calls of showdown.js) ----
    public void Blow(string style,int tier,Vector2 T,Color ink){
        float x=T.x,y=T.y;bool two=tier==2,three=tier==3;var white=Color.white;
        Color Pick(Color a,Color b,Color c)=>three?c:two?b:a;
        Impact(style,tier,x,y);
        switch(style){
            case "dragon":{var fire=three?C(169,80,255):C(255,80,18);var hot=three?C(165,252,255):C(255,232,117);
                Explosion(x,y,.78f+.16f*tier,hot,fire,hot);Flash(three?C(0xdfc4ff):C(0xffb84a),.3f,190);break;}
            case "eagle":{var a=Pick(C(220,240,255),C(255,195,80),C(255,232,125));var b=Pick(C(160,200,255),C(255,80,30),C(185,115,255));
                int cuts=three?5:two?4:3;
                for(int i=0;i<cuts;i++){float off=(i-(cuts-1)/2f)*26;Slash(x+off*.6f,y+off,-.72f,three?400:two?350:310,460,three?18:two?15:13,i%2==1&&three?C(140,240,255):a);Burst(x+off,y+off,7+tier*2,120,400,300,580,3,7,a,b,40);}
                if(three){Explosion(x,y,1.45f,C(255,225,110),C(160,70,255),C(160,240,255));Lightning(x+Any(-110,110),Mathf.Max(0,y-240),x,y,6,250,3,C(255,235,130));}
                Flash(Pick(C(0xe8f4ff),C(0xffe0a8),C(0xfff0b8)),three?.36f:.28f,300);Ring(x,y,three?330:two?280:240,a,520,7+tier);Ring(x,y,165,white,380,4);break;}
            case "katana":{var c=Pick(C(255,132,170),C(255,130,40),C(164,207,255));
                Burst(x,y,16,120,550,150,400,2,4,C(255,190,70),C(255,65,104));Burst(x,y,52,100,530,380,840,2,6,C(255,190,70),c,260);break;}
            case "kitsune":{var c=Pick(C(135,232,255),C(255,215,100),C(150,248,255));
                Explosion(x,y,1.42f+(tier-1)*.4f,Pick(C(140,235,255),C(255,210,95),C(160,245,255)),Pick(C(235,70,55),C(225,30,20),C(135,65,255)),Pick(C(210,245,255),C(255,175,70),C(255,232,130)));
                Ring(x,y,280+tier*55,c,540,8+tier);Flash(Pick(C(0xd6f5ff),C(0xffd2a8),C(0xe8d8ff)),three?.42f:.32f,320);break;}
            case "wolf":{var c=Pick(C(185,232,255),C(255,110,75),C(130,248,255));int cuts=three?5:two?4:3;
                for(int i=0;i<cuts;i++){float off=(i-(cuts-1)/2f)*26;Slash(x+off*.7f,y+off,-.78f,330+tier*35,460,14+tier*2,i%2==1&&three?C(195,130,255):c);Burst(x+off,y+off,9+tier*2,120,420,300,620,4,9,white,c,70);}
                if(three){Explosion(x,y,1.5f,C(145,245,255),C(115,50,235),C(255,225,125));for(int i=0;i<4;i++)Lightning(x,y,x+Any(-170,170),y+Any(-130,130),4.5f,260,2,C(140,248,255));}
                Flash(Pick(C(0xe0f2ff),C(0xffccc4),C(0xd8f6ff)),three?.42f:.3f,300);Ring(x,y,260+tier*50,c,520,8+tier);break;}
            case "cards":{var c=Pick(C(255,220,110),C(255,185,70),C(205,145,255));int cuts=three?3:2;
                for(int i=0;i<cuts;i++)Slash(x,y,i/(float)cuts*Mathf.PI-.52f,340+tier*35,440,12+tier*2,i%2==1&&three?C(148,248,255):c);
                if(three)Explosion(x,y,1.32f+(tier-1)*.38f,C(215,150,255),C(100,35,225),C(255,230,130));else Explosion(x,y,1.32f+(tier-1)*.38f,C(255,215,105),C(220,35,50),C(255,240,175));
                Ring(x,y,280+tier*55,c,520,8+tier);Flash(three?C(0xecd6ff):C(0xffe8b8),three?.42f:.3f,300);break;}
            case "kraken":{var c=Pick(C(90,230,205),C(255,130,110),C(140,255,245));
                Burst(x,y,38+tier*14,120,520,480,980,6,15,C(22,16,46),C(8,4,20),320,false);Burst(x,y,26+tier*10,140,480,360,760,5,12,white,c,120);
                Ring(x,y,270+tier*55,c,540,8+tier);Flash(Pick(C(0xb8fff0),C(0xffd2c4),C(0xc8fff8)),three?.38f:.28f,300);break;}
            case "swords":{
                if(three)Explosion(x,y,1.42f+(tier-1)*.4f,C(255,238,150),C(135,65,235),C(140,248,255));else Explosion(x,y,1.42f+(tier-1)*.4f,C(255,235,140),C(235,80,25),C(255,245,195));
                Ring(x,y,290+tier*55,Pick(C(255,232,135),C(255,185,70),C(195,145,255)),560,9+tier);Flash(three?C(0xeee0ff):C(0xfff0c8),three?.44f:.34f,340);break;}
            case "thunder":{var c=Pick(C(190,215,255),C(210,165,255),C(255,225,130));
                Flash(C(0xf0e9ff),.42f,340);Lightning(x+Any(-40,40),40,x,y,8+tier*2,600,7+tier*2,c);Beam(x,40,x,y,26+tier*9,c,180);
                if(three){Lightning(x-75,40,x-10,y,12,560,5,C(150,240,255));Lightning(x+75,40,x+10,y,12,560,5,C(210,160,255));Beam(x,0,x,y,58,C(255,235,165),260);}
                Burst(x,y,44+tier*12,100,480,300,780,3,9,C(255,250,255),c,80);Ring(x,y,260+tier*45,c,480,9+tier);
                if(three)Explosion(x,y,1.1f+(tier-1)*.45f,C(255,225,120),C(130,60,255),C(160,240,255));else Explosion(x,y,1.1f+(tier-1)*.45f);
                Smoke(x,y,8+tier*3);break;}
            case "meteors":{var c=three?C(225,165,255):C(255,220,120);float power=three?2.5f:two?2.1f:1.8f;
                Flash(three?C(0xe8c4ff):C(0xffd9a0),three?.65f:.5f,420);
                if(three)Explosion(x,y,power,C(215,140,255),C(110,25,225),C(255,220,140));else Explosion(x,y,power);
                Burst(x,y,30+tier*10,160,660,700,1300,6,15,C(90,70,60),C(30,24,22),800,false);
                Ring(x,y,320+tier*45,white,540,9);Ring(x,y,220+tier*35,c,480,7);if(three)Ring(x,y,440,C(255,210,120),700,8);break;}
            case "shark":{
                Burst(x,y,22+tier*6,120,440,500,1000,3,8,C(250,248,240),C(200,190,170),600,false,120);Ring(x,y,120+tier*35,Pick(C(210,240,255),C(255,160,110),C(110,248,255)),380,4+tier);
                if(three)for(int i=0;i<4;i++)Lightning(x,y,x+Any(-150,150),y+Any(-120,120),5,240,2,C(120,248,255));break;}
            case "ninja":{var accent=Pick(C(255,60,60),C(255,190,55),C(195,110,255));
                Flash(white,.65f,300);Ring(x,y,280+tier*35,three?C(210,150,255):white,480,7+tier);
                for(int i=0;i<8;i++)Burst(x+Mathf.Cos(i*.785f)*16,y+Mathf.Sin(i*.785f)*16,6,80,320,200,500,3,7,white,three?C(190,110,255):C(255,220,120),100);
                int cuts=two?4:three?5:3;
                for(int i=0;i<cuts;i++){float o=(i-(cuts-1)/2f)*18,a=i%2==0?-.72f:.72f;Slash(x+o*.6f,y+o,a,380+tier*25,460,17+tier*2,white);Slash(x+o*.6f,y+o,a,380+tier*25,460,7+tier,accent);}
                Smoke(x,y,6);break;}
            case "blackhole":
                Flash(three?C(0xd8f4ff):C(0xe3c4ff),three?.68f:.55f,440);Burst(x,y,46+tier*16,140,560,500,1150,6,18,three?C(190,245,255):C(235,200,255),C(100,40,200),80);
                Ring(x,y,280+tier*55,three?C(160,235,255):C(210,160,255),580,8+tier);Ring(x,y,180+tier*20,white,400,5);
                if(three)Explosion(x,y,1.9f,C(170,235,255),C(130,40,240),C(255,215,130));break;
            case "fist":
                Flash(three?C(0xe8d4ff):C(0xfff0d0),three?.65f:.5f,380);
                Ring(x,y,360+tier*50,three?C(210,175,255):C(255,240,210),580,10+tier);Ring(x,y,230+tier*30,three?C(150,240,255):C(255,190,100),460,7+tier);Ring(x,y,120,white,330,4);
                if(tier>=2)for(int i=0;i<6+tier*3;i++)Lightning(x+Any(-70,70),y-60+Any(-30,30),x+Any(-200,200),y+Any(20,130),4+tier,300,2+tier,three?C(185,235,255):C(255,190,90));
                Burst(x,y,38+tier*10,140,620,600,1200,6,15,C(150,130,110),C(60,50,45),900,false);Burst(x,y,26+tier*10,100,520,500,1000,4,10,three?C(210,245,255):C(255,230,150),three?C(150,60,255):C(255,80,20),500);
                Smoke(x,y,12+tier*4,40,100);break;
            case "ice":Shatter(T,tier);Burst(x,y,three?26:16,200,680,400,900,2,5,C(235,255,255),C(50,152,255),260);Ring(x,y,200+40*tier,C(164,245,255),470,6);break;
            case "cannon":{float power=three?2.4f:two?2.05f:1.7f;
                Flash(three?C(0xe8d4ff):C(0xfff0c8),three?.68f:.6f,400);
                if(three)Explosion(x,y,power,C(210,150,255),C(115,30,235),C(255,225,130));else Explosion(x,y,power);
                Burst(x,y,24+tier*10,140,600,600,1200,6,14,C(90,76,68),C(30,26,24),800,false);Ring(x,y,320+tier*50,white,540,9);Ring(x,y,210+tier*35,three?C(190,140,255):C(255,180,80),460,7);break;}
            case "ufo":{float power=1.5f+(tier-1)*.45f;
                Flash(Pick(C(0xd4ffee),C(0xffe4b0),C(0xe2d0ff)),three?.42f:.25f,300);
                if(three)Explosion(x,y,power,C(195,135,255),C(90,35,225),C(140,240,255));else if(two)Explosion(x,y,power,C(255,195,75),C(220,45,25),C(255,230,140));else Explosion(x,y,power);
                Burst(x,y,60+tier*15,160,720,600,1300,4,11,C(235,255,245),Pick(C(30,200,130),C(255,110,30),C(150,70,255)),160);
                Ring(x,y,340+tier*50,Pick(C(150,255,210),C(255,200,90),C(170,235,255)),600,9+tier);Ring(x,y,220,white,460,6);Ring(x,y,120,three?C(200,140,255):C(100,255,190),340,4);break;}
            case "comet":{float power=three?2.6f:two?2.25f:2;
                Flash(Pick(white,C(0xd4f4ff),C(0xf0d4ff)),three?.72f:.6f,440);
                if(three)Explosion(x,y,power,C(230,150,255),C(130,30,240),C(255,225,130));else if(two)Explosion(x,y,power,C(140,235,255),C(35,95,240),C(210,250,255));else Explosion(x,y,power);
                Burst(x,y,28+tier*10,160,640,700,1300,6,15,C(150,120,100),C(40,30,30),900,false);Ring(x,y,300+tier*60,white,540,9);Smoke(x,y,18+tier*4,40,90);break;}
        }
        if(style is not ("katana" or "ice"))Break(x,y,ink,style,tier);
    }
}
#endif
