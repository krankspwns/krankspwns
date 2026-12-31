using System;
using System.IO;
using System.IO.Compression;
using System.Text;
using UnityEngine;
using UnityEngine.Rendering;

// Exporter writes rest transforms in world space. Mirror Z once at import.
public partial class VaultModel
{
    [Serializable] class Node { public string name; public int parent; public float[] pos; }
    [Serializable] class Part { public int node, count, tri, texture, glow; public int style; public bool skin, twoSided, shadow; public float metal; }
    [Serializable] class Header { public Node[] nodes; public Part[] meshes; public int[] textures; }
    public Transform root;
    Transform[] bones;
    public Transform Joint(string name) => Array.Find(bones, b => b.name == name);
    static Vector3 Read3(BinaryReader r) => new Vector3(r.ReadSingle(), r.ReadSingle(), -r.ReadSingle());

    public static bool enhanced, polish;
    public static void ResetTemplates()=>templates.Clear();
    static readonly System.Collections.Generic.Dictionary<string,VaultModel> templates=new();
    public VaultModel(string id)
    {
        if(enhanced && templates.TryGetValue(id,out var original)){
            root=UnityEngine.Object.Instantiate(original.root.gameObject).transform;

            // Templates may currently be the controlled player. Never inherit
            // the owner's additional silhouette material on another character.
            if(original.highlighted)foreach(var part in root.GetComponentsInChildren<Renderer>(true))
                part.sharedMaterials=new[]{part.sharedMaterial};
            // Map by hierarchy indices. Repeated eye and socket names are intentional.
            Transform Counterpart(Transform t)=>t==original.root?root:Counterpart(t.parent).GetChild(t.GetSiblingIndex());
            bones=Array.ConvertAll(original.bones,Counterpart);
            kit=original.kit;Rest();
            return;
        }
        if(enhanced) templates[id]=this;
        // A finished body when the HD map is on. The older look stays for comparison runs.
        if(!(Encounter.HdOn&&LoadDressed(id)))LoadBody(id);
        Rest();
    }
    bool highlighted;
    public void Highlight(Material mask){
        if(highlighted==(mask!=null))return;
        highlighted=mask!=null;
        foreach(var part in root.GetComponentsInChildren<Renderer>(true)){
            var normal=part.sharedMaterial;
            part.sharedMaterials=highlighted?new[]{normal,mask}:new[]{normal};
        }
    }
    void LoadBody(string id)
    {
        root = new GameObject(id).transform;
        bool classic = id == "classic";
        // Exported models are single-member gzip files. Use the bounded
        // uncompressed size hint to avoid oversized or repeated buffer growth.
        var packed=Resources.Load<TextAsset>(id).bytes;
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
            if (classic) {
                tex.anisoLevel=polish?8:4;
                if(polish) tex.filterMode=FilterMode.Trilinear;
            }
            return tex;
        });
        var shader = Resources.Load<Shader>(classic ? (polish?"Terraces":"Citadel") :
            polish ? "Hero" : enhanced?"Enhanced":"VaultTint");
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
            if(classic && polish) Garden.Shape(target,mesh,v,normals,colors,indices,part.style,part.texture,part.glow!=0);
            bool stream=classic && polish && part.style==2;
            var mat = new Material(stream?Resources.Load<Shader>("Rapids"):shader);
            renderer.sharedMaterial=mat;
            if(stream){
                renderer.shadowCastingMode=ShadowCastingMode.Off;
                mesh.UploadMeshData(true);
                continue;
            }
            if(polish && id=="golden")mat.SetFloat("_Guardian",1);
            if (part.texture >= 0) mat.SetTexture("_BaseMap", textures[part.texture]);
            mat.SetFloat("_Metal", part.metal);
            mat.SetFloat("_Glow", part.glow);
            if (classic)
            {
                mat.SetFloat("_Style",part.style);
                mat.SetFloat("_Cull",part.twoSided?0:2);
                if (!part.shadow) renderer.shadowCastingMode=ShadowCastingMode.Off;
                mesh.UploadMeshData(true);
            }
            renderer.sharedMaterial = mat;
        }
        if (data.Position != data.Length) throw new InvalidDataException(id);
    }
}
