#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyStage {
    Transform iceRoot;
    readonly Transform[] icePieces=new Transform[26];
    readonly Renderer[] iceFaces=new Renderer[26];
    readonly Color[] frostPalette={new Color(.8f,.99f,1),new Color(.24f,.78f,1),new Color(.2f,.97f,.92f),new Color(.7f,.52f,1)};
    void MakeIce(){
        iceRoot=new GameObject("Glacier").transform;
        iceRoot.SetParent(set,false);
        var mesh=iceRoot.gameObject.AddComponent<CrownCrystal>().Build();
        foreach(var tint in frostPalette)if(!finishes.ContainsKey(tint)){
            var mat=new Material(shader){color=tint};
            mat.SetFloat("_Polish",.94f);
            finishes.Add(tint,mat);
        }
        for(int i=0;i<icePieces.Length;i++){
            var shard=new GameObject("Crystal");
            shard.transform.SetParent(iceRoot,false);
            shard.AddComponent<MeshFilter>().sharedMesh=mesh;
            iceFaces[i]=shard.AddComponent<MeshRenderer>();
            icePieces[i]=shard.transform;
        }
    }
    internal void ClearIce(){
        if(iceRoot&&iceRoot.gameObject.activeSelf)iceRoot.gameObject.SetActive(false);
    }
    internal void DrawIce(CrownIce ice,Vector3 source,Vector3 victim,float scale){
        if(!iceRoot)MakeIce();
        iceRoot.gameObject.SetActive(true);
        int used=0;
        void Crystal(Vector3 p,Quaternion rot,float length,float radius){
            if(length<.005f)return;
            var part=icePieces[used];
            part.gameObject.SetActive(true);
            part.position=p;
            part.localRotation=rot;
            part.localScale=new Vector3(length,radius,radius);
            iceFaces[used].sharedMaterial=finishes[frostPalette[used%3==1?0:ice.tier]];
            used++;
        }
        var target=victim+new Vector3(0,.77f*scale,-1.65f);
        if(ice.sinceHit<0){
            var forge=new Vector3(target.x>0?-1.6f:1.6f,1.29f,target.z);
            var axis=(target-forge).normalized;
            var origin=Vector3.Lerp(source+new Vector3(0,.95f*scale,target.z),forge,ice.grow);
            float length=2.62f*ice.Length;
            var center=Vector3.Lerp(origin,target,ice.flight)-axis*(length*.42f*ice.flight+ice.pull*.31f);
            float angle=Mathf.Atan2(axis.y,axis.x)+(1-ice.grow)*2.5f;
            var rot=Quaternion.Euler(0,0,angle*Mathf.Rad2Deg);
            Crystal(center,rot*Quaternion.Euler(ice.age*114,0,0),length,length*.095f);
            for(int i=0;i<ice.Satellites&&ice.flight<1;i++){
                float phase=ice.age*5+i*Mathf.PI*2/ice.Satellites;
                float ring=(.05f+.31f*(1-ice.build))*(1-ice.flight*.8f);
                float offset=Mathf.Sin(phase)*length*(ring+.16f);
                var p=center+rot*new Vector3(-length*(.38f+.19f*Mathf.Cos(phase)),offset,.26f*Mathf.Cos(phase));
                Crystal(p,rot*Quaternion.Euler(0,0,-16*Mathf.Sin(phase)*(1-ice.flight)),length*.22f,length*.023f);
            }
            for(int i=0;i<ice.Peaks;i++){
                float side=i%2==0?-1:1,v=(i/2+.5f)/(ice.Peaks/2);
                float size=ice.Peak(i)*(.45f+.18f*scale);
                float height=size*(1.57f-.66f*v+.17f*Mathf.Sin(i*5));
                var facing=Quaternion.Euler(0,0,90-side*(.1f+v*1.25f)*Mathf.Rad2Deg);
                var foot=target+new Vector3(side*v*.24f,.22f*v-.30f,-.015f*i);
                Crystal(foot+facing*Vector3.right*(height*.37f),facing,height,size*.15f);
            }
        }else{
            int count=ice.Fragments;
            float t=ice.sinceHit;
            for(int i=0;i<count;i++){
                float a=i*2.4f,speed=1.25f+.46f*(i%5);
                var velocity=new Vector3(Mathf.Cos(a)*speed,Mathf.Sin(a)*speed+1.25f,(i%3-1)*.65f);
                var p=target+velocity*(t+.035f)+Vector3.down*(4.9f*t*t);
                float size=(.14f+.043f*(i%4))*Mathf.Clamp01((CrownIce.Scatter-t)*3);
                Crystal(p,Quaternion.Euler(t*240,0,a*Mathf.Rad2Deg+t*(i%2==0?420:-420)),size,size*.22f);
            }
        }
        for(int i=used;i<icePieces.Length;i++)icePieces[i].gameObject.SetActive(false);
    }
}
#endif
