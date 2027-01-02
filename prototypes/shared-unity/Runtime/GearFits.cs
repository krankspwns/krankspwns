using System;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Populated by Unity JsonUtility and by System.Text.Json in the offline checks.
#pragma warning disable CS0649
[Serializable]
sealed class GearFits {
    [Serializable]
    public sealed class Pose {
        public float[] pos,rot,scale;
#if UNITY_5_3_OR_NEWER
        public void Apply(Transform node){
            node.localPosition=new Vector3(pos[0],pos[1],pos[2]);
            node.localRotation=new Quaternion(rot[0],rot[1],rot[2],rot[3]).normalized;
            node.localScale=new Vector3(scale[0],scale[1],scale[2]);
        }
#endif
    }
    [Serializable]
    public sealed class Fit {
        public string avatar,item,socket;
        public bool hide;
        public float size,y,jumpSize,jumpY;
        public (float scale,float height) Frame(int clip)=>clip==RosterMotion.Jump?(jumpSize,jumpY):(size,y);
        public Pose mount,piece;
    }
    public Fit[] rows;
    public Fit Find(string avatar,string item)=>Array.Find(rows,r=>r.avatar==avatar&&r.item==item);
}
#pragma warning restore CS0649

// Keep the fitting room playback position independent of try-on.
struct GearMotion {
    public int clip;
    public float age;
    public void Select(int next){clip=next;age=0;}
    public void Tick(RosterMotion motion,float elapsed,bool hidden,bool calm){
        if(!hidden&&!calm)motion.Advance(ref clip,ref age,elapsed);
    }
}

#if UNITY_5_3_OR_NEWER
public partial class AvatarRig {
    internal void Wear(GearFits.Fit fit,ref GearMotion playback,float elapsed,bool hidden,bool calm){
        playback.Tick(motion,elapsed,hidden,calm);
        Preview(playback.clip,calm?0:playback.age);
        var frame=fit.Frame(playback.clip);
        root.position=new Vector3(TableDisplay.FittingX,frame.height,-3);
        root.localScale=Vector3.one*frame.scale;
    }
}
partial class PartyTable {
    GearMotion wornMotion;
    GearFits.Fit wornFit;
    GearFits fits;
    Transform gearMount,hiddenHat;
    bool tryingOn=>gearMount!=null;
    AvatarRig practicePiece;
    void DisposePracticePiece(){
        if(practicePiece==null)return;
        practicePiece.Dispose();practicePiece=null;
    }
    GearFits.Fit FitFor(string avatar,int slot){
        if(fits==null){
            var file=Resources.Load<TextAsset>("GearFits");
            try{fits=JsonUtility.FromJson<GearFits>(file.text);}
            finally{Resources.UnloadAsset(file);}
        }
        return fits.Find(avatar,GearCatalog.Items[slot].id);
    }
    static Transform MountPiece(AvatarRig actor,AvatarRig piece,GearFits.Fit fit,out Transform hidden){
        var socket=actor.Joint(fit.socket);
        if(!socket)throw new InvalidOperationException("Missing accessory socket");
        hidden=null;
        var hat=actor.Joint("Headpiece");
        if(fit.hide&&hat&&hat.gameObject.activeSelf){
            hidden=hat;hat.gameObject.SetActive(false);
        }
        // Two transforms preserve nonuniform socket scale under rotation.
        var mount=new GameObject("Accessory mount").transform;
        mount.SetParent(socket,false);
        fit.mount.Apply(mount);
        piece.root.SetParent(mount,false);
        fit.piece.Apply(piece.root);
        return mount;
    }
    void DressPracticeSeat(int seat,int slot){
        if(slot<0)return;
        var fit=FitFor(state.actors[seat],slot);
        practicePiece=AvatarRig.Accessory(slot);
        MountPiece(seats[seat],practicePiece,fit,out _);
    }
    void TryGear(){
        var actor=seats[0];
        wornFit=FitFor(state.actors[0],gearIndex);
        actor.RestPose();
        actor.root.gameObject.SetActive(true);
        gearMount=MountPiece(actor,gear,wornFit,out hiddenHat);
        RotateGear(0);
    }
    void RemoveTryOn(){
        if(!tryingOn)return;
        if(hiddenHat)hiddenHat.gameObject.SetActive(true);
        hiddenHat=null;
        gear.root.SetParent(null,false);
        Destroy(gearMount.gameObject);gearMount=null;
        var actor=seats[0];
        wornFit=null;
        // Even if the two clips match, restore the original framing.
        actor.RestPose();
        actor.Preview(previewClip,reduce?0:previewAge);
        actor.root.rotation=Quaternion.Euler(0,turnAngle,0);
    }
}
#endif
