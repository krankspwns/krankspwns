using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Text;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

// Avatars with the web game's finish. The body comes from the shared roster file, and "<id>-finish" adds
// what that leaves out: bump and glow maps, shine, cloth, the rig's own resting pose, its moves and how
// each accessory sits. Made by Tools/avatars/finish.cjs. Web axes are mirrored once, here.
public partial class VaultModel
{
    [Serializable] class Picture { public bool data; public int size; }
    [Serializable] class Bone { public string name; public float[] at,turn,size; }
    [Serializable] class Look { public int node,count,tri,glow,bump,cloth; public int @base=-1; public float rough,metal,depth; public float[] emit,scarf; public bool both,clear,laid,fade; }
    [Serializable] class Track { public int node,kind,keys; [NonSerialized] public float[] times,values; }
    [Serializable] class Clip { public string name; public float length,stride; public Track[] tracks; }
    [Serializable] class Fit { public string name; public int node; public float[] at,turn,size; public bool bare; }
    [Serializable] class Finish { public Bone[] nodes; public Look[] parts; public Clip[] clips; public Fit[] fits; public int headpiece=-1; public Picture[] maps; }

    // The web game stands everyone 1.85 tall. The shared files are 1.6.
    const float Taller=1.85f/1.6f;
    static Shader solidLook,clearLook; static Texture2DArray cloth;
    Finish kit; Transform worn; float[] clock; Vector3[] basePos,baseSize; Quaternion[] baseTurn;
    public bool Dressed=>kit!=null;

    static MemoryStream Unzip(string name)
    {
        byte[] packed;
#if UNITY_WEBGL && !UNITY_EDITOR
        if(!VaultBrowser.Files.TryGetValue(name,out packed))
#endif
        {
            var asset=Resources.Load<TextAsset>(name);if(!asset)return null;
            packed=asset.bytes;
        }
        var data=new MemoryStream(Max(0,BitConverter.ToInt32(packed,packed.Length-4)));
        using(var zip=new GZipStream(new MemoryStream(packed),CompressionMode.Decompress))zip.CopyTo(data);
        return data;
    }
    static T Head<T>(MemoryStream data)
    {
        int end=Array.IndexOf(data.GetBuffer(),(byte)10);data.Position=end+1;
        return JsonUtility.FromJson<T>(Encoding.UTF8.GetString(data.GetBuffer(),0,end));
    }
    static float[] Floats(BinaryReader r,int n){var a=new float[n];Buffer.BlockCopy(r.ReadBytes(4*n),0,a,0,4*n);return a;}
    static Texture2D Paint(byte[] bytes,bool data)
    {
        var t=new Texture2D(2,2,TextureFormat.RGBA32,true,data){wrapMode=TextureWrapMode.Repeat,filterMode=FilterMode.Trilinear,anisoLevel=2};
        if(!t.LoadImage(bytes,true))throw new InvalidDataException("avatar picture");
        return t;
    }
    static Vector3 Spot(float[] a,int i=0)=>new(a[i],a[i+1],-a[i+2]);
    static Vector3 Size(float[] a,int i=0)=>new(a[i],a[i+1],a[i+2]);
    static Quaternion Turn(float[] a,int i=0)=>new(-a[i],-a[i+1],a[i+2],a[i+3]);

    static void LoadCloth()
    {
        if(cloth)return;
        solidLook=Resources.Load<Shader>("HD/HdRunner");clearLook=Resources.Load<Shader>("HD/HdRunnerVeil");
        using var data=Unzip("Roster/cloth");var all=data.ToArray();const int layer=128*128*4;
        cloth=new Texture2DArray(128,128,all.Length/layer,TextureFormat.RGBA32,true,true){wrapMode=TextureWrapMode.Repeat,filterMode=FilterMode.Trilinear,anisoLevel=4};
        for(int i=0;i<all.Length/layer;i++){var one=new byte[layer];Buffer.BlockCopy(all,i*layer,one,0,layer);cloth.SetPixelData(one,0,i);}
        cloth.Apply(true);Shader.SetGlobalTexture("_HdCloth",cloth);
    }
    static Material Surface(Look p,Texture2D colour,Texture2D[] maps)
    {
        var m=new Material(p.clear?clearLook:solidLook);
        if(colour)m.SetTexture("_BaseMap",colour);
        m.SetFloat("_Rough",p.rough);m.SetFloat("_Metal",p.metal);m.SetVector("_Emit",new Vector4(p.emit[0],p.emit[1],p.emit[2]));
        if(p.bump>=0){m.SetTexture("_BumpMap",maps[p.bump]);m.SetFloat("_Bump",p.depth);}
        if(p.glow>=0){m.SetTexture("_GlowMap",maps[p.glow]);m.SetFloat("_Glow",1);}
        m.SetFloat("_Solid",p.cloth);m.SetFloat("_Laid",p.laid?1:0);m.SetFloat("_Cull",p.both?0:2);
        if(p.scarf!=null&&p.scarf.Length==3)m.SetVector("_Scarf",new Vector4(p.scarf[0],p.scarf[1],p.scarf[2],1));
        return m;
    }
    static Mesh Shape(Vector3[] v,Vector3[] n,Color[] c,Vector2[] uv,int[] ids)
    {
        var mesh=new Mesh{indexFormat=v.Length>65535?IndexFormat.UInt32:IndexFormat.UInt16};
        mesh.SetVertices(v);mesh.SetNormals(n);mesh.SetColors(c);mesh.SetUVs(0,uv);mesh.SetTriangles(ids,0);mesh.RecalculateBounds();return mesh;
    }
    static int[] Corners(BinaryReader r,int count)
    {
        var ids=new int[count];for(int i=0;i<count;i+=3){ids[i]=r.ReadInt32();ids[i+2]=r.ReadInt32();ids[i+1]=r.ReadInt32();}return ids;
    }

    bool LoadDressed(string id)
    {
        using var extra=Unzip(id+"-finish");if(extra==null)return false;
        LoadCloth();
        kit=Head<Finish>(extra);using var more=new BinaryReader(extra);
        var maps=Array.ConvertAll(kit.maps,m=>Paint(more.ReadBytes(m.size),m.data));
        using var data=Unzip(id);var body=Head<Header>(data);using var r=new BinaryReader(data);
        root=new GameObject(id).transform;bones=new Transform[body.nodes.Length];
        for(int i=0;i<bones.Length;i++){
            var t=bones[i]=new GameObject(body.nodes[i].name).transform;var b=kit.nodes[i];
            t.SetParent(body.nodes[i].parent<0?root:bones[body.nodes[i].parent],false);
            t.localPosition=Spot(b.at)*(i==0?Taller:1);t.localRotation=Turn(b.turn);t.localScale=Size(b.size)*(i==0?Taller:1);
        }
        int arm=Array.FindIndex(bones,b=>b.name=="Arm_R"),palm=Array.FindIndex(bones,b=>b.name=="HandSocket_R"),elbow=arm>=0&&palm>=0&&bones[palm].parent==bones[arm]?AddElbow(arm,palm):-1;
        var colours=Array.ConvertAll(body.textures,n=>Paint(r.ReadBytes(n),false));
        for(int k=0;k<kit.parts.Length;k++){
            var part=body.meshes[k];var look=kit.parts[k];int n=part.count;var home=bones[part.node];
            var v=new Vector3[n];var normals=new Vector3[n];var c=new Color[n];var uv=new Vector2[n];var weights=part.skin?new BoneWeight[n]:null;
            // Stored where they stand at rest, so bring each point back into its own bone's space.
            Matrix4x4 into=home.worldToLocalMatrix*root.localToWorldMatrix,bend=(root.worldToLocalMatrix*home.localToWorldMatrix).transpose;
            for(int i=0;i<n;i++){
                v[i]=into.MultiplyPoint3x4(Read3(r)*Taller);normals[i]=bend.MultiplyVector(Read3(r)).normalized;
                c[i]=new Color(r.ReadSingle(),r.ReadSingle(),r.ReadSingle(),r.ReadSingle());uv[i]=new Vector2(r.ReadSingle(),r.ReadSingle());
                if(part.skin)weights[i]=new BoneWeight{boneIndex0=(int)r.ReadSingle(),boneIndex1=(int)r.ReadSingle(),boneIndex2=(int)r.ReadSingle(),boneIndex3=(int)r.ReadSingle(),
                    weight0=r.ReadSingle(),weight1=r.ReadSingle(),weight2=r.ReadSingle(),weight3=r.ReadSingle()};
            }
            if(look.fade){var thin=Floats(more,n);for(int i=0;i<n;i++)c[i].a*=thin[i];}
            var mesh=Shape(v,normals,c,uv,Corners(r,part.tri));
            if(look.laid){var lay=Floats(more,3*n);var at=new Vector3[n];for(int i=0;i<n;i++)at[i]=Size(lay,3*i);mesh.SetUVs(1,at);}
            if(look.cloth>=0||look.scarf!=null&&look.scarf.Length==3){
                mesh.SetUVs(2,Array.ConvertAll(v,p=>new Vector3(p.x,p.y,-p.z)));mesh.SetUVs(3,Array.ConvertAll(normals,p=>new Vector3(p.x,p.y,-p.z)));
            }
            if(part.skin)for(int i=0;i<n;i++)Whole(ref weights[i]);
            bool sleeve=!part.skin&&elbow>=0&&home.IsChildOf(bones[arm])&&!home.IsChildOf(bones[palm]);
            if(elbow>=0&&(part.skin||sleeve)){
                // Past the middle of the arm, hand each point over to the forearm.
                var toArm=bones[arm].worldToLocalMatrix*home.localToWorldMatrix;var axis=bones[elbow].localPosition*2;float reach=axis.sqrMagnitude;weights??=new BoneWeight[n];
                for(int i=0;i<n;i++){
                    float past=Smooth(.38f,.62f,Vector3.Dot(toArm.MultiplyPoint3x4(v[i]),axis)/reach);
                    if(sleeve)weights[i]=new BoneWeight{boneIndex0=arm,boneIndex1=elbow,weight0=1-past,weight1=past};else Bend(ref weights[i],arm,elbow,past);
                }
            }
            var target=new GameObject("Skin").transform;target.SetParent(home,false);Renderer drawn;
            if(part.skin||sleeve){
                mesh.bindposes=Array.ConvertAll(bones,b=>b.worldToLocalMatrix*target.localToWorldMatrix);mesh.boneWeights=weights;
                var skin=target.gameObject.AddComponent<SkinnedMeshRenderer>();skin.bones=bones;skin.sharedMesh=mesh;skin.updateWhenOffscreen=true;drawn=skin;
            }else{target.gameObject.AddComponent<MeshFilter>().sharedMesh=mesh;drawn=target.gameObject.AddComponent<MeshRenderer>();}
            drawn.sharedMaterial=Surface(look,part.texture>=0?colours[part.texture]:null,maps);
            if(look.clear)drawn.shadowCastingMode=ShadowCastingMode.Off;
        }
        foreach(var clip in kit.clips)foreach(var t in clip.tracks){t.times=Floats(more,t.keys);t.values=Floats(more,t.keys*(t.kind==1?4:3));}
        if(data.Position!=data.Length||extra.Position!=extra.Length)throw new InvalidDataException(id);
        return true;
    }
    // Avatars have one joint per arm. A thrown spear needs an elbow, so split the right arm halfway, as the web does.
    int AddElbow(int arm,int palm)
    {
        var at=kit.nodes[palm].at;var half=new[]{at[0]*.5f,at[1]*.5f,at[2]*.5f};int id=bones.Length;
        var joint=new GameObject("Elbow_R").transform;joint.SetParent(bones[arm],false);joint.localPosition=Spot(half);
        Array.Resize(ref bones,id+1);bones[id]=joint;Array.Resize(ref kit.nodes,id+1);
        kit.nodes[id]=new Bone{name="Elbow_R",at=half,turn=new[]{0f,0,0,1},size=new[]{1f,1,1}};
        bones[palm].SetParent(joint,false);kit.nodes[palm].at=half;bones[palm].localPosition=Spot(half);
        return id;
    }
    // Stored weights are rounded, and any shortfall pulls a point toward the world's centre. Make each set add up to one.
    static void Whole(ref BoneWeight w)
    {
        float sum=w.weight0+w.weight1+w.weight2+w.weight3;if(sum<=0){w.weight0=1;return;}
        w.weight0/=sum;w.weight1/=sum;w.weight2/=sum;w.weight3/=sum;
    }
    static void Bend(ref BoneWeight w,int arm,int elbow,float past)
    {
        if(past<=0)return;
        Span<int> bone=stackalloc[]{w.boneIndex0,w.boneIndex1,w.boneIndex2,w.boneIndex3};Span<float> share=stackalloc[]{w.weight0,w.weight1,w.weight2,w.weight3};
        for(int k=0;k<4;k++){
            if(share[k]<=0||bone[k]!=arm)continue;
            int free=0;while(free<4&&share[free]>0)free++;
            if(past>=1||free==4){if(past>=.5f)bone[k]=elbow;}
            else{bone[free]=elbow;share[free]=share[k]*past;share[k]*=1-past;}
            break;
        }
        w=new BoneWeight{boneIndex0=bone[0],boneIndex1=bone[1],boneIndex2=bone[2],boneIndex3=bone[3],weight0=share[0],weight1=share[1],weight2=share[2],weight3=share[3]};
    }
    // Copies share the kit and start bare-headed.
    void Rest()
    {
        if(kit==null)return;
        basePos=Array.ConvertAll(kit.nodes,b=>Spot(b.at));baseTurn=Array.ConvertAll(kit.nodes,b=>Turn(b.turn));baseSize=Array.ConvertAll(kit.nodes,b=>Size(b.size));
        basePos[0]*=Taller;baseSize[0]*=Taller;
        clock=new float[kit.clips.Length];
        foreach(var b in bones){var old=b.Find("Worn");if(old)UnityEngine.Object.DestroyImmediate(old.gameObject);}
        if(kit.headpiece>=0)bones[kit.headpiece].gameObject.SetActive(true);
    }

    sealed class Accessory { public Mesh[] shapes; public Material[] looks; public bool[] clear; }
    static readonly Dictionary<string,Accessory> rack=new();
    // Loads an accessory before it is first worn, so the frame that shows it doesn't pay for it.
    // The runner shaders first: Take builds the accessory's materials from them (hd-play-004).
    public static void Ready(string name){LoadCloth();Take(name);}
    static Accessory Take(string name)
    {
        if(rack.TryGetValue(name,out var a))return a;
        using var data=Unzip("Roster/worn-"+name);if(data==null)return null;
        var head=Head<Finish>(data);using var r=new BinaryReader(data);var maps=Array.ConvertAll(head.maps,m=>Paint(r.ReadBytes(m.size),m.data));int count=head.parts.Length;
        a=rack[name]=new Accessory{shapes=new Mesh[count],looks=new Material[count],clear=new bool[count]};
        for(int k=0;k<count;k++){
            var p=head.parts[k];var v=new Vector3[p.count];var n=new Vector3[p.count];var c=new Color[p.count];var uv=new Vector2[p.count];
            for(int i=0;i<p.count;i++){v[i]=Read3(r);n[i]=Read3(r);c[i]=new Color(r.ReadSingle(),r.ReadSingle(),r.ReadSingle(),r.ReadSingle());uv[i]=new Vector2(r.ReadSingle(),r.ReadSingle());}
            a.shapes[k]=Shape(v,n,c,uv,Corners(r,p.tri));a.looks[k]=Surface(p,p.@base>=0?maps[p.@base]:null,maps);a.clear[k]=p.clear;
        }
        return a;
    }
    // Only ever called with what the server says this seat is wearing.
    public void Wear(string name)
    {
        if(kit==null||string.IsNullOrEmpty(name))return;
        var fit=Array.Find(kit.fits,f=>f.name==name);if(fit==null)return;
        var gear=Take(name);if(gear==null)return;
        worn=new GameObject("Worn").transform;worn.SetParent(bones[fit.node],false);
        worn.localPosition=Spot(fit.at);worn.localRotation=Turn(fit.turn);worn.localScale=Size(fit.size);
        for(int k=0;k<gear.shapes.Length;k++){
            var piece=new GameObject("Piece").transform;piece.SetParent(worn,false);
            piece.gameObject.AddComponent<MeshFilter>().sharedMesh=gear.shapes[k];var drawn=piece.gameObject.AddComponent<MeshRenderer>();drawn.sharedMaterial=gear.looks[k];
            if(gear.clear[k])drawn.shadowCastingMode=ShadowCastingMode.Off;
        }
        if(fit.bare&&kit.headpiece>=0)bones[kit.headpiece].gameObject.SetActive(false);
    }

    // One pose from the avatar's own moves, blended the way the web's animation mixer does it.
    float stridePhase,speed; Vector3 before; bool placed;
    float[] held; // how much of each joint's position, turn and size is spoken for
    public void Move(float dt,float walk,bool won)
    {
        if(kit==null)return;
        held??=new float[bones.Length*3];Array.Clear(held,0,held.Length);
        for(int i=0;i<bones.Length;i++){bones[i].localPosition=basePos[i];bones[i].localRotation=baseTurn[i];bones[i].localScale=baseSize[i];}
        // How fast the body really covers the floor, in its own leg lengths. Backwards steps play in reverse.
        var hips=Joint("Hips").parent;var at=hips.position;float scale=hips.lossyScale.y;
        if(placed&&dt>0){
            float dx=(at.x-before.x)/dt,dz=(at.z-before.z)/dt,fast=Sqrt(dx*dx+dz*dz);var ahead=root.rotation*Vector3.back;
            float way=dx*ahead.x+dz*ahead.z< -.5f*fast*Sqrt(ahead.x*ahead.x+ahead.z*ahead.z)?-1:1;
            speed+=((fast>14?0:fast*way)/Max(scale,1e-4f)-speed)*(1-Exp(-dt*16));
        }
        before=at;placed=true;
        int walks=Array.FindIndex(kit.clips,c=>c.name=="Walk"),jogs=Array.FindIndex(kit.clips,c=>c.name=="Jog");float v=Abs(speed);
        for(int i=0;i<kit.clips.Length;i++){
            var c=kit.clips[i];
            if(c.name=="Idle"||c.name=="Celebrate"){clock[i]=Repeat(clock[i]+dt,c.length);Blend(c,clock[i],c.name=="Idle"?won?0:1-walk:won?1:0);}
        }
        if(walks<0)return;
        if(jogs<0){
            var glide=kit.clips[walks];stridePhase=Repeat(stridePhase+dt/glide.length*(.75f+Min(1,v*.2f)),1);Blend(glide,stridePhase*glide.length,walk);
        }else{
            Clip a=kit.clips[walks],b=kit.clips[jogs],c=kit.clips[jogs+1];float pa=a.stride/a.length,pb=b.stride/b.length,pc=c.stride/c.length;
            float up=Smooth(pa*1.05f,pb,v),top=Smooth(pb*1.05f,pc,v),sa=1-up,sb=up*(1-top),sc=up*top;
            stridePhase=Repeat(stridePhase+Sign(speed)*Min(3.4f,v/(sa*a.stride+sb*b.stride+sc*c.stride))*dt,1);
            Blend(a,stridePhase*a.length,walk*sa);Blend(b,stridePhase*b.length,walk*sb);Blend(c,stridePhase*c.length,walk*sc);
        }
        // Anything no move spoke for eases back to rest.
        for(int i=0;i<bones.Length;i++){
            float p=held[3*i],q=held[3*i+1],s=held[3*i+2];
            if(p>0&&p<.9999f)bones[i].localPosition=Vector3.Lerp(basePos[i],bones[i].localPosition,p);
            if(q>0&&q<.9999f)bones[i].localRotation=Quaternion.Slerp(baseTurn[i],bones[i].localRotation,q);
            if(s>0&&s<.9999f)bones[i].localScale=Vector3.Lerp(baseSize[i],bones[i].localScale,s);
        }
    }
    static float Smooth(float a,float b,float x){x=Clamp01((x-a)/(b-a));return x*x*(3-2*x);}
    void Blend(Clip clip,float time,float weight)
    {
        if(weight<=0)return;
        foreach(var t in clip.tracks){
            int hi=Array.BinarySearch(t.times,time);if(hi<0)hi=~hi;hi=Clamp(hi,0,t.keys-1);int lo=Max(0,hi-1);
            float gap=t.times[hi]-t.times[lo],u=gap>0?Clamp01((time-t.times[lo])/gap):0;ref float sum=ref held[3*t.node+t.kind];sum+=weight;float share=weight/sum;var bone=bones[t.node];
            if(t.kind==1){var q=Quaternion.Slerp(Turn(t.values,4*lo),Turn(t.values,4*hi),u);bone.localRotation=share>=1?q:Quaternion.Slerp(bone.localRotation,q,share);}
            else{
                var p=t.kind==0?Vector3.Lerp(Spot(t.values,3*lo),Spot(t.values,3*hi),u):Vector3.Lerp(Size(t.values,3*lo),Size(t.values,3*hi),u);
                if(t.kind==0)bone.localPosition=share>=1?p:Vector3.Lerp(bone.localPosition,p,share);else bone.localScale=share>=1?p:Vector3.Lerp(bone.localScale,p,share);
            }
        }
    }
}
