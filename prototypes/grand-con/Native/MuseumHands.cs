using System;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Only the local museum guest determines the sleeves, hands and held exhibit.
struct MuseumHands {
    double phase;
    public bool visible,carrying;
    public int look;
    public double swing;
    public double Bob=>swing*.06;
    public double Height=>-.65-Math.Abs(swing)*.04+(carrying?.08:0);
    public double Reach=>carrying?.8:.7;
    public double Spread=>carrying?.24:.36;
    public double Angle(int side)=>.05-swing*.07*side+(carrying?.2:0);
    public void Sample(MuseumFloor floor,double elapsed,bool calm){
        if(floor.guests!=null&&floor.feed==null&&floor.grip==null){
            foreach(var guest in floor.guests){
                if(!guest.own||guest.ghost||guest.down||guest.look<0||guest.look>=12)continue;
                if(guest.look!=look)phase=0;
                visible=true;look=guest.look;carrying=guest.bag;
                bool walking=guest.moving&&!calm;
                if(walking)phase+=elapsed*9;
                swing=walking?Math.Sin(phase):0;
                return;
            }
        }
        this=default;
    }
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyStage {
    static readonly int[] sleeves={0xded1ac,0x9d3c51,0x344f9e,0xe8d9b4,0xbd8a34,0x3f7460,
        0xac4365,0x3c5977,0x26323a,0xac533a,0x347a78,0x69636b};
    MuseumHands handsPose;
    Transform handRoot,heldExhibit;
    readonly Transform[] forearms=new Transform[2];
    readonly Renderer[] cuffs=new Renderer[2],palms=new Renderer[2];
    int sleeveLook=-1;
    void BuildHands(){
        handRoot=new GameObject("First person hands").transform;
        handRoot.SetParent(eye.transform,false);
        // Preserve the web camera's 74 degree projection inside the narrow Unity
        // viewport. Keep the whole rig between the near plane and the nearest wall.
        float scale=.35f*Mathf.Tan(eye.fieldOfView*.5f*Mathf.Deg2Rad)/Mathf.Tan(37*Mathf.Deg2Rad);
        handRoot.localScale=new Vector3(scale,scale,.35f);
        for(int j=0;j<2;j++){
            var arm=forearms[j]=new GameObject("Forearm").transform;
            arm.SetParent(handRoot,false);
            var sleeve=Part(PrimitiveType.Capsule,new Vector3(0,0,.05f),new Vector3(.13f,.225f,.13f),Color.white);
            sleeve.SetParent(arm,false);
            sleeve.localRotation=Quaternion.Euler(90,0,0);
            var palm=Part(PrimitiveType.Sphere,new Vector3(0,0,.30f),new Vector3(.15f,.12f,.18f),Color.white);
            palm.SetParent(arm,false);
            cuffs[j]=sleeve.GetComponent<Renderer>();palms[j]=palm.GetComponent<Renderer>();
        }
        heldExhibit=Part(PrimitiveType.Cube,new Vector3(0,-.42f,1),new Vector3(.55f,.35f,.4f),Dye(0xa18450));
        heldExhibit.SetParent(handRoot,false);
    }
    void DrawHands(MuseumFloor floor,bool calm){
        handsPose.Sample(floor,Time.unscaledDeltaTime,calm);
        if(!handsPose.visible){
            if(handRoot)handRoot.gameObject.SetActive(false);
            return;
        }
        if(!handRoot)BuildHands();
        handRoot.gameObject.SetActive(true);
        heldExhibit.gameObject.SetActive(handsPose.carrying);
        bool change=sleeveLook!=handsPose.look;
        sleeveLook=handsPose.look;
        for(int j=0;j<2;j++){
            int side=2*j-1;
            var arm=forearms[j];
            arm.localPosition=new Vector3(side*(float)handsPose.Spread,(float)handsPose.Height,(float)handsPose.Reach);
            arm.localRotation=Quaternion.AngleAxis(-(float)handsPose.Angle(side)*Mathf.Rad2Deg,Vector3.right)*
                Quaternion.AngleAxis(side*.12f*Mathf.Rad2Deg,Vector3.up)*Quaternion.AngleAxis(side*.06f*Mathf.Rad2Deg,Vector3.forward);
            if(change){
                var tint=new MaterialPropertyBlock();
                tint.SetColor("_Color",Dye(sleeves[sleeveLook]));cuffs[j].SetPropertyBlock(tint);
                tint.SetColor("_Color",Dye(faces[sleeveLook]));palms[j].SetPropertyBlock(tint);
            }
        }
    }
}
#endif
