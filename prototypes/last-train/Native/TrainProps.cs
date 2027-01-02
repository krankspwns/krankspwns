#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using UnityEngine;
using UnityEngine.Rendering;

// The web version's own cannon, ball and painted pictures, saved from public/last-train-ballot.js,
// last-train-moon.js and last-train-procession.js.
static class TrainProps {
    sealed class Piece { public string name; public Color color; public float metal,rough; public bool plain,both,wood; public Mesh mesh; }
    static List<Piece> pieces;
    static readonly Dictionary<string,Texture2D> pictures=new();
    static void Load(){
        if(pieces!=null)return;
        var asset=Resources.Load<TextAsset>("TrainProps");
        if(!asset)throw new InvalidOperationException("Train props unavailable");
        using var r=new BinaryReader(new MemoryStream(asset.bytes,false));
        if(Encoding.ASCII.GetString(r.ReadBytes(4))!="TLP1")throw new InvalidDataException("Train props");
        var list=new List<Piece>();
        for(int i=r.ReadInt32();i>0;i--){
            var p=new Piece{name=Encoding.ASCII.GetString(r.ReadBytes(r.ReadByte())),color=TrainMood.Hex(r.ReadInt32()),metal=r.ReadSingle(),rough=r.ReadSingle(),
                plain=r.ReadByte()==1,both=r.ReadByte()==1,wood=r.ReadByte()==1};
            int n=r.ReadInt32();
            var v=new Vector3[n];var nor=new Vector3[n];var uv=new Vector2[n];
            for(int k=0;k<n;k++)v[k]=new Vector3(r.ReadSingle(),r.ReadSingle(),r.ReadSingle());
            for(int k=0;k<n;k++)nor[k]=new Vector3(r.ReadSingle(),r.ReadSingle(),r.ReadSingle());
            for(int k=0;k<n;k++)uv[k]=new Vector2(r.ReadSingle(),r.ReadSingle());
            var tri=new int[r.ReadInt32()];
            for(int k=0;k<tri.Length;k++)tri[k]=r.ReadInt32();
            var ink=new Color[n];for(int k=0;k<n;k++)ink[k]=Color.white;
            p.mesh=new Mesh{name="Train "+p.name,indexFormat=n>65535?IndexFormat.UInt32:IndexFormat.UInt16,vertices=v,normals=nor,uv=uv,colors=ink,triangles=tri};
            p.mesh.RecalculateBounds();p.mesh.UploadMeshData(true);
            list.Add(p);
        }
        for(int i=r.ReadInt32();i>0;i--){
            string name=Encoding.ASCII.GetString(r.ReadBytes(r.ReadByte()));
            var map=new Texture2D(2,2,TextureFormat.RGBA32,true){name="Train "+name};
            map.LoadImage(r.ReadBytes(r.ReadInt32()),true);
            map.wrapMode=name=="quarters"?TextureWrapMode.Clamp:TextureWrapMode.Repeat;map.anisoLevel=4;
            pictures[name]=map;
        }
        Resources.UnloadAsset(asset);
        pieces=list;
    }
    public static Texture2D Picture(string name){Load();return pictures[name];}
    public static Mesh Ball{get{Load();return pieces.Find(p=>p.name=="ball").mesh;}}
    public static Transform Thing(string name,Transform parent,Mesh mesh,Material m,int layer=0){
        var go=new GameObject(name){layer=layer};
        go.transform.SetParent(parent,false);
        go.AddComponent<MeshFilter>().sharedMesh=mesh;
        var r=go.AddComponent<MeshRenderer>();
        r.sharedMaterial=m;r.shadowCastingMode=ShadowCastingMode.Off;r.receiveShadows=false;
        return go.transform;
    }
    public static void Build(TrainWorld world,string name,Transform parent){
        Load();
        foreach(var p in pieces){
            if(p.name!=name)continue;
            var m=world.Solid(p.color,p.metal,p.rough,p.wood?pictures["wood"]:null,p.plain);
            if(p.both)m.SetFloat("_Cull",0);
            Thing(name,parent,p.mesh,m);
        }
    }
}

// The moon of the vote's flight into space and of the journey's ending.
sealed class TrainMoon {
    static readonly Color Bad=TrainMood.Hex(0xff2f4b),Good=TrainMood.Hex(0x2bffa8),Plain=TrainMood.Hex(0xa9c0ff);
    public readonly Transform root;
    readonly Transform ball,ring;
    readonly Material rock,halo,wide,burst;
    readonly List<(Transform t,Material m)> motes=new();
    static Mesh hoop;
    static float Noise(int i,double n){double v=Math.Sin((i+1)*n)*43758.5453;return (float)(v-Math.Floor(v));}
    static Color Alpha(Color c,float a){c.a=a;return c;}
    // queue: where the moon is drawn among the painted skies.
    public TrainMoon(TrainWorld world,Transform parent,int queue){
        root=new GameObject("Truth moon").transform;root.SetParent(parent,false);
        Material Glow(int at){var m=world.Soft(Color.clear,true);m.SetFloat("_Web",1);m.renderQueue=at;return m;}
        wide=Glow(queue);halo=Glow(queue+1);burst=Glow(queue+3);burst.mainTexture=Texture2D.whiteTexture;
        foreach(var (m,size) in new[]{(wide,7f),(halo,3.7f)}){
            var q=world.Quad(root,m,"Moon glow");q.localScale=Vector3.one*size;q.localPosition=new Vector3(0,0,1.05f);
        }
        rock=world.Own(new Material(Resources.Load<Shader>("TrainMoon")){mainTexture=TrainProps.Picture("moon"),renderQueue=queue+2});
        ball=TrainProps.Thing("Moon",root,TrainProps.Ball,rock);
        if(!hoop){
            const int N=90;
            var v=new Vector3[N*2+2];var t=new int[N*6];var ink=new Color[v.Length];
            for(int i=0;i<=N;i++){
                float a=i*Mathf.PI*2/N;var d=new Vector3(Mathf.Cos(a),Mathf.Sin(a));
                v[i*2]=d*.965f;v[i*2+1]=d;
            }
            for(int i=0;i<ink.Length;i++)ink[i]=Color.white;
            for(int i=0;i<N;i++){int k=i*6,a=i*2;t[k]=a;t[k+1]=a+1;t[k+2]=a+2;t[k+3]=a+1;t[k+4]=a+3;t[k+5]=a+2;}
            hoop=new Mesh{name="Moon ring",vertices=v,colors=ink,uv=new Vector2[v.Length],triangles=t};
            hoop.RecalculateBounds();
        }
        ring=TrainProps.Thing("Moon ring",root,hoop,burst);
        for(int i=0;i<34;i++){var m=Glow(queue+4);motes.Add((world.Quad(root,m,"Mote"),m));}
    }
    // shade 0..1: the shadow. turn 0..1: how far the truth has spread.
    public void Update(float shade,float turn,bool bad,float time,bool calm){
        rock.SetFloat("_Shade",shade);rock.SetFloat("_Turn",turn);rock.SetFloat("_Bad",bad?1:0);rock.SetFloat("_Clock",calm?0:time);
        // three.js Euler (.12, turning, .16), z mirrored.
        float y=-.9f+(calm?0:time*.012f);
        ball.localRotation=Quaternion.AngleAxis(.12f*Mathf.Rad2Deg,Vector3.left)*Quaternion.AngleAxis(y*Mathf.Rad2Deg,Vector3.down)*Quaternion.AngleAxis(.16f*Mathf.Rad2Deg,Vector3.forward);
        var c=turn>0?bad?Bad:Good:Plain;
        float breath=calm?1:1+.07f*Mathf.Sin(time*1.5f);
        halo.color=Alpha(c,(.3f*(1-shade)+.12f*shade)*(1-turn)+.95f*turn*breath);
        wide.color=Alpha(c,.5f*turn*breath);
        ring.gameObject.SetActive(turn>0&&turn<1);
        ring.localScale=Vector3.one*(1+turn*1.5f);
        burst.color=Alpha(c,(1-turn)*.9f);
        var ember=TrainMood.Hex(bad?0xff8a3c:0xb4ffd2);
        bool on=turn>.3f&&!calm;
        for(int i=0;i<motes.Count;i++){
            var (q,m)=motes[i];
            q.gameObject.SetActive(on);
            if(!on)continue;
            float life=Mathf.Repeat(time*(bad?.2f:.1f)*(.7f+.6f*Noise(i,5.1))+Noise(i,9.7),1),a=Noise(i,12.98)*6.283f,r=.95f+life*(bad?.55f:.75f);
            q.localPosition=new Vector3(Mathf.Cos(a)*r+Mathf.Sin(time*.7f+i)*.04f,Mathf.Sin(a)*r+(bad?life*.45f:.1f*Mathf.Sin(time+i)),-.2f);
            q.localScale=Vector3.one*(bad?.028f:.042f)*(.7f+Noise(i,3.3));
            m.color=Alpha(ember,turn*Mathf.Sin(Mathf.PI*life));
        }
    }
}
#endif
