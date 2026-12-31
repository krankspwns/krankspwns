using System;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

sealed partial class MuseumFloor {
    public double Opacity(Guest g){
        if(!ShowVisitor(g))return 0;
        return g.down?1:Math.Max(.12,Math.Min(1,(center.Distance(g.pos)-13)/24));
    }
    public bool Named(Guest g)=>ShowVisitor(g)&&!g.down&&center.Distance(g.pos)>30&&!string.IsNullOrWhiteSpace(g.name);

    // Coordinates in the 1280 x 720 table. Keep tags inside the camera and above the control strip.
    public static bool Tag(double u,double v,double depth,out float x,out float y){
        x=(float)(1280*u);
        y=(float)(260-197*v);
        return depth>0&&x>=0&&x<=1280&&y>=63&&y<=208;
    }
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyStage {
    internal bool GuestAnchor(MuseumFloor f,MuseumFloor.Guest g,out float x,out float y){
        x=y=0;
        if(!eye||!eye.isActiveAndEnabled||!f.Named(g)||g.look<0||g.look>=12)return false;
        var rig=rigs[g.look];
        if(rig==null||!rig.root.gameObject.activeInHierarchy||!rig.named)return false;
        var point=rig.root.TransformPoint(Vector3.up*4.22f);
        var p=eye.WorldToViewportPoint(point);
        return p.z<eye.farClipPlane&&MuseumFloor.Tag(p.x,p.y,p.z,out x,out y);
    }
}
partial class PartyTable {
    readonly Rect[] guestLabels=new Rect[12];
    int guestLabelCount;
    void DrawGuestLabels(MuseumFloor f){
        guestLabelCount=0;
        if(f.guests==null||privacy.Hidden||guide.Open||f.grip!=null)return;
        var style=new GUIStyle(GUI.skin.label){fontSize=14,alignment=TextAnchor.MiddleCenter,
            clipping=TextClipping.Clip,wordWrap=false,richText=false};
        style.normal.textColor=new Color(1,.95f,.84f);
        foreach(var g in f.guests){
            if(!stage.GuestAnchor(f,g,out float x,out float y))continue;
            var content=new GUIContent(g.name);
            float width=Mathf.Clamp(style.CalcSize(content).x+12,42,190);
            var tag=new Rect(Mathf.Clamp(x-width/2,0,1280-width),Mathf.Max(63,y-11),width,22);
            bool free=false;
            for(int row=0;row<3;row++){
                free=true;
                for(int j=0;j<guestLabelCount;j++)if(tag.Overlaps(guestLabels[j])){free=false;break;}
                if(free)break;
                tag.y-=23;
            }
            if(!free||tag.y<63||guestLabelCount>=guestLabels.Length)continue;
            guestLabels[guestLabelCount++]=tag;
            Box(tag,new Color(.035f,.045f,.08f,.84f));
            GUI.Label(tag,content,style);
        }
    }
}
#endif
