#if UNITY_5_3_OR_NEWER
using UnityEngine;
using System.Collections.Generic;

// The circus audience, its lights and the cloth curtains. The crowd is one mesh
// that its shader bounces, so a full tent costs one draw and no script time.
public sealed partial class PartyTable {
    Material bombCrowd,bombCloth,bombGauze;
    float bombCheer,bombBeat;
    readonly List<Drape> bombDrapes=new();
    sealed class Drape {
        public Transform t;
        public Renderer r;
        public float at,push,speed,side=1,fade=1;
    }
    // Vertex colours skip the conversion a material colour gets.
    static Color BombVertex(Color c)=>QualitySettings.activeColorSpace==ColorSpace.Linear?c.linear:c;

    // Simple solids gathered into one mesh. Alpha marks paws, which lift with a cheer.
    sealed class BombSoup {
        readonly List<Vector3> v=new(),n=new();
        readonly List<Color> c=new();
        readonly List<Vector2> uv=new();
        readonly List<int> tri=new();
        public Matrix4x4 place=Matrix4x4.identity;
        public Vector2 act;
        public int Count=>v.Count;
        static Vector3[] ball;
        static int[] ballTri;
        static readonly Vector3[] Gem={Vector3.right,Vector3.left,Vector3.up,Vector3.down,Vector3.forward,Vector3.back};
        static readonly int[] GemTri={0,2,4, 0,2,5, 0,3,4, 0,3,5, 1,2,4, 1,2,5, 1,3,4, 1,3,5};
        void Solid(Vector3[] points,int[] faces,Vector3 at,Vector3 size,Color tint,float paw){
            int first=v.Count;
            tint=BombVertex(tint);tint.a=paw;
            foreach(var p in points){
                v.Add(place.MultiplyPoint3x4(at+Vector3.Scale(p,size)));
                n.Add(place.MultiplyVector(new Vector3(p.x/size.x,p.y/size.y,p.z/size.z)).normalized);
                c.Add(tint);uv.Add(act);
            }
            for(int i=0;i<faces.Length;i+=3){
                // Every face looks away from the middle of its solid.
                var a=points[faces[i]];var b=points[faces[i+1]];var d=points[faces[i+2]];
                bool outward=Vector3.Dot(Vector3.Cross(b-a,d-a),a+b+d)>0;
                tri.Add(first+faces[i]);tri.Add(first+faces[outward?i+1:i+2]);tri.Add(first+faces[outward?i+2:i+1]);
            }
        }
        public void AddGem(Vector3 at,Vector3 size,Color tint,float paw=0)=>Solid(Gem,GemTri,at,size,tint,paw);
        // A ball of eighty faces: round enough from the ring.
        public void Ball(Vector3 at,Vector3 size,Color tint){
            if(ball==null){
                float g=(1+Mathf.Sqrt(5))/2;
                var p=new List<Vector3>{new(-1,g,0),new(1,g,0),new(-1,-g,0),new(1,-g,0),new(0,-1,g),new(0,1,g),new(0,-1,-g),new(0,1,-g),new(g,0,-1),new(g,0,1),new(-g,0,-1),new(-g,0,1)};
                for(int i=0;i<p.Count;i++)p[i]=p[i].normalized;
                int[] f={0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1};
                var mids=new Dictionary<(int,int),int>();var t=new List<int>();
                int Mid(int a,int b){
                    var key=a<b?(a,b):(b,a);
                    if(!mids.TryGetValue(key,out int m)){m=p.Count;p.Add(((p[a]+p[b])/2).normalized);mids.Add(key,m);}
                    return m;
                }
                for(int i=0;i<f.Length;i+=3){
                    int a=f[i],b=f[i+1],d=f[i+2],ab=Mid(a,b),bd=Mid(b,d),da=Mid(d,a);
                    t.AddRange(new[]{a,ab,da,b,bd,ab,d,da,bd,ab,bd,da});
                }
                ballTri=t.ToArray();ball=p.ToArray();
            }
            Solid(ball,ballTri,at,size,tint,0);
        }
        // A six-sided body, wide at the seat and narrow at the neck.
        public void Body(Color tint){
            var p=new Vector3[18];var t=new int[72];
            float[] high={-1,.2f,1},wide={1,.86f,.42f};
            for(int i=0;i<6;i++){
                float a=i*Mathf.PI/3;
                for(int k=0;k<3;k++)p[k*6+i]=new Vector3(Mathf.Cos(a)*wide[k],high[k],Mathf.Sin(a)*wide[k]);
                for(int k=0;k<2;k++){
                    int q=(i*2+k*12)*3,a0=k*6+i,a1=k*6+(i+1)%6;
                    t[q]=a0;t[q+1]=a1;t[q+2]=a0+6;t[q+3]=a1;t[q+4]=a1+6;t[q+5]=a0+6;
                }
            }
            Solid(p,t,new Vector3(0,.26f,0),new Vector3(.25f,.27f,.22f),tint,0);
        }
        public Mesh Build(string name){
            var mesh=new Mesh{name=name,indexFormat=v.Count>65000?UnityEngine.Rendering.IndexFormat.UInt32:UnityEngine.Rendering.IndexFormat.UInt16};
            mesh.SetVertices(v);mesh.SetNormals(n);mesh.SetColors(c);mesh.SetUVs(0,uv);mesh.SetTriangles(tri,0);
            mesh.RecalculateBounds();mesh.UploadMeshData(true);return mesh;
        }
    }
    void BuildCrowd(float ring,int seatsOut){
        var soup=new BombSoup();
        var r=new System.Random(20270102);
        float R(float a,float b)=>a+(float)r.NextDouble()*(b-a);
        // Softer than the runners, so the players stay the brightest thing in the tent.
        Color[] fur={new Color(.72f,.45f,.22f),new Color(.62f,.58f,.56f),new Color(.45f,.3f,.2f),new Color(.78f,.72f,.64f),new Color(.36f,.34f,.4f),new Color(.66f,.36f,.2f)};
        Color[] coat={new Color(.55f,.16f,.22f),new Color(.2f,.38f,.55f),new Color(.24f,.46f,.34f),new Color(.66f,.5f,.18f),new Color(.44f,.24f,.56f),new Color(.66f,.6f,.52f)};
        float[] full={.5f,.62f,.68f};
        for(int row=0;row<3;row++){
            float rr=ring+1.55f+row*1.3f;
            int places=Mathf.FloorToInt(rr*2*Mathf.PI/1.12f);
            for(int i=0;i<places;i++){
                float ang=(i+R(-.18f,.18f)+row*.5f)*Mathf.PI*2/places;
                if(R(0,1)>full[row])continue;
                if(row==0){
                    // Leave room for players who are blown into the front row.
                    bool taken=false;
                    for(int k=0;k<seatsOut;k++)taken|=Mathf.Abs(Mathf.DeltaAngle(ang*Mathf.Rad2Deg,OutSeat(k,seatsOut)*Mathf.Rad2Deg))*Mathf.Deg2Rad*rr<1.5f;
                    if(taken)continue;
                }
                var at=new Vector3(Mathf.Cos(ang)*rr,.8f+row*1.1f,Mathf.Sin(ang)*rr);
                soup.place=Matrix4x4.TRS(at,Quaternion.LookRotation(new Vector3(-at.x,0,-at.z))*Quaternion.Euler(0,R(-16,16),0),Vector3.one*R(1.1f,1.4f));
                soup.act=new Vector2(R(0,1),R(.6f,1));
                var skin=fur[r.Next(fur.Length)];
                soup.Body(coat[r.Next(coat.Length)]);
                soup.Ball(new Vector3(0,.7f,.02f),new Vector3(.24f,.22f,.21f),skin);
                int kind=r.Next(3);
                foreach(int side in new[]{-1,1}){
                    var ear=kind==0?new Vector3(.07f,.13f,.05f):kind==1?new Vector3(.085f,.085f,.05f):new Vector3(.05f,.2f,.045f);
                    soup.AddGem(new Vector3(side*(kind==2?.1f:.16f),kind==2?1:.88f,0),ear,skin);
                    soup.AddGem(new Vector3(side*.09f,.73f,.205f),new Vector3(.033f,.042f,.03f),new Color(.07f,.05f,.08f));
                    soup.AddGem(new Vector3(side*.27f,.42f,.1f),Vector3.one*.075f,skin,1);
                }
            }
        }
        // The string lights twinkle in the same draw.
        soup.place=Matrix4x4.identity;
        for(int i=0;i<8;i++){
            float ang=i*Mathf.PI/4+.2f,rr=ring+6;
            for(int k=1;k<10;k++){
                float u=k/10f;
                var at=Vector3.Lerp(new Vector3(Mathf.Cos(ang)*rr,11.5f,Mathf.Sin(ang)*rr),new Vector3(0,13,0),u)+Vector3.down*Mathf.Sin(u*Mathf.PI)*1.5f;
                soup.act=new Vector2(R(0,1),-1);
                soup.Ball(at,Vector3.one*.14f,k%3==0?new Color(1,.85f,.3f):k%3==1?new Color(1,.35f,.4f):new Color(.4f,.85f,1));
            }
        }
        var crowd=BombGroup("Crowd",bombRoot);
        var mesh=soup.Build("Crowd");bombMeshes.Add(mesh);
        crowd.gameObject.AddComponent<MeshFilter>().sharedMesh=mesh;
        bombCrowd=new Material(Resources.Load<Shader>("BombCrowd"));
        crowd.gameObject.AddComponent<MeshRenderer>().sharedMaterial=bombCrowd;
    }
    // Where player i stands once out, as an angle around the front row.
    static float OutSeat(int i,int n)=>(i+.5f)*Mathf.PI*2/n+.4f;

    const float DrapeWide=2.9f,DrapeHigh=2.5f;
    void BuildDrapes(){
        const int across=40,down=8;
        var v=new Vector3[(across+1)*(down+1)];var tri=new int[across*down*6];
        for(int y=0;y<=down;y++)for(int x=0;x<=across;x++)v[y*(across+1)+x]=new Vector3((x/(float)across-.5f)*DrapeWide,DrapeHigh*(1-y/(float)down),0);
        for(int y=0;y<down;y++)for(int x=0;x<across;x++){
            int p=y*(across+1)+x,k=(y*across+x)*6;
            tri[k]=p;tri[k+1]=p+1;tri[k+2]=p+across+1;tri[k+3]=p+1;tri[k+4]=p+across+2;tri[k+5]=p+across+1;
        }
        var mesh=new Mesh{name="Curtain",vertices=v,triangles=tri,bounds=new Bounds(new Vector3(0,DrapeHigh/2,0),new Vector3(DrapeWide+1,DrapeHigh+1,3.4f))};
        mesh.UploadMeshData(true);bombMeshes.Add(mesh);
        bombCloth=new Material(Resources.Load<Shader>("BombCurtain"));
        bombGauze=new Material(bombCloth){renderQueue=2980};
        bombGauze.SetFloat("_Src",(float)UnityEngine.Rendering.BlendMode.SrcAlpha);bombGauze.SetFloat("_Dst",(float)UnityEngine.Rendering.BlendMode.OneMinusSrcAlpha);
        foreach(var c in bomb.match.arena.curtains){
            var t=BombGroup("Curtain",bombRoot);
            t.localPosition=ArenaPoint(c.x,c.z);t.localRotation=Quaternion.LookRotation(new Vector3((float)-c.dz,0,(float)c.dx));
            t.gameObject.AddComponent<MeshFilter>().sharedMesh=mesh;
            var r=t.gameObject.AddComponent<MeshRenderer>();r.sharedMaterial=bombCloth;
            bombDrapes.Add(new Drape{t=t,r=r});
        }
    }
    // A runner carries the cloth ahead of them, then it swings back.
    void MoveDrapes(float dt){
        var me=bomb.Me;
        foreach(var d in bombDrapes){
            float want=0,best=1.1f;
            for(int i=0;i<runners.Length;i++){
                var p=bomb.match.players[i];
                if(!p.alive||runners[i].Position.y>1.2f)continue;
                var at=Quaternion.Inverse(d.t.localRotation)*(runners[i].Position-d.t.localPosition);
                if(Mathf.Abs(at.x)>DrapeWide/2+.2f||Mathf.Abs(at.z)>=best)continue;
                // Whichever side they came from is the side they push from.
                if(Mathf.Abs(at.z)>.55f)d.side=at.z<0?1:-1;
                best=Mathf.Abs(at.z);d.at=Mathf.Lerp(d.at,at.x,Mathf.Min(1,dt*14));
                want=d.side>0?Mathf.Clamp(at.z+.6f,0,1.25f):Mathf.Clamp(at.z-.6f,-1.25f,0);
            }
            if(reduce){d.push=want;d.speed=0;}
            else{
                // A damped spring, in steps small enough to stay steady on a slow frame.
                int steps=Mathf.CeilToInt(dt/.02f);float h=steps>0?dt/steps:0;
                for(int k=0;k<steps;k++){d.speed+=((want-d.push)*(want!=0?260:70)-d.speed*(want!=0?26:5))*h;d.push+=d.speed*h;}
            }
            // See through a curtain that hangs between you and your own view.
            bool inWay=me.alive&&DrapeBetween(d,bombCam.transform.localPosition,runners[bomb.me].Position+Vector3.up);
            d.fade=Mathf.MoveTowards(d.fade,inWay?.35f:1,dt*5);
            d.r.sharedMaterial=d.fade<1?bombGauze:bombCloth;
            bombFade??=new MaterialPropertyBlock();
            bombFade.Clear();
            bombFade.SetVector("_Push",new Vector4(d.at,d.push,reduce?0:Time.time+d.t.localPosition.x,d.fade));
            d.r.SetPropertyBlock(bombFade);
        }
    }
    static bool DrapeBetween(Drape d,Vector3 from,Vector3 to){
        var back=Quaternion.Inverse(d.t.localRotation);
        var a=back*(from-d.t.localPosition);var b=back*(to-d.t.localPosition);
        if(a.z*b.z>=0)return false;
        var at=Vector3.Lerp(a,b,a.z/(a.z-b.z));
        return Mathf.Abs(at.x)<DrapeWide/2&&at.y<DrapeHigh;
    }
    // The crowd hums along, louder as a Joker nears its end, and leaps at a blast or a win.
    void MoveCrowd(float dt,int wildest){
        if(!bombCrowd)return;
        bombCheer=Mathf.MoveTowards(bombCheer,.1f+.1f*wildest,dt*.55f);
        bombBeat+=dt*(3.2f+4.5f*bombCheer);
        bombCrowd.SetVector("_Cheer",new Vector4(reduce?0:bombCheer,reduce?0:bombBeat,0,0));
    }
    void Cheer(float much)=>bombCheer=Mathf.Max(bombCheer,much);
    void ClearCrowd(){
        Destroy(bombCrowd);Destroy(bombCloth);Destroy(bombGauze);bombDrapes.Clear();bombCheer=bombBeat=0;
    }
}
#endif
