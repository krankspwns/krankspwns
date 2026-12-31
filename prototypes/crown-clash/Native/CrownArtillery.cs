#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyStage {
    sealed class Gun {
        public Transform cart,barrel,wheel,match,flash,shot,tail;
        public Renderer casing,ball;
    }
    Transform artillery,blast;
    readonly Gun[] guns=new Gun[2];
    readonly Color[] shellTints={Color.white,new Color(.32f,.38f,.48f),new Color(1,.42f,.07f),new Color(.54f,.28f,.97f)};
    Gun BuildGun(){
        Transform Group(string name,Transform parent){
            var node=new GameObject(name).transform;
            node.SetParent(parent,false);
            return node;
        }
        Transform Piece(Transform parent,PrimitiveType kind,float x,float y,float z,float w,float h,float depth,Color tint){
            var t=Part(kind,new Vector3(x,y,z),new Vector3(w,h,depth),tint);
            t.SetParent(parent,false);
            if(kind==PrimitiveType.Cylinder)t.localRotation=Quaternion.Euler(0,0,90);
            return t;
        }
        var g=new Gun();
        g.cart=Group("Carriage",artillery);
        g.barrel=Group("Barrel",g.cart);
        g.wheel=Group("Wheel",g.cart);
        g.wheel.localPosition=new Vector3(0,-.17f,-.26f);
        Piece(g.cart,PrimitiveType.Cube,0,-.16f,0,.74f,.19f,.38f,wood);
        for(int i=0;i<4;i++)
            Piece(g.wheel,PrimitiveType.Cube,0,0,0,.53f,.047f,.055f,brass).localRotation=Quaternion.Euler(0,0,i*45);
        Piece(g.wheel,PrimitiveType.Cylinder,0,0,.06f,.57f,.06f,.57f,dark).localRotation=Quaternion.Euler(90,0,0);
        Piece(g.wheel,PrimitiveType.Sphere,0,0,-.04f,.16f,.16f,.09f,brass);
        g.casing=Piece(g.barrel,PrimitiveType.Cylinder,.28f,0,0,.30f,.52f,.30f,shellTints[1]).GetComponent<Renderer>();
        Piece(g.barrel,PrimitiveType.Sphere,-.21f,0,0,.36f,.36f,.36f,dark);
        for(int i=0;i<3;i++)Piece(g.barrel,PrimitiveType.Cylinder,-.14f+i*.45f,0,0,.37f,.04f,.37f,brass);
        Piece(g.barrel,PrimitiveType.Cylinder,.81f,0,0,.26f,.015f,.26f,InkMetal);
        g.match=Piece(g.cart,PrimitiveType.Sphere,0,.25f,-.18f,1,1,1,Color.white);
        g.flash=Burst();g.flash.SetParent(artillery,false);
        g.shot=Piece(artillery,PrimitiveType.Sphere,0,0,0,1,1,1,shellTints[1]);
        g.ball=g.shot.GetComponent<Renderer>();
        g.tail=Piece(artillery,PrimitiveType.Sphere,0,0,0,1,1,1,brass);
        return g;
    }
    static readonly Color InkMetal=new Color(.025f,.03f,.06f);
    internal void ClearCannons(){
        if(artillery&&artillery.gameObject.activeSelf)artillery.gameObject.SetActive(false);
    }
    internal void DrawCannons(CrownCannon shot,Vector3 seat,float scale){
        if(!artillery){
            artillery=new GameObject("Crown artillery").transform;
            artillery.SetParent(set,false);
            blast=Burst();blast.SetParent(artillery,false);
            for(int i=0;i<guns.Length;i++)guns[i]=BuildGun();
        }
        artillery.gameObject.SetActive(true);
        var target=seat+new Vector3(0,.77f*scale,-1.75f);
        var color=shellTints[shot.tier];
        if(!finishes.TryGetValue(color,out var finish)){
            finish=new Material(shader){color=color};
            finish.SetFloat("_Polish",.85f);
            finishes.Add(color,finish);
        }
        for(int i=0;i<guns.Length;i++){
            var g=guns[i];
            bool active=i<shot.Guns;
            g.cart.gameObject.SetActive(active);
            g.flash.gameObject.SetActive(active&&shot.Flying&&shot.shotAge<.22f);
            g.shot.gameObject.SetActive(active&&shot.Flying);
            g.tail.gameObject.SetActive(active&&shot.Flying);
            if(!active)continue;
            var aim=new CrownCannon.Aim(shot.tier,i,target.x,target.y);
            var dir=new Vector3(aim.dx,aim.dy,0);
            g.cart.position=new Vector3(aim.x+aim.side*shot.offset,aim.y,-1.4f);
            g.cart.localScale=Vector3.one*aim.size;
            g.barrel.localRotation=Quaternion.Euler(0,0,Mathf.Atan2(aim.dy,aim.dx)*Mathf.Rad2Deg);
            g.barrel.localPosition=-dir*shot.recoil;
            g.wheel.localRotation=Quaternion.Euler(0,0,-aim.side*shot.spin*Mathf.Rad2Deg);
            g.casing.sharedMaterial=g.ball.sharedMaterial=finish;
            g.match.gameObject.SetActive(shot.fuse>0);
            g.match.localScale=Vector3.one*(.08f+.11f*shot.fuse);
            if(!shot.Flying)continue;
            g.flash.position=new Vector3(aim.muzzleX,aim.muzzleY,-1.6f);
            g.flash.localScale=Vector3.one*Mathf.Sin(Mathf.PI*Mathf.Clamp01(shot.shotAge/.22f))*.67f;
            var pos=aim.At(shot.progress);
            g.shot.position=new Vector3(pos.x,pos.y,target.z);
            g.shot.localScale=Vector3.one*shot.Radius*2;
            var last=aim.At(Mathf.Max(0,shot.progress-.095f));
            var trail=new Vector3(pos.x-last.x,pos.y-last.y,0);
            g.tail.position=g.shot.position-trail*.5f+Vector3.forward*.08f;
            g.tail.localRotation=Quaternion.Euler(0,0,Mathf.Atan2(trail.y,trail.x)*Mathf.Rad2Deg);
            g.tail.localScale=new Vector3(trail.magnitude,shot.Radius,shot.Radius);
        }
        float pulse=Mathf.Clamp01(shot.sinceHit/.49f);
        blast.gameObject.SetActive(pulse>0&&pulse<1);
        blast.position=target+Vector3.back*.15f;
        blast.localScale=Vector3.one*(shot.age<CrownCannon.Impact(shot.tier)?1:1.4f+.3f*shot.tier)*Mathf.Sin(pulse*Mathf.PI);
        blast.localRotation=Quaternion.Euler(0,0,48*pulse);
    }
}
#endif
