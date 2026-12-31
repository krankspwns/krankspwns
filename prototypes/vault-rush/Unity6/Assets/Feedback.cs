using UnityEngine;
using UnityEngine.Rendering;
using System.Collections.Generic;
using static UnityEngine.Mathf;

// A single pooled, depth-tested batch for soft contact, impact motes and mist.
sealed class Feedback
{
    struct Puff { public Vector3 pos,speed; public float life,total,size; public Color tint; }
    readonly Puff[] pool=new Puff[144];
    int cursor;
    readonly List<Vector3> vertices=new(1024),uv=new(1024);
    readonly List<Color> colors=new(1024);
    readonly List<int> triangles=new(1536);
    readonly Mesh mesh=new Mesh();
    readonly System.Random random=new(78);
    float Next()=>(float)random.NextDouble();
    public Feedback()
    {
        var go=new GameObject("Contact and spray");
        mesh.MarkDynamic();
        go.AddComponent<MeshFilter>().sharedMesh=mesh;
        var renderer=go.AddComponent<MeshRenderer>();
        renderer.shadowCastingMode=ShadowCastingMode.Off;
        renderer.sharedMaterial=new Material(Resources.Load<Shader>("Impulse"));
    }

    void Quad(Vector3 p,Vector3 a,Vector3 b,Color tint,int ring=0)
    {
        int start=vertices.Count;
        vertices.Add(p-a-b);vertices.Add(p+a-b);vertices.Add(p+a+b);vertices.Add(p-a+b);
        uv.Add(new(-1,-1,ring));uv.Add(new(1,-1,ring));uv.Add(new(1,1,ring));uv.Add(new(-1,1,ring));
        for(int k=0;k<4;k++)colors.Add(tint);
        triangles.Add(start);triangles.Add(start+1);triangles.Add(start+2);
        triangles.Add(start);triangles.Add(start+2);triangles.Add(start+3);
    }

    public void Clear(){System.Array.Clear(pool,0,pool.Length);mesh.Clear();}
    public void Burst(Vector3 p, int count,float reach,Color tint,Vector3 direction=default)
    {
        for(int k=0;k<count;k++){
            float yaw=Next()*PI*2,life=.24f+Next()*.34f;
            Vector3 dir=new Vector3(Sin(yaw),.3f+Next()*.94f,Cos(yaw));
            pool[cursor++%pool.Length]=new Puff{pos=p,speed=(dir+direction*.86f)*(.48f+Next()*.52f)*reach,
                life=life,total=life,size=(.08f+.14f*Next())*(count>24?2:1),tint=tint};
        }
    }
    public void Begin(){vertices.Clear();colors.Clear();uv.Clear();triangles.Clear();}
    public void Treasure(Vector3 spot, Transform eye, int value){
        float r=value>=50?.21f:.145f;
        Quad(spot,eye.right*r,eye.up*r*1.3f,value>=50?new Color(2,.32f,1,1):new Color(.1f,2,2.7f,1));
        Quad(spot,eye.right*r*.65f,eye.up*r*.97f,new Color(2,2,1.3f,1),1);
    }
    public void Contact(Vector3 p,float radius,float strength)
    {
        Quad(p,Vector3.right*radius,Vector3.forward*(radius*.81f),new Color(.029f,.012f,.045f,strength));
    }
    public void Wave(Vector3 p,float impact)
    {
        if(impact<=0)return;
        float k=1-impact;
        if(Encounter.Refined){
            for(int i=0;i<26;i++){
                var ray=Quaternion.Euler(0,i*137.51f,0)*Vector3.forward;
                var pos=p+ray*(.62f+3.2f*k)+Vector3.up*(k*(1-k)*(1+i%5));
                Quad(pos,Vector3.Cross(ray,Vector3.up)*.1f,Vector3.up*.13f+ray*.14f,new Color(.53f,.271f,.095f,impact));
            }
        }
        float size=.4f+3.14f*(1-impact*impact);
        Quad(p,Vector3.right*size,Vector3.forward*size,new Color(1.8f,.62f,.065f,impact),1);
        Quad(p,Vector3.right*size*.74f,Vector3.forward*size*.74f,new Color(1.3f,.92f,.5f,impact*.68f),1);
        Quad(p,Vector3.right*2,Vector3.forward*2,new Color(1.6f,.75f,.16f,Max(0,1-4*k)));
    }

    public void Finish(Camera cam,float dt,float time,bool high)
    {
        var tr=cam.transform;
        var right=tr.right;var up=tr.up;
        for(int i=0;i<pool.Length;i++){
            ref Puff mote=ref pool[i];
            if(mote.life<=0)continue;
            mote.life-=dt;
            mote.pos+=dt*mote.speed;
            mote.speed.y-=dt*6;
            Color c=mote.tint;c.a*=Clamp01(mote.life/mote.total);
            float size=mote.size*(1.35f-c.a*.65f);
            Quad(mote.pos,right*size,up*size,c);
        }
        // The Classic map's forge sparks and cascade spray. The HD map draws its own falls and sparks, so
        // these stood on its steps as pale puffs (hd-play-004 D1).
        bool classicScenery=!Encounter.HdOn;
        if(classicScenery && Encounter.Refined && (tr.position-new Vector3(38,3,38)).sqrMagnitude<1600){
            for(int j=0;j<(high?66:20);j++){
                float u=Repeat(time*(.24f+.05f*(j%4))+j*.618f,1);
                Vector3 p=new Vector3(38+Sin(j*5)*3+u*.73f,1+6*u,38+Cos(j*7)*3);
                Quad(p,right*.037f,up*.103f,new Color(3,1.14f,.056f,Sin(PI*u)));
            }
        }
        for(int sign=-1;sign<=1&&classicScenery;sign+=2){
            Vector3 lip=sign*new Vector3(37.95f,0,-37.95f)+Vector3.up*1.69f;
            if((tr.position-lip).sqrMagnitude>36*36)continue;
            for(int j=0;j<(high?50:24);j++){
                float phase=Repeat(j*.618f+time*(.64f+.13f*(j%5)),1);
                bool spray=j%3!=0;
                float side=1.63f*Sin(j*5.5f)+.16f*Cos(time*2+j);
                Vector3 p=lip+new Vector3(side,0,side)+sign*new Vector3(-1,0,1)*(.34f+phase*.63f);
                p.y+=spray?4*phase*(1-phase)*(.22f+.46f*Abs(Sin(j))):phase*.51f;
                float r=spray?.043f:.51f;
                Quad(p,right*r,up*r,new Color(.75f,.96f,1,Sin(phase*PI)*(spray?.85f:.33f)));
            }
        }
        mesh.Clear();
        mesh.SetVertices(vertices);mesh.SetUVs(0,uv);mesh.SetColors(colors);
        mesh.SetTriangles(triangles,0);
    }
}
