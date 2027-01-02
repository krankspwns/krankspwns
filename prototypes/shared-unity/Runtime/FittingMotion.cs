using UnityEngine;

public partial class AvatarRig {
    RosterMotion motion;
    Transform[] pivots;
    Vector3[] rest;
    Quaternion[] axes;
    int lastClip=-1;
    static Quaternion Rotation(float[] v,int i)=>new Quaternion(v[i],v[i+1],v[i+2],v[i+3]).normalized;
    static Vector3 Position(float[] v,int i)=>new Vector3(v[i],v[i+1],v[i+2]);

    public void PreparePreview(string id){
        var asset=Resources.Load<TextAsset>("Motion/"+id);
        try{motion=new RosterMotion(asset.bytes,bones.Length);}
        finally{Resources.UnloadAsset(asset);}
        root.localScale=Vector3.one*motion.scale;
        root.position=new Vector3(TableDisplay.FittingX,motion.baseY,0);
        pivots=new Transform[bones.Length];
        rest=new Vector3[bones.Length];
        axes=new Quaternion[bones.Length];
        foreach(var clip in motion.clips)foreach(var track in clip){
            int i=track.node;
            if(pivots[i]!=null)continue;
            // The converted mesh already includes the rest orientation.
            // Scale on the source axes and cancel that rotation at the child.
            var bone=bones[i];
            var pivot=pivots[i]=new GameObject("Pose "+bone.name).transform;
            pivot.SetParent(bone.parent,false);
            pivot.localPosition=rest[i]=bone.localPosition;
            pivot.localRotation=axes[i]=Rotation(track.axis,0);
            bone.SetParent(pivot,false);
            bone.localPosition=Vector3.zero;
            bone.localRotation=Quaternion.Inverse(axes[i]);
        }
    }
    public void Preview(ref int clip,ref float age,float delta,bool reduced){
        motion.Advance(ref clip,ref age,delta);
        Preview(clip,reduced?0:age);
    }
    internal void RestPose(){
        if(lastClip>=0){
            foreach(var track in motion.clips[lastClip]){
                int i=track.node;
                pivots[i].localPosition=rest[i];
                pivots[i].localRotation=axes[i];
                pivots[i].localScale=Vector3.one;
            }
        }
        lastClip=-1;
    }
    public void Preview(int clip,float seconds){
        if(lastClip!=clip){
            bool jump=clip==RosterMotion.Jump;
            root.localScale=Vector3.one*(jump?motion.jumpScale:motion.scale);
            root.position=new Vector3(TableDisplay.FittingX,jump?motion.jumpY:motion.baseY,0);
        }
        if(lastClip!=clip)RestPose();
        lastClip=clip;
        float t=seconds%motion.duration[clip];
        foreach(var track in motion.clips[clip]){
            var (a,b,u)=track.Window(t);
            var v=track.keys;
            var pivot=pivots[track.node];
            pivot.localPosition=Vector3.Lerp(Position(v,a+1),Position(v,b+1),u);
            pivot.localRotation=Quaternion.Slerp(Rotation(v,a+4),Rotation(v,b+4),u);
            pivot.localScale=Vector3.Lerp(Position(v,a+8),Position(v,b+8),u);
        }
    }
}
