#if UNITY_5_3_OR_NEWER
using System.Collections.Generic;
using UnityEngine;

sealed partial class MuseumFloor {
    internal float? trailSampleTime;
}

public sealed partial class MuseumCanvas {
    Mesh sole,tapMesh;
    readonly List<MeshRenderer> soles=new();
    MeshRenderer tap;
    internal int VisiblePrints {get;private set;}
    internal bool TapVisible=>tap&&tap.gameObject.activeInHierarchy;

    static Mesh FloorDisc(int sides,float inner,float outer,float stretch){
        int core=inner==0?1:sides;
        var vertices=new Vector3[core+sides];
        var indices=new int[sides*(inner==0?3:6)];
        int k=0;
        for(int i=0;i<sides;i++){
            float a=2*Mathf.PI*i/sides;
            var ray=new Vector3(Mathf.Cos(a),0,stretch*Mathf.Sin(a));
            int next=(i+1)%sides;
            vertices[core+i]=ray*outer;
            indices[k++]=inner==0?0:i;
            indices[k++]=core+i;
            indices[k++]=core+next;
            if(inner==0)continue;
            vertices[i]=ray*inner;
            indices[k++]=i;indices[k++]=core+next;indices[k++]=next;
        }
        return new Mesh{name="Museum floor cue",vertices=vertices,triangles=indices};
    }
    internal void DrawTrails(MuseumFloor floor,bool calm,bool live){
        floor.trailSampleTime??=Time.unscaledTime;
        float age=live?Time.unscaledTime-floor.trailSampleTime.Value:0;
        int count=0;
        for(int i=0;i<(floor.prints?.Length??0);i++){
            float alpha=floor.TrailAlpha(i,age);
            if(alpha<=0)continue;
            if(!PrepareTint())break;
            if(!sole)sole=FloorDisc(8,0,.22f,1.8f);
            if(count==soles.Count)soles.Add(MakeMarker("Trail step"));
            var p=floor.prints[i].at;
            Place(soles[count++],sole,new Vector3((float)p.x*.1f,.04f,-(float)p.y*.1f),1,
                new Color(233/255f,200/255f,124/255f,alpha));
        }
        for(int i=count;i<VisiblePrints;i++)soles[i].gameObject.SetActive(false);
        VisiblePrints=count;
        var ring=floor.TapRing(age,calm);
        if(ring.alpha<=0||!PrepareTint()){
            if(tap)tap.gameObject.SetActive(false);
            return;
        }
        if(!tapMesh)tapMesh=FloorDisc(28,.5f,.7f,1);
        if(!tap)tap=MakeMarker("Destination pulse");
        var at=floor.ping.at;
        Place(tap,tapMesh,new Vector3((float)at.x*.1f,.05f,-(float)at.y*.1f),ring.scale,
            new Color(242/255f,223/255f,163/255f,ring.alpha));
    }
    void DisposeTrails(){
        if(sole)Destroy(sole);
        if(tapMesh)Destroy(tapMesh);
    }
}

partial class PartyStage {
    internal int VisibleMuseumPrints=>interior&&interior.gameObject.activeInHierarchy?museumCanvas.VisiblePrints:0;
    internal bool VisibleMuseumTap=>museumCanvas&&museumCanvas.TapVisible;
}
#endif
