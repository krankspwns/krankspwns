#if UNITY_5_3_OR_NEWER
using UnityEngine;
using System.Collections.Generic;

// The audience. The crowd is one mesh that its shader bounces, and the city
// behind it is in there too, so a full house costs one draw and no script time.
public sealed partial class PartyTable {
    Material bombCrowd;
    float bombCheer,bombBeat;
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
        void Flat(Vector3 a,Vector3 b,Vector3 d,Color tint,float shine){
            int first=v.Count;tint=BombVertex(tint);tint.a=shine;
            a=place.MultiplyPoint3x4(a);b=place.MultiplyPoint3x4(b);d=place.MultiplyPoint3x4(d);
            var up=Vector3.Cross(b-a,d-a).normalized;
            v.Add(a);v.Add(b);v.Add(d);
            for(int i=0;i<3;i++){n.Add(up);c.Add(tint);uv.Add(act);tri.Add(first+i);}
        }
        void Quad(Vector3 a,Vector3 b,Vector3 d,Vector3 e,Color tint,float shine){Flat(a,b,d,tint,shine);Flat(a,d,e,tint,shine);}
        // A flat shape facing -z, as a fan round its middle.
        public void Plate(Vector2[] p,Vector2 at,float z,Color tint,float shine=0){
            var middle=new Vector3(at.x,at.y,z);
            for(int i=0;i<p.Length;i++){var a=p[i];var b=p[(i+1)%p.Length];Flat(middle,middle+(Vector3)b,middle+(Vector3)a,tint,shine);}
        }
        // The thin side all round such a shape.
        public void Edge(Vector2[] p,float deep,Color tint,float shine=0){
            for(int i=0;i<p.Length;i++){
                Vector3 a=p[i],b=p[(i+1)%p.Length],z=Vector3.forward*deep;
                Quad(a-z,b-z,b+z,a+z,tint,shine);
            }
        }
        // A box with sharp edges.
        public void Slab(Vector3 at,Vector3 size,Color tint){
            size/=2;
            foreach(var turn in BoxSides){
                var z=turn*Vector3.forward;var x=turn*Vector3.right;var y=turn*Vector3.up;
                Vector3 P(float a,float b)=>at+Vector3.Scale(-z+x*a+y*b,size);
                Quad(P(-1,-1),P(-1,1),P(1,1),P(1,-1),tint,0);
            }
        }
        static readonly Quaternion[] BoxSides={Quaternion.identity,Quaternion.Euler(0,90,0),Quaternion.Euler(0,180,0),Quaternion.Euler(0,-90,0),Quaternion.Euler(90,0,0),Quaternion.Euler(-90,0,0)};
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
        // Softer than the runners, so the players stay the brightest thing on the table.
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
        BuildCity(soup,ring);
        var crowd=BombGroup("Crowd",bombRoot);
        var mesh=soup.Build("Crowd");bombMeshes.Add(mesh);
        crowd.gameObject.AddComponent<MeshFilter>().sharedMesh=mesh;
        bombCrowd=new Material(Resources.Load<Shader>("BombCrowd"));
        crowd.gameObject.AddComponent<MeshRenderer>().sharedMaterial=bombCrowd;
    }
    // Where player i stands once out, as an angle around the front row.
    static float OutSeat(int i,int n)=>(i+.5f)*Mathf.PI*2/n+.4f;

    // The crowd hums along, louder as a Joker nears its end, and leaps at a blast or a win.
    void MoveCrowd(float dt,int wildest){
        if(!bombCrowd)return;
        bombCheer=Mathf.MoveTowards(bombCheer,.1f+.1f*wildest,dt*.55f);
        bombBeat+=dt*(3.2f+4.5f*bombCheer);
        bombCrowd.SetVector("_Cheer",new Vector4(reduce?0:bombCheer,reduce?0:bombBeat,0,0));
    }
    void Cheer(float much)=>bombCheer=Mathf.Max(bombCheer,much);
    void ClearCrowd(){
        Destroy(bombCrowd);ClearCards();bombCheer=bombBeat=0;
    }
}
#endif
