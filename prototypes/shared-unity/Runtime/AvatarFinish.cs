#if UNITY_5_3_OR_NEWER
using System;
using System.IO;
using System.IO.Compression;
using System.Text;
using UnityEngine;

// What the shared avatar files leave out of the web version's look: bump and glow maps, shine, cloth and
// blush that fades away. Resources/Finish/<id>.bytes, in the same part order as the avatar itself.
sealed class AvatarFinish : IDisposable {
    [Serializable] class Picture { public bool data; public int size; }
    [Serializable] class Bone { public float[] at,turn,size; }
    [Serializable] class Look { public int glow,bump,cloth; public float rough,metal,depth; public float[] emit,scarf; public bool both,clear,laid,fade; }
    [Serializable] class Kit { public Bone[] nodes; public Look[] parts; public Picture[] maps; }
    static Texture2DArray cloth;
    readonly Kit kit;
    readonly MemoryStream data;
    readonly BinaryReader reader;
    readonly Texture2D[] maps;
    readonly Shader shader;

    static MemoryStream Unzip(string name){
        var asset=Resources.Load<TextAsset>("Finish/"+name);
        if(!asset)return null;
        var packed=asset.bytes;
        Resources.UnloadAsset(asset);
        var all=new MemoryStream(Mathf.Max(0,BitConverter.ToInt32(packed,packed.Length-4)));
        using(var zip=new GZipStream(new MemoryStream(packed),CompressionMode.Decompress))zip.CopyTo(all);
        return all;
    }
    static void LoadCloth(){
        if(cloth)return;
        using var sheet=Unzip("cloth");
        var all=sheet.ToArray();
        const int layer=128*128*4;
        cloth=new Texture2DArray(128,128,all.Length/layer,TextureFormat.RGBA32,true,true){wrapMode=TextureWrapMode.Repeat,filterMode=FilterMode.Trilinear,anisoLevel=4,name="Cloth"};
        for(int i=0;i<all.Length/layer;i++){
            var one=new Color32[128*128];
            for(int p=0;p<one.Length;p++){int o=i*layer+p*4;one[p]=new Color32(all[o],all[o+1],all[o+2],all[o+3]);}
            cloth.SetPixels32(one,i);
        }
        cloth.Apply(true);
        Shader.SetGlobalTexture("_TrainCloth",cloth);
    }
    // Null when this avatar has no finish, so callers keep the plain look.
    public static AvatarFinish For(string id,Shader shader){
        if(!shader||!shader.isSupported)return null;
        var file=Unzip(id);
        if(file==null)return null;
        LoadCloth();
        return new AvatarFinish(file,shader);
    }
    AvatarFinish(MemoryStream file,Shader surface){
        data=file;shader=surface;
        int end=Array.IndexOf(data.GetBuffer(),(byte)10);
        kit=JsonUtility.FromJson<Kit>(Encoding.UTF8.GetString(data.GetBuffer(),0,end));
        data.Position=end+1;
        reader=new BinaryReader(data);
        maps=Array.ConvertAll(kit.maps,m=>{
            var t=new Texture2D(2,2,TextureFormat.RGBA32,true,m.data){wrapMode=TextureWrapMode.Repeat,filterMode=FilterMode.Trilinear,anisoLevel=2};
            if(!t.LoadImage(reader.ReadBytes(m.size),true))throw new InvalidDataException("avatar picture");
            return t;
        });
    }
    public int Parts=>kit.parts.Length;
    public Texture2D[] Maps=>maps;
    // A bone's resting place in the web model, before the shared file flattened it. Web axes.
    Matrix4x4 Rest(int node,int[] parents){
        var m=Matrix4x4.identity;
        for(int i=node;i>=0;i=parents[i]){
            var b=kit.nodes[i];
            m=Matrix4x4.TRS(new Vector3(b.at[0],b.at[1],b.at[2]),new Quaternion(b.turn[0],b.turn[1],b.turn[2],b.turn[3]),new Vector3(b.size[0],b.size[1],b.size[2]))*m;
        }
        return m;
    }
    // Call once per part, in order. at and normal are as the shared file stores them, already mirrored;
    // origin is the bone they hang from.
    public Material Dress(int part,int node,int[] parents,Mesh mesh,Vector3[] at,Vector3[] normal,Vector3 origin,Color[] tint,Texture colour){
        var look=kit.parts[part];
        int n=at.Length;
        if(look.fade){for(int i=0;i<n;i++)tint[i].a*=reader.ReadSingle();mesh.colors=tint;}
        if(look.laid){
            var lay=new Vector3[n];
            for(int i=0;i<n;i++)lay[i]=new Vector3(reader.ReadSingle(),reader.ReadSingle(),reader.ReadSingle());
            mesh.SetUVs(1,lay);
        }
        bool scarf=look.scarf!=null&&look.scarf.Length==3;
        if(look.cloth>=0||scarf){
            var into=Rest(node,parents).inverse;
            var bend=into.inverse.transpose;
            var rest=new Vector3[n];var side=new Vector3[n];
            for(int i=0;i<n;i++){
                var p=at[i]+origin;var q=normal[i];
                rest[i]=into.MultiplyPoint3x4(new Vector3(p.x,p.y,-p.z));
                side[i]=bend.MultiplyVector(new Vector3(q.x,q.y,-q.z)).normalized;
            }
            mesh.SetUVs(2,rest);mesh.SetUVs(3,side);
        }
        var m=new Material(shader);
        if(colour)m.mainTexture=colour;
        m.SetFloat("_Rough",look.rough);m.SetFloat("_Metal",look.metal);
        m.SetVector("_Emit",new Vector4(look.emit[0],look.emit[1],look.emit[2]));
        if(look.bump>=0){m.SetTexture("_BumpMap",maps[look.bump]);m.SetFloat("_Bump",look.depth);}
        if(look.glow>=0){m.SetTexture("_GlowMap",maps[look.glow]);m.SetFloat("_Glow",1);}
        m.SetFloat("_Solid",look.cloth);m.SetFloat("_Laid",look.laid?1:0);m.SetFloat("_Cull",look.both?0:2);
        if(scarf)m.SetVector("_Scarf",new Vector4(look.scarf[0],look.scarf[1],look.scarf[2],1));
        if(look.clear){
            m.SetFloat("_Src",5);m.SetFloat("_Dst",10);m.SetFloat("_Write",0);
            m.SetOverrideTag("RenderType","Transparent");
            m.renderQueue=3000;
        }
        return m;
    }
    public void Dispose(){reader.Dispose();data.Dispose();}
}
#endif
