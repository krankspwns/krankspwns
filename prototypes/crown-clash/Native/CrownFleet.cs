#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyStage {
    sealed class Saucer {
        public Transform hull,rim,nozzle;
        public Renderer dome;
        public readonly Renderer[] lights=new Renderer[10];
    }
    Transform fleet,beamBurst;
    readonly Saucer[] ships=new Saucer[3];
    readonly Transform[] scanLines=new Transform[7],lances=new Transform[3];
    readonly Color[] plasma={Color.white,new Color(.36f,1,.72f),new Color(1,.65f,.14f),new Color(.76f,.43f,1)};
    void MakeFleet(){
        fleet=new GameObject("Orbital strike").transform;
        fleet.SetParent(set,false);
        Transform Piece(Transform parent,Vector3 p,Vector3 size,Color c){
            var t=Part(PrimitiveType.Sphere,p,size,c);
            t.SetParent(parent,false);
            return t;
        }
        foreach(var color in plasma)if(!finishes.ContainsKey(color)){
            var mat=new Material(shader){color=color};
            mat.SetFloat("_Polish",.84f);
            finishes.Add(color,mat);
        }
        for(int i=0;i<ships.Length;i++){
            var s=ships[i]=new Saucer();
            s.hull=new GameObject(i==0?"Flagship":"Escort").transform;
            s.hull.SetParent(fleet,false);
            s.rim=new GameObject("Running lights").transform;
            s.rim.SetParent(s.hull,false);
            Piece(s.hull,Vector3.zero,new Vector3(1.53f,.31f,1.12f),dark);
            Piece(s.hull,Vector3.up*.036f,new Vector3(1.59f,.09f,1.17f),brass);
            s.dome=Piece(s.hull,Vector3.up*.13f,new Vector3(.71f,.33f,.65f),glass).GetComponent<Renderer>();
            s.nozzle=Piece(s.hull,Vector3.down*.14f,new Vector3(.37f,.11f,.4f),Color.white);
            for(int j=0;j<s.lights.Length;j++){
                float a=j*Mathf.PI*.2f;
                s.lights[j]=Piece(s.rim,new Vector3(.75f*Mathf.Cos(a),0,.75f*Mathf.Sin(a)),
                    new Vector3(.091f,.054f,.091f),Color.white).GetComponent<Renderer>();
            }
        }
        for(int i=0;i<scanLines.Length;i++)scanLines[i]=Piece(fleet,Vector3.zero,Vector3.one,Color.white);
        for(int i=0;i<lances.Length;i++)lances[i]=Piece(fleet,Vector3.zero,Vector3.one,Color.white);
        beamBurst=Burst();beamBurst.SetParent(fleet,false);
    }
    internal void ClearSaucer(){
        if(fleet&&fleet.gameObject.activeSelf)fleet.gameObject.SetActive(false);
    }
    static void LinkBeam(Transform ray,Vector3 start,Vector3 end,float width){
        var delta=end-start;
        ray.position=(start+end)*.5f;
        ray.localRotation=Quaternion.FromToRotation(Vector3.up,delta);
        ray.localScale=new Vector3(width,delta.magnitude,width);
    }
    internal void DrawSaucer(CrownSaucer u,Vector3 victim,float scale){
        if(!fleet)MakeFleet();
        fleet.gameObject.SetActive(true);
        var target=victim+new Vector3(0,.77f*scale,-1.87f);
        var center=new Vector3(u.HullX(target.x),1.64f+.043f*Mathf.Sin(u.age*12)+
            1.5f*(1-u.arrival)+2*u.departure*u.departure*u.departure,-1.82f);
        for(int i=0;i<ships.Length;i++){
            var s=ships[i];
            s.hull.gameObject.SetActive(i<u.Ships);
            if(i>=u.Ships)continue;
            int side=i==0?0:i==1?-1:1;
            var tint=finishes[plasma[i==0?u.tier:2]];
            s.hull.position=center+new Vector3(side*1.34f,i==0?0:-.12f+side*.072f*Mathf.Sin(u.age*8),0);
            s.hull.localScale=Vector3.one*(i==0?u.Size:.52f)*(.56f+.44f*u.arrival);
            s.hull.localRotation=Quaternion.Euler(0,0,6*side+18*(1-u.arrival));
            s.rim.localRotation=Quaternion.Euler(0,u.age*135,0);
            s.dome.sharedMaterial=tint;
            s.nozzle.localScale=new Vector3(.37f,.11f,.4f)*(1+u.power*.6f);
            for(int j=0;j<s.lights.Length;j++)s.lights[j].sharedMaterial=j%2==0?tint:finishes[Color.white];
        }
        var emitter=ships[0].nozzle.position;
        var aim=target;aim.x=u.Aim(target.x);
        for(int i=0;i<scanLines.Length;i++){
            var line=scanLines[i];
            line.gameObject.SetActive(u.Beam>.01f);
            if(u.Beam<=.01f)continue;
            float offset=(i-3)/3f;
            line.GetComponent<Renderer>().sharedMaterial=finishes[plasma[u.tier]];
            LinkBeam(line,emitter+Vector3.right*offset*.12f,aim+Vector3.right*offset*(.12f+u.focus*.33f),
                (.018f+.07f*u.power)*u.Beam);
        }
        for(int i=0;i<lances.Length;i++){
            var lance=lances[i];
            lance.gameObject.SetActive(i<u.Rays);
            if(i>=u.Rays)continue;
            var source=i==0?emitter:u.tier==3?ships[i].nozzle.position:
                emitter+Vector3.right*(i==1?-.76f:.76f);
            LinkBeam(lance,source,target,(i==0?.21f:.09f)*(1-u.sinceHit/.30f));
        }
        float t=Mathf.Clamp01(u.sinceHit/.6f);
        beamBurst.gameObject.SetActive(t>0&&t<1);
        beamBurst.position=target+Vector3.back*.12f;
        beamBurst.localScale=Vector3.one*(1+u.tier*.42f)*Mathf.Sin(Mathf.PI*t);
    }
}
#endif
