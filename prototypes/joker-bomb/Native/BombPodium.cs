#if UNITY_5_3_OR_NEWER
using UnityEngine;
using System.Collections.Generic;

// The big top behind Joker Bomb's setup and results, and the turned, fluted podium.
// Everything still is merged by colour, so the whole set costs a few dozen draws.
public sealed partial class PartyTable {
    static readonly Color Brass=new Color(1,.74f,.25f),StageRed=new Color(.72f,.07f,.16f),BombPlum=new Color(.33f,.1f,.48f),Marble=new Color(.97f,.93f,.86f);
    // How shiny a colour is rides along in its alpha, which the shader does not use.
    Material Shine(Color tint,float polish){tint.a=polish;var m=BombPaint(tint);m.SetFloat("_Polish",polish);return m;}
    Transform BombPart(Transform parent,string name,Mesh mesh,Material paint,Vector3 at=default){
        var t=BombGroup(name,parent);t.localPosition=at;
        t.gameObject.AddComponent<MeshFilter>().sharedMesh=mesh;t.gameObject.AddComponent<MeshRenderer>().sharedMaterial=paint;
        return t;
    }
    // A shape turned on a lathe: the profile runs up the outside as radius and height.
    // Edges along the profile stay sharp, and flutes carve grooves down the sides.
    Mesh Lathe(int n,int flutes,float deep,params float[] profile){
        int rows=profile.Length/2;
        var v=new List<Vector3>();var tri=new List<int>();
        for(int k=0;k<rows-1;k++){
            int first=v.Count;
            for(int i=0;i<n;i++)for(int e=0;e<2;e++){
                float a=i*Mathf.PI*2/n,r=profile[(k+e)*2]-(flutes>0?deep*(.5f+.5f*Mathf.Cos(a*flutes)):0);
                v.Add(new Vector3(Mathf.Cos(a)*r,profile[(k+e)*2+1],Mathf.Sin(a)*r));
            }
            for(int i=0;i<n;i++){
                int p=first+i*2,q=first+(i+1)%n*2;
                tri.AddRange(new[]{p,p+1,q,q,p+1,q+1});
            }
        }
        return BombMesh("Turned",v,tri);
    }
    Mesh BombMesh(string name,List<Vector3> v,List<int> tri){
        var mesh=new Mesh{name=name};mesh.SetVertices(v);mesh.SetTriangles(tri,0);mesh.RecalculateNormals();mesh.RecalculateBounds();
        bombMeshes.Add(mesh);return mesh;
    }
    // A hanging cloth from the left edge to the right at each height, in folds. Faces the camera.
    Mesh Cloth(int across,int down,System.Func<float,float,Vector3> at){
        var v=new List<Vector3>();var tri=new List<int>();
        for(int j=0;j<=down;j++)for(int i=0;i<=across;i++)v.Add(at(i/(float)across,j/(float)down));
        for(int j=0;j<down;j++)for(int i=0;i<across;i++){
            int p=j*(across+1)+i,q=p+across+1;
            tri.AddRange(new[]{p,p+1,q,q,p+1,q+1});
        }
        return BombMesh("Cloth",v,tri);
    }
    // Wall, turning beams, tied-back curtains and a scalloped valance.
    void BuildBigTop(float middle){
        var still=BombGroup("Big top",bombPodium);
        BombShape(still,new Vector3(0,0,9),new Vector3(60,40,.1f),new Color(.13f,.06f,.2f));
        bombRays=BombGroup("Beams",bombPodium);bombRays.position=TablePoint(middle,330,8);
        var v=new List<Vector3>();var tri=new List<int>();
        const int beams=12;
        for(int i=0;i<beams;i++){
            float a=i*Mathf.PI*2/beams,wide=Mathf.PI/beams;
            v.Add(Vector3.zero);v.Add(new Vector3(Mathf.Cos(a+wide),Mathf.Sin(a+wide),0)*26);v.Add(new Vector3(Mathf.Cos(a),Mathf.Sin(a),0)*26);
            tri.AddRange(new[]{i*3,i*3+1,i*3+2});
        }
        BombPart(bombRays,"Fan",BombMesh("Beams",v,tri),BombPaint(new Color(.24f,.1f,.35f)));
        var velvet=Shine(StageRed,.1f);var gold=Shine(Brass,.87f);
        foreach(int side in new[]{-1,1}){
            // Gathered by a gold tie, then falling loose.
            float Inner(float y)=>y>-.9f?Mathf.Lerp(4.95f,3.9f,Mathf.Pow(Mathf.InverseLerp(-.9f,2.2f,y),1.6f)):Mathf.Lerp(4.95f,4.6f,Mathf.InverseLerp(-.9f,-4.6f,y));
            BombPart(still,"Curtain",Cloth(90,16,(x,d)=>{
                float y=Mathf.Lerp(2.8f,-4.7f,d),near=Inner(y),across=side<0?Mathf.Lerp(-11,-near,x):Mathf.Lerp(near,11,x);
                return new Vector3(across,y,6.4f-.22f*Mathf.Abs(Mathf.Sin(across*5.2f+side*near)));
            }),velvet);
            // The tie climbs away to the side, out of sight.
            BombPart(still,"Tie",Cloth(40,1,(x,d)=>{float off=side<0?6.1f*(1-x):6.1f*x;return new Vector3(side*(4.88f+off),-.84f-d*.13f+.05f*off*off,6.1f);}),gold);
        }
        // The valance hangs in swags with a gold hem.
        float Hem(float x)=>1.66f-.3f*Mathf.Abs(Mathf.Sin(x*1.25f));
        float Fold(float x)=>5.9f-.1f*Mathf.Sin(x*11);
        BombPart(still,"Valance",Cloth(200,3,(x,d)=>{float at=Mathf.Lerp(-12,12,x);return new Vector3(at,Mathf.Lerp(2.9f,Hem(at),d),Fold(at));}),velvet);
        BombPart(still,"Hem",Cloth(200,1,(x,d)=>{float at=Mathf.Lerp(-12,12,x);return new Vector3(at,Hem(at)+.03f-d*.09f,Fold(at)-.03f);}),gold);
        BombMerge(still);
    }
    Transform bombBulbsA,bombBulbsB;
    // A round stage with a polished floor and bulbs that chase round its rim.
    void BuildStage(Transform under,float wide){
        var gold=Shine(Brass,.87f);
        BombPart(under,"Foot",Lathe(72,0,0,wide+.06f,-.36f,wide+.06f,-.28f,wide-.02f,-.25f),gold);
        BombPart(under,"Drum",Lathe(72,0,0,wide-.03f,-.26f,wide-.03f,-.06f),Shine(StageRed,.25f));
        BombPart(under,"Lip",Lathe(72,0,0,wide-.03f,-.08f,wide+.05f,-.05f,wide+.05f,0,wide-.06f,.02f),gold);
        BombPart(under,"Floor",Lathe(72,0,0,wide-.05f,.012f,0,.012f),Shine(new Color(.27f,.1f,.38f),.3f));
        BombPart(under,"Inlay",Lathe(72,0,0,wide-.3f,.02f,wide-.36f,.02f),gold);
        var bulb=Lathe(8,0,0,0,-.055f,.05f,-.025f,.05f,.025f,0,.055f);
        bombBulbsA=BombGroup("Bulbs",under);bombBulbsB=BombGroup("Bulbs",under);
        int n=Mathf.RoundToInt(wide*17);
        for(int i=0;i<n;i++){
            // Only the front of the rim can be seen.
            float a=Mathf.PI+(i+.5f)*Mathf.PI/n;
            BombPart(i%2==0?bombBulbsA:bombBulbsB,"Bulb",bulb,Shine(i%2==0?new Color(1,.97f,.8f):new Color(1,.97f,.79f),.5f),new Vector3(Mathf.Cos(a)*(wide+.01f),-.165f,Mathf.Sin(a)*(wide+.01f)));
        }
        BombMerge(bombBulbsA);BombMerge(bombBulbsB);
    }
    void TickBulbs(){
        if(!bombBulbsA)return;
        bool first=reduce||Mathf.Repeat(Time.time,.9f)<.45f;
        // The dim half shrinks into its socket.
        bombBulbsA.localScale=Vector3.one*(first?1.008f:.994f);bombBulbsB.localScale=Vector3.one*(first&&!reduce?.994f:1.008f);
    }
    // One place on the podium: a fluted drum with a moulded foot, a marble top, strings of gold beads
    // and a medal in a laurel wreath.
    void BuildDrum(Transform under,Vector3 at,float r,float high,Color metal,Color body){
        var d=BombGroup("Place",under);d.localPosition=at;
        var shine=Shine(metal,.87f);var gold=Shine(Brass,.87f);
        BombPart(d,"Foot",Lathe(48,0,0,r+.12f,0,r+.12f,.09f,r+.06f,.13f,r+.06f,.17f,r,.22f),shine);
        BombPart(d,"Body",Lathe(160,20,.045f,r+.01f,.2f,r-.03f,high*.5f,r+.01f,high-.2f),Shine(body,.35f));
        BombPart(d,"Crown",Lathe(48,0,0,r,high-.24f,r+.07f,high-.19f,r+.07f,high-.14f,r+.02f,high-.11f,r+.13f,high-.05f,r+.13f,high+.01f,r+.07f,high+.04f),shine);
        BombPart(d,"Top",Lathe(48,0,0,r+.075f,high+.035f,0,high+.035f),Shine(Marble,.3f));
        BombPart(d,"Ring",Lathe(48,0,0,r-.1f,high+.042f,r-.15f,high+.042f),shine);
        // Beads hang in loops between the flutes.
        var bead=Lathe(6,0,0,0,-.032f,.03f,0,0,.032f);
        for(int s=0;s<6;s++)for(int i=0;i<8;i++){
            float u=i/8f,a=Mathf.PI+(s+u)*Mathf.PI/6;
            BombPart(d,"Bead",bead,gold,new Vector3(Mathf.Cos(a)*(r+.035f),high-.26f-.17f*Mathf.Sin(u*Mathf.PI),Mathf.Sin(a)*(r+.035f)));
        }
        var medal=BombGroup("Medal",d);medal.localPosition=new Vector3(0,high-.68f,-r-.03f);
        var face=Quaternion.Euler(-90,0,0);
        BombPart(medal,"Rim",Lathe(40,0,0,.33f,0,.33f,.07f,.29f,.1f,.265f,.06f),shine).localRotation=face;
        BombPart(medal,"Face",Lathe(40,0,0,.275f,.06f,0,.06f),Shine(Color.Lerp(metal,Color.white,.35f),.3f)).localRotation=face;
        var leaf=Lathe(6,0,0,0,-.02f,.045f,.06f,.035f,.12f,0,.2f);
        foreach(int side in new[]{-1,1})for(int i=0;i<7;i++){
            float a=-78+i*21;var out_=new Vector3(Mathf.Cos(a*Mathf.Deg2Rad)*side,Mathf.Sin(a*Mathf.Deg2Rad),0);
            var l=BombPart(medal,"Leaf",leaf,gold,out_*.38f+Vector3.back*.05f);
            l.localRotation=Quaternion.Euler(0,0,side*(a-28));l.localScale=new Vector3(1,1,.5f);
        }
    }
}
#endif
