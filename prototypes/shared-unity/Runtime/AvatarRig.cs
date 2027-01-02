using System;
using System.IO;
using System.IO.Compression;
using System.Text;
using UnityEngine;
using UnityEngine.Rendering;

// Exporter writes rest transforms in world space. Mirror Z once at import.
public partial class AvatarRig
{
    [Serializable] class Node { public string name; public int parent; public float[] pos; }
    [Serializable] class Part { public int node, count, tri, texture, glow; public int style; public bool skin, twoSided, shadow; public float metal; }
    [Serializable] class Header { public Node[] nodes; public Part[] meshes; public int[] textures; }
    public Transform root;
    readonly System.Collections.Generic.List<UnityEngine.Object> assets=new();
    public void Dispose(){
        foreach(var asset in assets)UnityEngine.Object.Destroy(asset);
        if(root)UnityEngine.Object.Destroy(root.gameObject);
    }
    Transform[] bones;
    public Transform Joint(string name) => Array.Find(bones, b => b.name == name);
    static Vector3 Read3(BinaryReader r) => new Vector3(r.ReadSingle(), r.ReadSingle(), -r.ReadSingle());

    public AvatarRig(string id):this(id,"Roster/"){}
    // The same avatar with the web version's materials, for scenes that light it with this shader.
    internal AvatarRig(string id,Shader finish):this(id,"Roster/",finish){}
    internal static AvatarRig Accessory(int index)=>new AvatarRig(GearCatalog.Items[index].id,"Gear/");
    AvatarRig(string id,string folder,Shader surface=null)
    {
        using var finish=surface?AvatarFinish.For(id,surface):null;
        root = new GameObject(id).transform;
        id=folder+id;
        // Exported models are single-member gzip files. Use the bounded
        // uncompressed size hint to avoid oversized or repeated buffer growth.
#if UNITY_WEBGL && !UNITY_EDITOR
        var packed=folder=="Roster/"?PartyTable.WebModels[id.Substring(folder.Length)]:Resources.Load<TextAsset>(id).bytes;
#else
        var packed=Resources.Load<TextAsset>(id).bytes;
#endif
        int size=packed.Length>=18?BitConverter.ToInt32(packed,packed.Length-4):0;
        using var data=new MemoryStream(size>0&&size<=128*1024*1024?size:0);
        using var source=new MemoryStream(packed);
        using var zip = new GZipStream(source, CompressionMode.Decompress);
        zip.CopyTo(data);
        int end = Array.IndexOf(data.GetBuffer(), (byte)10);
        var header = JsonUtility.FromJson<Header>(Encoding.UTF8.GetString(data.GetBuffer(), 0, end));
        data.Position = end + 1;
        using var r = new BinaryReader(data);
        bones = new Transform[header.nodes.Length];
        for (int i = 0; i < bones.Length; i++)
        {
            var node = header.nodes[i];
            var t = bones[i] = new GameObject(node.name).transform;
            t.SetParent(node.parent < 0 ? root : bones[node.parent], false);
            t.position = new Vector3(node.pos[0], node.pos[1], -node.pos[2]);
        }
        var textures = Array.ConvertAll(header.textures, length => {
            var tex = new Texture2D(2, 2, TextureFormat.RGBA32, true);
            if (!tex.LoadImage(r.ReadBytes(length), true)) throw new InvalidDataException(id);
            assets.Add(tex);
            return tex;
        });
        var shader = Resources.Load<Shader>("PartyFabric");
        if(finish!=null){assets.AddRange(finish.Maps);if(finish.Parts!=header.meshes.Length)throw new InvalidDataException(id+" finish");}
        var parents=Array.ConvertAll(header.nodes,node=>node.parent);
        int place=0;
        foreach (var part in header.meshes)
        {
            var target = new GameObject(id + " mesh").transform;
            target.SetParent(bones[part.node], false);
            int n = part.count;
            var v = new Vector3[n];
            var normals = new Vector3[n];
            var colors = new Color[n];
            var uv = new Vector2[n];
            var weights = part.skin ? new BoneWeight[n] : null;
            var origin = target.position;
            for (int i = 0; i < n; i++)
            {
                v[i] = Read3(r) - origin;
                normals[i] = Read3(r);
                colors[i] = new Color(r.ReadSingle(), r.ReadSingle(), r.ReadSingle(), r.ReadSingle());
                uv[i] = new Vector2(r.ReadSingle(), r.ReadSingle());
                if (part.skin) weights[i] = new BoneWeight {
                    boneIndex0=(int)r.ReadSingle(), boneIndex1=(int)r.ReadSingle(),
                    boneIndex2=(int)r.ReadSingle(), boneIndex3=(int)r.ReadSingle(),
                    weight0=r.ReadSingle(), weight1=r.ReadSingle(), weight2=r.ReadSingle(), weight3=r.ReadSingle()
                };
            }
            var indices = new int[part.tri];
            for (int i = 0; i < indices.Length; i+=3)
            {
                indices[i] = r.ReadInt32();
                indices[i+2] = r.ReadInt32();
                indices[i+1] = r.ReadInt32();
            }
            var mesh = new Mesh { indexFormat=IndexFormat.UInt32, vertices=v, normals=normals,
                                  colors=colors, uv=uv, triangles=indices };
            Renderer renderer;
            if (part.skin)
            {
                mesh.bindposes = Array.ConvertAll(bones, b => b.worldToLocalMatrix * target.localToWorldMatrix);
                mesh.boneWeights = weights;
                var skin = target.gameObject.AddComponent<SkinnedMeshRenderer>();
                skin.bones = bones;
                skin.sharedMesh = mesh;
                skin.updateWhenOffscreen = true;
                renderer = skin;
            }
            else
            {
                target.gameObject.AddComponent<MeshFilter>().sharedMesh = mesh;
                renderer = target.gameObject.AddComponent<MeshRenderer>();
            }
            var paint=part.texture>=0?textures[part.texture]:null;
            var mat=finish!=null?finish.Dress(place,part.node,parents,mesh,v,normals,origin,colors,paint):new Material(shader);
            place++;
            if(finish==null){
                if(paint)mat.mainTexture=paint;
                mat.SetFloat("_Metal",part.metal);
            }
            assets.Add(mesh);assets.Add(mat);
            renderer.sharedMaterial=mat;
            mesh.UploadMeshData(true);
        }
    }
}
