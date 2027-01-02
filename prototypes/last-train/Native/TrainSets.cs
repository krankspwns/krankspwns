#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Text;
using UnityEngine;
using UnityEngine.Rendering;

// The web version's baked rooms (station, hall, cabin, inner, lounge, exit), converted by
// Tools/export-sets.py. Meshes are cached once per room; every scene gets its own nodes and materials.
sealed class TrainSet {
    // One movable piece: a door leaf, the cabin seat, a lamp. `Set(u)` poses it from closed (0) to open (1).
    public sealed class Part {
        public string name;
        public Transform o;
        public Vector3 from,pivot,slide,axis;
        public float angle;
        public bool squash;
        public float open,want;
        public void Set(float u){
            open=u;
            o.localPosition=from+slide*u;
            if(squash)o.localScale=new Vector3(1-.58f*u,1,1);
            else if(angle!=0)o.localRotation=Quaternion.AngleAxis(angle*Mathf.Rad2Deg*u,axis);
        }
    }
    sealed class Piece { public string name; public Vector3 at; public List<(string material,Mesh mesh)> meshes=new(); }
    static readonly Dictionary<string,List<Piece>> meshes=new();
    static readonly Dictionary<string,Texture2D> atlases=new();
    static Shader baked;

    public readonly Transform root;
    public readonly Dictionary<string,Part> parts=new();
    public readonly List<Material> materials=new();
    readonly Dictionary<string,Material> byKey=new();

    static List<Piece> Read(string name){
        if(meshes.TryGetValue(name,out var cached))return cached;
        var asset=Resources.Load<TextAsset>("TrainSets/"+name);
        if(!asset)throw new InvalidOperationException("Train room "+name+" unavailable");
        var list=new List<Piece>();
        using(var packed=new MemoryStream(asset.bytes,false))
        using(var zip=new GZipStream(packed,CompressionMode.Decompress))
        using(var data=new MemoryStream()){
            zip.CopyTo(data);
            data.Position=0;
            using var r=new BinaryReader(data);
            if(Encoding.ASCII.GetString(r.ReadBytes(4))!="LTS1")throw new InvalidDataException(name);
            string Text()=>Encoding.UTF8.GetString(r.ReadBytes(r.ReadByte()));
            int nodes=r.ReadUInt16();
            for(int n=0;n<nodes;n++){
                var piece=new Piece{name=Text(),at=new Vector3(r.ReadSingle(),r.ReadSingle(),r.ReadSingle())};
                int subs=r.ReadUInt16();
                for(int s=0;s<subs;s++){
                    string material=Text();
                    int count=r.ReadInt32();
                    if(count<0||count>2000000)throw new InvalidDataException(name);
                    var v=new Vector3[count];var nor=new Vector3[count];var uv=new Vector2[count];
                    for(int i=0;i<count;i++)v[i]=new Vector3(r.ReadSingle(),r.ReadSingle(),r.ReadSingle());
                    for(int i=0;i<count;i++)nor[i]=new Vector3(r.ReadSByte(),r.ReadSByte(),r.ReadSByte())/127f;
                    for(int i=0;i<count;i++)uv[i]=new Vector2(r.ReadSingle(),r.ReadSingle());
                    int tris=r.ReadInt32();
                    if(tris<0||tris>6000000)throw new InvalidDataException(name);
                    var index=new int[tris];
                    for(int i=0;i<tris;i++){index[i]=r.ReadInt32();if((uint)index[i]>=(uint)count)throw new InvalidDataException(name);}
                    var mesh=new Mesh{name=name+" "+piece.name,indexFormat=count>65535?IndexFormat.UInt32:IndexFormat.UInt16};
                    mesh.vertices=v;mesh.normals=nor;mesh.uv=uv;mesh.triangles=index;
                    mesh.RecalculateBounds();
                    mesh.UploadMeshData(true);
                    piece.meshes.Add((material,mesh));
                }
                list.Add(piece);
            }
        }
        Resources.UnloadAsset(asset);
        meshes[name]=list;
        return list;
    }
    internal static Texture2D Picture(string name){
        if(atlases.TryGetValue(name,out var map))return map;
        map=Resources.Load<Texture2D>("TrainSets/"+name);
        if(!map)throw new InvalidOperationException("Train picture "+name+" unavailable");
        map.anisoLevel=4;
        return atlases[name]=map;
    }
    public TrainSet(string name,Transform parent){
        baked??=Resources.Load<Shader>("TrainBaked");
        if(!baked||!baked.isSupported)throw new InvalidOperationException("TrainBaked unavailable");
        root=new GameObject("Train room "+name).transform;
        root.SetParent(parent,false);
        foreach(var piece in Read(name)){
            var node=new GameObject(piece.name).transform;
            node.SetParent(root,false);
            node.localPosition=piece.at;
            foreach(var (material,mesh) in piece.meshes){
                var go=new GameObject(material);
                go.transform.SetParent(node,false);
                go.AddComponent<MeshFilter>().sharedMesh=mesh;
                var renderer=go.AddComponent<MeshRenderer>();
                renderer.shadowCastingMode=ShadowCastingMode.Off;
                renderer.receiveShadows=false;
                renderer.sharedMaterial=Finish(name,material);
            }
        }
        ReadParts(name);
    }
    Material Finish(string set,string material){
        if(byKey.TryGetValue(material,out var m))return m;
        int dash=material.IndexOf('-');
        string atlas=dash<0?material:material.Substring(0,dash),kind=dash<0?"matte":material.Substring(dash+1);
        m=new Material(baked){name=material,mainTexture=Picture(set+"-"+atlas)};
        // Only the station, the corridor and the ending pick up the room around them (polish() in last-train-sets.js).
        bool polished=set is "station" or "ending" or "hall" or "inner";
        m.SetFloat("_Sheen",!polished?0:kind=="brass"?.4f:kind=="gloss"?.05f:0);
        m.SetFloat("_Edge",polished&&kind=="gloss"?.26f:0);
        m.SetFloat("_Glow",kind=="glow"?2.5f:1);
        byKey[material]=m;materials.Add(m);
        return m;
    }
    // {"Label": {"pivot":[..], "slide":[..], "turn": null | "squash" | [[x,y,z], radians]}}
    void ReadParts(string name){
        var asset=Resources.Load<TextAsset>("TrainSets/"+name+"-parts");
        if(!asset)return;
        var table=RoomJson.Parse(asset.text) as Dictionary<string,object>;
        Resources.UnloadAsset(asset);
        if(table==null)return;
        foreach(var (label,value) in table){
            var info=value as Dictionary<string,object>;
            var node=root.Find("part "+label);
            if(info==null||!node)continue;
            var part=new Part{name=label,o=node,from=node.localPosition,pivot=TrainJson.Vector(info,"pivot"),slide=TrainJson.Vector(info,"slide")};
            if(info.TryGetValue("turn",out var turn)){
                if(turn is string s&&s=="squash")part.squash=true;
                else if(turn is List<object> pair&&pair.Count==2&&pair[0] is List<object> a&&a.Count==3){
                    part.axis=new Vector3(Convert.ToSingle(a[0]),Convert.ToSingle(a[1]),Convert.ToSingle(a[2]));
                    part.angle=Convert.ToSingle(pair[1]);
                }
            }
            parts[label]=part;
        }
    }
    // Dark boards at this height mirror the scene above them.
    // only names the one atlas that is varnished; the rest of the room stays matte.
    public void Wet(float amount,float floor=0,string only=null){foreach(var m in materials){m.SetFloat("_Wet",only==null||m.name==only||m.name.StartsWith(only+"-",StringComparison.Ordinal)?amount:0);m.SetFloat("_Floor",floor);}}
    public void Show(bool on)=>root.gameObject.SetActive(on);
    public void Dispose(){
        foreach(var m in materials)UnityEngine.Object.Destroy(m);
        UnityEngine.Object.Destroy(root.gameObject);
    }
}

static class TrainJson {
    public static Vector3 Vector(Dictionary<string,object> d,string key)=>
        d.TryGetValue(key,out var v)&&v is List<object> l&&l.Count==3?
            new Vector3(Convert.ToSingle(l[0]),Convert.ToSingle(l[1]),Convert.ToSingle(l[2])):Vector3.zero;
}
#endif
