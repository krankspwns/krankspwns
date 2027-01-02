using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

// The Classic map's sky, clouds and the light they give, as the web has them (public/vault/scenery.js).
sealed class ClassicSky : IDisposable
{
    public static readonly Vector3 SunWeb=new Vector3(-.52f,.78f,.54f).normalized;
    static readonly (int top,int mid,int low,int glow,int lit,int shade)[] Moods={
        (0x226ee8,0x80caff,0xfff2f6,0xffc47a,0xfffaf0,0xa8a2ea),(0x2b4c93,0xc48fa6,0xffc68a,0xffa04a,0xffe8cb,0xa48fb6),(0x271f4f,0xa04a63,0xff8a52,0xff6a2c,0xffc199,0x7b5a86)};
    readonly Material dome,room,puffs; readonly Mesh banks; readonly GameObject drift; readonly RenderTexture around; readonly Vector4[] round=new Vector4[9];

    bool caught;
    public ClassicSky()
    {
        dome=new Material(Resources.Load<Shader>("ClassicSky"));room=new Material(Resources.Load<Shader>("ClassicRoom"));
        puffs=new Material(Resources.Load<Shader>("ClassicCloud"));puffs.SetTexture("_Puff",Resources.Load<Texture2D>("Cloud"));
        around=new RenderTexture(1024,512,0,RenderTextureFormat.ARGBHalf,RenderTextureReadWrite.Linear){useMipMap=true,autoGenerateMips=false,wrapModeU=TextureWrapMode.Repeat,wrapModeV=TextureWrapMode.Clamp,filterMode=FilterMode.Trilinear,name="Classic surroundings"};
        // A cloud sea underfoot and tall fronts on the horizon.
        var dice=new System.Random(5);float Next()=>(float)dice.NextDouble();
        var at=new List<Vector3>();var uv=new List<Vector2>();var form=new List<Vector2>();var faces=new List<int>();
        void Add(float x,float y,float z,float wide,float flat){
            int n=at.Count;for(int k=0;k<4;k++){at.Add(new Vector3(x,y,z));uv.Add(new Vector2(k&1,k>>1));form.Add(new Vector2(wide,flat));}
            faces.AddRange(new[]{n,n+1,n+2,n+1,n+3,n+2});
        }
        for(int i=0;i<30;i++){float a=i*PI/15+Next()*.2f,d=92+Next()*16;Add(Sin(a)*d,i%3!=0?-3+Next()*9:16+Next()*18,Cos(a)*d,i%3!=0?46+Next()*30:26+Next()*14,.62f);}
        for(int i=0;i<(Application.isMobilePlatform?44:96);i++){float a=i*2.4f,d=12+Sqrt(i)*8.4f;Add(Sin(a)*d,-13-Next()*6,Cos(a)*d,20+Next()*16,.46f);}
        banks=new Mesh{name="Cloud banks"};banks.SetVertices(at);banks.SetUVs(0,uv);banks.SetUVs(1,form);banks.SetTriangles(faces,0);banks.bounds=new Bounds(Vector3.zero,Vector3.one*600);
        drift=new GameObject("Cloud banks");drift.AddComponent<MeshFilter>().sharedMesh=banks;
        var r=drift.AddComponent<MeshRenderer>();r.sharedMaterial=puffs;r.shadowCastingMode=ShadowCastingMode.Off;r.receiveShadows=false;
        RenderSettings.skybox=dome;
    }
    // The mood has moved: recolour the sky and what it lights. The caller has set _HdSun already.
    public void Mood(int i,float f)
    {
        var a=Moods[i];var b=Moods[i+1];Vector4 Mix(int x,int y)=>Vector4.Lerp(HdMap.Linear(x),HdMap.Linear(y),f);
        Vector4 top=Mix(a.top,b.top),mid=Mix(a.mid,b.mid),low=Mix(a.low,b.low),glow=Mix(a.glow,b.glow),ground=HdMap.Linear(0x8b8f78),fog=Vector4.Lerp(low,mid,.45f);
        Shader.SetGlobalVector("_WebTop",top);Shader.SetGlobalVector("_WebMid",mid);Shader.SetGlobalVector("_WebLow",low);Shader.SetGlobalVector("_WebGlow",glow);
        Shader.SetGlobalVector("_WebLit",Mix(a.lit,b.lit));Shader.SetGlobalVector("_WebShade",Mix(a.shade,b.shade));Shader.SetGlobalVector("_WebFog",fog);Shader.SetGlobalVector("_WebGround",ground);
        // The web adds haze after gamma with the plain number, so this is that number as a light level.
        Color haze=new Color(fog.x,fog.y,fog.z).linear;Shader.SetGlobalVector("_HdAir",haze);Shader.SetGlobalVector("_HdTone",Vector4.one);
        Shader.SetGlobalTexture("_HdSky",around);Shader.SetGlobalFloat("_HdSkySmall",2); // a quarter of the HD sky's size: two levels fewer
        // The web captures its surroundings once, by day, and keeps them (scenery.js light(0);reflect()): stone stays cool at dusk.
        if(caught)return;caught=true;
        var cmd=new CommandBuffer{name="Classic surroundings"};cmd.SetRenderTarget(around);cmd.DrawProcedural(Matrix4x4.identity,room,0,MeshTopology.Triangles,3);cmd.GenerateMips(around);
        Graphics.ExecuteCommandBuffer(cmd);cmd.Release();
        // The soft light from every side, in nine numbers (spherical harmonics), already averaged over the half a surface faces.
        Array.Clear(round,0,9);const int rows=24,cols=48;
        for(int y=0;y<rows;y++)for(int x=0;x<cols;x++){
            float v=(y+.5f)/rows*PI,u=(x+.5f)/cols*2*PI,part=Sin(v)*(PI/rows)*(2*PI/cols);var d=new Vector3(Sin(v)*Sin(u),Cos(v),Sin(v)*Cos(u));
            Vector4 c=ground;
            if(d.y>=-.227f){c=Vector4.Lerp(Vector4.Lerp(low,mid,Step(-.02f,.26f,d.y)),top,Step(.2f,.85f,d.y));float s=Max(0,Vector3.Dot(d,SunWeb));c+=glow*(.55f*Pow(s,9)+.8f*Pow(s,90));}
            c*=part;
            round[0]+=c*(.282095f*.282095f);
            const float one=.488603f*.488603f*2/3,two=.25f;
            round[1]+=c*(d.y*one);round[2]+=c*(d.z*one);round[3]+=c*(d.x*one);
            round[4]+=c*(d.x*d.y*1.092548f*1.092548f*two);round[5]+=c*(d.y*d.z*1.092548f*1.092548f*two);round[6]+=c*((3*d.z*d.z-1)*.315392f*.315392f*two);
            round[7]+=c*(d.x*d.z*1.092548f*1.092548f*two);round[8]+=c*((d.x*d.x-d.y*d.y)*.546274f*.546274f*two);
        }
        Shader.SetGlobalVectorArray("_WebRound",round);
    }
    static float Step(float a,float b,float x){x=Clamp01((x-a)/(b-a));return x*x*(3-2*x);}
    public void Dispose(){
        Shader.SetGlobalFloat("_HdSkySmall",0);
        foreach(var o in new UnityEngine.Object[]{dome,room,puffs,banks,drift})if(o)UnityEngine.Object.Destroy(o);
        if(around){around.Release();UnityEngine.Object.Destroy(around);}
    }
}
