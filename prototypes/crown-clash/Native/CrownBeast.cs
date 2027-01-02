#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using UnityEngine;
using UnityEngine.Rendering;

// Draws the live attack creatures: the web's own sculpts, joints and card-style paint, moved every frame
// instead of picked from a sheet of poses. One sculpt is loaded at a time.
public sealed class CrownBeast {
    static Task<byte[]> brushing;
    Texture3D dabs;
    Shader paint;Material coat,ink;
    string wanted,broken;Task<Geometry> loading;
    string preparing;
    int level;
    ResourceRequest backdrop;
    string style;CrownBeastSkin skin;Mesh body;BeastRig rig;int dressed=-1;
    readonly Vector4[] bones=new Vector4[240],colours=new Vector4[40];
    readonly List<(RenderTexture light,RenderTexture picture)> easels=new List<(RenderTexture,RenderTexture)>();
    int used,frame=-1;
    CommandBuffer work;
    public Vector2 hold;                                // where the ninja grips its star

    // The reveal is a loading window. Only the packed data and value arrays go to worker threads.
    public void Warm(string next,int tier){
        if(next==broken)return;
        preparing=next;level=tier;
        string key=next+"-"+tier;
        backdrop=Resources.LoadAsync<TextAsset>("Crown/Scenes/"+key+".jpg");
        Begin(next);
    }
    public bool TakeBackdrop(out Texture2D art){
        art=null;
        if(backdrop==null||!backdrop.isDone)return false;
        art=CrownScenes.Open(backdrop.asset as TextAsset);
        backdrop=null;
        return art!=null;
    }
    bool heated;
    // Builds the two shaders on a speck of a picture, so the first attack does not stop to do it.
    public void Heat(){
        brushing??=Later.Run(CrownBeastSkin.Dabs);
        if(heated||!brushing.IsCompletedSuccessfully)return;
        heated=true;
        var one=Resources.Load<Shader>("CrownBeast");var two=Resources.Load<Shader>("CrownBeastInk");
        if(!one||!two||!one.isSupported||!two.isSupported)return;
        if(!paint){paint=one;coat=new Material(one);ink=new Material(two);}
        var speck=new Mesh();
        speck.vertices=new Vector3[3];speck.normals=new Vector3[3];speck.colors=new Color[3];
        for(int i=0;i<3;i++)speck.SetUVs(i,new Vector4[3]);
        speck.triangles=new[]{0,1,2};
        var a=RenderTexture.GetTemporary(16,16,24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Linear,4);
        var b=RenderTexture.GetTemporary(16,16,0,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Linear);
        var before=RenderTexture.active;
        var draw=new CommandBuffer{name="Crown creature"};
        draw.SetRenderTarget(a);draw.ClearRenderTarget(true,true,Color.clear);
        draw.DrawMesh(speck,Matrix4x4.identity,coat,0,0);
        Graphics.ExecuteCommandBuffer(draw);Graphics.Blit(a,b,ink);
        draw.Release();RenderTexture.active=before;
        RenderTexture.ReleaseTemporary(a);RenderTexture.ReleaseTemporary(b);UnityEngine.Object.Destroy(speck);
    }
    void Begin(string next){
        if(next==wanted||next==style)return;
        brushing??=Later.Run(CrownBeastSkin.Dabs);
        var file=Resources.Load<TextAsset>("Crown/Beasts/"+next);
        if(!file){broken=next;return;}
        var packed=file.bytes;Resources.UnloadAsset(file);
        wanted=next;loading=Later.Run(()=>new Geometry(CrownBeastSkin.Read(packed)));
    }
    // LateUpdate, before the cast. Submit a real offscreen pass to warm the two Metal pipelines.
    // A late join can skip the reveal. Never wait for an unfinished task on the render path.
    public void Prepare(){
        if(preparing==null)return;
        if(preparing==broken){preparing=null;return;}
        if(!Ready(preparing,level))return;
        Render(default,1,out _,out _);
        preparing=null;
    }
    bool Ready(string next,int tier){
        if(next==broken)return false;
        try{
            if(!paint){
                paint=Resources.Load<Shader>("CrownBeast");var second=Resources.Load<Shader>("CrownBeastInk");
                if(!paint||!second||!paint.isSupported||!second.isSupported){broken=next;return false;}
                coat=new Material(paint);ink=new Material(second);
            }
            if(style!=next){
                Begin(next);
                if(next==broken||!loading.IsCompleted)return false;
                var geometry=loading.GetAwaiter().GetResult();
                skin=geometry.skin;style=next;wanted=null;loading=null;dressed=-1;
                Shape(geometry);
            }
            if(!dabs){
                if(!brushing.IsCompleted)return false;
                int n=CrownBeastSkin.DabSize;
                dabs=new Texture3D(n,n,n,TextureFormat.RGBA32,false){wrapMode=TextureWrapMode.Repeat,filterMode=FilterMode.Bilinear,anisoLevel=0};
                dabs.SetPixelData(brushing.Result,0);dabs.Apply(false,true);
                coat.SetTexture("_Dabs",dabs);
            }
            if(dressed!=tier){dressed=tier;rig=new BeastRig(style,tier,skin.joints);Dress(tier);}
            return true;
        }catch(Exception e){Debug.LogException(e);broken=next;return false;}
    }
    sealed class Geometry {
        public readonly CrownBeastSkin skin;
        public readonly Vector3[] at,normal;
        public readonly Color[] tint;
        public readonly Vector4[] uv,joint,weight;
        public Geometry(CrownBeastSkin skin){
            this.skin=skin;
            int n=skin.count;
            at=new Vector3[n];normal=new Vector3[n];tint=new Color[n];
            uv=new Vector4[n];joint=new Vector4[n];weight=new Vector4[n];
            Vector4 Four(float[] v,int i)=>new Vector4(v[i*4],v[i*4+1],v[i*4+2],v[i*4+3]);
            for(int i=0;i<n;i++){
                at[i]=new Vector3(skin.place[i*3],skin.place[i*3+1],skin.place[i*3+2]);
                normal[i]=new Vector3(skin.normal[i*3],skin.normal[i*3+1],skin.normal[i*3+2]);
                tint[i]=Four(skin.tint,i);uv[i]=Four(skin.uv,i);joint[i]=Four(skin.joint,i);weight[i]=Four(skin.weight,i);
            }
            skin.place=skin.normal=skin.tint=skin.uv=skin.joint=skin.weight=null;
        }
    }
    void Shape(Geometry g){
        if(body)UnityEngine.Object.Destroy(body);
        body=new Mesh{name="Crown "+style,indexFormat=IndexFormat.UInt16};
        body.SetVertices(g.at);body.SetNormals(g.normal);body.SetColors(g.tint);body.SetUVs(0,g.uv);body.SetUVs(1,g.joint);body.SetUVs(2,g.weight);
        body.SetIndices(skin.faces,MeshTopology.Triangles,0,false);
        body.bounds=new Bounds(Vector3.zero,Vector3.one*2000);body.UploadMeshData(true);
        // The joints are all that is needed from here on.
        skin.faces=null;
    }
    static Vector4 Four(float[] v)=>new Vector4(v[0],v[1],v[2],v[3]);
    void Dress(int tier){
        var o=CrownBeastSkin.Dress(style,tier);
        for(int i=0;i<40;i++)colours[i]=Four(o.paint[i]);
        coat.SetVectorArray("_Paint",colours);
        coat.SetVector("_Eyes",Four(o.eyes));coat.SetVector("_Glowing",Four(o.glowing));coat.SetVector("_Accent",Four(o.accent));
        coat.SetVector("_VSpot",Four(o.spot));coat.SetVector("_LidTone",Four(o.lid));coat.SetVector("_Marks",Four(o.marks));
        coat.SetFloat("_Slit",o.slit);coat.SetFloat("_Front",o.front);coat.SetFloat("_Sharkish",o.sharkish);coat.SetFloat("_Scaly",o.scaly);
    }
    // Draws around (0,0) of the panel's present matrix, in the same units as the web. `pixels` is how many
    // screen pixels one unit covers. False means the creature cannot be drawn here.
    public bool Draw(string style,int tier,BeastState s,float pixels,float alpha){
        if(!Ready(style,tier))return false;
        preparing=null;
        var picture=Render(s,pixels,out float w,out float h);
        var old=GUI.color;GUI.color=new Color(1,1,1,alpha);
        GUI.DrawTexture(new Rect(-w/2,-h/2,w,h),picture,ScaleMode.StretchToFill,true);
        GUI.color=old;
        return true;
    }
    RenderTexture Render(BeastState s,float pixels,out float w,out float h){
        rig.Pose(s);
        for(int i=0;i<rig.order.Count;i++){
            var q=rig.order[i];var m=q.m;var at=q.at;
            for(int r=0;r<3;r++){
                int k=r*4;
                bones[i*3+r]=new Vector4((float)m[k],(float)m[k+1],(float)m[k+2],(float)(m[k+3]-m[k]*at.x-m[k+1]*at.y-m[k+2]*at.z));
            }
        }
        coat.SetVectorArray("_Bones",bones);
        coat.SetFloat("_Time2",(float)(s.t%60000));coat.SetFloat("_Charge",(float)rig.charge);
        coat.SetFloat("_Blink",(float)rig.blink);coat.SetFloat("_Fierce",(float)rig.fierce);coat.SetFloat("_Glad",(float)s.pleased);
        var size=BeastRig.Frame(style);
        w=Mathf.Max(size.width,Mathf.Abs((float)s.x)*2+140);h=Mathf.Max(size.height,Mathf.Abs((float)s.y)*2+120);
        // Kept in the shader instead of the camera matrices, which the panel is using.
        coat.SetMatrix("_View",GL.GetGPUProjectionMatrix(Matrix4x4.Ortho(-w/2,w/2,-h/2,h/2,1,1300),true)*Matrix4x4.Translate(new Vector3(0,0,-700)));
        if(frame!=Time.frameCount){frame=Time.frameCount;used=0;}
        var easel=Easel(used++,size.width,size.height,pixels);
        var before=RenderTexture.active;
        GL.PushMatrix();
        work??=new CommandBuffer{name="Crown creature"};
        work.Clear();
        work.SetRenderTarget(easel.light);work.ClearRenderTarget(true,true,Color.clear);
        work.DrawMesh(body,Matrix4x4.identity,coat,0,0);
        Graphics.ExecuteCommandBuffer(work);
        Graphics.Blit(easel.light,easel.picture,ink);
        GL.PopMatrix();
        RenderTexture.active=before;
        if(style=="ninja"){var hand=rig["handl"].m;hold=new Vector2((float)hand[3],-(float)hand[7]);}
        return easel.picture;
    }
    (RenderTexture light,RenderTexture picture) Easel(int i,int width,int height,float pixels){
        // Only as sharp as the table shows, growing in steps so it is not rebuilt every frame.
        float sharp=Mathf.Clamp(Mathf.Ceil(pixels*2)/2,1,i==0?3:2);
        int w=Mathf.RoundToInt(width*sharp),h=Mathf.RoundToInt(height*sharp);
        while(easels.Count<=i)easels.Add((null,null));
        var e=easels[i];
        if(e.light&&e.light.width>=w&&e.light.height>=h&&e.light.width*height==e.light.height*width)return e;
        Drop(e);
        var deep=SystemInfo.SupportsRenderTextureFormat(RenderTextureFormat.ARGBHalf)?RenderTextureFormat.ARGBHalf:RenderTextureFormat.ARGB32;
        e.light=new RenderTexture(w,h,24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Linear){antiAliasing=4,name="Creature light"};
        e.picture=new RenderTexture(w,h,0,deep,RenderTextureReadWrite.Linear){name="Creature"};
        easels[i]=e;return e;
    }
    static void Drop((RenderTexture light,RenderTexture picture) e){
        foreach(var t in new[]{e.light,e.picture})if(t){t.Release();UnityEngine.Object.Destroy(t);}
    }
    // Between rows: give the pictures back, keep the sculpt in case the same creature returns.
    public void Rest(){foreach(var e in easels)Drop(e);easels.Clear();}
    public void Close(){
        Rest();work?.Release();work=null;
        foreach(var o in new UnityEngine.Object[]{body,coat,ink,dabs})if(o)UnityEngine.Object.Destroy(o);
    }
}
public sealed partial class PartyTable {
    CrownBeast beasts;
    int beastsDrawn;
    bool rushing;Matrix4x4 rushFrom;Vector2 rushAt;int rushFrame;
    // `x`,`y`,`turn`,`sx`,`sy` place the creature in attack space. (vx,vy) is its speed there, which stretches it slightly.
    bool Creature(string style,int tier,BeastState s,float x,float y,float turn,float sx,float sy,float alpha,float vx=0,float vy=0){
        if(alpha<=.01f||Mathf.Abs(sx*sy)<1e-6f)return true;
        beasts??=new CrownBeast();
        var saved=GUI.matrix;
        var at=saved*Matrix4x4.Translate(new Vector3(x,y,0));
        float speed=Mathf.Sqrt(vx*vx+vy*vy),stretch=Mathf.Min(.22f,speed/7000);
        if(stretch>.008f){
            var along=Quaternion.Euler(0,0,Mathf.Atan2(vy,vx)*Mathf.Rad2Deg);
            at*=Matrix4x4.Rotate(along)*Matrix4x4.Scale(new Vector3(1+stretch,1/(1+stretch),1))*Matrix4x4.Rotate(Quaternion.Inverse(along));
        }
        GUI.matrix=at*Matrix4x4.TRS(Vector3.zero,Quaternion.Euler(0,0,turn*Mathf.Rad2Deg),new Vector3(sx,sy,1));
        bool drawn;
        try{drawn=beasts.Draw(style,tier,s,new Vector2(saved.m00,saved.m10).magnitude*Mathf.Abs(sy),alpha);}
        finally{GUI.matrix=saved;}
        if(drawn&&rushing&&style is "dragon" or "eagle" or "wolf"&&Event.current.type==EventType.Repaint){
            // The web's speed lines, behind a creature covering ground.
            Vector2 here=(rushFrom.inverse*saved).MultiplyPoint3x4(new Vector3(x,y,0));
            if(rushFrame==Time.frameCount-1){var d=here-rushAt;float far=d.magnitude;if(far>6&&far<260)Sparks.Rush(here.x,here.y,d.x,d.y,style=="wolf"?4+tier*2:style=="eagle"?2+tier:4);}
            if(rushFrame!=Time.frameCount){rushFrame=Time.frameCount;rushAt=here;}
        }
        if(drawn)beastsDrawn++;
        return drawn;
    }
    // How far a heading has turned since `ms` ago, as the web's wake(): the body follows a moment behind the head.
    static Func<double,double> Trail(Func<float,float> heading,float clock,int side){
        float now=heading(clock);
        return ms=>{
            float d=heading(clock-(float)ms/1000)-now;
            d=Mathf.Atan2(Mathf.Sin(d),Mathf.Cos(d));
            return Mathf.Clamp(-side*d,-1.1f,1.1f);
        };
    }
}
#endif
