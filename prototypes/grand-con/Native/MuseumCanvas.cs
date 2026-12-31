#if UNITY_5_3_OR_NEWER
using UnityEngine;

// One material per room, shared by both framed prints.
public sealed partial class MuseumCanvas : MonoBehaviour {
    readonly Material[] prints=new Material[6];
    public void Frame(Transform panel,int room){
        if(!prints[room]){
            int index=MuseumFloor.Exhibit(MuseumWorld.Rooms[room].name);
            var atlas=Resources.Load<Texture2D>("Museum/exhibits");
            var shader=Resources.Load<Shader>("Museum/Canvas");
            if(!shader||!shader.isSupported||!atlas)return;
            prints[room]=new Material(shader){
                mainTexture=atlas,mainTextureScale=new Vector2(48/256f,43/256f),
                mainTextureOffset=new Vector2((index%4*64+8)/256f,1-(index/4*64+53)/256f)
            };
        }
        panel.GetComponent<Renderer>().sharedMaterial=prints[room];
    }
    public bool Ready(){
        foreach(var print in prints)if(!print||!print.mainTexture)return false;
        return true;
    }
    readonly System.Collections.Generic.Dictionary<Color,Material> clay=new();
    public Material VisitorFinish(Shader shader,Color tint){
        if(!clay.TryGetValue(tint,out var material)){
            material=new Material(shader){color=tint};
            clay.Add(tint,material);
        }
        return material;
    }
    Mesh impactMesh;
    Material impactTint;
    Transform impact;
    float sampledOpacity;
    float sampled;
    public bool ImpactVisible=>impact&&impact.gameObject.activeInHierarchy;
    internal void ShowImpact(MuseumFloor floor,bool calm,bool live){
        if(sampledOpacity!=floor.impact.opacity){sampledOpacity=floor.impact.opacity;sampled=Time.unscaledTime;}
        var ring=floor.ImpactRing(live?Time.unscaledTime-sampled:0,calm);
        if(ring.alpha<=0){
            if(impact)impact.gameObject.SetActive(false);
            return;
        }
        if(!impact){
            var shader=Resources.Load<Shader>("Museum/Impact");
            if(!shader||!shader.isSupported)return;
            const int segments=28;
            var vertices=new Vector3[segments*2];
            var indices=new int[segments*6];
            for(int i=0;i<segments;i++){
                float angle=2*Mathf.PI*i/segments;
                var ray=new Vector3(Mathf.Cos(angle),0,Mathf.Sin(angle));
                int a=2*i,b=(a+2)%vertices.Length,k=6*i;
                vertices[a]=ray*.9f;vertices[a+1]=ray*1.15f;
                indices[k]=a;indices[k+1]=b;indices[k+2]=a+1;
                indices[k+3]=a+1;indices[k+4]=b;indices[k+5]=b+1;
            }
            impactMesh=new Mesh{name="Witness ring",vertices=vertices,triangles=indices};
            impactTint=new Material(shader);
            var mark=new GameObject("Witnessed knockout");
            impact=mark.transform;impact.SetParent(transform,false);
            mark.AddComponent<MeshFilter>().sharedMesh=impactMesh;
            mark.AddComponent<MeshRenderer>().sharedMaterial=impactTint;
        }
        var at=floor.impact.at;
        impact.localPosition=new Vector3((float)at.x*.1f,.08f,-(float)at.y*.1f);
        impact.localScale=Vector3.one*ring.scale;
        impactTint.color=new Color(243/255f,142/255f,172/255f,ring.alpha);
        impact.gameObject.SetActive(true);
    }
    void OnDestroy(){
        DisposeTrails();
        if(arrow)Destroy(arrow);
        DisposeMarkers();
        if(impactMesh)Destroy(impactMesh);
        if(impactTint)Destroy(impactTint);
        foreach(var print in prints)if(print)Destroy(print);
        foreach(var finish in clay.Values)if(finish)Destroy(finish);
    }
}
#endif
