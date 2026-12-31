using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

// Hundreds of small effect pieces, gathered into three meshes a frame: solid, see-through and light.
// Shapes and matrices are in web axes.
public sealed class HdPaint : IDisposable
{
    public sealed class Stamp { public Vector3[] at,normal; public int[] ids; public float[] alpha; }
    sealed class Layer { public readonly List<Vector3> at=new(4096); public readonly List<Color> tint=new(4096); public readonly List<int> ids=new(8192); public Mesh mesh; public Material look; }
    readonly Layer solid,veil,ray; readonly Dictionary<string,Stamp> stamps=new(); readonly HdItems items; readonly HdMap map; readonly Dictionary<int,Color> tones=new(); Camera eye;
    static readonly Vector3 Sun=new Vector3(.4f,.8f,.45f).normalized;

    public HdPaint(HdMap map,HdItems items){this.map=map;this.items=items;solid=New("HdShards","hd-tone-solid");veil=New("HdToneVeil","hd-tone-veil");ray=New("HdToneRay","hd-tone-ray");}
    Layer New(string shader,string name){var l=new Layer{look=map.Make(shader),mesh=new Mesh{name=name,indexFormat=IndexFormat.UInt32}};l.mesh.MarkDynamic();return l;}
    public Color Tone(int hex,float a=1){if(!tones.TryGetValue(hex,out var c))tones[hex]=c=(Color)HdMap.Linear(hex);c.a=a;return c;}
    public Stamp Shape(string name)=>stamps.TryGetValue(name,out var s)?s:stamps[name]=items.Stamped(name);
    public void Keep(string name,Stamp s)=>stamps[name]=s;

    public void Begin(Camera camera){eye=camera;foreach(var l in new[]{solid,veil,ray}){l.at.Clear();l.tint.Clear();l.ids.Clear();}}
    static void Put(Layer l,Stamp s,in Matrix4x4 m,Color c,bool lit)
    {
        int first=l.at.Count;
        for(int i=0;i<s.at.Length;i++){
            var p=s.at[i];l.at.Add(new(m.m00*p.x+m.m01*p.y+m.m02*p.z+m.m03,m.m10*p.x+m.m11*p.y+m.m12*p.z+m.m13,-(m.m20*p.x+m.m21*p.y+m.m22*p.z+m.m23)));
            var k=c;if(s.alpha!=null)k.a*=s.alpha[i];
            if(lit){var n=s.normal[i];var w=new Vector3(m.m00*n.x+m.m01*n.y+m.m02*n.z,m.m10*n.x+m.m11*n.y+m.m12*n.z,m.m20*n.x+m.m21*n.y+m.m22*n.z).normalized;float b=.5f+.62f*Max(0,Vector3.Dot(w,Sun));k.r*=b;k.g*=b;k.b*=b;}
            l.tint.Add(k);
        }
        foreach(int i in s.ids)l.ids.Add(first+i);
    }
    public void Solid(string shape,Matrix4x4 web,Color c)=>Put(solid,Shape(shape),web,c,false);
    public void Lit(string shape,Matrix4x4 web,Color c)=>Put(solid,Shape(shape),web,c,true);
    public void Veil(string shape,Matrix4x4 web,Color c){if(c.a>.003f)Put(veil,Shape(shape),web,c,false);}
    public void Ray(string shape,Matrix4x4 web,Color c){if(c.a>.003f)Put(ray,Shape(shape),web,c,false);}
    public void Solid(Stamp shape,Matrix4x4 web,Color c)=>Put(solid,shape,web,c,false);
    // A ribbon between two edges. Colours are given per step.
    public void Ribbon(Vector3[] edge,Color[] tint,int steps)
    {
        int first=ray.at.Count;
        for(int i=0;i<steps*2;i++){var p=edge[i];ray.at.Add(new(p.x,p.y,-p.z));ray.tint.Add(tint[i]);}
        for(int i=1;i<steps;i++){int n=first+i*2;ray.ids.Add(n-2);ray.ids.Add(n-1);ray.ids.Add(n);ray.ids.Add(n);ray.ids.Add(n-1);ray.ids.Add(n+1);}
    }
    public void End()
    {
        foreach(var l in new[]{solid,veil,ray}){
            if(l.ids.Count==0)continue;
            l.mesh.Clear();l.mesh.SetVertices(l.at);l.mesh.SetColors(l.tint);l.mesh.SetTriangles(l.ids,0);l.mesh.bounds=new Bounds(Vector3.zero,Vector3.one*400);
            Graphics.RenderMesh(new RenderParams(l.look){camera=eye,shadowCastingMode=ShadowCastingMode.Off,worldBounds=l.mesh.bounds},l.mesh,0,Matrix4x4.identity);
        }
    }
    public void Dispose(){foreach(var l in new[]{solid,veil,ray})UnityEngine.Object.Destroy(l.mesh);}

    // Turn about Z, then X, then Y: the order the first-person pieces use.
    public static Matrix4x4 Zxy(Vector3 p,float x,float y,float z,Vector3 s)
    {
        float a=Cos(x),b=Sin(x),c=Cos(y),d=Sin(y),e=Cos(z),f=Sin(z);var m=Matrix4x4.identity;
        m.m00=(c*e-d*f*b)*s.x;m.m01=-a*f*s.y;m.m02=(d*e+c*f*b)*s.z;m.m10=(c*f+d*e*b)*s.x;m.m11=a*e*s.y;m.m12=(d*f-c*e*b)*s.z;m.m20=-a*d*s.x;m.m21=b*s.y;m.m22=a*c*s.z;m.m03=p.x;m.m13=p.y;m.m23=p.z;return m;
    }
    // A long piece whose own Y points along `dir`.
    public static Matrix4x4 Along(Vector3 p,Vector3 dir,Vector3 s)
    {
        dir=dir.normalized;var side=Vector3.Cross(Abs(dir.y)>.99f?Vector3.right:Vector3.up,dir).normalized;var fore=Vector3.Cross(side,dir);
        return Axes(p,side*s.x,dir*s.y,fore*s.z);
    }
    public static Matrix4x4 Axes(Vector3 p,Vector3 x,Vector3 y,Vector3 z){var m=Matrix4x4.identity;m.m00=x.x;m.m10=x.y;m.m20=x.z;m.m01=y.x;m.m11=y.y;m.m21=y.z;m.m02=z.x;m.m12=z.y;m.m22=z.z;m.m03=p.x;m.m13=p.y;m.m23=p.z;return m;}
}
