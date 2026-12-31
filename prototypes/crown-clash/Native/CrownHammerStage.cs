#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyStage {
    Transform hammerRoot,grip,hammerBurst,hammerRunes,hammerCrown;
    readonly Transform[] cracks=new Transform[12];
    readonly Renderer[] veins=new Renderer[12];
    void MakeHammer(){
        Transform Group(string label,Transform parent){
            var node=new GameObject(label).transform;
            node.SetParent(parent,false);
            return node;
        }
        hammerRoot=Group("Royal hammer",set);
        grip=Group("Grip",hammerRoot);
        hammerRunes=Group("Runes",grip);
        hammerCrown=Group("Titan crest",grip);
        Transform Block(Transform parent,float x,float y,float z,float w,float h,float depth,Color tint,float angle=0){
            var piece=Part(PrimitiveType.Cube,new Vector3(x,y,z),new Vector3(w,h,depth),tint);
            piece.SetParent(parent,false);
            piece.localRotation=Quaternion.Euler(0,0,angle);
            return piece;
        }
        var steel=new Color(.42f,.58f,.76f);
        var silver=new Color(.8f,.9f,1);
        Block(grip,0,-.08f,0,.089f,1.08f,.09f,wood);
        for(int j=0;j<6;j++)Block(grip,0,-.5f+j*.12f,0,.108f,.036f,.108f,brass);
        Block(grip,0,-.62f,0,.16f,.16f,.16f,brass,45);
        Block(grip,0,.45f,0,.72f,.36f,.32f,steel);
        Block(grip,0,.45f,-.18f,.24f,.24f,.07f,brass,45);
        Block(grip,0,.45f,-.225f,.14f,.14f,.04f,aura[1],45);
        foreach(int side in new[]{-1,1}){
            Block(grip,.39f*side,.45f,0,.12f,.45f,.4f,silver);
            Block(hammerRunes,.30f*side,.45f,0,.065f,.42f,.36f,brass);
            for(int j=0;j<2;j++)Block(hammerRunes,.217f*side,.395f+j*.11f,-.18f,.035f,.13f,.03f,aura[2],side*(j==0?36:-36));
            Block(hammerCrown,.14f*side,.68f,0,.09f,.245f,.12f,brass,-side*28);
        }
        Block(hammerCrown,0,.73f,0,.14f,.14f,.14f,aura[3],45);
        hammerBurst=Burst();
        hammerBurst.SetParent(hammerRoot,false);
        for(int j=0;j<cracks.Length;j++){
            var branch=cracks[j]=Group("Fracture",hammerRoot);
            branch.localRotation=Quaternion.Euler(0,0,j*137.51f);
            Block(branch,0,.22f,0,.044f,.45f,.04f,dark);
            veins[j]=Block(branch,0,.22f,-.03f,.018f,.45f,.02f,aura[1]).GetComponent<Renderer>();
            Block(branch,.065f,.56f,0,.034f,.32f,.03f,brass,-24);
            Block(branch,.08f,.8f,0,.024f,.22f,.02f,silver,27);
        }
    }
    internal void ClearHammer(){
        if(hammerRoot&&hammerRoot.gameObject.activeSelf)hammerRoot.gameObject.SetActive(false);
    }
    internal void DrawHammer(CrownHammer h,Vector3 victim,float scale){
        if(!hammerRoot)MakeHammer();
        hammerRoot.gameObject.SetActive(true);
        hammerRunes.gameObject.SetActive(h.tier>=2);
        hammerCrown.gameObject.SetActive(h.tier==3);
        float dir=victim.x<0?-1:1;
        var target=victim+new Vector3(0,.77f*scale,-1.72f);
        var center=new Vector3(0,1.21f,target.z);
        float size=.88f+.07f*h.tier;
        // Anchor the striking face at contact, rather than the grip or center of mass.
        const float tilt=46;
        var impact=Quaternion.Euler(0,0,-dir*(180+tilt));
        var face=new Vector3(-dir*.45f,.45f,0);
        var hitGrip=target-impact*(face*(size*.93f));
        float angle=105+360*h.spin+(180+tilt-105)*h.flight-32*h.rebound;
        grip.position=Vector3.Lerp(center,hitGrip,h.flight)+new Vector3(-dir*.45f,.36f,0)*h.rebound;
        grip.localRotation=Quaternion.Euler(0,dir*h.yaw,-dir*angle);
        grip.localScale=Vector3.one*(h.scale*size);
        grip.gameObject.SetActive(h.scale>.001f);
        float pulse=Mathf.Clamp01(h.SinceHit/.42f);
        hammerBurst.gameObject.SetActive(pulse>0&&pulse<1);
        hammerBurst.position=target+Vector3.back*.32f;
        hammerBurst.localScale=Vector3.one*Mathf.Sin(Mathf.PI*pulse)*(.85f+h.tier*.29f);
        hammerBurst.localRotation=Quaternion.Euler(0,0,pulse*34);
        int count=h.tier==3?12:h.tier==2?10:7;
        float extent=Mathf.Clamp01(h.Fracture/.28f)*(1-Mathf.Clamp01((h.Fracture-.8f)/.65f));
        for(int j=0;j<cracks.Length;j++){
            var ray=cracks[j];
            ray.gameObject.SetActive(j<count&&extent>0);
            if(j>=count||extent<=0)continue;
            ray.position=target+Vector3.forward*.32f;
            ray.localScale=Vector3.one*extent*(.83f+.09f*(j%4));
            veins[j].sharedMaterial=finishes[aura[h.tier]];
        }
    }
}
#endif
