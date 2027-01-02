#if UNITY_5_3_OR_NEWER
using UnityEngine;
using System.Collections.Generic;
using Curve=System.Func<float,float>;

// The Jester Bomb: a round black bomb in a jester's hat, with a face cut into it
// and lit from inside. Green when calm, yellow when angry. About to blow, the
// whole shell burns red and throbs with the ticking.
public sealed partial class PartyTable {
    sealed class JokerHead {
        public Transform root,spark;
        public readonly Transform[] faces=new Transform[3];
        public Renderer halo,pool;
    }
    // One mesh and one material for each mood, shared by every head and kept between matches.
    readonly Mesh[] jokerMesh=new Mesh[3];
    readonly Material[] jokerPaint=new Material[3];
    Mesh jokerSpark,jokerHaze;
    static readonly int JokerBeat=Shader.PropertyToID("_Beat");
    // Two ticks to a throb, slow enough to be easy on the eyes.
    const float BeatGap=.4f;
    float bombBeatAt;
    bool bombOffBeat;
    // Fast up, slow down, like a heart. It gives away no more than the mood does.
    float Beat(float t){
        if(reduce)return .55f;
        float u=Mathf.Repeat((t-bombBeatAt)/BeatGap,1);
        return Mathf.SmoothStep(0,1,u/.2f)*(1-Mathf.SmoothStep(0,1,(u-.2f)/.8f));
    }

    // Smooth shapes swept in code and joined into one mesh.
    sealed class BombClay {
        readonly List<Vector3> v=new(),n=new();readonly List<Color> c=new();readonly List<Vector2> glow=new();readonly List<int> tri=new();
        // For the parts that follow: how polished, how far they light themselves, and whether they are the shell.
        public float polish,light,shell;
        const float Around=Mathf.PI*2;
        static Vector3 Dir(float u)=>new(Mathf.Cos(u*Around),0,Mathf.Sin(u*Around));
        public void Skin(int nu,int nv,Color tint,System.Func<float,float,Vector3> at){
            int first=v.Count;const float e=.002f;tint=BombVertex(tint);tint.a=polish;
            for(int j=0;j<=nv;j++)for(int i=0;i<=nu;i++){
                float a=i/(float)nu,b=j/(float)nv,m=Mathf.Clamp(b,.004f,.996f);
                v.Add(at(a,b));c.Add(tint);glow.Add(new Vector2(light,shell));
                n.Add(Vector3.Cross((at(a+e,m)-at(a-e,m))*1000,(at(a,m+e)-at(a,m-e))*1000).normalized);
            }
            for(int j=0;j<nv;j++)for(int i=0;i<nu;i++){int p=first+j*(nu+1)+i,q=p+nu+1;tri.AddRange(new[]{p,p+1,q,q,p+1,q+1});}
        }
        public void Ball(Vector3 at,Vector3 r,Color tint,int nu=12,int nv=8)=>Skin(nu,nv,tint,(u,w)=>at+Vector3.Scale(Dir(u)*Mathf.Sin(w*Mathf.PI)+Vector3.up*Mathf.Cos(w*Mathf.PI),r));
        public void Tube(System.Func<float,Vector3> path,Curve r,Color tint,Vector3 side,int nv,int nu)=>Skin(nu,nv,tint,(u,w)=>{
            var along=(path(w+.01f)-path(w-.01f)).normalized;var x=(side-along*Vector3.Dot(side,along)).normalized;
            return path(w)+(x*Mathf.Cos(u*Around)+Vector3.Cross(along,x)*Mathf.Sin(u*Around))*r(w);
        });
        // Flat shapes wrapped on the front of the shell, each a little above the last.
        public void Patch(float lift,Vector2 mid,System.Func<float,Vector2> edge,Color tint,int nu=28,int nv=3)=>Skin(nu,nv,tint,(u,w)=>Front(mid+edge(u)*w,lift));
        public void Strip(float lift,float from,float to,Curve low,Curve top,Color tint,int nu=28,int nv=3)=>Skin(nu,nv,tint,(u,w)=>{
            float x=Mathf.Lerp(from,to,u);return Front(new Vector2(x,Mathf.Lerp(top(x),low(x),w)),lift);
        });
        public Mesh Build(string name){
            var mesh=new Mesh{name=name};
            mesh.SetVertices(v);mesh.SetNormals(n);mesh.SetColors(c);mesh.SetUVs(0,glow);mesh.SetTriangles(tri,0);mesh.RecalculateBounds();mesh.UploadMeshData(true);
            return mesh;
        }
    }
    const float ShellSize=.42f;
    static Vector3 Front(Vector2 p,float lift)=>new Vector3(p.x,p.y,-Mathf.Sqrt(Mathf.Max(.004f,ShellSize*ShellSize-p.x*p.x-p.y*p.y)))*(1+lift);
    static Vector3 Bend(Vector3 a,Vector3 b,Vector3 c,Vector3 d,float t){float s=1-t;return a*(s*s*s)+b*(3*s*s*t)+c*(3*s*t*t)+d*(t*t*t);}
    static float FuseLeft(int mood)=>mood==0?.34f:mood==1?.25f:.13f;
    static Vector3 Fuse(int mood,float t)=>new(.07f*Mathf.Sin(t*3.4f),.52f+FuseLeft(mood)*t,-.02f*t);

    static Mesh JokerMesh(int mood){
        const float R=ShellSize;
        Color purple=new(.48f,.17f,.82f),green=new(.18f,.75f,.32f),ink=new(.07f,.04f,.09f),cream=new(1,.95f,.88f),ruby=new(1,.22f,.35f);
        // The light inside. Against a red shell only a yellow-white flame stands out.
        var fire=mood==0?new Color(.25f,1,.62f):mood==1?new Color(1,.76f,.12f):new Color(1,.93f,.5f);
        var rim=mood==2?ink:Brass;
        var g=new BombClay{polish=.95f,shell=1};
        g.Ball(Vector3.zero,Vector3.one*R,new Color(.11f,.085f,.18f),40,26);
        g.shell=0;
        // Two eyes, cut lower by the brow as the temper rises, each in a rim.
        float rx=mood==2?.1f:.088f,ry=mood==0?.12f:.125f,cut=mood==0?1:mood==1?.045f:.06f,slope=mood==0?0:.75f,low=mood==0?-.055f:-.2f;
        foreach(int s in new[]{-1,1}){
            System.Func<float,Vector2> Eye(float more)=>u=>{
                var p=new Vector2(Mathf.Cos(u*Mathf.PI*2)*(rx+more),Mathf.Sin(u*Mathf.PI*2)*(ry+more));
                p.y=Mathf.Clamp(p.y,low-more,Mathf.Max(low-more,cut+more+s*p.x*slope));return p;
            };
            g.polish=.9f;g.light=0;g.Patch(.004f,new Vector2(s*.155f,.06f),Eye(.022f),rim,36);
            g.polish=0;g.light=1;g.Patch(.012f,new Vector2(s*.155f,.06f),Eye(0),fire,36);
            g.light=0;float k=mood==2?.028f:.04f;
            g.Patch(.02f,new Vector2(s*.14f,mood==0?.075f:.03f),u=>new Vector2(Mathf.Cos(u*Mathf.PI*2)*k,Mathf.Sin(u*Mathf.PI*2)*k*(mood==2?1:1.35f)),ink,16,1);
            g.polish=.5f;g.Skin(4,1,s<0?purple:green,(u,w)=>Front(new Vector2(s*.315f,-.06f)+new Vector2(Mathf.Cos(u*Mathf.PI*2)*.034f,Mathf.Sin(u*Mathf.PI*2)*.07f)*w,.012f));
        }
        // A stitched grin that opens wider each time.
        float wide=.27f,open=mood==0?.1f:mood==1?.14f:.2f,lift=mood==2?-.085f:-.11f;
        Curve top=x=>lift+.13f*(x/wide)*(x/wide),low2=x=>top(x)-open*Mathf.Pow(Mathf.Max(0,1-(x/wide)*(x/wide)),.55f);
        Curve In(Curve f)=>x=>f(Mathf.Clamp(x,-wide,wide));
        g.polish=.9f;g.Strip(.004f,-wide-.02f,wide+.02f,x=>In(low2)(x)-.022f,x=>In(top)(x)+.022f,rim,36);
        g.polish=0;g.light=1;g.Strip(.012f,-wide,wide,low2,top,fire,36);
        g.light=0;
        for(int i=-4;i<=4;i++){float x=i*.056f;g.Strip(.02f,x-.007f,x+.007f,low2,top,ink,1,3);}
        g.Strip(.021f,-wide+.01f,wide-.01f,x=>(top(x)+low2(x))/2-.006f+.012f*Mathf.Sin(x*110),x=>(top(x)+low2(x))/2+.006f+.012f*Mathf.Sin(x*110),ink,72,1);
        // It starts to crack.
        if(mood>0){
            g.light=1;
            float[][] cracks={new[]{.3f,.2f,.33f,.1f,.27f,.06f},new[]{-.33f,.12f,-.28f,.04f,-.34f,-.02f},new[]{.25f,-.22f,.33f,-.2f,.35f,-.12f},new[]{-.18f,-.33f,-.27f,-.27f,-.3f,-.2f}};
            foreach(var k in cracks)for(int i=0;i<mood;i++){
                Vector2 a=new(k[i*2],k[i*2+1]),b=new(k[i*2+2],k[i*2+3]);
                g.Tube(t=>Front(Vector2.Lerp(a,b,t),.005f),_=>mood==2?.012f:.009f,fire,Vector3.up,4,6);
            }
            g.light=0;
        }
        // The hat: two halves, a jewelled hem and a floppy horn each side that lifts with its temper.
        Vector3 Cap(float r,float share,float turn){float p=share*Mathf.PI,a=turn*Mathf.PI*2;return new Vector3(Mathf.Sin(p)*Mathf.Cos(a),Mathf.Cos(p),Mathf.Sin(p)*Mathf.Sin(a))*r;}
        float perk=mood*.07f;
        foreach(int s in new[]{-1,1}){
            var cloth=s<0?purple:green;
            g.polish=.35f;g.Skin(20,10,cloth,(u,w)=>Cap(R+.012f,w*.27f,(s>0?-.25f:.25f)+u*.5f));
            Vector3 a=new(s*.13f,.33f,.02f),b=new(s*.3f,.78f+perk,.03f),c=new(s*.72f,.8f+perk,.03f),d=new(s*.68f,.3f+perk*1.6f,0);
            g.Tube(t=>Bend(a,b,c,d,t),t=>Mathf.Lerp(.17f,.05f,Mathf.Pow(Mathf.Clamp01(t),.8f))*(1+.05f*Mathf.Sin(t*Mathf.PI*8)),cloth,Vector3.forward,36,16);
            g.polish=.9f;g.Tube(t=>Bend(a,b,c,d,.965f+.03f*t),_=>.06f,Brass,Vector3.forward,2,14);
            var bell=Bend(a,b,c,d,1)+(d-c).normalized*.064f;
            g.Ball(bell,Vector3.one*.075f,Brass,18,12);
            g.Tube(t=>bell+new Vector3(Mathf.Cos(t*Mathf.PI*2),-.1f,Mathf.Sin(t*Mathf.PI*2))*.075f,_=>.01f,Brass,Vector3.up,18,5);
            g.polish=.2f;g.Ball(bell+new Vector3(0,-.5f,-.78f)*.075f,new Vector3(.22f,.22f,.15f)*.075f,ink,8,6);
        }
        g.polish=.9f;g.Tube(t=>Cap(R+.016f,.27f,t),_=>.026f,Brass,Vector3.up,40,8);
        for(int i=0;i<16;i++)g.Ball(Cap(R+.016f,.27f,(i+.5f)/16)*1.02f,Vector3.one*.033f,i%2==0?ruby:cream,10,7);
        // A brass neck and what is left of the fuse.
        float[] neck={.13f,.38f,.14f,.44f,.11f,.47f,.11f,.52f,.05f,.53f};
        for(int k=0;k<4;k++){int q=k*2;g.Skin(24,1,Brass,(u,w)=>{float r=Mathf.Lerp(neck[q+2],neck[q],w);return new Vector3(Mathf.Cos(u*Mathf.PI*2)*r,Mathf.LerpUnclamped(neck[q+3],neck[q+1],w),Mathf.Sin(u*Mathf.PI*2)*r);});}
        g.polish=.1f;g.Tube(t=>Fuse(mood,t),t=>.024f*(1+.16f*Mathf.Sin(t*60)),new Color(.91f,.83f,.63f),Vector3.forward,26,8);
        return g.Build("Joker "+mood);
    }
    static Mesh SparkMesh(){
        var g=new BombClay{light=1};
        g.Ball(Vector3.zero,Vector3.one*.28f,new Color(1,.97f,.8f),14,10);
        for(int i=0;i<9;i++){
            var d=Quaternion.Euler(0,0,i*40)*Vector3.up;float l=i%2==0?1:.62f;
            g.Tube(t=>d*(.15f+l*t),t=>.12f*(1-Mathf.Clamp01(t))+.004f,i%2==0?new Color(1,.7f,.12f):new Color(1,.88f,.44f),Vector3.forward,3,6);
        }
        return g.Build("Spark");
    }
    // A flat glow of one metre that melts away with no edge to see.
    Mesh Haze{get{
        if(jokerHaze)return jokerHaze;
        const int n=40,rings=7;var v=new List<Vector3>();var up=new List<Vector3>();var uv=new List<Vector2>();var tri=new List<int>();
        for(int j=0;j<=rings;j++)for(int i=0;i<=n;i++){
            float a=i*Mathf.PI*2/n,r=j/(float)rings;
            v.Add(new Vector3(Mathf.Cos(a)*r,0,Mathf.Sin(a)*r));up.Add(Vector3.up);uv.Add(new Vector2(0,Mathf.Pow(1-r*r,3)));
            if(j<rings&&i<n){int p=j*(n+1)+i,q=p+n+1;tri.AddRange(new[]{p,p+1,q,q,p+1,q+1});}
        }
        jokerHaze=new Mesh{name="Haze"};jokerHaze.SetVertices(v);jokerHaze.SetNormals(up);jokerHaze.SetUVs(0,uv);jokerHaze.SetTriangles(tri,0);
        return jokerHaze;
    }}
    JokerHead BuildJoker(Transform under=null){
        var j=new JokerHead{root=BombGroup("Joker",under?under:bombRoot)};
        for(int mood=0;mood<3;mood++){
            if(!jokerMesh[mood])jokerMesh[mood]=JokerMesh(mood);
            if(!jokerPaint[mood]){
                jokerPaint[mood]=new Material(Resources.Load<Shader>("BombJoker"));jokerPaint[mood].SetFloat("_Heat",mood==2?1:0);
                jokerPaint[mood].SetColor("_Rim",mood==0?new Color(.12f,.62f,.42f):mood==1?new Color(.85f,.5f,.08f):Color.black);
            }
            j.faces[mood]=BombPart(j.root,"Face "+BombLook.Moods[mood],jokerMesh[mood],jokerPaint[mood]);
            j.faces[mood].gameObject.SetActive(mood==0);
        }
        if(!jokerSpark)jokerSpark=SparkMesh();
        j.spark=BombPart(j.root,"Spark",jokerSpark,jokerPaint[0]);
        if(under)return j;
        // About to blow, it glows: a red haze behind it and red light on the floor.
        j.halo=BombGlow("Haze",Haze,Vector3.zero,Color.clear);j.halo.transform.SetParent(j.root,false);
        j.halo.transform.localRotation=Quaternion.Euler(-90,0,0);j.halo.transform.localPosition=new Vector3(0,.05f,.3f);
        j.pool=BombGlow("Red light",Haze,Vector3.zero,Color.clear);j.pool.transform.SetParent(j.root,false);
        return j;
    }
    void PoseSpark(JokerHead j,int mood,float t){
        j.spark.localPosition=Fuse(mood,1.05f);
        j.spark.localScale=Vector3.one*(.17f+.05f*mood)*(reduce?1:.75f+.5f*Mathf.PerlinNoise(t*14,mood));
        j.spark.localRotation=Quaternion.Euler(0,0,reduce?0:t*140);
    }
    void PoseJoker(JokerHead j,Vector3 at,int mood,float t,float floor,bool mine){
        for(int i=0;i<3;i++)j.faces[i].gameObject.SetActive(i==mood);
        // Always face the camera, so the mood reads from anywhere in the ring.
        var away=at-bombCam.transform.localPosition;away.y=0;
        var face=away.sqrMagnitude>.01f?Quaternion.LookRotation(away):Quaternion.identity;
        // It sways while it has time. About to blow it holds still and throbs.
        float beat=mood==2?Beat(t):0,sway=reduce||mood==2?0:mood==0?3*Mathf.Sin(t*3):6*Mathf.Sin(t*7);
        float size=(mood==0?.95f:mood==1?1.02f:1.08f)+(reduce?0:.17f*beat);
        j.root.localPosition=at;
        j.root.localRotation=face*Quaternion.Euler(0,0,sway);
        j.root.localScale=Vector3.one*size;
        PoseSpark(j,mood,t);
        bool hot=mood==2;
        j.halo.gameObject.SetActive(hot);j.pool.gameObject.SetActive(hot);
        if(!hot)return;
        jokerPaint[2].SetFloat(JokerBeat,beat);
        // Lights out dims the glow with everything else, so it never shows from further away.
        float seen=1;
        if(bombNight>0&&bomb.Me.alive){
            float far=(at-runners[bomb.me].Position).sqrMagnitude/(Sight*Sight);
            seen=1-bombNight*Mathf.SmoothStep(0,1,(far-.45f)/.55f);
        }
        // Your own hangs in front of your view, so its haze stays thin enough to see through.
        BombTint(j.halo,new Color(1,.16f,.07f,(.35f+.5f*beat)*seen*(mine?.4f:1)));
        j.halo.transform.localScale=Vector3.one*(1.15f+.3f*beat);
        BombTint(j.pool,new Color(1,.1f,.06f,(.3f+.4f*beat)*seen*(mine?.75f:1)));
        j.pool.transform.localPosition=Vector3.up*((floor+.045f-at.y)/size);
        j.pool.transform.localScale=Vector3.one*((1.9f+.5f*beat)/size);
    }
}
#endif
