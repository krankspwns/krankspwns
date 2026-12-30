using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

// Add curved leaflets along exported tree surfaces. Each local grove shares one mesh.
// The source crown remains intact at distance, so switching off sprigs never reveals a hole.
static class Garden
{
    static readonly int Noise=Shader.PropertyToID("_RushNoise");
    public static void Prepare()
    {
        const int size=128;
        var tex=new Texture2D(size,size,TextureFormat.RGBA32,true,true);
        tex.wrapMode=TextureWrapMode.Repeat;
        tex.filterMode=FilterMode.Trilinear;
        var pixels=new Color[size*size];
        for (int i=0;i<pixels.Length;i++)
        {
            float x=(i%size)/(float)size,y=(i/size)/(float)size;
            float NoiseAt(float f,float seed)
            {
                float A(float u,float v)=>Mathf.PerlinNoise(32+seed+u*f,32+v*f);
                return Mathf.Lerp(Mathf.Lerp(A(x,y),A(x-1,y),x),Mathf.Lerp(A(x,y-1),A(x-1,y-1),x),y);
            }
            pixels[i]=new Color(NoiseAt(5,3)*.69f+NoiseAt(14,10)*.31f,NoiseAt(11,6)*.67f+NoiseAt(27,30)*.33f,0,1);
        }
        tex.SetPixels(pixels);tex.Apply(true,true);
        Shader.SetGlobalTexture(Noise,tex);
    }

    public static void Shape(Transform parent,Mesh mesh,Vector3[] v,Vector3[] n,Color[] colors,int[] indices,int style,int texture,bool glow)
    {
        if (style==2) return;
        if (style==1 && texture==4) Sprigs(parent,v,n,colors,false);
        if (style==3) Sprigs(parent,v,n,colors,true);
        if (style!=0) return;
        // The pad inlays share depth within millimetres. Order the three flat
        // discs consistently even in a distant MSAA sample.
        var bounds=mesh.bounds;
        if (bounds.size.y<.001f && bounds.min.y>.969f && bounds.max.y<.985f)
        {
            float lift=texture==2?.009f:texture<0?.014f:.004f;
            for(int i=0;i<v.Length;i++)v[i].y+=lift;
            mesh.vertices=v;
            mesh.RecalculateBounds();
        }
        // The four luminous rings share meshes with tall island props.
        // Lift only their upward faces above the raised pad and gold trim.
        if (glow && texture<0)
        {
            bool changed=false;
            for(int i=0;i<v.Length;i++)
                if(n[i].y>.99f && Mathf.Abs(v[i].y-.984f)<.0001f &&
                    Mathf.Abs(v[i].x)>29f && Mathf.Abs(v[i].z)>29f)
                {
                    v[i].y+=.020f;
                    changed=true;
                }
            if(changed) { mesh.vertices=v; mesh.RecalculateBounds(); }
        }
        if(bounds.center.x>20 && bounds.center.z< -20)
        {
            var wet=new List<int>();var dry=new List<int>();
            for(int i=0;i<indices.Length;i+=3)
            {
                int j=indices[i];
                var c=colors[j];
                var list=n[j].y>.8f && c.r<.04f && c.g>.45f && c.b>.41f && v[j].y<.7f ? wet:dry;
                list.Add(j);list.Add(indices[i+1]);list.Add(indices[i+2]);
            }
            if(wet.Count>0)
            {
                mesh.SetTriangles(dry,0);
                var pool=new GameObject("Verdant pools");
                pool.transform.SetParent(parent,false);
                var poolMesh=new Mesh{indexFormat=IndexFormat.UInt32,vertices=v,colors=colors,triangles=wet.ToArray()};
                pool.AddComponent<MeshFilter>().sharedMesh=poolMesh;
                var r=pool.AddComponent<MeshRenderer>();
                var water=new Material(Resources.Load<Shader>("Rapids"));
                water.SetFloat("_Pool",1);
                r.sharedMaterial=water;r.shadowCastingMode=ShadowCastingMode.Off;
                poolMesh.UploadMeshData(true);
            }
        }
        // Omit undersides, tiny trim, ground and decorative foliage from camera queries.
        if(bounds.max.y>1.2f && bounds.min.y<11 && mesh.vertexCount>100)
        {
            parent.gameObject.layer=8;
            parent.gameObject.AddComponent<MeshCollider>().sharedMesh=mesh;
        }
    }

    static void Sprigs(Transform parent,Vector3[] v,Vector3[] n,Color[] colors,bool flowers)
    {
        var points=new List<Vector3>();var normals=new List<Vector3>();var tint=new List<Color>();var faces=new List<int>();
        var rng=new System.Random(18+v.Length);
        float Next()=>(float)rng.NextDouble();
        var occupied=new HashSet<Vector3Int>();
        for(int i=0;i<v.Length;i+=flowers?900:Encounter.Refined?4:6)
        {
            Vector3 p=v[i];
            if(!flowers && n[i].y<.05f)continue;
            if(!occupied.Add(Vector3Int.FloorToInt(p*(flowers?3:2.5f))))continue;
            bool violet=p.x<0&&p.z<0, fire=p.x>0&&p.z>0;
            if(flowers) p+=Vector3.up*.155f;
            else p-=n[i]*.035f;
            float phase=Next()*360;
            int count=flowers?6:Encounter.Refined?4:3;
            for(int k=0;k<count;k++)
            {
                Vector3 forward=Quaternion.Euler(0,phase+k*360f/count,0)*Vector3.forward;
                Vector3 side=Vector3.Cross(Vector3.up,forward);
                float length=flowers?.085f:.17f+.17f*Next();
                Vector3 axis=(forward+Vector3.up*(flowers?.28f:.12f+Next()*.6f)).normalized;
                Color c=colors[i]*(.8f+.4f*Next());
                if(flowers)c=fire?new Color(1,.41f,.06f):violet?new Color(1,.45f,.91f):
                    (p.x<0?new Color(.56f,.93f,1):new Color(1,.24f,.44f));
                int start=points.Count;
                for(int row=0;row<5;row++)
                {
                    float t=row*.25f,curve=Mathf.Sin(t*Mathf.PI);
                    for(int j=-1;j<=1;j++)
                    {
                        points.Add(p+length*(axis*t+curve*(side*j*.32f+Vector3.up*(j==0?.21f:.13f))));
                        normals.Add((Vector3.up+side*j*.47f+axis*(t-.5f)).normalized);
                        var col=c*(.7f+.39f*t+(j==0?.12f:0));
                        col.a=t*.42f;tint.Add(col);
                        int b=start+row*3+j+1;
                        if(row==0||j==-1)continue;
                        faces.Add(b-4);faces.Add(b-1);faces.Add(b);
                        faces.Add(b-4);faces.Add(b);faces.Add(b-3);
                    }
                }
            }
        }
        if(points.Count==0)return;
        var group=new GameObject(flowers?"Wildflowers":"Canopy detail");
        group.transform.SetParent(parent,false);
        var mesh=new Mesh{indexFormat=IndexFormat.UInt32};
        mesh.SetVertices(points);mesh.SetNormals(normals);mesh.SetColors(tint);mesh.SetTriangles(faces,0);
        group.AddComponent<MeshFilter>().sharedMesh=mesh;
        var r=group.AddComponent<MeshRenderer>();
        var mat=new Material(Resources.Load<Shader>("Terraces"));
        mat.SetFloat("_Style",4);mat.SetFloat("_Cull",0);r.sharedMaterial=mat;
        r.shadowCastingMode=ShadowCastingMode.Off;
        mesh.UploadMeshData(true);
        var lod=group.AddComponent<LODGroup>();
        lod.SetLODs(new[]{new LOD(Encounter.Refined?.135f:.24f,new Renderer[]{r})});
        lod.RecalculateBounds();
    }
}
