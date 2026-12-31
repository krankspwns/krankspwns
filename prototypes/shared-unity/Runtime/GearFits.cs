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
        public float size,y;
        public Pose mount,piece;
    }
    public Fit[] rows;
    public Fit Find(string avatar,string item)=>Array.Find(rows,r=>r.avatar==avatar&&r.item==item);
}
#pragma warning restore CS0649

#if UNITY_5_3_OR_NEWER
partial class PartyTable {
    GearFits fits;
    Transform gearMount,hiddenHat;
    bool tryingOn=>gearMount!=null;
    void TryGear(){
        if(fits==null){
            var file=Resources.Load<TextAsset>("GearFits");
            try{fits=JsonUtility.FromJson<GearFits>(file.text);}
            finally{Resources.UnloadAsset(file);}
        }
        var actor=seats[0];
        var fit=fits.Find(state.actors[0],GearCatalog.Items[gearIndex].id);
        var socket=actor.Joint(fit.socket);
        if(!socket)throw new InvalidOperationException("Missing accessory socket");
        actor.RestPose();
        actor.root.gameObject.SetActive(true);
        actor.root.position=new Vector3(TableDisplay.FittingX,fit.y,-3);
        actor.root.localScale=Vector3.one*fit.size;
        var hat=actor.Joint("Headpiece");
        if(fit.hide&&hat&&hat.gameObject.activeSelf){
            hiddenHat=hat;
            hat.gameObject.SetActive(false);
        }
        // Two transforms preserve nonuniform socket scale under rotation.
        gearMount=new GameObject("Accessory mount").transform;
        gearMount.SetParent(socket,false);
        fit.mount.Apply(gearMount);
        gear.root.SetParent(gearMount,false);
        fit.piece.Apply(gear.root);
        RotateGear(0);
    }
    void RemoveTryOn(){
        if(!tryingOn)return;
        if(hiddenHat)hiddenHat.gameObject.SetActive(true);
        hiddenHat=null;
        gear.root.SetParent(null,false);
        Destroy(gearMount.gameObject);gearMount=null;
        var actor=seats[0];
        actor.Preview(previewClip,reduce?0:previewAge);
        actor.root.rotation=Quaternion.Euler(0,turnAngle,0);
    }
}
#endif
