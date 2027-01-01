using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

// A Guardian's special attacks. Everything is placed from the server's frozen strike zones and the
// time until impact, so somebody who joins halfway through sees the same thing as everyone else.
public sealed class HdStrikes : IDisposable
{
    public struct Zone { public float x,z,r; }
    enum Look { Iris,Jet,Cut,Cracks,Seal,Column,Wave,Orbit,Hole,Sun,Rift }
    readonly HdMap map; readonly HdItems items; readonly bool dark; readonly Func<float,float,float> floor;
    readonly List<UnityEngine.Object> owned=new(); readonly Dictionary<int,Material> looks=new(); readonly Material core; readonly Color tint,hot;
    readonly Mesh plane,tube,jet,front,pin; Camera eye; float clock;
    // Crystals, sparks and rubble share one mesh that is refilled while a strike lasts.
    const int MaxCorners=6400; readonly Mesh loose=new(); readonly Material looseLook; readonly Vector3[] at=new Vector3[MaxCorners]; readonly Color[] shade=new Color[MaxCorners]; int used,before;
    struct Facets { public Vector3[] p; public Color[] c; }
    readonly Facets spire,blade,bit,stone; readonly Color bitTint,bitHot;

    public HdStrikes(HdMap map,HdItems items,bool dark,Func<float,float,float> floor)
    {
        this.map=map;this.items=items;this.dark=dark;this.floor=floor;
        tint=(Color)HdMap.Linear(dark?0x762bff:0xff5208);hot=(Color)HdMap.Linear(dark?0x85ffff:0xfff39a);bitTint=(Color)HdMap.Linear(dark?0x985aff:0xff790d);bitHot=(Color)HdMap.Linear(dark?0x89ffff:0xfff39a);
        core=map.Make("HdSheet");core.SetVector("_Tint",HdMap.Linear(dark?0xe2ffff:0xfff1a5));core.SetFloat("_Power",1);
        plane=new Mesh{name="hd-card"};plane.SetVertices(new[]{new Vector3(-1,-1,0),new Vector3(1,-1,0),new Vector3(1,1,0),new Vector3(-1,1,0)});plane.SetUVs(0,new[]{new Vector2(0,0),new Vector2(1,0),new Vector2(1,1),new Vector2(0,1)});plane.SetTriangles(new[]{0,2,1,0,3,2},0);plane.RecalculateBounds();owned.Add(plane);
        tube=Pipe(1,1,28);jet=Pipe(1,.08f,28);front=Pipe(1.06f,.91f,64);pin=Pipe(1,dark?1:.04f,16);
        spire=Prism(false);blade=Prism(true);bit=Spark();stone=Rock((Color)HdMap.Linear(dark?0x412260:0x985127));
        looseLook=map.Make("HdShards");loose.name="hd-shards";loose.MarkDynamic();owned.Add(loose);
        var ids=new int[MaxCorners/3*3];for(int i=0;i<ids.Length;i++)ids[i]=i;loose.SetVertices(at);loose.SetColors(shade);loose.SetTriangles(ids,0);
    }
    public static float Ease(float x,float a,float b){x=Clamp01((x-a)/(b-a));return x*x*(3-2*x);}
    Mesh Pipe(float top,float low,int n)
    {
        var P=new List<Vector3>();var U=new List<Vector2>();var I=new List<int>();
        for(int i=0;i<=n;i++){float a=i*2*PI/n;P.Add(new(Sin(a)*low,-.5f,-Cos(a)*low));U.Add(new(i/(float)n,0));P.Add(new(Sin(a)*top,.5f,-Cos(a)*top));U.Add(new(i/(float)n,1));if(i>0){int k=i*2;I.AddRange(new[]{k-2,k-1,k,k-1,k+1,k});}}
        var m=new Mesh{name="hd-pipe"};m.SetVertices(P);m.SetUVs(0,U);m.SetTriangles(I,0);m.RecalculateBounds();owned.Add(m);return m;
    }

    // ---- loose pieces ----
    static Facets Prism(bool blade)
    {
        var P=new List<Vector3>();var C=new List<Color>();int[] edge={0x6825f9,0x48eaff,0x9f6eff,0x4417b0,0xce7eff,0x7841e9};
        Vector3 Corner(int i,int row){float a=i*PI/3;if(blade){float w=row==1?1:0;return new(w*Cos(a),row==2?1:row==1?.28f:0,w*Sin(a)*.56f);}float r=row==2?0:row==1?1:.7f;return new(r*Cos(a),row==2?1:row==1?.69f+.09f*Cos(a):0,r*Sin(a));}
        for(int i=0;i<6;i++){
            Vector3 a=Corner(i,0),b=Corner(i+1,0),c=Corner(i,1),d=Corner(i+1,1);P.AddRange(new[]{a,c,b,b,c,d,c,Corner(i,2),d});
            foreach(int h in new[]{0x270956,edge[i],0x3f13a1,0x3f13a1,edge[i],edge[i],edge[i],0xf3ffff,0x74eaff})C.Add((Color)HdMap.Linear(h));
        }
        return new Facets{p=P.ToArray(),c=C.ToArray()};
    }
    static Facets Spark()
    {
        Vector3 x=Vector3.right,y=Vector3.up,z=Vector3.forward;var P=new[]{x,y,z, x,z,-y, x,-y,-z, x,-z,y, -x,y,-z, -x,-z,-y, -x,-y,z, -x,z,y};
        float[] s={1,.54f,.86f,.45f,.62f,.97f,.44f,.78f};var C=new Color[24];for(int i=0;i<24;i++)C[i]=new(s[i/3],s[i/3],s[i/3],1);return new Facets{p=P,c=C};
    }
    static Facets Rock(Color tone)
    {
        const float t=1.6180340f,r=.6180340f;
        var v=new Vector3[]{new(-1,-1,-1),new(-1,-1,1),new(-1,1,-1),new(-1,1,1),new(1,-1,-1),new(1,-1,1),new(1,1,-1),new(1,1,1),new(0,-r,-t),new(0,-r,t),new(0,r,-t),new(0,r,t),new(-r,-t,0),new(-r,t,0),new(r,-t,0),new(r,t,0),new(-t,0,-r),new(t,0,-r),new(-t,0,r),new(t,0,r)};
        int[] f={3,11,7,3,7,15,3,15,13,7,19,17,7,17,6,7,6,15,17,4,8,17,8,10,17,10,6,8,0,16,8,16,2,8,2,10,0,12,1,0,1,18,0,18,16,6,10,2,6,2,13,6,13,15,2,16,18,2,18,3,2,3,13,18,1,9,18,9,11,18,11,3,4,14,12,4,12,0,4,0,8,11,9,5,11,5,19,11,19,7,19,5,14,19,14,4,19,4,17,1,12,14,1,14,5,1,5,9};
        var P=new Vector3[f.Length];var C=new Color[f.Length];var sun=new Vector3(-.45f,.8f,.4f).normalized;
        for(int i=0;i<f.Length;i++)P[i]=v[f[i]].normalized;
        for(int i=0;i<f.Length;i++){int k=i/3*3;var n=(P[k]+P[k+1]+P[k+2]).normalized;float l=.2f+.12f*n.y+.5f*Max(0,Vector3.Dot(n,sun));C[i]=new(tone.r*l,tone.g*l*.62f,tone.b*l*(tone.b>tone.g?1:.5f),1);}
        return new Facets{p=P,c=C};
    }
    void Piece(in Facets f,Matrix4x4 web,Color by)
    {
        if(used+f.p.Length>MaxCorners)return;
        for(int i=0;i<f.p.Length;i++){var p=web.MultiplyPoint3x4(f.p[i]);at[used]=new(p.x,p.y,-p.z);var c=f.c[i];shade[used++]=new(c.r*by.r,c.g*by.g,c.b*by.b,1);}
    }
    void Bit(int i,Matrix4x4 web)=>Piece(bit,web,i%3!=0?bitTint:bitHot);
    // warm.js: every look made and drawn once in the lobby, too small to see (HdGuardian.Warm).
    public void Warm(Camera camera,Matrix4x4 tiny)
    {
        eye=camera;clock=0;
        foreach(Look look in Enum.GetValues(typeof(Look)))Paint(look,plane,tiny,1);
        Put(plane,core,tiny);Put(loose,looseLook,tiny);
    }

    // ---- layers ----
    void Paint(Look look,Mesh m,Matrix4x4 web,float power,int copy=0,float phase=0,float direction=1)
    {
        if(power<=.001f)return;int key=(int)look*8+copy;
        if(!looks.TryGetValue(key,out var l)){l=looks[key]=map.Make("HdStrike");l.SetFloat("_Kind",(int)look);l.SetVector("_Tint",new(tint.r,tint.g,tint.b,1));l.SetVector("_Hot",new(hot.r,hot.g,hot.b,1));}
        l.SetFloat("_Clock",clock*direction);l.SetFloat("_Power",power);l.SetFloat("_Phase",phase);Put(m,l,web);
    }
    void Put(Mesh m,Material l,Matrix4x4 web)
    {
        var g=HdMap.Flip(web);var c=new Vector3(g.m03,g.m13,g.m23);float w=0;for(int i=0;i<3;i++)w=Max(w,Abs(g[0,i])+Abs(g[1,i])+Abs(g[2,i]));
        Graphics.RenderMesh(new RenderParams(l){camera=eye,shadowCastingMode=ShadowCastingMode.Off,worldBounds=new Bounds(c,Vector3.one*3*w)},m,0,g);
    }
    static Matrix4x4 Lie(Vector3 p,Vector3 r,float s,bool yxz=false)=>HdItems.Join(p,r,Vector3.one*s,yxz);
    static Matrix4x4 Size(Matrix4x4 m,Vector3 s){m.m00*=s.x;m.m10*=s.x;m.m20*=s.x;m.m01*=s.y;m.m11*=s.y;m.m21*=s.y;m.m02*=s.z;m.m12*=s.z;m.m22*=s.z;return m;}
    // The shortest turn from one direction to another, or part of the way.
    public static Matrix4x4 Turn(Vector3 from,Vector3 to,float share=1)
    {
        var x=Vector3.Cross(from,to);float s=x.magnitude,c=Vector3.Dot(from,to);var m=Matrix4x4.identity;
        if(s<1e-5f){if(c>0)return m;x=Abs(from.x)<.9f?Vector3.Cross(from,Vector3.right):Vector3.Cross(from,Vector3.up);s=x.magnitude;}
        x/=s;float a=Atan2(c<-.99999f?0:s,c)*share,k=Cos(a),l=Sin(a),q=1-k;
        m.m00=k+x.x*x.x*q;m.m01=x.x*x.y*q-x.z*l;m.m02=x.x*x.z*q+x.y*l;m.m10=x.y*x.x*q+x.z*l;m.m11=k+x.y*x.y*q;m.m12=x.y*x.z*q-x.x*l;m.m20=x.z*x.x*q-x.y*l;m.m21=x.z*x.y*q+x.x*l;m.m22=k+x.z*x.z*q;return m;
    }
    static Matrix4x4 Place(Vector3 p,Matrix4x4 turn,Vector3 s){var m=Size(turn,s);m.m03=p.x;m.m13=p.y;m.m23=p.z;return m;}
    static Vector3 Flip(Vector3 v)=>new(v.x,v.y,-v.z);
    Matrix4x4 Card(Vector3 p,float s){var r=Flip(eye.transform.right)*s;var u=Flip(eye.transform.up)*s;var m=Matrix4x4.identity;m.m00=r.x;m.m10=r.y;m.m20=r.z;m.m01=u.x;m.m11=u.y;m.m21=u.z;m.m03=p.x;m.m13=p.y;m.m23=p.z;return m;}
    float Facing(Vector3 p){var c=Flip(eye.transform.position);return Atan2(c.x-p.x,c.z-p.z);}
    void Stream(int i,Vector3 a,Vector3 b,float r,float power)
    {
        var d=b-a;float n=d.magnitude;if(n<.01f||r<.001f)return;var turn=Turn(Vector3.up,d/n);var mid=(a+b)*.5f;
        Paint(Look.Jet,dark?tube:jet,Place(mid,turn,new(r,n,r)),power,i,dark?0:1);Put(pin,core,Place(mid,turn,new(.31f*r,n,.31f*r)));
    }
    static readonly Dictionary<string,(float wind,float flight)> Casts=new(){{"titan",(1590,0)},{"rocket",(1370,340)},{"barrage",(1880,680)},{"rush",(1460,400)},{"judgment",(2140,460)},{"beam",(1970,520)},{"crystal",(1370,210)},{"gravity",(2110,720)},{"blink",(1310,530)},{"dimension",(2270,550)}};
    // How far a flying fist has left its arm, from 0 to 1.
    public static float Launched(string skill,float t)=>skill=="rocket"&&t<=.9f?Ease(t,-.34f,0)*(1-Ease(t,.065f,.59f)):0;

    // `t` is seconds from impact. Positions are in web axes; `travel` is where a blink starts and ends.
    public void Draw(Camera camera,string skill,float t,Vector3 body,float angle,IReadOnlyList<Zone> zones,HdItems.Figure rig,Vector4? travelPath)
    {
        if(zones.Count==0||t>.9f||!Casts.TryGetValue(skill,out var cast))return;
        // arena-casts.js:41-44: the cast turns slowly with reduced motion.
        eye=camera;clock=VaultOptions.Gentle?t*.3f:t;used=0;float flight=cast.flight>0?cast.flight/1000:.25f,travel=Ease(t,-flight,0),power=Ease(t,-cast.wind/1000,-flight)*(1-Ease(t,.02f,.74f));
        if(skill is "gravity" or "judgment" or "barrage" or "titan")Great(skill,t,body,angle,zones,rig,power,travel);else Quick(skill,t,body,angle,zones,rig,travelPath,power,travel);
        if(used==0&&before==0)return;
        for(int i=used;i<before;i++)at[i]=default;
        loose.SetVertices(at);loose.SetColors(shade);loose.bounds=new Bounds(Vector3.zero,Vector3.one*400);before=used;
        if(used>0)Graphics.RenderMesh(new RenderParams(looseLook){camera=eye,shadowCastingMode=ShadowCastingMode.Off,worldBounds=loose.bounds},loose,0,Matrix4x4.identity);
    }
    static Vector3 Spot(Matrix4x4 m)=>new(m.m03,m.m13,m.m23);
    static float Part(float x)=>x-Floor(x);

    void Quick(string skill,float t,Vector3 body,float angle,IReadOnlyList<Zone> zones,HdItems.Figure rig,Vector4? path,float power,float travel)
    {
        bool beam=skill=="beam",rush=skill=="rush",punch=skill=="rocket",blink=skill=="blink",rain=skill=="dimension";
        var zone=zones[zones.Count-1];float x=zone.x,z=zone.z,r=zone.r,y=floor(x,z),hit=Max(0,t),burst=Ease(t,-.055f,.03f)*(1-Ease(t,.07f,.46f)),fade=1-Ease(t,.24f,.81f);
        var end=new Vector3(x,y+.12f,z);int node=beam&&rig.model.node.ContainsKey("Iris")?rig["Iris"]:rig["Fist -1"];var hand=rig.World(node);var start=Spot(hand);Vector3 dir=Vector3.forward,cross=default,head=start,tail;
        if(!beam&&!rush)Paint(Look.Iris,plane,Lie(end,new(-PI/2,0,-clock),r*(.34f+.66f*Ease(t,-.01f,.31f))),power,1);
        var flare=end+Vector3.up*.67f;float flareSize=6*burst;
        if(beam||punch){
            end.y=y+.93f;
            if(beam){ // The beam sweeps along the same lane as the warning on the ground.
                var a=zones[0];float d=Sqrt((x-a.x)*(x-a.x)+(z-a.z)*(z-a.z));if(d<1e-4f)return;float dx=(x-a.x)/d,dz=(z-a.z)/d,cx=(x+a.x)/2,cz=(z+a.z)/2,half=d/2+a.r,u=Clamp01(1+t/.52f);
                float reach=Max(half*(2*u*u*(3-2*u)-1),(body.x-cx)*dx+(body.z-cz)*dz+1.82f);end=new(cx+reach*dx,0,cz+reach*dz);end.y=floor(end.x,end.z)+.12f+Ease(t,0,.42f)*4.5f;
            }
            dir=(end-start).normalized;head=start+dir*.58f;
            Paint(Look.Iris,plane,Place(head,Turn(Vector3.forward,dir),Vector3.one*power*(beam?1.33f:1.52f)),power,0);var lit=head;
            if(beam){
                float fire=Ease(t,-.585f,-.52f),contact=fire*(1-Ease(t,0,.12f));head=Vector3.Lerp(start,end,fire);
                Paint(Look.Iris,plane,Lie(head,new(-PI/2,0,-clock*4),.94f*power),contact,1);flare=head;flareSize=4*contact;Stream(0,start,head,(.56f+.24f*burst)*power,.93f);
            }else{
                float away=Launched(skill,t);head=Vector3.Lerp(start,end,away);head.y+=Sin(PI*away)*.86f;
                if(away>.001f){
                    // The glove points along its own -Y. It turns into the flight path, then back again on return.
                    var knuckle=new Vector3(-hand.m01,-hand.m11,-hand.m21).normalized;var glove=hand;glove.m03=glove.m13=glove.m23=0;glove=Turn(knuckle,dir,Ease(away,0,.45f))*Size(glove,Vector3.one*(1+.55f*away));
                    var p=head-dir*.54f*away;glove.m03=p.x;glove.m13=p.y;glove.m23=p.z;items.Branch(rig,node,glove);
                }
                float gone=(head-start).magnitude;tail=Vector3.Lerp(start,head,Max(0,1-4/Max(.1f,gone)));Stream(0,tail,head,.89f*away,power);lit=Vector3.Lerp(tail,head,.76f);
            }
            items.Glow(lit,power*4.3f,tint,.7f);
        }else if(rush){
            dir=new(Sin(angle),0,Cos(angle));cross=new(dir.z,0,-dir.x);start=new(body.x,floor(body.x,body.z)+1.68f,body.z);head=start+dir*1.45f;var face=Turn(Vector3.forward,dir);
            Paint(Look.Iris,plane,Place(head,face,Vector3.one*r*power),power*.85f,0);Paint(Look.Iris,plane,Place(start,face,Vector3.one*r*power*(1.05f+.12f*travel)),power*travel,1);
            for(int i=0;i<2;i++){head=start+cross*(i==1?1.17f:-1.17f);tail=head-dir*(.85f+4.2f*travel)*power;Stream(i,tail,head,.56f*power,.92f);}
        }else if(blink){
            var p=path??new Vector4(body.x,body.z,x,z);start=new(p.x,floor(p.x,p.y)+1.94f,p.y);head=new(p.z,y+1.94f,p.w);float swap=Ease(t,-.49f,-.31f),near=3.4f*power*(1-Ease(t,-.32f,.06f)),far=3.3f*swap*fade;
            if(near>.001f)Paint(Look.Rift,plane,Lie(start,new(0,Facing(start),clock),near,true),1,0,power);if(far>.001f)Paint(Look.Rift,plane,Lie(head,new(0,Facing(head),-clock),far,true),1,1,power,-1);
            // Two crossing cuts land a moment apart around the hit.
            for(int i=0;i<2;i++){float late=t+.09f-i*.08f;var c=new Vector3(end.x,y+1.28f,end.z);Paint(Look.Cut,plane,Lie(c,new(0,Facing(c),(i==1?-.58f:.58f)+.22f*clock),2.86f*Ease(late,-.11f,.12f),true),1-Ease(late,.13f,.48f),i);}
        }else{
            head=new(x,y+(rain?6.3f:.16f),z);if(rain)Paint(Look.Rift,plane,Lie(head,new(-1.07f,clock*.43f,0),4.2f*power,true),power>.001f?1:0,0,power);
            Paint(Look.Iris,plane,Lie(head,new(rain?-1.07f:-PI/2,rain?clock*.43f:0,clock),(rain?3.55f:r*.93f)*power,true),power,0);
            for(int i=0;i<(rain?9:18);i++){
                float a=i*2.4f,seed=Part(i*.347f+i*i*.033f),ring=rain?(i==0?0:r*.74f):r*(.55f+.32f*seed),u=rain?Ease(t,-.55f+.22f*seed,0):Ease(t,-.095f+.09f*seed,.11f),back=1-Ease(t,.22f+seed*.12f,.72f);
                // Shorter teeth on the launch side, so whoever is thrown clears the crown.
                float opening=rain?0:Ease(Sin(a+angle),.32f,.86f),h=(rain?(i>0?2.6f:4.4f):(1.6f+2.3f*seed)*(1-.77f*opening))*back,w=(rain?.67f:.28f+.22f*seed)*back;var p=new Vector3(x+ring*Cos(a),y,z+ring*Sin(a));
                if(rain){float shown=Min(h*power,6.32f*u);p.y+=6.32f*(1-u)+shown;Piece(blade,HdItems.Join(p,new(0,a+clock*.75f,PI+(i>0?.19f:0)),new(w*power,shown,w*power),true),Color.white);}
                else Piece(spire,HdItems.Join(p,new(0,-a,-.24f),new(w*u,h*u,w*u),true),Color.white);
            }
        }
        items.Glow(flare,flareSize,hot,.7f);
        var along=beam?Turn(Vector3.up,dir):Matrix4x4.identity;float span=(head-start).magnitude;
        for(int i=0;i<72;i++){
            float a=i*2.4f,seed=Part(i*.371f+i*i*.061f),u=Part(seed+clock*1.37f+8),size=.1f*power*Sin(PI*u);if(size<1e-4f)continue;
            if(beam){
                float b=u*2*PI+clock*6+(i%2)*PI,d=power*(1.2f-.49f*travel);var p=along.MultiplyPoint3x4(new(d*Cos(b),u*span,d*Sin(b)))+start;Bit(i,Place(p,along,new(size,size*2*(1+travel*2.7f),size)));
            }else if(rush){
                var p=start-dir*u*(1+4*travel)+cross*((i%2==1?1:-1)*(1.16f+seed*.54f));p.y+=seed*3-1.45f;Bit(i,HdItems.Join(p,new(PI/2,angle,0),new(size*.54f,size*(2+7*travel),size*.54f),true));
            }else if(blink&&t<0){
                var p=Vector3.Lerp(start,head,u);p.y+=Sin(a+clock*7)*.91f;p.x+=Cos(a)*.45f;Bit(i,HdItems.Join(p,new(0,a,0),new(size,size*2,size)));
            }else if(punch&&t<0){
                var p=Vector3.Lerp(start,head,u);p.y+=Sin(a+clock*6)*.74f;p.x+=Cos(a+clock*6)*.74f;Bit(i,HdItems.Join(p,new(0,a,0),new(size,size*2,size)));
            }else{
                float k=1-Min(1,hit*2.8f),d=r*(t<0?.85f-.39f*u:(.52f+.47f*seed)*(1-k*k*k*k)),height=t<0?(rain?6.3f-u*2:u*1.25f):Max(0,hit*(4+seed*9)-17*hit*hit);
                Bit(i,HdItems.Join(new(x+d*Cos(a),y+.19f+height,z+d*Sin(a)),new(0,-a,t<0?.25f:-hit*4),new(size,size*(rain?5:3),size),true));
            }
        }
    }

    Vector3 Arc(IReadOnlyList<Zone> zones,Vector3 body,float angle,int i,float f)
    {
        var q=zones[i];int side=i==0?0:i==1?-1:1;float off=side*(2.15f+1.2f*Sin(PI*f))*(1-f);
        return new(body.x+(q.x-body.x)*f+Cos(angle)*off,(1-f)*(5.55f-Abs(side)*1.1f)+f*(floor(q.x,q.z)+.28f)+Sin(PI*f)*1.65f,body.z+(q.z-body.z)*f-Sin(angle)*off);
    }
    void Great(string skill,float t,Vector3 body,float angle,IReadOnlyList<Zone> zones,HdItems.Figure rig,float power,float travel)
    {
        bool judgment=skill=="judgment",barrage=skill=="barrage",titan=skill=="titan";var zone=zones[0];float x=zone.x,z=zone.z,r=zone.r,y=floor(x,z),hit=Max(0,t),fade=1-Ease(t,.26f,.9f),rise=Ease(t,-.12f,.02f);
        var flash=new Vector3(x,y+.45f,z);float flashSize=8*rise*(1-Ease(t,.01f,.36f));
        if(dark){
            float size=power*(1.3f+.65f*travel)*(1-Ease(t,.02f,.46f)),height=y+2.45f-.56f*travel;var p=new Vector3(x,height,z);
            if(size>.001f){Paint(Look.Orbit,plane,Lie(p,new(-1.22f+.13f*Sin(clock*2),clock*.7f,.34f),size*1.93f,true),1);Paint(Look.Hole,plane,Card(p,size),1);}
            flash.y=height;flashSize=6*Ease(t,.17f,.37f)*(1-Ease(t,.37f,.7f));
        }else{
            if(judgment){
                float top=y+6.35f,length=6.35f*travel;Paint(Look.Seal,plane,Lie(new(x,top,z),new(-1.21f,clock*.57f,0),3.2f*power,true),power>.001f?1:0);
                var p=new Vector3(x,top-length*.5f,z);if(travel>0)Paint(Look.Column,plane,HdItems.Join(p,new(0,Facing(p),0),new(1.84f*power,length*.5f,1.84f*power)),power);
            }
            if(titan||judgment){
                float spread=1-(1-Ease(t,0,.54f))*(1-Ease(t,0,.54f)),height=(titan?2.25f:1.25f)*(1-.52f*spread);if(spread>.001f)Paint(Look.Wave,front,HdItems.Join(new(x,y+height*.5f,z),default,new(r*spread,height,r*spread)),1-Ease(t,.25f,.58f));
            }
            if(titan)foreach(string fist in Fists)items.Glow(Spot(rig.World(rig[fist])),power*(3+2*rise),(Color)HdMap.Linear(0xff9022),.7f);
            for(int i=0;i<Min(zones.Count,3);i++){
                var v=zones[i];if(t>=0)Paint(Look.Cracks,plane,Lie(new(v.x,floor(v.x,v.z)+.13f,v.z),new(-PI/2,0,i*2),v.r),fade,i,Ease(t,0,.46f));
                if(barrage)Paint(Look.Sun,plane,Card(Arc(zones,body,angle,i,travel),power*(.88f+.43f*rise)),1-Ease(t,.02f,.24f),i);
            }
        }
        items.Glow(flash,flashSize,(Color)HdMap.Linear(dark?0x927cff:0xffb829),.7f);
        if(dark||titan||judgment&&t>=0)for(int i=0;i<30;i++){
            float seed=Part(i*.381f+i*i*.057f),a=i*2.4f+(dark?clock*(1.7f+seed):0),u=dark?Part(seed+clock*.67f+5):Min(1,hit*(1.3f+seed*.81f)),d=dark?r*(1-u*.85f):r*((titan?.62f:.33f)+.25f*seed+.13f*u);
            float h=dark?.19f+u*2.1f:Sin(PI*u)*(1+seed*1.9f)+power*(1-rise)*(.15f+.32f*seed),size=(.075f+.16f*seed)*(dark?power*Sin(PI*u):t<0?power:fade*(1-u))*(titan?1.55f:.8f);
            if(size>1e-4f)Piece(stone,HdItems.Join(new(x+d*Cos(a),y+h,z+d*Sin(a)),new(i+clock*4,a,clock*5),new(size,size*1.55f,size*.78f)),Color.white);
        }
        for(int i=0;i<72;i++){
            float a=i*2.4f,seed=Part(i*.371f+i*i*.053f),size=.09f*power;
            if(barrage&&t<0){
                int j=i%zones.Count;float late=i/zones.Count*.019f;var p=Arc(zones,body,angle,j,Max(0,travel-late));p.y+=Sin(a+clock*9)*.18f;var to=Arc(zones,body,angle,j,Max(0,travel-late+.02f))-p;size*=2.15f*(1-late*2);
                Bit(i,Place(p,Turn(Vector3.up,to.normalized),new(size,size*(1+travel*3),size)));
            }else if(dark){
                float u=Part(seed+clock*.95f+6),b=a+clock*3+u*2,d=r*(1-u),k=power*Sin(PI*u);if(k>1e-4f)Bit(i,HdItems.Join(new(x+d*Cos(b),y+.18f+u*2.28f,z+d*Sin(b)),new(0,-b,0),new(.34f*k,.044f*k,.044f*k)));
            }else if(judgment&&t<0){
                float b=a+clock*1.8f,d=(i%3!=0?2.38f:2.98f)*power;Bit(i,HdItems.Join(new(x+d*Cos(b),y+6.35f+.19f*Sin(clock*4+i),z+d*Sin(b)),new(0,-b,0),new(.14f*power,(i%3!=0?.24f:.55f)*power,.14f*power)));
            }else{
                var v=zones[i%zones.Count];float u=Min(1,hit*(1.13f+seed)),d=v.r*(t<0?1-power*.55f:(.72f+.27f*seed)*(1-Pow(1-u,7)));size=.09f*(t<0?power:1-u);
                Bit(i,HdItems.Join(new(v.x+d*Cos(a),floor(v.x,v.z)+.18f+(t<0?power*(1+seed):Sin(PI*u)*(.45f+seed*2.5f)),v.z+d*Sin(a)),new(0,-a,-u*2),new(size,size*(titan?6:3),size),true));
            }
        }
    }
    static readonly string[] Fists={"Fist -1","Fist 1"};
    public void Dispose(){foreach(var o in owned)if(o)UnityEngine.Object.Destroy(o);owned.Clear();}
}
