using System;
using static MuseumWorld;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Smooth only positions already observed. Interaction, CCTV and the plan
// continue to use the simulation snapshot, including its visibility checks.
struct MuseumGlide {
    Point shown;
    bool active,ghost;
    public MuseumFloor.Guest Frame(MuseumFloor floor,MuseumFloor.Guest g,double dt,bool calm,MuseumWorld map){
        double gap=shown.Distance(g.pos);
        bool interpolate=active&&!calm&&!g.down&&ghost==g.ghost&&dt>0&&gap>.01&&gap<=Speed*.45;
        active=!g.down;
        ghost=g.ghost;
        var start=shown;
        shown=g.pos;
        if(!interpolate)return g;
        double step=Math.Min(gap,Math.Max(Speed*1.25,gap*4)*dt);
        var point=start.Towards(g.pos,step/gap);
        double distance=floor.center.Distance(point);
        if(distance<8||distance>floor.vision||!map.Line(start,g.pos)||!map.Line(floor.center,point))return g;
        shown=point;
        return new MuseumFloor.Guest(point,g.name,g.look,g.bag,g.own,g.ghost,g.down,step>8*dt);
    }
}

// Orientation uses the reflected map axis. Never predict a position beyond the visible sample.
struct MuseumStride {
    Point last;
    double phase;
    public bool visible,carrying;
    public double yaw,swing,bob;
    public void Sample(MuseumFloor.Guest g,double dt,bool calm){
        if(g.down)yaw=-.4;
        else if(visible&&last.Distance(g.pos)>4*dt){
            double delta=Math.Atan2(last.x-g.pos.x,g.pos.y-last.y)-yaw;
            yaw+=Math.Atan2(Math.Sin(delta),Math.Cos(delta))*(calm?1:Math.Min(1,12*dt));
        }
        bool walk=g.moving&&!calm&&!g.down;
        if(walk)phase+=11*dt;
        swing=walk?.7*Math.Sin(phase):0;
        bob=walk?.1*Math.Abs(Math.Sin(phase)):0;
        carrying=g.bag&&!g.down;
        visible=true;
        last=g.pos;
    }
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyStage {
    // Legacy clay jacket colours after the linear HSL pastel transform, encoded as sRGB.
    static readonly int[] jackets={0xe8dfc9,0xe998a5,0x97a6e9,0xede2c9,0xebc8a1,0x95e4c5,
        0xea9db1,0x91b9e6,0x9bc0d9,0xeaa89c,0x8ee8e5,0xc8b8cd};
    static readonly int[] faces={0xd4a07b,0xc98e65,0xd9aa86,0xd8b18e,0xc79372,0xcc9874,
        0xd9a582,0xc69878,0xd4a687,0xc98f6a,0xdbaa85,0xbd855e};
    static Color Dye(int rgb)=>new Color32((byte)(rgb>>16),(byte)(rgb>>8),(byte)rgb,255);
    sealed class VisitorRig {
        public Transform root,bag,body;
        public readonly Transform[] hips=new Transform[2],arms=new Transform[2];
        public MuseumStride stride;
        public MuseumGlide glide;
        public bool seen,named;
        public float coverage=1;
        public Renderer[] parts;
        public void Fade(float opacity,MaterialPropertyBlock block){
            if(coverage==opacity)return;
            coverage=opacity;
            block.SetFloat("_Coverage",opacity);
            foreach(var piece in parts)piece.SetPropertyBlock(opacity==1?null:block);
        }
        public void Hide(){
            if(!stride.visible)return;
            root.gameObject.SetActive(false);
            stride=default;glide=default;
        }
    }
    // A reported body and a moving ghost can share the same appearance.
    readonly VisitorRig[] rigs=new VisitorRig[24];
    MaterialPropertyBlock coverageBlock;
    Shader visitorShader;
    VisitorRig BuildVisitor(int i,bool down){
        Transform Pivot(Transform parent,float x,float y,float z){
            var t=new GameObject("Guest joint").transform;
            t.SetParent(parent,false);
            t.localPosition=new Vector3(x,y,-z);
            return t;
        }
        if(!visitorShader)visitorShader=Resources.Load<Shader>("Museum/Visitor");
        coverageBlock??=new MaterialPropertyBlock();
        var canvas=interior.GetComponent<MuseumCanvas>();
        var root=Pivot(interior,0,0,0);
        root.name="Museum guest "+i+(down?" resting":"");
        visitors.Add(root);
        var rig=new VisitorRig{root=root};
        Transform Shape(Color color,float x,float y,float z,float w,float h,float d,
            Transform parent=null,PrimitiveType kind=PrimitiveType.Sphere,float tilt=0){
            if(kind==PrimitiveType.Capsule||kind==PrimitiveType.Cylinder)h*=.5f;
            var t=Part(kind,new Vector3(x,y,-z),new Vector3(w,h,d),color);
            t.SetParent(parent?parent:root,false);
            if(visitorShader&&visitorShader.isSupported)
                t.GetComponent<Renderer>().sharedMaterial=canvas.VisitorFinish(visitorShader,color);
            t.localRotation=Quaternion.Euler(0,0,tilt);
            return t;
        }
        const PrimitiveType box=PrimitiveType.Cube,round=PrimitiveType.Capsule;
        bool longHair=i%2==0,dress=longHair&&i!=0;
        Color skin=Dye(faces[i]),coat=Dye(jackets[i]),hair=Dye(i==3||i==4||i==7||i==8?0xb9b6ac:0x1b1415);
        Color ink=Dye(0x18212a),cream=Dye(0xf2eadb),gold=Dye(0xdab778);
        rig.body=Shape(coat,0,1.85f,0,.98f,1.7f,.686f,kind:round);
        Shape(coat,0,2.32f,0,1.44f,.48f,.74f);
        if(dress){
            Shape(coat,0,1.1f,0,1.25f,1.12f,1.15f);
            Shape(gold,0,2.31f,.37f,.18f,.18f,.18f);
        }else{
            Shape(cream,0,2,.37f,.35f,.79f,.04f,kind:box);
            Shape(ink,0,2.36f,.43f,.42f,.168f,.14f);
            for(int j=0;j<2;j++)Shape(gold,.13f,1.9f-j*.25f,.38f,.07f,.07f,.07f);
        }
        Shape(skin,0,2.65f,0,.32f,.3f,.32f,kind:PrimitiveType.Cylinder);
        Shape(skin,0,3.23f,.02f,1,1.26f,.9f);
        Shape(skin,0,3.17f,.46f,.14f,.21f,.16f);
        if(i!=11){
            Shape(hair,0,3.64f,-.03f,1.06f,.63f,.94f);
            for(int k=-2;k<=2;k++)Shape(hair,-.03f+k*.16f,3.65f+.025f*Mathf.Sin(k+2),.29f,.32f,.28f,.28f,tilt:k*8);
            if(longHair)Shape(hair,0,3.25f,-.25f,1.1f,1.2f,.64f);
            if(i==6||i==10)Shape(hair,0,3.7f,-.45f,.58f,.56f,.52f);
        }
        if(i==1||i==7||i==11)Shape(hair,0,2.83f,.2f,.52f,.24f,.46f);
        rig.bag=Pivot(root,.88f,.91f,.15f);
        Shape(Dye(0x6f4931),0,0,0,.65f,.49f,.3f,rig.bag,box);
        Shape(gold,0,.41f,0,.34f,.055f,.055f,rig.bag,box);
        Shape(gold,0,.05f,.16f,.1f,.1f,.04f,rig.bag,box);
        for(int j=0;j<2;j++){
            int s=2*j-1;
            Shape(gold,s*.15f,.32f,0,.048f,.17f,.048f,rig.bag,box);
            if(!dress)Shape(coat,s*.25f,2.13f,.4f,.21f,.65f,.055f,kind:box,tilt:-19*s);
            var hip=rig.hips[j]=Pivot(root,s*.26f,1.25f,0);
            Shape(ink,0,-.5f,0,.32f,1.05f,.32f,hip,round);
            Shape(ink,0,-1.1f,.1f,.39f,.3f,.58f,hip);
            var arm=rig.arms[j]=Pivot(root,s*.68f,2.3f,0);
            Shape(coat,0,-.41f,0,.32f,.93f,.32f,arm,round);
            Shape(cream,0,-.82f,0,.3f,.12f,.3f,arm,PrimitiveType.Cylinder);
            Shape(skin,0,-.96f,0,.29f,.31f,.29f,arm);
            Shape(skin,s*.5f,3.22f,0,.2f,.32f,.18f);
            if(longHair){
                if(i!=6&&i!=10)Shape(hair,s*.48f,3.17f,-.03f,.26f,i==2?1.3f:.8f,.46f);
                Shape(gold,s*.54f,3.02f,.02f,.088f,.14f,.08f);
            }
            Shape(hair,s*.19f,3.45f,.435f,.22f,.05f,.05f,tilt:s*6);
            if(down)Shape(ink,s*.19f,3.3f,.47f,.18f,.028f,.028f);
            else{
                Shape(cream,s*.19f,3.3f,.425f,.23f,.148f,.08f);
                Shape(ink,s*.19f,3.3f,.46f,.096f,.114f,.048f);
                Shape(cream,s*.18f-.012f,3.32f,.481f,.028f,.034f,.018f);
                Shape(Dye(longHair?0x9e4145:0x7a4940),s*.06f,3.025f,.435f,.16f,.033f,.045f,tilt:s*12);
            }
            if(i==3)for(int k=0;k<12;k++){
                float a=k*Mathf.PI/6;
                Shape(gold,s*.19f+.14f*Mathf.Cos(a),3.3f+.119f*Mathf.Sin(a),.49f,.028f,.078f,.028f,kind:box,tilt:k*30);
            }
        }
        rig.parts=root.GetComponentsInChildren<Renderer>(true);
        return rig;
    }
    void ClearVisitors(){foreach(var rig in rigs)rig?.Hide();}
    readonly MuseumWorld visitorMap=new MuseumWorld();
    void DrawVisitors(MuseumFloor f,bool calm){
        visitorMap.closed=f.shutter;
        foreach(var r in rigs)if(r!=null)r.seen=false;
        foreach(var sample in f.guests){
            if(!f.ShowVisitor(sample)||sample.look<0||sample.look>=12)continue;
            int slot=sample.look+(sample.down?12:0);
            var rig=rigs[slot]??=BuildVisitor(sample.look,sample.down);
            var g=rig.glide.Frame(f,sample,Time.unscaledDeltaTime,calm,visitorMap);
            rig.seen=true;rig.named=f.Named(g);
            rig.Fade((float)f.Opacity(g),coverageBlock);
            rig.stride.Sample(g,Time.unscaledDeltaTime,calm);
            var p=rig.stride;
            rig.root.gameObject.SetActive(true);
            rig.root.localPosition=InteriorPoint(g.pos.x,g.down?5:0,g.pos.y);
            rig.root.localRotation=Quaternion.Euler(0,(float)p.yaw*Mathf.Rad2Deg,g.down?-90:0);
            rig.bag.gameObject.SetActive(p.carrying);
            rig.body.localPosition=Vector3.up*(1.85f+(float)p.bob);
            for(int j=0;j<2;j++){
                float angle=(float)p.swing*Mathf.Rad2Deg*(j==0?-1:1);
                rig.hips[j].localRotation=Quaternion.Euler(angle,0,0);
                rig.arms[j].localRotation=Quaternion.Euler(-angle*.8f,0,g.down?0:j==0?-3.44f:3.44f);
            }
        }
        foreach(var r in rigs)if(r!=null&&!r.seen)r.Hide();
    }
}
#endif
