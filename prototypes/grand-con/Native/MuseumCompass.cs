using System;
using static MuseumWorld;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
using System.Collections.Generic;
#endif

sealed partial class MuseumFloor {
    public const int MaxChevrons=90;
    public readonly struct Chevron {
        public readonly Point at;
        public readonly double heading;
        public readonly float alpha;
        public Chevron(Point at,double heading,float alpha){
            this.at=at;this.heading=heading;this.alpha=alpha;
        }
    }
    bool HasRoute=>feed==null&&grip==null&&guidePath?.Length>0;
    // Route omits the starting position. Use the first nonempty segment for
    // steering and sum the full walk, including the detour around a shutter.
    public bool Bearing(double yaw,out double angle,out int meters){
        angle=0;meters=0;
        if(!HasRoute)return false;
        var prev=center;
        double total=0;
        foreach(var p in guidePath){
            double length=prev.Distance(p);
            if(total==0&&length>0){
                double delta=Math.Atan2(p.x-prev.x,prev.y-p.y)-yaw;
                angle=Math.Atan2(Math.Sin(delta),Math.Cos(delta));
            }
            total+=length;prev=p;
        }
        if(total==0)return false;
        meters=Math.Max(1,(int)Math.Floor(total/10+.5));
        return true;
    }
    public int Chevrons(Chevron[] output,double seconds,bool calm){
        if(!HasRoute)return 0;
        int n=0,limit=Math.Min(MaxChevrons,output.Length);
        double offset=calm?0:seconds*24%13;
        var prev=center;
        foreach(var p in guidePath){
            double length=prev.Distance(p);
            double heading=Math.Atan2(p.x-prev.x,prev.y-p.y);
            for(;offset<length;offset+=13){
                if(n>=limit)return n;
                float alpha=calm?.8f:(float)(.35+.65*Math.Max(0,Math.Sin(seconds/.26-n*.7)));
                output[n]=new Chevron(prev.Towards(p,offset/length),heading,alpha);
                n++;
            }
            offset-=length;prev=p;
        }
        return n;
    }
}

#if UNITY_5_3_OR_NEWER
public sealed partial class MuseumCanvas {
    Mesh arrow;
    readonly MuseumFloor.Chevron[] pathMarks=new MuseumFloor.Chevron[MuseumFloor.MaxChevrons];
    readonly List<MeshRenderer> arrows=new();
    internal int ActiveArrows {get;private set;}
    internal void DrawRoute(MuseumFloor f,bool calm){
        int count=f.Chevrons(pathMarks,Time.unscaledTime,calm),used=0;
        for(int i=0;i<count;i++){
            var mark=pathMarks[i];
            if(mark.at.Distance(f.center)>f.vision)continue;
            if(!PrepareTint())break;
            if(!arrow)arrow=new Mesh{
                name="Museum chevron",
                vertices=new[]{new Vector3(0,0,.55f),new Vector3(.6f,0,-.15f),new Vector3(.6f,0,-.55f),
                    new Vector3(0,0,-.05f),new Vector3(-.6f,0,-.55f),new Vector3(-.6f,0,-.15f)},
                triangles=new[]{0,1,3,1,2,3,0,3,5,3,4,5}
            };
            if(used==arrows.Count)arrows.Add(MakeMarker("Route arrow"));
            var piece=arrows[used++];
            piece.transform.localRotation=Quaternion.Euler(0,(float)mark.heading*Mathf.Rad2Deg,0);
            Place(piece,arrow,new Vector3((float)mark.at.x*.1f,.07f,-(float)mark.at.y*.1f),1,
                new Color(1,224/255f,138/255f,mark.alpha));
        }
        for(int i=used;i<ActiveArrows;i++)arrows[i].gameObject.SetActive(false);
        ActiveArrows=used;
    }
}

partial class PartyStage {
    internal int VisibleRouteArrows=>interior&&interior.gameObject.activeInHierarchy?museumCanvas.ActiveArrows:0;
}

partial class PartyTable {
    static readonly Rect compassPanel=new Rect(445,68,390,51);
    void DrawMuseumCompass(MuseumFloor f){
        if(!f.Bearing(museumYaw*Mathf.Deg2Rad,out double angle,out int meters))return;
        string turn=Math.Abs(angle)>2.2?language.Pick("behind you","在后方","在後方"):
            Math.Abs(angle)<.35?language.Pick("straight ahead","正前方","正前方"):
            angle>0?language.Pick("to your right","向右","向右"):language.Pick("to your left","向左","向左");
        Box(compassPanel,new Color(.04f,.09f,.13f,.91f));
        var matrix=GUI.matrix;
        GUIUtility.RotateAroundPivot((float)angle*Mathf.Rad2Deg,new Vector2(473,93));
        Box(new Rect(471,81,4,27),Gold);
        var tip=new Vector2(473+12*(float)Math.Sin(angle),93-12*(float)Math.Cos(angle));
        for(int side=-1;side<=1;side+=2){
            GUI.matrix=matrix;
            GUIUtility.RotateAroundPivot((float)angle*Mathf.Rad2Deg+side*45,tip);
            Box(new Rect(tip.x-2,tip.y-1,4,16),Gold);
        }
        GUI.matrix=matrix;
        Label(new Rect(495,70,333,24),MuseumWords.Destination(f.guidance??"Guide"),16,Gold);
        Label(new Rect(495,94,333,22),meters+language.Pick(" m"," 米"," 米")+"    •    "+turn,15,Color.white);
    }
}
#endif
