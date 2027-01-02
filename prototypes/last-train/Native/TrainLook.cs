#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using UnityEngine;
using UnityEngine.Rendering;

// How one scene is lit and finished, in the web version's own numbers. Colours are the web's hex values,
// positions are web positions (z towards the viewer).
sealed class TrainMood {
    public string room;                 // whose recorded light falls on the travellers
    public float env=1;                 // how strongly
    public Color sky,ground; public float fill;
    public Color sun; public float sunPower; public Vector3 sunAt,sunTarget;
    public Color cool; public float coolPower; public Vector3 coolAt,coolTarget;
    public Color blast; public float blastPower; public Vector3 blastAt; public float blastReach=9;
    public Color fog; public float fogNear,fogFar; // no fog when far is 0
    public float floor,wet,haze,shadow=.42f,edge=.42f;
    public bool sunShadow=true;         // the cool lamp casts instead when false
    public Vector2 reach=new(9,5.4f); public float shadowNear=.5f,shadowFar=26; public int shadowSize=1024;
    public bool reflect=true;
    public static Color Hex(int c)=>new Color((c>>16&255)/255f,(c>>8&255)/255f,(c&255)/255f);

    public static TrainMood Station()=>new(){room="station",env=1.25f,sky=Hex(0xf4efff),ground=Hex(0xffd2a8),fill=.5f,
        sun=Hex(0xffdcae),sunPower=2.3f,sunAt=new(-3,5,6),cool=Hex(0xffd9a0),coolPower=3.1f,coolAt=new(1.6f,5,-3.6f),
        sunShadow=false,wet=1,haze=.025f,shadow=.62f};
    public static TrainMood Lounge()=>new(){room="lounge",env=1.4f,sky=Hex(0xfff7ed),ground=Hex(0xffdacb),fill=.85f,
        sun=Hex(0xffe1ad),sunPower=2.5f,sunAt=new(-3,8,8.4f),sunTarget=new(0,0,6.4f),cool=Hex(0x8fdfff),coolPower=1.7f,coolAt=new(2,4,-4),
        wet=.8f,haze=.012f,shadow=.5f,edge=.34f,reach=new(10,6)};
    public static TrainMood Ballot()=>new(){room="ballot",env=1.5f,sky=Hex(0xfff7ed),ground=Hex(0xffdacb),fill=.95f,
        sun=Hex(0xffe1ad),sunPower=2.1f,sunAt=new(-3,7,7),sunTarget=new(0,0,2.5f),cool=Hex(0x8fdfff),coolPower=1.4f,coolAt=new(2,4,-4),
        blast=Hex(0xffb45c),blastAt=new(0,2.2f,-1.2f),fog=Hex(0x7084bc),fogNear=9,fogFar=52,wet=.9f,shadow=.52f,edge=.4f};
    // tint is the winning team's colour, which lights them from behind.
    public static TrainMood Ending(Color tint,float roof,float stand)=>new(){room="ending",env=.9f,sky=Hex(0xf6f0ff),ground=Hex(0xffd2a8),fill=.8f,
        sun=Hex(0xffdcae),sunPower=2,sunAt=new(-3,5,7),cool=tint,coolPower=3.4f,coolAt=new(1.5f,roof+6,stand-4.2f),coolTarget=new(0,roof,stand),
        sunShadow=false,floor=roof,shadow=.5f,edge=.36f};
    // The sleeper car's lamps follow the traveller. at is where they stand, on the web's floor.
    public static TrainMood Night(bool inside,Vector3 at)=>new(){room=inside?"cabin":"hall",env=1,sky=Hex(0xffd9a8),ground=Hex(0x4a2338),fill=.5f,
        sun=Hex(0xffd2a0),sunPower=2,sunAt=at+new Vector3(-.7f,4.7f,inside?-.4f:1.7f),sunTarget=at,
        cool=Hex(0x8fb4ff),coolPower=1.6f,coolAt=at+new Vector3(1.6f,3.2f,-4),coolTarget=at,
        wet=.85f,edge=.4f,reach=new(1.5f,1.5f),shadowFar=8,shadowSize=512};
}

// The web version's finishing pass, public/last-train-look.js, for the landscape picture: the recorded
// room lights the travellers, they cast real shadows, dark floors mirror them, lamps bloom, and a film
// curve ties it together. Drawn in high precision, because eight bits band badly in these dark rooms.
sealed class TrainLook {
    public const int Cast=27,Airborne=26; // travellers, and light or snow that neither shades nor mirrors
    const int LEVELS=5;
    sealed class Room { public Vector4[] soft; public Texture2D pano; }
    static Dictionary<string,Room> rooms;
    readonly Camera eye;
    readonly Transform root,ground;
    readonly Material finish,ink;
    readonly Shader depthShader;
    readonly RenderTexture[] down=new RenderTexture[LEVELS];
    RenderTexture far,mirror,nook,shade;
    int w,h;
    string lit;
    bool ready;

    static RenderTextureFormat One=>SystemInfo.SupportsRenderTextureFormat(RenderTextureFormat.RFloat)?RenderTextureFormat.RFloat:RenderTextureFormat.ARGBFloat;
    public static bool Supported=>SystemInfo.SupportsRenderTextureFormat(RenderTextureFormat.ARGBHalf)&&
        (SystemInfo.SupportsRenderTextureFormat(RenderTextureFormat.RFloat)||SystemInfo.SupportsRenderTextureFormat(RenderTextureFormat.ARGBFloat));

    public TrainLook(Transform world,Mesh quad){
        var surface=Resources.Load<Shader>("TrainDisplay");
        var floor=Resources.Load<Shader>("TrainGround");
        depthShader=Resources.Load<Shader>("TrainDepth");
        if(!surface||!surface.isSupported||!floor||!floor.isSupported||!depthShader||!depthShader.isSupported)throw new InvalidOperationException("Train finish unavailable");
        rooms??=Load();
        root=world;
        finish=new Material(surface);ink=new Material(floor);
        eye=new GameObject("Last Train second camera").AddComponent<Camera>();
        eye.transform.SetParent(world,false);
        eye.enabled=false;
        ground=new GameObject("Shadows").transform;
        ground.SetParent(world,false);
        ground.gameObject.layer=Airborne;
        ground.gameObject.AddComponent<MeshFilter>().sharedMesh=quad;
        var r=ground.gameObject.AddComponent<MeshRenderer>();
        r.sharedMaterial=ink;r.shadowCastingMode=ShadowCastingMode.Off;
        ground.gameObject.SetActive(false);
    }
    static Dictionary<string,Room> Load(){
        var asset=Resources.Load<TextAsset>("TrainLight");
        if(!asset)throw new InvalidOperationException("Train light unavailable");
        using var r=new BinaryReader(new MemoryStream(asset.bytes,false));
        if(Encoding.ASCII.GetString(r.ReadBytes(4))!="TLL1")throw new InvalidDataException("Train light");
        var all=new Dictionary<string,Room>();
        for(int i=r.ReadInt32();i>0;i--){
            string name=Encoding.ASCII.GetString(r.ReadBytes(r.ReadByte()));
            var room=new Room{soft=new Vector4[9],pano=new Texture2D(128,64,TextureFormat.RGBAHalf,6,true){name=name+" light",filterMode=FilterMode.Trilinear,wrapModeU=TextureWrapMode.Repeat,wrapModeV=TextureWrapMode.Clamp}};
            for(int k=0;k<9;k++)room.soft[k]=new Vector4(r.ReadSingle(),r.ReadSingle(),r.ReadSingle());
            for(int m=0;m<6;m++)room.pano.SetPixelData(r.ReadBytes((128>>m)*(64>>m)*8),m);
            room.pano.Apply(false,true);
            all[name]=room;
        }
        Resources.UnloadAsset(asset);
        return all;
    }
    static Vector4 Light(Color c,float power)=>(Vector4)c.linear*power;
    static Vector3 Unity(Vector3 web)=>new(web.x,web.y,-web.z);

    // Hand the scene's lamps to every shader. Also needed without the finishing pass.
    public void Shine(TrainMood m){
        if(lit!=m.room){
            lit=m.room;
            Shader.SetGlobalVectorArray("_TrainSH",rooms[lit].soft);
            Shader.SetGlobalTexture("_TrainProbe",rooms[lit].pano);
        }
        Shader.SetGlobalFloat("_TrainEnv",m.env);
        Shader.SetGlobalVector("_TrainSky",Light(m.sky,m.fill));
        Shader.SetGlobalVector("_TrainGround",Light(m.ground,m.fill));
        Shader.SetGlobalVector("_TrainSun",Light(m.sun,m.sunPower));
        Shader.SetGlobalVector("_TrainSunWay",(m.sunAt-m.sunTarget).normalized);
        Shader.SetGlobalVector("_TrainCool",Light(m.cool,m.coolPower));
        Shader.SetGlobalVector("_TrainCoolWay",(m.coolAt-m.coolTarget).normalized);
        var blast=Light(m.blast,m.blastPower);blast.w=m.blastPower;
        Shader.SetGlobalVector("_TrainBlast",blast);
        var at=Web(root.TransformPoint(Unity(m.blastAt)));
        Shader.SetGlobalVector("_TrainBlastAt",new Vector4(at.x,at.y,at.z,m.blastReach));
        var fog=(Vector4)m.fog.linear;fog.w=m.fogFar>0?1:0;
        Shader.SetGlobalVector("_TrainFog",fog);
        Shader.SetGlobalVector("_TrainFogRange",new Vector4(m.fogNear,m.fogFar>0?m.fogFar:1));
        Shader.SetGlobalFloat("_TrainMirrorOn",0);
    }
    static Vector3 Web(Vector3 p)=>new(p.x,p.y,-p.z);

    static void Free(ref RenderTexture t){if(t){t.Release();UnityEngine.Object.Destroy(t);t=null;}}
    static RenderTexture Make(int w,int h,int depth,RenderTextureFormat f,string name,bool mips=false){
        return new RenderTexture(Mathf.Max(2,w),Mathf.Max(2,h),depth,f,RenderTextureReadWrite.Linear){name=name,useMipMap=mips,autoGenerateMips=mips,
            filterMode=mips?FilterMode.Trilinear:f==RenderTextureFormat.RFloat||f==RenderTextureFormat.ARGBFloat?FilterMode.Point:FilterMode.Bilinear,wrapMode=TextureWrapMode.Clamp};
    }
    void Size(int width,int height){
        if(w==width&&h==height&&far)return;
        w=width;h=height;
        Free(ref far);Free(ref mirror);Free(ref nook);
        far=Make(w,h,24,One,"Train depth");
        mirror=Make(Mathf.RoundToInt(w/2.5f),Mathf.RoundToInt(h/2.5f),24,RenderTextureFormat.ARGBHalf,"Train floor",true);
        nook=Make(w/2,h/2,0,RenderTextureFormat.ARGB32,"Train contact");
        for(int i=0;i<LEVELS;i++){Free(ref down[i]);down[i]=Make(w>>(i+1),h>>(i+1),0,RenderTextureFormat.ARGBHalf,"Train bloom "+i);}
    }

    // Everything that must be drawn before the scene itself: shadows, the floor's reflection, distances.
    public void Before(Camera main,TrainMood m,int width,int height){
        Size(width,height);
        Shine(m);
        Shadows(m);
        eye.CopyFrom(main);
        eye.enabled=false;eye.rect=new Rect(0,0,1,1);eye.allowMSAA=false;eye.depthTextureMode=DepthTextureMode.None;
        if(m.reflect&&m.wet>0)Mirror(main,m);
        eye.ResetWorldToCameraMatrix();
        eye.transform.SetPositionAndRotation(main.transform.position,main.transform.rotation);
        eye.projectionMatrix=main.projectionMatrix;
        eye.cullingMask=~(1<<Airborne);
        eye.clearFlags=CameraClearFlags.SolidColor;
        eye.backgroundColor=new Color(99,99,99,99);
        eye.targetTexture=far;
        eye.RenderWithShader(depthShader,"RenderType");
        eye.targetTexture=null;
        ready=true;
    }
    void Mirror(Camera main,TrainMood m){
        float y=root.TransformPoint(0,m.floor,0).y;
        var flip=Matrix4x4.identity;flip.m11=-1;flip.m13=2*y;
        var view=main.worldToCameraMatrix*flip;
        var p=main.transform.position;
        eye.transform.position=new Vector3(p.x,2*y-p.y,p.z);
        eye.worldToCameraMatrix=view;
        // The near plane lies on the floor, so what is under it never shows.
        var on=view.MultiplyPoint(new Vector3(0,y+.012f,0));
        var up=view.MultiplyVector(Vector3.up).normalized;
        eye.projectionMatrix=main.projectionMatrix;
        eye.projectionMatrix=eye.CalculateObliqueMatrix(new Vector4(up.x,up.y,up.z,-Vector3.Dot(on,up)));
        eye.cullingMask=main.cullingMask&~(1<<Airborne);
        // WebGL validates bound samplers even when the reflection branch is off.
        // Detach the previous frame before drawing into the same texture again.
        Shader.SetGlobalTexture("_TrainMirrorMap",Texture2D.blackTexture);
        eye.targetTexture=mirror;
        GL.invertCulling=true;
        try{eye.Render();}
        finally{GL.invertCulling=false;eye.targetTexture=null;}
        Shader.SetGlobalTexture("_TrainMirrorMap",mirror);
        Shader.SetGlobalMatrix("_TrainMirror",main.projectionMatrix*view);
        Shader.SetGlobalFloat("_TrainMirrorOn",1);
    }
    void Shadows(TrainMood m){
        bool on=m.shadow>0;
        if(ground.gameObject.activeSelf!=on)ground.gameObject.SetActive(on);
        if(!on)return;
        if(!shade||shade.width!=m.shadowSize){Free(ref shade);shade=Make(m.shadowSize,m.shadowSize,24,One,"Train shadows");}
        Vector3 at=root.TransformPoint(Unity(m.sunShadow?m.sunAt:m.coolAt)),to=root.TransformPoint(Unity(m.sunShadow?m.sunTarget:m.coolTarget));
        eye.ResetWorldToCameraMatrix();eye.ResetProjectionMatrix();
        eye.transform.SetPositionAndRotation(at,Quaternion.LookRotation(to-at,Vector3.up));
        eye.orthographic=true;eye.orthographicSize=m.reach.y;eye.aspect=m.reach.x/m.reach.y;
        eye.nearClipPlane=m.shadowNear;eye.farClipPlane=m.shadowFar;
        eye.rect=new Rect(0,0,1,1);eye.allowMSAA=false;
        eye.clearFlags=CameraClearFlags.SolidColor;eye.backgroundColor=new Color(99,99,99,99);
        eye.cullingMask=1<<Cast;
        eye.targetTexture=shade;
        eye.RenderWithShader(depthShader,"RenderType");
        eye.targetTexture=null;
        var view=eye.worldToCameraMatrix;
        var place=eye.projectionMatrix*view;
        place.SetRow(2,new Vector4(-view.m20,-view.m21,-view.m22,-view.m23-.01f)); // metres from the lamp
        Shader.SetGlobalMatrix("_TrainShadowAt",place);
        Shader.SetGlobalTexture("_TrainShadow",shade);
        Shader.SetGlobalFloat("_TrainShadowSize",m.shadowSize);
        ink.SetColor("_Ink",new Color(.0392f,.0471f,.1333f,m.shadow));
        bool patch=m.reach.x<2; // the sleeper car shades only the ground around its traveller
        var spot=patch?m.sunTarget:Vector3.zero;
        ground.localPosition=new Vector3(spot.x,m.floor+.028f,-spot.z);
        ground.localRotation=Quaternion.Euler(90,0,0);
        ground.localScale=patch?new Vector3(2.6f,2.6f,1):new Vector3(44,m.floor>0?2.2f:26,1);
        eye.orthographic=false;
    }
    public void Hide(){ground.gameObject.SetActive(false);ready=false;Shader.SetGlobalFloat("_TrainMirrorOn",0);}

    // From the finished scene to the picture the landscape screens show.
    public void After(Texture scene,RenderTexture picture,Camera main,TrainMood m,float time){
        if(!ready||!far){Graphics.Blit(scene,picture);return;}
        float tall=1/main.projectionMatrix.m11,wide=1/main.projectionMatrix.m00;
        finish.SetVector("_Size",new Vector4(w,h));
        finish.SetVector("_Lens",new Vector4(wide,tall));
        finish.SetTexture("_Far",far);
        Graphics.Blit(scene,nook,finish,2);
        Texture from=scene;
        for(int i=0;i<LEVELS;i++){finish.SetFloat("_First",i==0?1:0);Graphics.Blit(from,down[i],finish,0);from=down[i];}
        for(int i=LEVELS-1;i>0;i--)Graphics.Blit(down[i],down[i-1],finish,1);
        finish.SetTexture("_Bloom",down[0]);finish.SetTexture("_Nook",nook);
        finish.SetFloat("_Haze",m.haze);finish.SetFloat("_Vignette",m.edge);finish.SetFloat("_Clock",Mathf.Floor(time*25%97));
        finish.SetVector("_Tint",(Vector4)TrainMood.Hex(0x6f86c4).linear);
        Graphics.Blit(scene,picture,finish,3);
    }
    public void Dispose(){
        Hide();
        Free(ref far);Free(ref mirror);Free(ref nook);Free(ref shade);
        for(int i=0;i<LEVELS;i++)Free(ref down[i]);
        UnityEngine.Object.Destroy(finish);UnityEngine.Object.Destroy(ink);
        UnityEngine.Object.Destroy(eye.gameObject);UnityEngine.Object.Destroy(ground.gameObject);
    }
}
#endif
