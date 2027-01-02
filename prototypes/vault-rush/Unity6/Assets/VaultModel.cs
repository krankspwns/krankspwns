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
            root.localScale=Vector3.one;root.gameObject.SetActive(true);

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
        // Room players keep their selected outfit on both maps. Preserve comparison runs.
        if(!(Encounter.DressedPlayers&&LoadDressed(id)))foreach(var _ in BodySteps(id,false)){}
        Rest();
    }
    // Finished with this one. The first of each kind is what others are copied from, so it is only put away.
    public void Drop(){
        Highlight(null);
        if(templates.ContainsValue(this)){root.gameObject.SetActive(false);root.localScale=Vector3.one;}
        else UnityEngine.Object.Destroy(root.gameObject);
    }
    // The space it takes at rest. Bare leaves out a headpiece of its own.
    public Bounds Span(bool bare){
        var all=new Bounds();bool any=false;var hat=bare&&kit!=null&&kit.headpiece>=0?bones[kit.headpiece]:null;
        foreach(var part in root.GetComponentsInChildren<Renderer>(false)){
            if(hat&&part.transform.IsChildOf(hat))continue;
            var mesh=part is SkinnedMeshRenderer skin?skin.sharedMesh:part.GetComponent<MeshFilter>().sharedMesh;var b=mesh.bounds;var m=part.transform.localToWorldMatrix;
            for(int i=0;i<8;i++){
                var p=m.MultiplyPoint3x4(new Vector3((i&1)==0?b.min.x:b.max.x,(i&2)==0?b.min.y:b.max.y,(i&4)==0?b.min.z:b.max.z));
                if(any)all.Encapsulate(p);else{all=new Bounds(p,Vector3.zero);any=true;}
            }
        }
        return all;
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
    // The classic map's four islands, each built in its own corner. A match deals them to other corners (map.js, scenery.js).
    Transform[] islands;
    const float IslandAt=31,IslandReach=14.5f;
    public static int IslandOf(float x,float webZ)=>new Vector2(Mathf.Abs(x)-IslandAt,Mathf.Abs(webZ)-IslandAt).magnitude>IslandReach?-1:
        webZ>0?x>0?0:1:x<0?2:3;
    // The island a mesh belongs to, or -1 when it is shared between corners or is not on one.
    static int Home(Vector3[] v,Vector3 origin){
        int home=-1;
        foreach(var p in v){
            int i=IslandOf(p.x+origin.x,-p.z-origin.z);
            if(i<0||i==home)continue;
            if(home>=0)return -1;
            home=i;
        }
        return home;
    }
    public void Deal(int[] tricks){
        if(islands==null)return;
        for(int corner=0;corner<4;corner++){
            int kind=tricks!=null&&tricks.Length==4?tricks[corner]&3:corner;
            islands[kind].localRotation=Quaternion.Euler(0,(corner-kind)*90,0);
        }
    }
#if UNITY_WEBGL && !UNITY_EDITOR
    private VaultModel(){}
    public static VaultModel EmptyCourt()=>new VaultModel();
    public System.Collections.IEnumerator BuildCourt(){
        foreach(var step in BodySteps("classic",true))yield return null;
        Rest();
        if(enhanced)templates["classic"]=this;
    }
#endif
    // Native constructors drain these same steps synchronously. The browser
    // returns control to the player loop at bounded points in the heavy loops.
    System.Collections.Generic.IEnumerable<int> BodySteps(string id,bool staged)
    {
        root = new GameObject(id).transform;
        bool classic = id == "classic";
        // Exported models are single-member gzip files. Use the bounded
        // uncompressed size hint to avoid oversized or repeated buffer growth.
#if UNITY_WEBGL && !UNITY_EDITOR
        var packed=VaultBrowser.Files.TryGetValue(id,out var bytes)?bytes:Resources.Load<TextAsset>(id).bytes;
#else
        var packed=Resources.Load<TextAsset>(id).bytes;
#endif
        int size=packed.Length>=18?BitConverter.ToInt32(packed,packed.Length-4):0;
        using var data=new MemoryStream(size>0&&size<=128*1024*1024?size:0);
        using var source=new MemoryStream(packed);
        using var zip = new GZipStream(source, CompressionMode.Decompress);
        var slice=System.Diagnostics.Stopwatch.StartNew();
        if(staged){
            var block=new byte[128*1024];
            int read;
            while((read=zip.Read(block,0,block.Length))>0){
                data.Write(block,0,read);
                if(slice.ElapsedMilliseconds>=9){yield return 0;slice.Restart();}
            }
            yield return 0;slice.Restart();
        }else zip.CopyTo(data);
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
        var textures = new Texture2D[header.textures.Length];
        for(int t=0;t<textures.Length;t++){
            int length=header.textures[t];
            var tex = new Texture2D(2, 2, TextureFormat.RGBA32, true);
            if (!tex.LoadImage(r.ReadBytes(length), true)) throw new InvalidDataException(id);
            if (classic) {
                tex.anisoLevel=polish?8:4;
                if(polish) tex.filterMode=FilterMode.Trilinear;
            }
            textures[t]=tex;
            if(staged){yield return 0;slice.Restart();}
        }
        var shader = Resources.Load<Shader>(classic ? (polish?"Terraces":"Citadel") :
            polish ? "Hero" : enhanced?"Enhanced":"VaultTint");
        if(classic){
            islands=new Transform[4];
            for(int i=0;i<4;i++){islands[i]=new GameObject("Island "+i).transform;islands[i].SetParent(root,false);}
        }
        foreach (var part in header.meshes)
        {
            if(staged&&slice.ElapsedMilliseconds>=9){yield return 0;slice.Restart();}
            var target = new GameObject(id + " mesh").transform;
            target.SetParent(bones[part.node], false);
            int n = part.count;
            var v = new Vector3[n];
            var normals = new Vector3[n];
            var colors = new Color[n];
            var uv = new Vector2[n];
            var weights = part.skin ? new BoneWeight[n] : null;
            var origin = target.position;
            if(staged&&classic&&!part.skin){
                // The exporter stores unskinned vertices as twelve little-endian floats.
                // Copy in blocks instead of invoking BinaryReader for every component.
                var values=new float[12*Math.Min(n,8192)];
                for(int start=0;start<n;start+=8192){
                    int count=Math.Min(8192,n-start),length=count*48;
                    Buffer.BlockCopy(data.GetBuffer(),(int)data.Position,values,0,length);
                    data.Position+=length;
                    for(int j=0;j<count;j++){
                        int k=j*12,i=start+j;
                        v[i]=new Vector3(values[k],values[k+1],-values[k+2])-origin;
                        normals[i]=new Vector3(values[k+3],values[k+4],-values[k+5]);
                        colors[i]=new Color(values[k+6],values[k+7],values[k+8],values[k+9]);
                        uv[i]=new Vector2(values[k+10],values[k+11]);
                    }
                    if(staged&&slice.ElapsedMilliseconds>=9){yield return 0;slice.Restart();}
                }
            }else for (int i = 0; i < n; i++)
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
            if(classic){int home=Home(v,origin);if(home>=0)target.SetParent(islands[home],true);}
            var indices = new int[part.tri];
            if(staged){
                Buffer.BlockCopy(data.GetBuffer(),(int)data.Position,indices,0,indices.Length*4);
                data.Position+=indices.Length*4;
                for(int i=0;i<indices.Length;i+=3)(indices[i+1],indices[i+2])=(indices[i+2],indices[i+1]);
            }else for (int i = 0; i < indices.Length; i+=3)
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
                // Which of the web's materials this was: the export kept its metalness, picture and shadow.
                var (rough,kind)=part.glow>.5f?(1f,6):part.style==3?(1f,5):part.style==1?(.9f,4):part.texture==0?(part.shadow?.82f:.78f,part.shadow?0:1):part.texture==1?(1f,0):part.texture==2?(.46f,0):
                    part.texture==3?(.92f,3):Mathf.Abs(part.metal-.27f)<.005f?(.31f,2):part.metal>.95f?(.27f,0):part.metal>.8f?(.42f,0):part.metal>.5f?(.27f,0):part.metal>.35f?(.33f,0):part.metal>.3f?(.32f,0):part.metal>.2f?(.06f,0):part.metal>.1f?(.19f,0):(.83f,0);
                mat.SetFloat("_Rough",rough);mat.SetFloat("_Kind",kind);
                mat.SetFloat("_Cull",part.twoSided?0:2);
                if (!part.shadow) renderer.shadowCastingMode=ShadowCastingMode.Off;
                mesh.UploadMeshData(true);
            }
            renderer.sharedMaterial = mat;
        }
        if (data.Position != data.Length) throw new InvalidDataException(id);
    }
}
