#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using UnityEngine;

// The web's small avatar stage (public/avatars3d/studio.js, battle.js): its lamps, its recorded reflections,
// its camera, and the moves it plays at the card table. Numbers are the web's own; export-studio.cjs records the rest.
static class AvatarStudio {
    public sealed class Seat { public float middle,span; public Quaternion[] turns=new Quaternion[6]; }
    public const float Tilt=.13f,Room=1.3f;   // the camera looks down a little; hats and raised arms get room round the web's frame
    static Dictionary<string,Seat> seats;
    static Texture2D probe;
    static readonly Vector4[] soft=new Vector4[9];
    static Vector4 Light(int hex,float power){var c=new Color((hex>>16&255)/255f,(hex>>8&255)/255f,(hex&255)/255f).linear;return (Vector4)c*power;}
    public static Shader Surface(){
        var shader=Resources.Load<Shader>("StudioFigure");
        return shader&&shader.isSupported&&SystemInfo.SupportsTextureFormat(TextureFormat.RGBAHalf)?shader:null;
    }
    public static Seat For(string id){
        if(seats==null){
            seats=new();
            foreach(var line in Resources.Load<TextAsset>("StudioSeats").text.Split('\n')){
                var p=line.Split(' ');if(p.Length<27)continue;
                float N(int i)=>float.Parse(p[i],CultureInfo.InvariantCulture);
                var s=new Seat{middle=N(1),span=N(2)};
                for(int k=0;k<6;k++)s.turns[k]=new Quaternion(-N(3+k*4),-N(4+k*4),N(5+k*4),N(6+k*4));
                seats[p[0]]=s;
            }
        }
        return seats.TryGetValue(id,out var found)?found:null;
    }
    public static void Shine(){
        if(!probe){
            var all=Resources.Load<TextAsset>("Studio").bytes;
            using var r=new BinaryReader(new MemoryStream(all,false));
            r.ReadInt32();
            for(int k=0;k<9;k++)soft[k]=new Vector4(r.ReadSingle(),r.ReadSingle(),r.ReadSingle());
            probe=new Texture2D(128,64,TextureFormat.RGBAHalf,6,true){name="Studio",filterMode=FilterMode.Trilinear,wrapModeU=TextureWrapMode.Repeat,wrapModeV=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
            for(int m=0;m<6;m++)probe.SetPixelData(r.ReadBytes((128>>m)*(64>>m)*8),m);
            probe.Apply(false,true);
        }
        Shader.SetGlobalTexture("_StudioProbe",probe);
        Shader.SetGlobalVectorArray("_StudioSH",soft);
        Shader.SetGlobalFloat("_StudioEnv",.42f);
        Shader.SetGlobalVector("_StudioSky",Light(0xfff4ff,1.16f));
        Shader.SetGlobalVector("_StudioGround",Light(0xffd1e5,1.16f));
        Shader.SetGlobalVectorArray("_StudioLamp",new[]{Light(0xffe6ce,2.04f),Light(0x96cbff,1.32f),Light(0xffe4ab,3.4f),Light(0x94bcff,2.6f)});
        Vector4 Way(float x,float y,float z)=>new Vector3(x,y,z).normalized;
        Shader.SetGlobalVectorArray("_StudioWay",new[]{Way(-4,7,4),Way(3,1,3),Way(2,4,-3),Way(-4,2,-3)});
        Shader.SetGlobalVector("_StudioEye",Way(0,Tilt,1));
    }
}

public partial class AvatarRig {
    internal AvatarStudio.Seat studio;
    Transform[] gestures;
    // The rig as the web seats it: its own idle, breathing and blinking included.
    internal bool Seated(string id){
        studio=AvatarStudio.For(id);
        if(studio==null)return false;
        PreparePreview(id);
        gestures=Array.ConvertAll(new[]{"Head","Arm_L","Arm_R"},name=>{
            int i=Array.FindIndex(bones,b=>b.name==name);
            return i<0?null:pivots[i];
        });
        root.localScale=Vector3.one;root.position=Vector3.zero;
        return true;
    }
    static float Ease(float t){t=Mathf.Clamp01(t);return t*t*(3-2*t);}
    // three.js turns x, then y, then z about the moving axes. Seen in Unity's mirrored space.
    static Quaternion Web(float x,float y,float z)=>
        Quaternion.AngleAxis(-x*Mathf.Rad2Deg,Vector3.right)*Quaternion.AngleAxis(-y*Mathf.Rad2Deg,Vector3.up)*Quaternion.AngleAxis(z*Mathf.Rad2Deg,Vector3.forward);
    void Set(int joint,float x,float y,float z){if(gestures[joint])gestures[joint].localRotation=studio.turns[joint*2]*Web(x,y,z);}
    void HeadUp(float x){
        // Only the nod is replaced; the idle keeps the head's own turn and roll.
        if(!gestures[0])return;
        var q=Quaternion.Inverse(studio.turns[0])*gestures[0].localRotation;
        // Back to web axes, then its XYZ angles.
        float qx=-q.x,qy=-q.y,qz=q.z,qw=q.w;
        float m13=2*(qx*qz+qw*qy),m23=2*(qy*qz-qw*qx),m33=1-2*(qx*qx+qy*qy),m12=2*(qx*qy-qw*qz),m11=1-2*(qy*qy+qz*qz);
        Set(0,x,Mathf.Asin(Mathf.Clamp(m13,-1,1)),Mathf.Atan2(-m12,m11));
    }
    // mood and age as in battle.js paint(); clock is the seat's own, yaw the web's angle.
    internal void Sit(string id,string mood,float age,float clock,float yaw,bool still,Vector3 at){
        bool dancing=!still&&mood=="winner",cheering=dancing||!still&&mood=="safe"&&age<1.6f;
        Preview(cheering?2:0,still?0:cheering?age:Mathf.Repeat(clock,2.4f));
        float lean=mood=="lost"?.22f:0,tall=1;
        if(!still&&!cheering){
            bool armed=id is "samurai" or "reaper" or "wizard";
            float wave=Mathf.Sin(age*11);
            if(mood=="charge"||mood=="cast"){
                bool casting=mood=="cast";
                float lift=casting?1-Ease(age/.12f):Ease(age/.38f),push=casting?(1-lift)*(1-Ease(age/.68f)):0;
                float spread=.26f+1.88f*lift+.38f*push+.09f*wave*lift,reach=-.64f*lift-1.62f*push;
                Set(1,reach,0,spread);if(!armed)Set(2,reach,0,-spread);
                HeadUp(-.23f*lift+.12f*push);lean=.19f*push;
            }else if(mood=="fear"||mood=="hurt"){
                bool hit=mood=="hurt";
                float brace=hit?1:Ease(age/.21f),recoil=hit?Mathf.Exp(-5*age):0;
                Set(1,-1.96f*brace,.28f,-.18f);if(!armed)Set(2,-1.96f*brace,-.28f,.18f);
                Set(0,hit?.32f-.58f*recoil:-.13f*brace,.12f*wave,.07f*wave);
                tall=1-(hit?.12f:.07f)*brace;
            }
        }
        float turn=yaw+(still||dancing?0:.065f*Mathf.Sin(clock*2*Mathf.PI/2.4f));
        root.localScale=new Vector3(1,tall,1);
        root.rotation=Web(lean,turn,0);
        root.position=at;
    }
}
#endif
