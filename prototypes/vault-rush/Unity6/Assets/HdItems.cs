using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

// The HD treasure, gear and Guardians, saved from the running web game by Tools/hd/items.js.
// Positions, turns and joints are all in web axes. HdMap.Flip() makes the Unity matrix at the end.
public sealed class HdItems : IDisposable
{
    public struct Part { public int node,shape,look; public bool cast; }
    public struct Halo { public int node; public Color tint; public float size; }
    sealed class Shape { public Mesh mesh; public Vector3 center; public float radius; }
    public sealed class Model {
        public string[] name; public int[] parent; public Vector3[] at,turn,size; public bool[] yxz,hidden; public string[] axis; public float[] sign;
        public Part[] parts; public Halo[] halos; public readonly Dictionary<string,int> node=new(); public readonly List<int> hinges=new();
    }
    // One placed copy. Change its joints, then Draw() it.
    public sealed class Figure {
        public readonly Model model; public readonly Vector3[] at,turn,size; public readonly bool[] show; public readonly float[] glow; public readonly Material[] own;
        readonly Matrix4x4[] world; public Matrix4x4 root=Matrix4x4.identity;
        public Figure(Model m){model=m;at=(Vector3[])m.at.Clone();turn=(Vector3[])m.turn.Clone();size=(Vector3[])m.size.Clone();show=new bool[m.at.Length];for(int i=0;i<show.Length;i++)show[i]=!m.hidden[i];
            glow=new float[m.halos.Length];for(int i=0;i<glow.Length;i++)glow[i]=m.halos[i].tint.a;own=new Material[m.parts.Length];world=new Matrix4x4[m.at.Length];}
        public int this[string name]=>model.node[name];
        public bool Shown(int i){for(;i>=0;i=model.parent[i])if(!show[i])return false;return true;}
        public Matrix4x4 World(int i)=>world[i];
        public void Settle(){for(int i=0;i<world.Length;i++){var local=Join(at[i],turn[i],size[i],model.yxz[i]);world[i]=model.parent[i]<0?root*local:world[model.parent[i]]*local;}}
    }
    public static Matrix4x4 Join(Vector3 p,Vector3 r,Vector3 s,bool yxz=false){
        float a=Cos(r.x),b=Sin(r.x),c=Cos(r.y),d=Sin(r.y),e=Cos(r.z),f=Sin(r.z);var m=Matrix4x4.identity;
        if(yxz){m.m00=(c*e+d*f*b)*s.x;m.m01=(d*e*b-c*f)*s.y;m.m02=a*d*s.z;m.m10=a*f*s.x;m.m11=a*e*s.y;m.m12=-b*s.z;m.m20=(c*f*b-d*e)*s.x;m.m21=(d*f+c*e*b)*s.y;m.m22=a*c*s.z;}
        else{m.m00=c*e*s.x;m.m01=-c*f*s.y;m.m02=d*s.z;m.m10=(a*f+b*e*d)*s.x;m.m11=(a*e-b*f*d)*s.y;m.m12=-b*c*s.z;m.m20=(b*f-a*e*d)*s.x;m.m21=(b*e+a*f*d)*s.y;m.m22=a*c*s.z;}
        m.m03=p.x;m.m13=p.y;m.m23=p.z;return m;
    }
    readonly HdMap map; readonly Dictionary<string,Model> models=new(); readonly List<Shape> shapes=new(); readonly List<Material> looks=new(); readonly List<UnityEngine.Object> owned=new();
    readonly Material[] cuts=new Material[4]; readonly int[] cutShape=new int[4];
    Camera eye; readonly Plane[] cone=new Plane[6]; readonly Vector4[] sides=new Vector4[6];
    public readonly Dictionary<string,Vector2[]> places=new();
    public int Calls {get;private set;} public int Triangles {get;private set;}

    public HdItems(HdMap map)
    {
        this.map=map;
        var head=Load("items");
        foreach(var pair in (JObject)head["places"]){var list=(JArray)pair.Value;var spots=places[pair.Key]=new Vector2[list.Count];for(int i=0;i<spots.Length;i++)spots[i]=new((float)list[i][0],(float)list[i][1]);}
        int k=0;
        foreach(var c in head["cuts"]){
            var m=cuts[k]=map.Make("HdGem");var list=(JArray)c["sides"];var planes=new Vector4[48];
            for(int i=0;i<list.Count/4;i++)planes[i]=new((float)list[i*4],(float)list[i*4+1],(float)list[i*4+2],(float)list[i*4+3]);
            m.SetVectorArray("_Sides",planes);m.SetFloat("_Count",list.Count/4);m.SetVector("_Tint",Tone(c["tint"],1));cutShape[k++]=(int)c["shape"];
        }
        spark=map.Make("HdSpark");glowMesh.MarkDynamic();glowMesh.name="hd-sparks";owned.Add(glowMesh);
    }
    // Reads one saved file of models. Suits stay on disk until somebody summons one.
    public JObject Load(string file)
    {
        var data=HdCodec.Unzip(HdMap.File(file));int size=BitConverter.ToInt32(data,0);var head=JObject.Parse(System.Text.Encoding.UTF8.GetString(data,4,size));int body=4+size,shape0=shapes.Count,look0=looks.Count;
        foreach(var s in head["shapes"])shapes.Add(Read(data,body+(int)s["at"],(int)s["n"],(int)s["t"]));
        foreach(var l in head["looks"])looks.Add(Finish(l));
        foreach(var pair in (JObject)head["items"]){var m=models[pair.Key]=Plan(pair.Value);for(int i=0;i<m.parts.Length;i++){m.parts[i].shape+=shape0;m.parts[i].look+=look0;}}
        return head;
    }
    static Vector4 Tone(JToken t,float a)=>new((float)t[0],(float)t[1],(float)t[2],a);
    static Vector3 Three(JToken t)=>new((float)t[0],(float)t[1],(float)t[2]);

    Shape Read(byte[] d,int at,int n,int t)
    {
        var P=new Vector3[n];var N=new Vector3[n];var C=new Color[n];var U=new Vector2[n];var I=new int[t];
        for(int i=0;i<n;i++,at+=12)P[i]=new(BitConverter.ToSingle(d,at),BitConverter.ToSingle(d,at+4),-BitConverter.ToSingle(d,at+8));
        for(int i=0;i<n;i++,at+=4)N[i]=new((sbyte)d[at]/127f,(sbyte)d[at+1]/127f,-(sbyte)d[at+2]/127f);
        for(int i=0;i<n;i++,at+=4)C[i]=new(d[at]/255f,d[at+1]/255f,d[at+2]/255f,1);
        for(int i=0;i<n;i++,at+=4)U[i]=new(d[at]/255f,d[at+1]/255f);
        for(int i=0;i<t;i+=3,at+=12){I[i]=BitConverter.ToInt32(d,at);I[i+2]=BitConverter.ToInt32(d,at+4);I[i+1]=BitConverter.ToInt32(d,at+8);}
        var mesh=new Mesh{name="hd-item",indexFormat=n>65535?IndexFormat.UInt32:IndexFormat.UInt16};mesh.SetVertices(P);mesh.SetNormals(N);mesh.SetColors(C);mesh.SetUVs(0,U);mesh.SetTriangles(I,0);mesh.RecalculateBounds();owned.Add(mesh);
        var box=mesh.bounds;return new Shape{mesh=mesh,center=box.center,radius=box.extents.magnitude};
    }
    Material Finish(JToken l)
    {
        string type=(string)l["type"];float alpha=(float)l["alpha"];Material m;
        if(type=="beam"){m=map.Make("HdBeam");m.SetVector("_Tint",Tone(l["tint"],1));m.SetFloat("_Power",alpha);return m;}
        if(type=="portal"){m=map.Make("HdPortal");m.SetVector("_Tint",Tone(l["tint"],1));return m;}
        if(type is "goldeneye" or "goldcore" or "darkeye" or "core"){
            m=map.Make("HdEye");m.SetFloat("_Kind",type=="goldeneye"?0:type=="goldcore"?1:type=="darkeye"?2:3);
            if(l["src"] is JArray src){var xy=((string)src[0]).Substring(5).TrimEnd(')').Split(',');var c=System.Globalization.CultureInfo.InvariantCulture;m.SetVector("_Home",new(float.Parse(xy[0],c),float.Parse(xy[1],c),float.Parse((string)src[1],c),0));}
            if(type=="core"){
                string[] name={"_Deep","_Mid","_Hot"};var cols=(JArray)l["cols"];
                for(int i=0;i<3;i++){var v=((string)cols[i]).Substring(5).TrimEnd(')').Split(',');var c=System.Globalization.CultureInfo.InvariantCulture;m.SetVector(name[i],new(float.Parse(v[0],c),float.Parse(v[1],c),float.Parse(v[2],c),1));}
                m.SetFloat("_Faces",float.Parse((string)l["faces"],System.Globalization.CultureInfo.InvariantCulture));
            }
            return m;
        }
        if(type=="lit"&&alpha<.999f){m=map.Make((bool)l["add"]?"HdRay":"HdSheet");m.SetVector("_Tint",Tone(l["tint"],1));m.SetFloat("_Power",alpha);return m;}
        int kind=type switch{"armor"=>1,"wood"=>4,"cloth"=>2,"skin"=>3,"stone"=>4,"cap"=>9,"goldplate"=>5,"darkplate"=>6,"lit"=>7,_=>0};
        m=map.Make("HdItem");m.SetTexture("_Lines",map.Picture(kind==6?"chipped":"engraved"));m.SetTexture("_Worn",map.Picture("stone"));
        // Emit.w lets the bright enamel on treasure and gear shine by itself.
        m.SetVector("_Tint",Tone(l["tint"],1));m.SetVector("_Emit",Tone(l["emit"],(bool)l["vc"]?1:0));m.SetFloat("_Kind",kind);m.SetFloat("_Metal",(float)l["metal"]);m.SetFloat("_Rough",(float)l["rough"]);
        m.SetFloat("_Scale",kind==5?1.15f:kind==6?.5f:(float)l["scale"]);m.SetFloat("_Cull",(bool)l["two"]?0:2);if(kind==9)m.SetFloat("_Sunlit",1);return m;
    }
    Model Plan(JToken j)
    {
        var nodes=(JArray)j["nodes"];int n=nodes.Count;var m=new Model{name=new string[n],parent=new int[n],at=new Vector3[n],turn=new Vector3[n],size=new Vector3[n],yxz=new bool[n],hidden=new bool[n],axis=new string[n],sign=new float[n]};
        for(int i=0;i<n;i++){
            var o=nodes[i];m.name[i]=(string)o["name"];m.parent[i]=(int)o["parent"];m.at[i]=Three(o["p"]);m.turn[i]=Three(o["r"]);m.size[i]=Three(o["s"]);m.yxz[i]=(string)o["order"]=="YXZ";m.hidden[i]=o["hide"]!=null;
            if(o["ud"]!=null){m.axis[i]=(string)o["ud"]["axis"];m.sign[i]=(float)o["ud"]["sign"];m.hinges.Add(i);}
            if(m.name[i]!=""&&!m.node.ContainsKey(m.name[i]))m.node[m.name[i]]=i;
        }
        var parts=(JArray)j["parts"];m.parts=new Part[parts.Count];for(int i=0;i<parts.Count;i++)m.parts[i]=new Part{node=(int)parts[i]["node"],shape=(int)parts[i]["shape"],look=(int)parts[i]["look"],cast=(int)parts[i]["cast"]==1};
        var halos=(JArray)j["halos"];m.halos=new Halo[halos.Count];for(int i=0;i<halos.Count;i++)m.halos[i]=new Halo{node=(int)halos[i]["node"],tint=(Color)Tone(halos[i]["tint"],(float)halos[i]["alpha"]),size=1};
        return m;
    }
    // Shapes from another saved file, such as the hands. Returns the number of the first one.
    public int Add(byte[] data,int body,JToken list){int first=shapes.Count;foreach(var s in list)shapes.Add(Read(data,body+(int)s["at"],(int)s["n"],(int)s["t"]));return first;}
    // The same shape seen in a mirror, for the left hand. A flipped matrix would turn it inside out.
    readonly Dictionary<int,int> twins=new();
    public int Twin(int id){
        if(twins.TryGetValue(id,out int at))return at;
        var from=shapes[id].mesh;var P=from.vertices;var N=from.normals;var I=from.triangles;
        for(int i=0;i<P.Length;i++){P[i].x=-P[i].x;N[i].x=-N[i].x;}for(int i=0;i<I.Length;i+=3)(I[i+1],I[i+2])=(I[i+2],I[i+1]);
        var mesh=new Mesh{name="hd-item",indexFormat=from.indexFormat};mesh.SetVertices(P);mesh.SetNormals(N);mesh.SetColors(from.colors);mesh.SetUVs(0,from.uv);mesh.SetTriangles(I,0);mesh.RecalculateBounds();owned.Add(mesh);
        var box=mesh.bounds;shapes.Add(new Shape{mesh=mesh,center=box.center,radius=box.extents.magnitude});return twins[id]=shapes.Count-1;
    }
    public Material Plain(){var m=map.Make("HdItem");m.SetTexture("_Lines",map.Picture("engraved"));m.SetTexture("_Worn",map.Picture("sleeves"));m.SetFloat("_Sunlit",1);return m;}
    // The bare corners of a one-piece model, back in web axes.
    public HdPaint.Stamp Stamped(string name){
        var m=shapes[models[name].parts[0].shape].mesh;var P=m.vertices;var N=m.normals;for(int i=0;i<P.Length;i++){P[i].z=-P[i].z;N[i].z=-N[i].z;}return new(){at=P,normal=N,ids=m.triangles};
    }
    public bool Has(string name)=>models.ContainsKey(name);
    public IEnumerable<string> Names=>models.Keys; // for the lobby warm-up (HdRoom.cs WarmRoom)
    public Figure Take(string name)=>new(models[name]);
    // Gives this copy its own material for the parts hanging from one node.
    public Material[] Own(Figure f,string node=null){
        var list=new List<Material>();var twin=new Dictionary<int,Material>();
        for(int i=0;i<f.model.parts.Length;i++){
            var p=f.model.parts[i];if(node!=null&&f.model.name[p.node]!=node)continue;
            if(!twin.TryGetValue(p.look,out var m)){m=twin[p.look]=new Material(looks[p.look]);owned.Add(m);list.Add(m);}
            f.own[i]=m;
        }
        return list.ToArray();
    }
    public string LookOf(Figure f,int part)=>looks[f.model.parts[part].look].shader.name;

    // ---- drawing ----
    public void Begin(Camera camera)
    {
        eye=camera;Calls=Triangles=0;glows=0;GeometryUtility.CalculateFrustumPlanes(camera,cone);
        for(int i=0;i<6;i++){var n=cone[i].normal;sides[i]=new(n.x,n.y,n.z,cone[i].distance);}
    }
    bool Seen(Vector3 c,float r){for(int i=0;i<6;i++){var p=sides[i];if(p.x*c.x+p.y*c.y+p.z*c.z+p.w<-r)return false;}return true;}
    static float Widest(Matrix4x4 m)=>Sqrt(Max(m.m00*m.m00+m.m10*m.m10+m.m20*m.m20,Max(m.m01*m.m01+m.m11*m.m11+m.m21*m.m21,m.m02*m.m02+m.m12*m.m12+m.m22*m.m22)));
    public void Put(int shape,Material look,Matrix4x4 web,bool cast)
    {
        var s=shapes[shape];var at=HdMap.Flip(web);var center=at.MultiplyPoint3x4(s.center);float r=s.radius*Widest(at);
        // A shadow can fall into view from something just outside it.
        if(r<1e-5f||!Seen(center,cast?r+4:r))return;
        Graphics.RenderMesh(new RenderParams(look){camera=eye,receiveShadows=true,shadowCastingMode=cast?ShadowCastingMode.On:ShadowCastingMode.Off,worldBounds=new Bounds(center,Vector3.one*r*2)},s.mesh,0,at);
        Calls++;Triangles+=(int)s.mesh.GetIndexCount(0)/3;
    }
    public void Draw(Figure f,bool cast=true)
    {
        f.Settle();
        for(int i=0;i<f.model.parts.Length;i++){var p=f.model.parts[i];if(f.Shown(p.node))Put(p.shape,f.own[i]?f.own[i]:looks[p.look],f.World(p.node),cast&&p.cast);}
        for(int i=0;i<f.glow.Length;i++){var h=f.model.halos[i];if(f.glow[i]<=.003f||!f.Shown(h.node))continue;var m=f.World(h.node);Glow(new(m.m03,m.m13,m.m23),Widest(m),h.tint,f.glow[i]);}
    }
    // Draws one joint and all that hangs from it somewhere else, such as a fist in flight.
    public void Branch(Figure f,int node,Matrix4x4 at)
    {
        var move=at*f.World(node).inverse;
        for(int i=0;i<f.model.parts.Length;i++){var p=f.model.parts[i];int n=p.node;while(n>=0&&n!=node)n=f.model.parent[n];if(n==node)Put(p.shape,f.own[i]?f.own[i]:looks[p.look],move*f.World(p.node),p.cast);}
    }
    // Cut stones: aqua, gold, ruby and amethyst.
    static readonly float[] Weight={.92f,1.12f,1.35f,1.53f};
    public static int Tier(int value)=>value>=75?3:value>=50?2:value>=25?1:0;
    // The Classic map keeps the web's simpler cut, in four colours (Tools/gem.cjs).
    public bool Classic; Mesh brilliant; readonly Material[] glass=new Material[4];
    void Brilliant(Vector3 web,int tier,float k,Matrix4x4 stood)
    {
        if(!brilliant){
            var raw=Resources.Load<TextAsset>("gem").bytes;int n=raw.Length/28;var at=new Vector3[n];var cut=new Vector4[n];var ids=new int[n];
            float F(int i,int j)=>System.BitConverter.ToSingle(raw,(i*7+j)*4);
            for(int i=0;i<n;i++){at[i]=new(F(i,0),F(i,1),-F(i,2));cut[i]=new(F(i,3),F(i,4),F(i,5),F(i,6));ids[i]=i;}
            brilliant=new Mesh{name="Brilliant",vertices=at};brilliant.SetUVs(0,cut);brilliant.triangles=ids;brilliant.RecalculateBounds();
            int[] hues={0x35f0d8,0xffc23d,0xff4b92,0xbd6aff};
            for(int i=0;i<4;i++){glass[i]=new Material(Resources.Load<Shader>("ClassicGem"));glass[i].SetVector("_Tint",HdMap.Linear(hues[i]));}
        }
        var at4=HdMap.Flip(stood);var center=at4.MultiplyPoint3x4(Vector3.zero);if(!Seen(center,k*.5f+4))return;
        Graphics.RenderMesh(new RenderParams(glass[tier]){camera=eye,receiveShadows=false,shadowCastingMode=ShadowCastingMode.On,worldBounds=new Bounds(center,Vector3.one*k)},brilliant,0,at4);Calls++;
    }
    public void Gem(Vector3 web,int tier,float turn,float time,float scale=1,float glow=1)
    {
        float k=Weight[tier]*scale;if(k<=.01f)return;
        var stood=Join(web,new(.12f,turn,.08f),new(.25f*k,.34f*k,.25f*k));
        if(Classic)Brilliant(web,tier,k,stood);else Put(cutShape[tier],cuts[tier],stood,true);
        Glow(web,.95f,(Color)cuts[tier].GetVector("_Tint"),.5f*Min(1,glow));
        float a=turn+.41f,h=Pow(Max(0,Cos(time*3.8f+web.x*2.3f+web.z)),5);
        Glow(web+new Vector3(.26f*k*Sin(a),.085f*k,.26f*k*Cos(a)),.3f,Color.white,.64f*h);
    }

    // Every soft light shares one mesh.
    const int MaxGlows=512; readonly Mesh glowMesh=new(); Material spark; int glows; bool wired;
    readonly Vector3[] gAt=new Vector3[MaxGlows*4]; readonly Vector2[] gSize=new Vector2[MaxGlows*4]; readonly Color[] gTint=new Color[MaxGlows*4];
    public void Glow(Vector3 web,float size,Color tint,float strength)=>Glow(web,size,size,tint,strength);
    public void Glow(Vector3 web,float size,float high,Color tint,float strength)
    {
        if(glows>=MaxGlows||strength<=.003f||size<=0)return;
        var at=new Vector3(web.x,web.y,-web.z);if(!Seen(at,size))return;
        tint.a=strength;for(int k=glows*4;k<glows*4+4;k++){gAt[k]=at;gSize[k]=new(size,high);gTint[k]=tint;}glows++;
    }
    public void End()
    {
        if(!wired){
            wired=true;var card=new Vector2[MaxGlows*4];var ids=new int[MaxGlows*6];
            for(int i=0;i<MaxGlows;i++){int b=i*4,q=i*6;card[b]=new(-.5f,-.5f);card[b+1]=new(.5f,-.5f);card[b+2]=new(.5f,.5f);card[b+3]=new(-.5f,.5f);ids[q]=b;ids[q+1]=b+1;ids[q+2]=b+2;ids[q+3]=b;ids[q+4]=b+2;ids[q+5]=b+3;}
            glowMesh.SetVertices(gAt);glowMesh.SetUVs(1,card);glowMesh.SetTriangles(ids,0);
        }
        // Unused cards have no size, so they never reach the screen.
        for(int k=glows*4;k<last*4;k++)gSize[k]=default;
        if(glows==0&&last==0)return;
        last=glows;glowMesh.SetVertices(gAt);glowMesh.SetUVs(0,gSize);glowMesh.SetColors(gTint);glowMesh.bounds=new Bounds(Vector3.zero,Vector3.one*400);
        Graphics.RenderMesh(new RenderParams(spark){camera=eye,shadowCastingMode=ShadowCastingMode.Off,worldBounds=glowMesh.bounds},glowMesh,0,Matrix4x4.identity);Calls++;
    }
    int last;
    public void Dispose(){if(brilliant)UnityEngine.Object.Destroy(brilliant);foreach(var g in glass)if(g)UnityEngine.Object.Destroy(g);foreach(var o in owned)if(o)UnityEngine.Object.Destroy(o);owned.Clear();}
}
