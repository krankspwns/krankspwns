using System;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Seconds from the phase change. History uses the settled pose.
readonly struct GalleryMotion {
    public readonly float stamp,opacity,angle,point,clue;
    readonly float age;
    static float Curve(float t,float a,float b)=>t*(3*(1-t)*((1-t)*a+t*b)+t*t);
    static float Ease(float x,bool impact=false){
        if(x<=0||x>=1)return Math.Clamp(x,0,1);
        float lo=0,hi=1;
        for(int i=0;i<15;i++){
            float t=(lo+hi)*.5f;
            if(Curve(t,impact?.2f:0,impact?.3f:.58f)<x)lo=t;else hi=t;
        }
        return Curve((lo+hi)*.5f,impact?.8f:0,1);
    }
    public static float Unseal(float age,bool calm)=>calm?1:Ease(age/.32f);
    public GalleryMotion(float seconds,bool settled,bool real){
        age=settled?4:seconds;
        angle=real?-5:4;
        opacity=Ease((age-.12f)/.35f,true);
        stamp=1.5f-.56f*opacity+.06f*Ease((age-.47f)/.15f,true);
        point=1-Ease((age-.2f)/.5f);
        clue=Ease((age-.35f)/.5f);
    }
    public (float alpha,float fall) Paper(int i){
        float t=(age-.045f*i)/2.5f;
        if(t<=0||t>=1)return (0,0);
        return (.8f*(t<.15f?Ease(t/.15f):1-Ease((t-.85f)/.15f)),Ease(t));
    }
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyTable {
    partial void SampleGalleryTime(ref float age);
    GalleryMotion GalleryPose(bool real,bool history=false){
        float age=Time.time-changed;
        SampleGalleryTime(ref age);
        return new GalleryMotion(age,reduce||history,real);
    }
    void GalleryStamp(GalleryMotion pose,bool real){
        if(pose.opacity<=0)return;
        var saved=GUI.matrix;
        var pivot=new Vector2(212,597);
        var ink=Ink;ink.a=pose.opacity;
        Color tint=real?new Color(.63f,.93f,.75f,pose.opacity):new Color(1,.68f,.72f,pose.opacity);
        try{
            GUIUtility.RotateAroundPivot(pose.angle,pivot);
            GUIUtility.ScaleAroundPivot(Vector2.one*pose.stamp,pivot);
            Box(new Rect(121,568,182,58),ink);
            foreach(float d in new[]{0f,4f}){
                float w=182-2*d,h=58-2*d;
                Box(new Rect(121+d,568+d,w,2),tint);
                Box(new Rect(121+d,624-d,w,2),tint);
                Box(new Rect(121+d,568+d,2,h),tint);
                Box(new Rect(301-d,568+d,2,h),tint);
            }
            var mark=real?new Vector2(152,604):new Vector2(157,597);
            foreach(int side in new[]{-1,1}){
                var before=GUI.matrix;
                GUIUtility.RotateAroundPivot(side*45,mark);
                Box(real?(side<0?new Rect(150,602,26,4):new Rect(139,602,15,4)):new Rect(144,595,26,4),tint);
                GUI.matrix=before;
            }
            Label(new Rect(179,568,112,58),real?GalleryLabel("REAL"):GalleryLabel("FAKE"),28,tint);
        }finally{GUI.matrix=saved;}
    }
    void GalleryPaper(){
        var pose=GalleryPose(false);
        GUI.BeginGroup(new Rect(54,362,1172,330));
        try{
            for(int i=0;i<16;i++){
                var (alpha,fall)=pose.Paper(i);
                if(alpha<=0)continue;
                var c=i%3==0?truthTint:i%3==1?Gold:new Color(.77f,.64f,.97f);
                c.a=alpha;
                float x=1172*(.04f+.06f*i),y=-20+480*fall;
                var saved=GUI.matrix;
                try{
                    GUIUtility.RotateAroundPivot(i*33+230*fall,new Vector2(x,y));
                    Box(new Rect(x-3.5f,y-6,7,12),c);
                }finally{GUI.matrix=saved;}
            }
        }finally{GUI.EndGroup();}
    }
}
#endif
