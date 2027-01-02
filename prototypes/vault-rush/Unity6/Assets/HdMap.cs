using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using Newtonsoft.Json.Linq;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

// The web game's HD map: the same files, drawn with the same maths. Looks only, collisions stay in Obstacles.json.
// Files and matrices are in the web map's axes. Flip() turns a web matrix into a Unity one.
public sealed class HdMap : IDisposable
{
    static readonly string[] Gardens={"verdant","astral","glacier","inferno"};
    static readonly float[] Errors={.022f,.045f,.085f}; // metres a distant shape may be off
    static readonly float[] Rings={11,19};
    const float Unit=1f/512, Stretch=32767*Unit;

    [StructLayout(LayoutKind.Sequential)] struct Leaf { public Vector4 at,nose; public uint hue,sunny; }
    sealed class Piece { public Bounds box; public int[] levels; public int level; }
    sealed class Body {
        public Mesh mesh; public Material open,whole; public List<Piece> pieces=new();
        public int garden=-1; public string layer; public Matrix4x4 rest=Matrix4x4.identity;
    }
    sealed class Field {
        public Mesh mesh; public Material look; public GraphicsBuffer buffer; public int garden,count,shown; public float near;
        public Leaf[] all; public Bounds box; public Vector3 from=new(1e6f,0,0); public int corner=-1;
    }
    sealed class Extra { public Mesh mesh; public Material look; public int garden=-1; public Matrix4x4 rest=Matrix4x4.identity; public string layer; public Bounds box; }

    readonly List<Body> bodies=new(); readonly List<Field> fields=new(); readonly List<Extra> extras=new(); readonly List<Material>[] picks={new(),new(),new(),new()};
    readonly Dictionary<string,Texture2D> pictures=new(); readonly Dictionary<string,Mesh> shapes=new(); readonly List<UnityEngine.Object> owned=new();
    readonly Matrix4x4[] turns=new Matrix4x4[4]; readonly int[] corners={-1,-1,-1,-1}; readonly Vector4[] push=new Vector4[4];
    readonly Material[] dust=new Material[4]; readonly float[] arrival=new float[4]; readonly Plane[] cone=new Plane[6]; readonly Vector4[] local=new Vector4[6];
    readonly Dictionary<string,Matrix4x4> hung=new(); readonly Color[] flareTint=new Color[16];
    Leaf[] sift=new Leaf[4096]; Mesh sparks; float mood=-1, target, kickAt=-9; public Material Sky {get;private set;}
    public Color SunColor {get;private set;} public int Triangles {get;private set;} public int Calls {get;private set;}
    public static readonly Vector3 SunWeb=new Vector3(-.55f,.50f,.67f).normalized;

    // ---- loading ----
    Shader Look(string name)=>Resources.Load<Shader>("HD/"+name)??throw new InvalidOperationException("Missing shader "+name);
    internal Material Make(string shader){var m=new Material(Look(shader)){enableInstancing=false};owned.Add(m);return m;}
    internal Texture2D Picture(string name){
#if UNITY_WEBGL && !UNITY_EDITOR
        if(Encounter.WebTiles.TryGetValue(name,out var tile))return tile;
#endif
        if(!pictures.TryGetValue(name,out var t))pictures[name]=t=Resources.Load<Texture2D>("HD/"+name)??throw new InvalidOperationException("Missing picture "+name);
        return t;
    }
    internal static byte[] File(string name){
#if UNITY_WEBGL && !UNITY_EDITOR
        if(VaultBrowser.Files.TryGetValue("HD/"+name,out var bytes))return bytes;
#endif
        return (Resources.Load<TextAsset>("HD/"+name)??throw new InvalidOperationException("Missing file "+name)).bytes;
    }
    internal static Vector4 Linear(int hex)=>(Vector4)((Color)new Color32((byte)(hex>>16),(byte)(hex>>8),(byte)hex,255)).linear;
    static int Glow(string area)=>area switch{"court"=>0xff9d45,"vault"=>0xffa548,"verdant"=>0x7dffac,"astral"=>0xff8fd6,"glacier"=>0x86dcff,_=>0xff6a26};

    // staged: the browser builds HD in steps beside the running Classic map, which keeps its own sky until the switch.
    public HdMap(bool presentationOnly=false,bool staged=false)
    {
        if(staged)return;
        // Classic keeps its scenery. Only load textures needed by the shared actors and podium.
        if(presentationOnly){
            moods=ClassicMoods;sun=ClassicSky.SunWeb;if(Encounter.Refined)classicSky=new ClassicSky();else Shader.SetGlobalTexture("_HdSky",Picture("sky"));
            SetMood(0,0);
            return;
        }
        foreach(var step in PrepareAreas()){}
    }

    // Native builds consume all steps immediately. WebGL yields between sections.
    internal IEnumerable<int> PrepareAreas(){
        moods=Moods;
        Shader.SetGlobalTexture("_HdSky",Picture("sky"));Shader.SetGlobalTexture("_HdMoss",Picture("moss"));
        Sky=Make("HdSky");
        yield return 1;
        ReadExtras();yield return 1;
        foreach(int step in Area("court",-1,false,2))yield return step;
        foreach(int step in Area("vault",-1,false,3))yield return step;
        for(int i=0;i<4;i++){
            foreach(int step in Area(Gardens[i],i,false,4+i*2))yield return step;
            foreach(int step in Area(Gardens[i]+"-mark",i,true,5+i*2))yield return step;
        }
        Water();Mist();yield return 12;
        Dust();Lights();Motes();yield return 13;
#if UNITY_WEBGL && !UNITY_EDITOR
        // Compile each distinct material pass before the first frame that draws the entire map.
        var passes=new HashSet<string>();
        int batch=0;
        foreach(var obj in owned){
            if(obj is not Material m || !passes.Add(m.shader.name+"|"+string.Join(",",m.shaderKeywords)))continue;
            m.SetPass(0);
            // The driver can submit WebGL work after SetPass returns. A CPU
            // stopwatch alone can queue the entire batch before the next paint.
            if(++batch==2){yield return 14;batch=0;}
        }
#endif
        Deal(null);Relight();SetMood(0,0);
    }
    // Everything drawn from now on is lit by this map, whichever one was showing before.
    internal void DropSky(){classicSky?.Dispose();classicSky=null;}
    internal void TakeOver(){
        Shader.SetGlobalTexture("_HdSky",Picture("sky"));Shader.SetGlobalFloat("_HdSkySmall",0);Relight();SetMood(0,0);
    }

    IEnumerable<int> Area(string name,int garden,bool mark,int step)
    {
        var pack=HdCodec.Read(File(name));
        yield return step;
        var far=HdCodec.ReadFar(File(name+"-far"));
        var slice=System.Diagnostics.Stopwatch.StartNew();
        bool four=garden>=0; string home=name.Replace("-mark","");
        var made=new Dictionary<string,Material>();
        Material Finish(string kind,bool turning){
            string key=(turning?"spun ":"")+kind;
            if(made.TryGetValue(key,out var m))return m;
            if(kind=="crystal"||kind=="globe")return made[key]=Make(kind=="globe"?"HdGlobe":"HdCrystal");
            m=made[key]=Make("HdSurface");
            foreach(var k in m.shaderKeywords)m.DisableKeyword(k);
            m.EnableKeyword(kind.ToUpperInvariant());
            string tile=kind=="turf"?"moss":kind=="bark"?"bark":kind=="stone"||kind=="cliff"?"stone":null;
            if(turning&&!mark)tile=null;
            if(tile!=null){m.SetTexture("_Map",Picture(tile));m.SetTexture("_Relief",Picture(tile+"-n"));m.SetFloat("_Mapped",1);m.SetFloat("_Bump",kind=="stone"?1:kind=="cliff"?1.6f:1.2f);}
            if(kind!="cliff"){
                m.SetTexture("_LightA",Picture(name+"-a"));m.SetTexture("_Lamps",Picture(name+"-l"));
                if(four)m.SetTexture("_LightB",Picture(name+"-b"));
                m.SetFloat("_Baked",four?2:1);
            }
            m.SetVector("_Glow",Linear(Glow(home))*(four||home=="vault"?1:1.9f));
            m.SetFloat("_Spun",turning?1:0);m.SetFloat("_Frost",home=="glacier"?1:0);m.SetFloat("_Ash",home=="inferno"?1:0);
            if(four)picks[garden].Add(m);
            return m;
        }
        // Every piece with the same finish shares one mesh. Slots count pieces in file order, as in the distance lists.
        var groups=new List<string>();var bins=new Dictionary<string,List<(HdCodec.Piece piece,List<int[]> parts,int slot)>>();int slot=0;
        foreach(var p in pack.pieces){
            var parts=Split(home,p);
            if(!bins.TryGetValue(p.name,out var list)){bins[p.name]=list=new();groups.Add(p.name);}
            list.Add((p,parts,slot));slot+=parts.Count;
        }
        bool lighter=far.Length==slot*Errors.Length;
        if(!lighter)Debug.LogWarning("HD distance shapes do not fit "+name);
        foreach(var full in groups){
            int cut=full.IndexOf('_');string layer=cut<0?null:full[..cut],kind=cut<0?full:full[(cut+1)..];
            var body=new Body{garden=garden,layer=layer};
            body.whole=Finish(kind,layer!=null);body.open=body.whole;
            if(home!="vault"&&kind is not("turf" or "cliff" or "crystal" or "globe")){
                string key=(layer!=null?"spun ":"")+kind+" cut";
                if(!made.TryGetValue(key,out body.open)){body.open=made[key]=new Material(body.whole);owned.Add(body.open);body.open.EnableKeyword("CUT");if(four)picks[garden].Add(body.open);}
            }
            Fill(body,bins[full],lighter?far:null);body.mesh.name="hd-"+name+"-"+full;
            bodies.Add(body);
            if(slice.ElapsedMilliseconds>=4){yield return step;slice.Restart();}
        }
        foreach(var p in pack.plants){
            Plant(p.Key,home,garden,p.Value);
            if(slice.ElapsedMilliseconds>=4){yield return step;slice.Restart();}
        }
        yield return step;
        if(!mark)Lamps(home,garden);
    }

    // The plaza is cut into rings, so the far side can be light while the near side is whole.
    static List<int[]> Split(string area,HdCodec.Piece p)
    {
        if(area!="court"||p.name is "turf" or "cliff"||p.ids.Length<9000)return new(){p.ids};
        var bins=new[]{new List<int>(),new List<int>(),new List<int>()};var w=p.wide;
        for(int t=0;t<p.ids.Length;t+=3){
            int a=p.ids[t]*8,b=p.ids[t+1]*8,c=p.ids[t+2]*8;
            double x=(w[a]+w[b]+w[c])/3.0,z=(w[a+2]+w[b+2]+w[c+2])/3.0,r=Math.Sqrt(x*x+z*z)/512;
            var bin=bins[r<Rings[0]?0:r<Rings[1]?1:2];
            bin.Add(p.ids[t]);bin.Add(p.ids[t+1]);bin.Add(p.ids[t+2]);
        }
        var all=new List<int[]>();foreach(var b in bins)if(b.Count>0)all.Add(b.ToArray());
        return all;
    }

    static readonly VertexAttributeDescriptor[] Layout={
        new(VertexAttribute.Position,VertexAttributeFormat.SNorm16,4),new(VertexAttribute.Normal,VertexAttributeFormat.SNorm8,4),
        new(VertexAttribute.Color,VertexAttributeFormat.UNorm8,4),new(VertexAttribute.TexCoord0,VertexAttributeFormat.SNorm16,2),new(VertexAttribute.TexCoord1,VertexAttributeFormat.SNorm16,2)};
    [StructLayout(LayoutKind.Sequential)] struct Packed { public short x,y,z,w; public sbyte nx,ny,nz,nw; public byte r,g,b,a; public short u,v,lu,lv; }

    void Fill(Body body,List<(HdCodec.Piece piece,List<int[]> parts,int slot)> list,int[][] far)
    {
        int corners=0,total=0;
        foreach(var (p,parts,slot) in list){
            corners+=p.wide.Length/8;
            for(int k=0;k<parts.Count;k++){total+=parts[k].Length;if(far!=null)for(int e=0;e<Errors.Length;e++)total+=far[(slot+k)*Errors.Length+e]?.Length??0;}
        }
        var verts=new Packed[corners];var index=new int[total];var ranges=new List<SubMeshDescriptor>();int at=0,put=0;
        foreach(var (p,parts,slot) in list){
            var w=p.wide;var n=p.narrow;int count=w.Length/8;
            for(int i=0;i<count;i++){int k=i*8;
                verts[at+i]=new Packed{x=w[k],y=w[k+1],z=(short)-w[k+2],u=w[k+3],v=w[k+4],lu=w[k+5],lv=w[k+6],
                    nx=(sbyte)(n[k]-128),ny=(sbyte)(n[k+1]-128),nz=(sbyte)Math.Min(127,128-n[k+2]),r=n[k+3],g=n[k+4],b=n[k+5],a=255};}
            int Add(int[] ids){
                int from=put;
                for(int t=0;t<ids.Length;t+=3){index[put++]=ids[t]+at;index[put++]=ids[t+2]+at;index[put++]=ids[t+1]+at;} // mirrored, so wound the other way
                ranges.Add(new SubMeshDescriptor(from,ids.Length));return ranges.Count-1;
            }
            for(int k=0;k<parts.Count;k++){
                Vector3 low=Vector3.one*1e6f,high=-low;
                foreach(int i in parts[k]){var v=new Vector3(w[i*8],w[i*8+1],-w[i*8+2]);low=Vector3.Min(low,v);high=Vector3.Max(high,v);}
                var piece=new Piece{box=new Bounds((low+high)*.5f*Unit,(high-low)*Unit),levels=new int[1+Errors.Length]};
                piece.levels[0]=Add(parts[k]);
                for(int e=0;e<Errors.Length;e++){var l=far?[(slot+k)*Errors.Length+e];piece.levels[e+1]=l==null?piece.levels[e]:Add(l);}
                body.pieces.Add(piece);
            }
            at+=count;
        }
        const MeshUpdateFlags quick=MeshUpdateFlags.DontRecalculateBounds|MeshUpdateFlags.DontValidateIndices|MeshUpdateFlags.DontNotifyMeshUsers;
        var mesh=body.mesh=new Mesh();owned.Add(mesh);
        mesh.SetVertexBufferParams(corners,Layout);mesh.SetVertexBufferData(verts,0,0,corners,0,quick);
        mesh.SetIndexBufferParams(total,IndexFormat.UInt32);mesh.SetIndexBufferData(index,0,0,total,quick);
        mesh.SetSubMeshes(ranges,quick);mesh.bounds=new Bounds(Vector3.zero,Vector3.one*2);
        mesh.UploadMeshData(true);
    }

    // ---- plants ----
    sealed class Kind { public string shape,card; public bool up,loose; public float sway,back,near,shine=1; public int[] tint; }
    static readonly Dictionary<string,Kind> Kinds=new(){
        ["leaf"]=new(){shape="cup",card="leaf",sway=.03f,back=.7f,tint=new[]{0xffffff,0xe8f5c0,0xc9e29a},shine=1.15f,loose=true},
        ["blossom"]=new(){shape="cup",card="blossom",sway=.035f,back=1,tint=new[]{0xffffff,0xfff2f6,0xffe2ec},shine=1.3f,loose=true},
        ["maple"]=new(){shape="cup",card="maple",sway=.035f,back=1,tint=new[]{0xffffff,0xffd9b0,0xff9c80},shine=1.2f,loose=true},
        ["palm"]=new(){shape="palm",card="palm",up=true,sway=.0022f,back=.6f,tint=new[]{0xe4ecd0}},
        ["fir"]=new(){shape="fir",card="fir",up=true,sway=.0008f,back=.3f,tint=new[]{0xffffff},shine=1.05f},
        ["ivy"]=new(){shape="cup",card="ivy",sway=.012f,back=.4f,tint=new[]{0xffffff,0xf4ffd8,0xd8f0d0}},
        ["fern"]=new(){shape="fern",card="fern",up=true,sway=.05f,back=.5f,tint=new[]{0xe0e4a8,0xc6d89c}},
        ["grass"]=new(){shape="tuft",up=true,sway=.1f,back=.55f,tint=new[]{0x7fae3c,0x6f9c38,0x9dbb4c,0x5d8c34},near=26},
        ["flower"]=new(){shape="daisy",up=true,sway=.08f,back=.4f,tint=new[]{0xffffff,0xd9a5ff,0xffd76a,0xffa3cf},shine=1.2f,near=30},
        ["bloom"]=new(){shape="bloom",up=true,sway=.06f,back=.4f,tint=new[]{0xff5d86,0xffffff,0xffb43d,0xff86b8,0xd13a6a},shine=1.15f},
        ["petal"]=new(){shape="petal",back=.3f,tint=new[]{0xffa9ca,0xffc7dc,0xf58fb8},near=30}
    };
    static int[] Local(string area,string kind)=>(area,kind) switch{
        ("astral","grass")=>new[]{0x9a9a4c,0x86a04a,0xb49a62},
        ("glacier","grass")=>new[]{0xc9e3ee,0xa9cbdc,0xe6f4fa},("glacier","fern")=>new[]{0xbfe0e6,0xe2f3f5},("glacier","petal")=>new[]{0xffffff},
        ("inferno","grass")=>new[]{0xc07a30,0xa85a28,0xd89a40},("inferno","fern")=>new[]{0xd89a50,0xb86a38},("inferno","flower")=>new[]{0xff7a3c,0xffc04a},("inferno","petal")=>new[]{0xd8481c,0xf0742c},
        ("verdant","petal")=>new[]{0xbfd86a,0x9fc050},_=>null};

    void Plant(string kind,string area,int garden,HdCodec.Plants p)
    {
        if(p.count==0)return;
        var spec=Kinds[kind];var tints=Array.ConvertAll(Local(area,kind)??spec.tint,Linear);
        var all=new Leaf[p.count];Vector3 low=Vector3.one*1e6f,high=-low;
        for(int i=0;i<p.count;i++){
            int q=i*6,b=i*8;float x=p.place[q]*Unit,y=p.place[q+1]*Unit,z=p.place[q+2]*Unit;
            bool drowned=area=="court"&&y<.4f&&kind!="ivy"&&Wet(x,z);
            var c=tints[i%tints.Length];float v=.84f+.16f*(float)(i*.618%1);
            uint Byte(float f)=>(uint)Clamp((int)(Sqrt(f*v)*255),0,255);
            bool fir=kind=="fir"; // its light was measured down inside the trunk
            all[i]=new Leaf{at=new Vector4(x,y,z,drowned?0:(p.place[q+3]&65535)/8192f),
                nose=new Vector4((p.look[b]-128)/127f,(p.look[b+1]-128)/127f,(p.look[b+2]-128)/127f,p.place[q+4]/4096f),
                hue=Byte(c.x)|Byte(c.y)<<8|Byte(c.z)<<16|(fir?200u:p.look[b+3])<<24,
                sunny=fir?185u*0x01010101u:p.look[b+4]|(uint)p.look[b+5]<<8|(uint)p.look[b+6]<<16|(uint)p.look[b+7]<<24};
            var at=new Vector3(x,y,-z);low=Vector3.Min(low,at);high=Vector3.Max(high,at);
        }
#if UNITY_WEBGL && !UNITY_EDITOR
        var m=Make("WebPlant");
#else
        var m=Make("HdPlant");
#endif
        if(spec.up)m.EnableKeyword("UP");if(spec.loose)m.EnableKeyword("LOOSE");
        if(spec.card!=null){m.EnableKeyword("PICTURE");m.SetTexture("_Map",Picture(spec.card));}
        m.SetFloat("_Sway",spec.sway);m.SetFloat("_Near",spec.near);m.SetFloat("_Back",spec.back);m.SetFloat("_Shine",spec.shine);
#if UNITY_WEBGL && !UNITY_EDITOR
        // WebGL2 supports vertex texture fetch, but not structured buffers.
        // Each row carries four RGBA texels per plant, with the original
        // position, orientation, tint and baked lighting.
        var data=new Texture2D(1024,(p.count+255)/256,TextureFormat.RGBAFloat,false,true){filterMode=FilterMode.Point};
        var pixels=new Color[data.width*data.height];
        Color Decode(uint v)=>new Color32((byte)v,(byte)(v>>8),(byte)(v>>16),(byte)(v>>24));
        for(int j=0;j<p.count;j++){
            pixels[j*4]=all[j].at;pixels[j*4+1]=all[j].nose;
            pixels[j*4+2]=Decode(all[j].hue);pixels[j*4+3]=Decode(all[j].sunny);
        }
        data.SetPixels(pixels);data.Apply(false,true);owned.Add(data);m.SetTexture("_LeafMap",data);
        GraphicsBuffer buffer=null;
#else
        var buffer=new GraphicsBuffer(GraphicsBuffer.Target.Structured,p.count,Marshal.SizeOf<Leaf>());
        buffer.SetData(all);m.SetBuffer("_Leaves",buffer);
#endif
        if(garden>=0)picks[garden].Add(m);
        fields.Add(new Field{mesh=Shape(spec.shape),look=m,buffer=buffer,garden=garden,count=p.count,shown=p.count,near=spec.near,all=spec.near>0?all:null,
            box=new Bounds((low+high)*.5f,high-low+Vector3.one*3)});
    }

    // The same small shapes the web builds. Corners stay in web axes, the shader turns them.
    Mesh Shape(string name)
    {
        if(shapes.TryGetValue(name,out var made))return made;
        var P=new List<Vector3>();var N=new List<Vector3>();var U=new List<Vector2>();var I=new List<int>();
        void Put(float x,float y,float z,float a,float b,float c,float u,float v){P.Add(new(x,y,z));N.Add(new(a,b,c));U.Add(new(u,v));}
        void Daisy(int heads,float size,float tall){
            float[] ox={0,.13f,-.1f},oz={.05f,-.08f,-.1f},hs={.34f,.26f,.22f};
            for(int f=0;f<heads;f++)for(int k=0;k<6;k++){
                float a=k*PI/3,h=hs[f]*tall;int b=P.Count;Put(ox[f],h,oz[f],0,1,0,0,.55f);
                foreach(float d in new[]{-.42f,.42f})Put(ox[f]+Cos(a+d)*size,h+size*.35f,oz[f]+Sin(a+d)*size,0,1,0,0,1);
                I.AddRange(new[]{b,b+1,b+2});
            }
        }
        void Crown(List<float[]> rows,int bends){
            foreach(var r0 in rows)for(int k=0;k<(int)r0[0];k++){
                float up=r0[1],size=r0[2],wide=r0[3],rise=r0[4],droop=r0[5],turn=r0[6],a=(k+turn)*PI*2/r0[0],c=Cos(a),s=Sin(a),q=.9f+.2f*((k*.618f+turn)%1);int b=P.Count;
                for(int i=0;i<=bends;i++){
                    float t=(float)i/bends,r=size*q*(t-.12f*t*t*Abs(droop)*2),y=up+size*q*(rise*t-droop*t*t);
                    for(int e=-1;e<2;e++)Put(c*r-s*e*wide/2,y-Abs(e)*wide*.20f,s*r+c*e*wide/2,c*.35f-s*e*.5f,1,s*.35f+c*e*.5f,e*.5f+.5f,t);
                    if(i>0)for(int e=0;e<2;e++){int v=b+i*3+e;I.AddRange(new[]{v-3,v,v-2,v-2,v,v+1});}
                }
            }
        }
        switch(name){
            case "cup":
                for(int j=0;j<3;j++)for(int i=0;i<3;i++){float x=i*.5f-.5f,y=.5f-j*.5f;Put(x,y,-.55f*(x*x+y*y),0,0,0,i*.5f,1-j*.5f);}
                for(int j=0;j<2;j++)for(int i=0;i<2;i++){int a=i+3*j,b=a+3,c=b+1,d=a+1;I.AddRange(new[]{a,b,d,b,c,d});}
                for(int t=0;t<I.Count;t+=3){var n=Vector3.Cross(P[I[t+2]]-P[I[t+1]],P[I[t]]-P[I[t+1]]);for(int k=0;k<3;k++)N[I[t+k]]+=n;}
                for(int i=0;i<N.Count;i++)N[i]=N[i].normalized;
                break;
            case "petal":
                Put(-.5f,.625f,0,0,0,1,0,1);Put(.5f,.625f,0,0,0,1,1,1);Put(-.5f,-.625f,0,0,0,1,0,0);Put(.5f,-.625f,0,0,0,1,1,0);I.AddRange(new[]{0,2,1,2,3,1});break;
            case "fern":
                for(int k=0;k<3;k++){float a=k*PI/3,c=Cos(a)*1.15f/2,s=Sin(a)*1.15f/2;int b=P.Count;
                    Put(-c,0,-s,0,1,0,0,0);Put(c,0,s,0,1,0,1,0);Put(c,.95f,s,0,1,0,1,1);Put(-c,.95f,-s,0,1,0,0,1);I.AddRange(new[]{b,b+1,b+2,b,b+2,b+3});}
                break;
            case "tuft":
                for(int k=0;k<9;k++){
                    float a=k*2.4f+.3f,r=.05f+.05f*(k%3),lean=.1f+.16f*(k*.618f%1),h=.34f*(.65f+.5f*(k*.377f%1)),dx=Cos(a),dz=Sin(a),x=dx*r,z=dz*r,w=.012f;int b=P.Count;
                    foreach(var (t,q) in new[]{(0f,1f),(.55f,.7f)})foreach(int s in new[]{-1,1})Put(x-dz*w*q*s+dx*lean*t*t,h*t,z+dx*w*q*s+dz*lean*t*t,dx*.3f,1,dz*.3f,0,t);
                    Put(x+dx*lean,h,z+dz*lean,dx*.3f,1,dz*.3f,0,1);I.AddRange(new[]{b,b+1,b+2,b+1,b+3,b+2,b+2,b+3,b+4});
                }
                break;
            case "daisy":Daisy(3,.062f,1);break;
            case "bloom":Daisy(2,.085f,1.35f);break;
            case "palm":
                Crown(new(){new[]{5,0,.82f,.36f,1.05f,.75f,.1f},new[]{7,0,1,.42f,.72f,1f,.4f},new[]{7,-.01f,1.02f,.42f,.36f,1.05f,0},new[]{6,-.03f,.88f,.38f,.02f,.95f,.5f}},7);break;
            case "fir":
                var rows=new List<float[]>();
                for(int i=0;i<9;i++){float t=i/8f;rows.Add(new[]{Floor(9-4*t+.5f),.17f+.70f*t,.345f*Pow(1-t,.85f)+.055f,.24f*(1-t)+.07f,.05f,.42f+.25f*t,i*.37f});}
                rows.Add(new[]{4,.90f,.10f,.06f,.75f,.1f,.2f});Crown(rows,2);break;
        }
        var mesh=new Mesh{name="hd-"+name};owned.Add(mesh);
        mesh.SetVertices(P);mesh.SetNormals(N);mesh.SetUVs(0,U);mesh.SetTriangles(I,0);mesh.UploadMeshData(true);
        return shapes[name]=mesh;
    }

    // ---- water, lamps, mist, sparks ----
    // The stream runs across the lawns and slips under the avenues.
    static float Middle(float a)=>24.2f+.38f*Sin(a*8+.6f)+.20f*Sin(a*20);
    static readonly List<(float from,float to,bool left,bool right)> Banks=FindBanks();
    static List<(float,float,bool,bool)> FindBanks()
    {
        var list=new List<(float,float,bool,bool)>();float[] avenue={2.9f,3.4f};
        for(int k=0;k<8;k++){
            float from=k*PI/4+Asin((avenue[k%2]+.1f)/24.2f),to=(k+1)*PI/4-Asin((avenue[(k+1)%2]+.1f)/24.2f);
            var open=new List<float>();
            for(int i=0;i<=40;i++){float a=from+(to-from)*i/40,x=Sin(a)*24.2f,z=Cos(a)*24.2f,e=Max(0,Abs(x)-3);if(Sqrt(e*e+(26+z)*(26+z))>10.2f)open.Add(a);}
            if(open.Count>6)list.Add((open[0],open[^1],open[0]>from+.001f,open[^1]<to-.001f));
        }
        return list;
    }
    static bool Wet(float x,float z){
        float a=Atan2(x,z);if(a<0)a+=PI*2;
        if(Abs(Sqrt(x*x+z*z)-Middle(a))>=1)return false;
        foreach(var b in Banks)if(a>b.from-.01f&&a<b.to+.01f)return true;
        return false;
    }
    Extra Add(Mesh mesh,Material look,int garden=-1){mesh.UploadMeshData(false);owned.Add(mesh);var e=new Extra{mesh=mesh,look=look,garden=garden,box=mesh.bounds};extras.Add(e);return e;}
    static readonly Bounds Everywhere=new(Vector3.zero,Vector3.one*600);

    void Water()
    {
        var P=new List<Vector3>();var U=new List<Vector3>();var I=new List<int>();
        foreach(var b in Banks){
            int steps=Max(8,CeilToInt((b.to-b.from)*24.2f/.55f));
            for(int i=0;i<=steps;i++){
                float a=b.from+(b.to-b.from)*i/steps,r=Middle(a),fade=Min(b.left?i/6f:1,b.right?(steps-i)/6f:1,1);
                for(int j=0;j<5;j++){float s=j/4f*2-1,q=r+s*1.3f;P.Add(new(Sin(a)*q,.028f,-Cos(a)*q));U.Add(new(s,a*r,fade));}
                if(i>0)for(int j=0;j<4;j++){int d=P.Count-5+j,c=d-5;I.AddRange(new[]{c,d,c+1,c+1,d,d+1});}
            }
        }
        var mesh=new Mesh{name="hd-water"};mesh.SetVertices(P);mesh.SetUVs(0,U);mesh.SetTriangles(I,0);mesh.RecalculateBounds();
        var m=Make("HdWater");m.SetTexture("_Grain",Picture("stone"));Add(mesh,m);
    }
    static Mesh Cards(string name,List<(Vector3 at,Vector4 form)> rows,Color[] tint=null)
    {
        var P=new List<Vector3>();var F=new List<Vector4>();var K=new List<Vector2>();var C=new List<Color>();var I=new List<int>();
        for(int r=0;r<rows.Count;r++){int b=P.Count;
            foreach(var k in new[]{new Vector2(-.5f,-.5f),new Vector2(.5f,-.5f),new Vector2(.5f,.5f),new Vector2(-.5f,.5f)}){P.Add(rows[r].at);F.Add(rows[r].form);K.Add(k);if(tint!=null)C.Add(tint[r]);}
            I.AddRange(new[]{b,b+1,b+2,b,b+2,b+3});}
        var mesh=new Mesh{name=name};mesh.SetVertices(P);mesh.SetUVs(0,F);mesh.SetUVs(1,K);if(tint!=null)mesh.SetColors(C);mesh.SetTriangles(I,0);mesh.bounds=Everywhere;return mesh;
    }
    void Lamps(string area,int garden)
    {
        var list=new List<(Vector3,Vector4)>();void Lamp(float x,float y,float z,float size)=>list.Add((new(x,y,-z),new(size,0,0,0)));
        if(area=="vault"){foreach(int s in new[]{-1,1})foreach(int t in new[]{-1,1})Lamp(s*15.75f+t*2.95f,4.88f,-29.15f,1.5f);}
        else if(area=="court")for(int k=0;k<4;k++){
            float c=Cos(k*PI/2),s=Sin(k*PI/2);
            foreach(var (x,y,h,size) in new[]{(1.85f,12.7f,1.69f,1.5f),(-1.85f,12.7f,1.69f,1.5f),(2.32f,14.95f,2.78f,2.1f),(-2.32f,14.95f,2.78f,2.1f)})Lamp(x*c-y*s,h,-(x*s+y*c),size);
        }
        else{float a=-3*PI/4,c=Cos(a),s=Sin(a);foreach(var (x,y) in new[]{(4.9f,7.6f),(-4.9f,7.6f),(4.6f,-9.6f),(-4.6f,-9.6f)})Lamp(31+x*c-y*s,2.14f,31-(x*s+y*c),1.9f);}
        var m=Make("HdGlow");m.SetVector("_Tint",Linear(Glow(area)));Add(Cards("hd-glow",list),m,garden);
    }
    void Mist()
    {
        var rows=new List<(Vector3,Vector4)>();long seed=7;float Next(){seed=seed*16807%2147483647;return (float)(seed/2147483647.0);}
        const int n=40;
        for(int i=0;i<n;i++){float a=i*2.39996f+Next()*.3f,r=38+30*Sqrt((i+.5f)/n)+Next()*4;
            float y=-15-Next()*6;rows.Add((new(Sin(a)*r,y,Cos(a)*r),new(26+Next()*14,.40f+Next()*.12f,.62f+Next()*.2f,Next()*40)));}
        for(int i=0;i<8;i++){float a=(i/2+.5f+(i%2==1?.19f:-.19f)+.5f)*PI/2,r=47+Next()*8;
            float y=-4.5f-Next()*3;rows.Add((new(Sin(a)*r,y,Cos(a)*r),new(17+Next()*7,.34f,.42f,Next()*40)));}
        Add(Cards("hd-mist",rows),Make("HdMist"));
    }
    // Rising sparks, diamond motes, drifting spores and snow round each landmark.
    void Dust()
    {
        var rows=new List<(Vector3,Vector4)>();
        for(int i=0;i<64;i++){float a=i*2.4f,r=3.65f+3.3f*(i*17%37)/37f;rows.Add((new(Sin(a)*r,i/64f,-(Cos(a)*r+1.6f)),default));}
        int[] tone={0xc4ff69,0xffadff,0xcbfaff,0xff7a16};
        for(int i=0;i<4;i++){
            var m=dust[i]=Make("HdDust");m.SetFloat("_Kind",i);m.SetVector("_Tone",Linear(tone[i]));
            Add(Cards("hd-dust",rows),m,i).rest=Model;
        }
    }
    void Lights()
    {
        // The halo under the great diamond and the soft light round it.
        var P=new List<Vector3>();var C=new List<Color>();var I=new List<int>();var gold=(Color)Linear(0xffed84);
        for(int i=0;i<=64;i++){float a=i*PI/32;foreach(float r in new[]{1.77f,1.92f}){P.Add(new(Cos(a)*r,0,Sin(a)*r));C.Add(gold);}if(i>0){int b=i*2;I.AddRange(new[]{b-2,b-1,b,b-1,b+1,b});}}
        var halo=new Mesh{name="hd-halo"};halo.SetVertices(P);halo.SetColors(C);halo.SetUVs(0,new Vector2[P.Count]);halo.SetTriangles(I,0);halo.RecalculateBounds();
        var look=Make("HdLight");look.SetFloat("_Toned",1);Add(halo,look).layer="halo";
        sparks=Cards("hd-sparks",new(){(default,new(16,5,0,0)),(default,new(6,6,0,0)),(default,new(9,5,0,0)),(default,new(9,5,0,0))},new Color[4]);sparks.MarkDynamic();
        Add(sparks,Make("HdSpark"));
    }

    // Warm motes floating over the plaza, turning slowly (world.js:219-222, 1464). Fewer on phones, as the web's `limited`.
    Mesh motes; Material moteLook;
    void Motes()
    {
        int n=Application.isMobilePlatform?120:320;var dice=new System.Random(29);float Next()=>(float)dice.NextDouble();
        var rows=new List<(Vector3,Vector4)>();var tint=new Color[n];var warm=(Color)Linear(0xfff2c8);warm.a=.75f;
        for(int i=0;i<n;i++){rows.Add((new(Next()*56-28,Next()*9-1,-(Next()*56-28)),new(.085f,.085f,0,0)));tint[i]=warm;}
        motes=Cards("hd-motes",rows,tint);owned.Add(motes);moteLook=Make("HdSpark");
    }

    // Sprint pads, waterfalls, lava and the great diamond.
    void ReadExtras()
    {
        var data=HdCodec.Unzip(File("extras"));int size=BitConverter.ToInt32(data,0);var head=JObject.Parse(System.Text.Encoding.UTF8.GetString(data,4,size));int at=4+size;
        float F(){float f=BitConverter.ToSingle(data,at);at+=4;return f;}
        foreach(var kid in (JObject)head["hung"])hung[kid.Key]=Grid(kid.Value);
        foreach(var part in head["parts"]){
            string name=(string)part["name"];int n=(int)part["corners"],t=(int)part["ids"];
            var P=new Vector3[n];var N=new Vector3[n];var C=new Color[n];var U=new Vector2[n];var I=new int[t];
            for(int i=0;i<n;i++)P[i]=new(F(),F(),-F());
            for(int i=0;i<n;i++)N[i]=new(F(),F(),-F());
            for(int i=0;i<n;i++)C[i]=new(F(),F(),F(),1);
            for(int i=0;i<t;i+=3){I[i]=BitConverter.ToInt32(data,at);I[i+2]=BitConverter.ToInt32(data,at+4);I[i+1]=BitConverter.ToInt32(data,at+8);at+=12;}
            if(name.StartsWith("arrow"))for(int i=0;i<n;i++){int k=i/(n/24);U[i]=new(k%3,k/3);} // the arrow on its pad, and the pad in vaultMap.routes order
            var mesh=new Mesh{name="hd-"+name,indexFormat=IndexFormat.UInt32};mesh.SetVertices(P);mesh.SetNormals(N);mesh.SetColors(C);mesh.SetUVs(0,U);mesh.SetTriangles(I,0);mesh.RecalculateBounds();
            Material m;
            if(name=="diamond"){
                m=Make("HdGem");var sides=(JArray)part["sides"];var planes=new Vector4[48];
                for(int i=0;i<sides.Count/4;i++)planes[i]=new((float)sides[i*4],(float)sides[i*4+1],(float)sides[i*4+2],(float)sides[i*4+3]);
                m.SetVectorArray("_Sides",planes);m.SetFloat("_Count",sides.Count/4);
            }
            else if(name=="lava")m=Make("HdLava");
            else if(name=="strips"||name=="arrowlight"){m=Make("HdLight");m.SetFloat("_Wave",name=="arrowlight"?1:0);}
            else{
                m=Make("HdProp");m.SetTexture("_Lines",Picture("engraved"));m.SetTexture("_Worn",Picture("stone"));bool arrows=name=="arrows";
                m.SetFloat("_Metal",arrows?.52f:.27f);m.SetFloat("_Rough",arrows?.27f:.31f);m.SetFloat("_Scale",arrows?1.6f:.9f);m.SetFloat("_Wave",arrows?1:0);
            }
            var extra=Add(mesh,m,(int)part["garden"]);
            if(part["matrix"] is JArray)extra.rest=Grid(part["matrix"]);
            if(name=="diamond")extra.layer="diamond";
        }
        var sheets=new Dictionary<string,Material>();
        foreach(var fall in head["falls"]){
            float w=(float)fall["box"][0],h=(float)fall["box"][1];
            var P=new List<Vector3>();var U=new List<Vector2>();var I=new List<int>();
            for(int i=0;i<=12;i++){foreach(int s in new[]{0,1}){P.Add(new((s-.5f)*w,(.5f-i/12f)*h,0));U.Add(new(s,1-i/12f));}if(i>0){int b=i*2;I.AddRange(new[]{b-2,b,b-1,b-1,b,b+1});}}
            var mesh=new Mesh{name="hd-fall"};mesh.SetVertices(P);mesh.SetUVs(0,U);mesh.SetTriangles(I,0);mesh.bounds=new(Vector3.zero,new(w*2,h,2));
            string key=fall["low"].ToString()+fall["high"]+fall["lava"];
            if(!sheets.TryGetValue(key,out var m)){
                m=sheets[key]=Make("HdFall");Vector4 Tint(string k)=>new((float)fall[k][0],(float)fall[k][1],(float)fall[k][2],1);
                m.SetVector("_Low",Tint("low"));m.SetVector("_High",Tint("high"));m.SetFloat("_Molten",(bool)fall["lava"]?1:0);
            }
            Add(mesh,m,(int)fall["garden"]).rest=Grid(fall["matrix"]);
        }
        // The frozen lake round the glacier's shrine.
        {
            var P=new List<Vector3>();var I=new List<int>();
            for(int i=0;i<=64;i++){float a=i*PI/32;foreach(float r in new[]{4.12f,8.15f})P.Add(new(31+Cos(a)*r,.009f,-31+Sin(a)*r));if(i>0){int b=i*2;I.AddRange(new[]{b-2,b,b-1,b-1,b,b+1});}}
            var mesh=new Mesh{name="hd-lake"};mesh.SetVertices(P);mesh.SetTriangles(I,0);mesh.RecalculateBounds();Add(mesh,Make("HdIce"),2);
        }
    }
    static Matrix4x4 Grid(JToken a){var m=new Matrix4x4();for(int i=0;i<16;i++)m[i]=(float)a[i];return m;}

    // ---- placing ----
    // Web matrices use right-handed axes. Mirroring Z on both sides gives the Unity one.
    internal static Matrix4x4 Flip(Matrix4x4 m){for(int r=0;r<3;r++){m[r,2]=-m[r,2];}for(int c=0;c<4;c++)m[2,c]=-m[2,c];return m;}
    internal static Matrix4x4 Move(float x,float y,float z)=>Matrix4x4.Translate(new(x,y,z));
    internal static Matrix4x4 Turn(int axis,float a){
        var m=Matrix4x4.identity;float c=Cos(a),s=Sin(a);int i=(axis+1)%3,j=(axis+2)%3;m[i,i]=c;m[j,j]=c;m[i,j]=-s;m[j,i]=s;return m;}
    static readonly Matrix4x4 Vault=Move(0,2.15f,-34.5f), Model=Move(38.9f,1.6f,38.9f)*Turn(1,-3*PI/4);

    // tricks[corner] says which garden stands there.
    public void Deal(int[] tricks)
    {
        for(int corner=0;corner<4;corner++){
            int kind=tricks!=null&&tricks.Length==4?tricks[corner]&3:corner;
            if(corners[kind]==corner)continue;
            corners[kind]=corner;float a=-corner*PI/2;turns[kind]=Turn(1,a);
            var pick=Vector4.zero;pick[corner]=1;
            foreach(var m in picks[kind]){m.SetVector("_Pick",pick);m.SetVector("_Turn",new(Cos(a),Sin(a)));}
        }
    }
    public void Banked(float now)=>kickAt=now;

    // Clear afternoon, gold alarm light, then a burning dusk for the final minute.
    static readonly (int mid,int low,int sun,float power,int up,int down,int lit)[] Moods={
        (0xb4b4e6,0xffd2b4,0xffd9a8,3.5f,0xb9c4ff,0xc79a74,0xffffff),(0xc492ac,0xffbd8a,0xffb673,3.4f,0xb9aee8,0xb5805c,0xffdcb8),(0xa04a63,0xf08058,0xff8648,3.2f,0x9a86d2,0x9a5240,0xf29a86)};
    // The Classic map has its own skies (scenery.js moods).
    static readonly (int mid,int low,int sun,float power,int up,int down,int lit)[] ClassicMoods={
        (0x80caff,0xfff2f6,0xfff1d1,3.3f,0xbfdcff,0xb99a72,0xfffaf0),(0xc48fa6,0xffc68a,0xffc583,3.2f,0xc9c4ee,0xb5805c,0xffe8cb),(0xa04a63,0xff8a52,0xff9c62,3.0f,0xaa9ada,0x9a5240,0xffc199)};
    (int mid,int low,int sun,float power,int up,int down,int lit)[] moods=Moods;
    Vector3 sun=SunWeb; ClassicSky classicSky;
    public void Relight()=>mood=-9; // somebody else borrowed the light
    public void SetMood(float goal,float dt)
    {
        if(dt<=0)target=goal;else target+=(goal-target)*(1-Exp(-dt*.7f));
        if(Abs(target-mood)<=.004f)return;
        mood=target;int i=Min(1,(int)mood);var a=moods[i];var b=moods[i+1];float f=mood-i;
        Vector4 Mix(int x,int y)=>Vector4.Lerp(Linear(x),Linear(y),f);
        var warm=Mix(a.sun,b.sun);SunColor=(Color)warm;
        Shader.SetGlobalVector("_HdSun",sun);Shader.SetGlobalVector("_HdSunColor",warm*(Lerp(a.power,b.power,f)*.86f));
        Shader.SetGlobalVector("_HdUp",Mix(a.up,b.up)*1.02f);Shader.SetGlobalVector("_HdDown",Mix(a.down,b.down)*.66f);
        Shader.SetGlobalVector("_HdAir",Vector4.Lerp(Mix(a.low,b.low),Mix(a.mid,b.mid),.45f));Shader.SetGlobalVector("_HdTone",Mix(a.lit,b.lit));
        Shader.SetGlobalFloat("_HdLamp",.35f+.95f*Min(mood,1.6f));
        classicSky?.Mood(i,f);
    }

    Matrix4x4 Place(int garden,string layer,Matrix4x4 rest,float t,float kick)
    {
        var world=garden<0?Matrix4x4.identity:turns[garden];
        if(layer==null)return Flip(world*rest);
        Matrix4x4 axle;
        switch(layer){
            case "dial":axle=Vault*Move(0,8.7f,0)*Turn(2,.075f*Sin(t*.43f)+kick*.74f);break;
            case "teeth":axle=Vault*Move(0,8.7f,0)*Turn(2,-t*.088f-kick*1.58f);break;
            case "boss":axle=Vault*Move(0,8.7f,kick*1.05f);break;
            case "halo":return Flip(Vault*Move(0,.74f,6.8f)*Matrix4x4.Scale(Vector3.one*(1+.075f*Sin(t*2.6f)+kick*.32f)));
            case "diamond":return Flip(Vault*Move(0,3.15f+.25f*Sin(t*1.76f)+kick*1.48f,6.78f)*Turn(1,t*.67f)*rest);
            case "core":axle=Model*Move(0,7.35f,0)*Turn(1,-t*.44f);break;
            case "hammer":axle=Model*Move(0,2.24f,1)*Turn(2,-.3f+.042f*Sin(t*1.45f));break;
            default:int i=layer[^1]-'0';axle=Model*Move(0,7.35f,0)*Turn(1,t*.22f+i*1.14f)*Turn(0,.32f+i*.86f)*Turn(2,t*.35f+i*.5f);break;
        }
        return Flip(world*axle*hung[layer]);
    }

    // ---- drawing ----
    internal static bool Inside(Vector4[] cone,Bounds b){
        Vector3 c=b.center,e=b.extents;
        for(int i=0;i<6;i++){var p=cone[i];if(p.x*c.x+p.y*c.y+p.z*c.z+p.w+Abs(p.x)*e.x+Abs(p.y)*e.y+Abs(p.z)*e.z<0)return false;}
        return true;
    }
    void Aim(Matrix4x4 at){var back=at.transpose;for(int i=0;i<6;i++){var n=cone[i].normal;local[i]=back*new Vector4(n.x,n.y,n.z,cone[i].distance);}}

    // `aim` is what the camera follows: pieces between the two open up. `people` are Unity positions.
    public void Draw(Camera eye,Vector3 aim,float t,float dt,List<Vector3> people)
    {
        Calls=Triangles=0;
        Vector3 from=eye.transform.position,sight=aim-from;
        Shader.SetGlobalFloat("_HdTime",t);Shader.SetGlobalFloat("_HdStill",VaultOptions.Gentle?1:0);
        Shader.SetGlobalVector("_HdEye",new(from.x,from.y,-from.z));Shader.SetGlobalVector("_HdSight",new(sight.x,sight.y,-sight.z));
        people.Sort((a,b)=>(a-aim).sqrMagnitude.CompareTo((b-aim).sqrMagnitude));
        for(int i=0;i<4;i++)push[i]=i<people.Count?new Vector4(people[i].x,people[i].y,-people[i].z):new Vector4(0,-9,0);
        Shader.SetGlobalVectorArray("_HdPush",push);
        float u=Clamp01((t-kickAt)/1.6f),kick=kickAt<0?0:Sin(PI*u)*(1-u);
        for(int i=0;i<4;i++){
            var site=Flip(turns[i]).MultiplyPoint3x4(new Vector3(31,0,-31));bool near=false;
            foreach(var p in people)if((new Vector2(p.x,p.z)-new Vector2(site.x,site.z)).sqrMagnitude<11.4f*11.4f)near=true;
            arrival[i]+=((near?1:0)-arrival[i])*(1-Exp(-dt*3));dust[i].SetFloat("_Arrival",arrival[i]);
        }
        Flares(t,kick);
        GeometryUtility.CalculateFrustumPlanes(eye,cone);
        // How many pixels tall one metre is, one metre away.
        float detail=1;
#if UNITY_WEBGL && !UNITY_EDITOR
        if(Encounter.HdOn)detail=Clamp(900f/Max(1,eye.pixelHeight),1,1.6f);
#endif
        float pixels=detail*eye.pixelHeight/(2*Tan(eye.fieldOfView*Deg2Rad*.5f)),reach=sight.magnitude+1.1f;
        var stretch=Matrix4x4.Scale(Vector3.one*Stretch);
        foreach(var body in bodies){
            var at=Place(body.garden,body.layer,body.rest,t,kick);Aim(at);var mine=at.inverse.MultiplyPoint3x4(from);var full=at*stretch;
            foreach(var p in body.pieces){
                if(!Inside(local,p.box))continue;
                float far=Sqrt(p.box.SqrDistance(mine));int level=0;
                for(int k=0;k<Errors.Length;k++)if(far*(k+1==p.level?1.06f:1)>Errors[k]*pixels)level=k+1;
                p.level=level;int sub=p.levels[level];
                var rp=new RenderParams(far>reach?body.whole:body.open){camera=eye,receiveShadows=true,shadowCastingMode=ShadowCastingMode.Off,worldBounds=Box(at,p.box)};
                Graphics.RenderMesh(rp,body.mesh,sub,full);
                Calls++;Triangles+=(int)body.mesh.GetIndexCount(sub)/3;
            }
        }
        foreach(var f in fields)Grow(f,eye,from);
        Graphics.RenderMesh(new RenderParams(moteLook){camera=eye,shadowCastingMode=ShadowCastingMode.Off,worldBounds=Everywhere},motes,0,Flip(Turn(1,t*.02f)));Calls++;
        foreach(var e in extras){
            var at=Place(e.garden,e.layer,e.rest,t,kick);Aim(at);
            if(!Inside(local,e.box))continue;
            Graphics.RenderMesh(new RenderParams(e.look){camera=eye,receiveShadows=true,shadowCastingMode=ShadowCastingMode.Off,worldBounds=Box(at,e.box)},e.mesh,0,at);
            Calls++;Triangles+=(int)e.mesh.GetIndexCount(0)/3;
        }
    }
    static Bounds Box(Matrix4x4 m,Bounds b){
        var e=b.extents;return new Bounds(m.MultiplyPoint3x4(b.center),2*new Vector3(Abs(m.m00)*e.x+Abs(m.m01)*e.y+Abs(m.m02)*e.z,Abs(m.m10)*e.x+Abs(m.m11)*e.y+Abs(m.m12)*e.z,Abs(m.m20)*e.x+Abs(m.m21)*e.y+Abs(m.m22)*e.z));}

    void Grow(Field f,Camera eye,Vector3 from)
    {
        var at=f.garden<0?Matrix4x4.identity:Flip(turns[f.garden]);Aim(at);
        if(!Inside(local,f.box))return;
        int corner=f.garden<0?0:corners[f.garden];
        // Grass and petals vanish with distance, so only the ones near the camera are handed over.
        if(f.buffer!=null&&f.all!=null&&(corner!=f.corner||(f.from-from).sqrMagnitude>2.2f)){
            f.corner=corner;f.from=from;var p=at.inverse.MultiplyPoint3x4(from);float reach=(f.near+2)*(f.near+2);int n=0;
            if(sift.Length<f.count)sift=new Leaf[f.count];
            foreach(var l in f.all){float x=l.at.x-p.x,y=l.at.y-p.y,z=l.at.z+p.z;if(x*x+y*y+z*z<=reach)sift[n++]=l;}
            f.shown=n;if(n>0)f.buffer.SetData(sift,0,0,n);
        }
        if(f.shown==0)return;
        Graphics.RenderMeshPrimitives(new RenderParams(f.look){camera=eye,receiveShadows=false,shadowCastingMode=ShadowCastingMode.Off,worldBounds=Box(at,f.box)},f.mesh,0,f.shown);
        Calls++;Triangles+=(int)f.mesh.GetIndexCount(0)/3*f.shown;
    }
    readonly Vector3[] flareAt=new Vector3[16];
    void Flares(float t,float kick)
    {
        void Put(int i,float x,float y,float z,int color,float strength){
            var c=(Color)Linear(color);c.a=strength;for(int k=i*4;k<i*4+4;k++){flareAt[k]=new(x,2.15f+y,34.5f-z);flareTint[k]=c;}}
        // The steady glow is HdRoom.VaultLights, as on Classic; this is the diamond pickup flash over it.
        Put(0,0,1.04f,7.04f,0xffac25,Min(1,kick));
        Put(1,0,3.15f+.25f*Sin(t*1.76f)+kick*1.48f,7.5f,0xedeeff,Min(1,kick*.65f));
        Put(2,-4.6f,1.2f,5.1f,0xff9726,0);Put(3,4.6f,1.2f,5.1f,0xff9726,0);
        sparks.SetVertices(flareAt);sparks.SetColors(flareTint);sparks.bounds=Everywhere;
    }

    public void Dispose()
    {
        classicSky?.Dispose();
        foreach(var f in fields)f.buffer?.Dispose();
        foreach(var o in owned)if(o)UnityEngine.Object.Destroy(o);
        fields.Clear();bodies.Clear();extras.Clear();owned.Clear();
    }
}
