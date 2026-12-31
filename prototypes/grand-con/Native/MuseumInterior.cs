using System;
using System.Collections.Generic;
using static MuseumWorld;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

sealed partial class MuseumFloor {
    public Spot shutter;
    public bool ShowVisitor(Guest g)=>!g.own&&g.pos.Distance(center)>=8&&g.pos.Distance(center)<=vision;
    public static double Heading(Point p){
        foreach(var r in Rooms)if(r.Has(p))
            return Math.Atan2(r.at.x+r.w*.5-p.x,p.y-r.at.y-r.h*.5);
        return 0;
    }
    public static Point Relative(double x,double y,double yaw)=>new Point(
        x*Math.Cos(yaw)-y*Math.Sin(yaw),x*Math.Sin(yaw)+y*Math.Cos(yaw));

    // Each exposed edge of a room or passage becomes one solid wall.
    // Split the edges at all connections so either end of every passage stays open.
    public static IEnumerable<(int x,int y,int w,int h,int room)> Walls(){
        var areas=new List<Spot>(Rooms);
        areas.AddRange(Doors);
        for(int i=0;i<areas.Count;i++){
            var r=areas[i];
            for(int edge=0;edge<4;edge++){
                bool across=edge<2,positive=edge%2==1;
                int start=(int)(across?r.at.x:r.at.y);
                int end=start+(across?r.w:r.h);
                int line=(int)(across?r.at.y:r.at.x)+(positive?(across?r.h:r.w):0);
                int from=start;
                for(int k=start;k<=end;k++){
                    double probe=line+(positive?.5:-.5);
                    var p=across?new Point(k+.5,probe):new Point(probe,k+.5);
                    bool gap=k==end;
                    if(!gap)foreach(var area in areas)if(area.Has(p)){gap=true;break;}
                    if(!gap)continue;
                    int outside=line-(positive?0:8);
                    if(k>from)yield return across?(from,outside,k-from,8,i):(outside,from,8,k-from,i);
                    from=k+1;
                }
            }
        }
    }
}

#if UNITY_5_3_OR_NEWER
partial class PartyTable {
    float museumYaw;
    bool inMuseum;
    Vector2 museumPointer;
    partial void UpdateMuseumView(){
        var f=state.activity as MuseumFloor;
        bool active=f!=null&&f.grip==null&&f.feed==null&&f.guests!=null;
        if(!active){
            inMuseum=false;
            stage.HideMuseum();
            return;
        }
        if(!inMuseum) museumYaw=(float)MuseumFloor.Heading(f.center)*Mathf.Rad2Deg;
        inMuseum=true;
        if(privateOpen||privacy.Hidden||guide.Open){stage.HideMuseum();return;}
        var d=Display();
        var area=new Rect(d.x,Screen.height-d.y-260*d.scale,1280*d.scale,197*d.scale);
        Vector2 pointer=Input.mousePosition;
        if(Input.GetMouseButton(0)&&!Input.GetMouseButtonDown(0)&&area.Contains(pointer)&&area.Contains(museumPointer))
            museumYaw-=(pointer.x-museumPointer.x)*.2f/d.scale;
        museumPointer=pointer;
        museumYaw+=((Input.GetKey(KeyCode.T)?1:0)-(Input.GetKey(KeyCode.Q)?1:0))*Time.unscaledDeltaTime*110;
        stage.ShowMuseum(f,area,cam.depth,museumYaw,reduce);
    }
}

public sealed partial class PartyStage {
    Transform interior;
    Camera eye;
    readonly Transform[] gates=new Transform[Doors.Length];
    readonly List<Transform> visitors=new List<Transform>();
    static Vector3 InteriorPoint(double x,double height,double y)=>new Vector3((float)x*.1f,(float)height*.1f,-(float)y*.1f);
    Transform Piece(Transform parent,double x,double y,double bottom,double w,double h,double tall,Color tint,
        PrimitiveType shape=PrimitiveType.Cube){
        var part=Part(shape,InteriorPoint(x,bottom+tall*.5,y),
            new Vector3((float)w*.1f,(float)tall*(shape==PrimitiveType.Cylinder?.05f:.1f),(float)h*.1f),tint);
        part.SetParent(parent,false);
        return part;
    }
    void BuildMuseum(){
        interior=new GameObject("Museum interior").transform;
        interior.SetParent(set,false);
        interior.localPosition=Vector3.up*1800;
        var canvas=interior.gameObject.AddComponent<MuseumCanvas>();
        eye=new GameObject("Visitor camera").AddComponent<Camera>();
        eye.transform.SetParent(interior,false);
        eye.nearClipPlane=.08f;eye.fieldOfView=36;
        eye.clearFlags=CameraClearFlags.SolidColor;
        Color[] paint={new Color32(158,201,238,255),new Color32(234,169,200,255),new Color32(244,217,140,255),
            new Color32(146,216,203,255),new Color32(245,180,144,255),new Color32(185,204,159,255)};
        foreach(var wall in MuseumFloor.Walls()){
            var tint=wall.room<6?paint[wall.room]:glass;
            double x=wall.x+wall.w*.5,y=wall.y+wall.h*.5;
            Piece(interior,x,y,0,wall.w,wall.h,80,tint);
            Piece(interior,x,y,0,wall.w+.4,wall.h+.4,14,wood);
            Piece(interior,x,y,14,wall.w+.6,wall.h+.6,1.6,brass);
            Piece(interior,x,y,68,wall.w+.6,wall.h+.6,4,brass);
        }
        for(int i=0;i<Rooms.Length;i++){
            var r=Rooms[i];
            double x=r.at.x+r.w*.5,y=r.at.y+r.h*.5;
            Piece(interior,x,y,-3,r.w,r.h,3,Color.Lerp(dark,paint[i],.34f));
            Piece(interior,x,y,80,r.w,r.h,2,paint[i]);
            Piece(interior,x,y,0,190,176,.2,brass);
            Piece(interior,x,y,.2,184,170,.2,Color.Lerp(dark,paint[i],.72f));
            foreach(int side in new[]{-1,1}){
                double px=x+side*115;
                Piece(interior,px,r.at.y+1,22,72,2,42,brass);
                Piece(interior,px,r.at.y+2.3,25,66,1,36,dark);
                canvas.Frame(Piece(interior,px,r.at.y+3,28,60,1,30,paint[(i+2)%6]),i);
            }
        }
        for(int i=0;i<Doors.Length;i++){
            var d=Doors[i];
            double x=d.at.x+d.w*.5,y=d.at.y+d.h*.5;
            Piece(interior,x,y,-2,d.w,d.h,2,wood);
            Piece(interior,x,y,60,d.w,d.h,20,glass);
            gates[i]=Piece(interior,x,y,0,d.w,d.h,60,new Color(.78f,.12f,.14f));
        }
        foreach(var o in Obstacles){
            double x=o.at.x+o.w*.5,y=o.at.y+o.h*.5;
            if(o.w==20&&o.h==20){
                Piece(interior,x,y,0,20,20,80,Color.white,PrimitiveType.Cylinder);
                foreach(int level in new[]{0,73})Piece(interior,x,y,level,22,22,7,brass,PrimitiveType.Cylinder);
            }else if(o.w==26){
                Piece(interior,x,y,0,26,26,11,wood);
                Piece(interior,x,y,11,14,14,31,Color.white,PrimitiveType.Cylinder);
                Piece(interior,x,y,42,10,10,10,Color.white,PrimitiveType.Sphere);
                Piece(interior,x+8,y,34,4,4,20,Color.white).localRotation=Quaternion.Euler(0,0,-25);
                Piece(interior,x,y,49,11,11,2,brass,PrimitiveType.Cylinder);
            }else if(o.h==14&&o.w==20){
                Piece(interior,x,y,0,19,13,11,dark);
                Piece(interior,x,y,11,6,4,6,glass);
                Piece(interior,x,y,13,17,2,11,dark);
                Piece(interior,x,y+1.2,14,15,1,9,Color.cyan);
            }else{
                Piece(interior,x,y,0,o.w,o.h,18,wood);
                Piece(interior,x,y,18,o.w,o.h,2,brass);
                if(o.h==44)Piece(interior,x,y,20,26,26,17,glass,PrimitiveType.Sphere);
            }
        }
    }
    internal void HideMuseum(){if(interior&&interior.gameObject.activeSelf)interior.gameObject.SetActive(false);}
    internal void ShowMuseum(MuseumFloor f,Rect area,float depth,float heading,bool calm){
        if(!interior)BuildMuseum();
        interior.gameObject.SetActive(true);
        eye.depth=depth+1;eye.pixelRect=area;
        eye.backgroundColor=f.vision==110?dark:new Color(.53f,.51f,.69f);
        eye.farClipPlane=f.vision*.125f;
        eye.transform.localPosition=InteriorPoint(f.center.x,33.5,f.center.y);
        eye.transform.localRotation=Quaternion.Euler(6,heading,0);
        for(int i=0;i<gates.Length;i++)gates[i].gameObject.SetActive(f.shutter==Doors[i]);
        int used=0;
        foreach(var g in f.guests){
            if(!f.ShowVisitor(g))continue;
            if(used==visitors.Count){
                var group=new GameObject("Visible guest").transform;
                group.SetParent(interior,false);
                Piece(group,0,0,0,12,9,25,glass,PrimitiveType.Capsule);
                Piece(group,0,0,23,11,11,11,wood,PrimitiveType.Sphere);
                Piece(group,0,0,31,14,14,4,brass,PrimitiveType.Cylinder);
                Piece(group,7,0,9,6,6,8,brass);
                visitors.Add(group);
            }
            var model=visitors[used++];
            model.gameObject.SetActive(true);
            model.GetChild(3).gameObject.SetActive(g.bag);
            var coat=model.GetChild(0).GetComponent<Renderer>();
            Color tint=Color.HSVToRGB((g.look%16)/16f,.61f,.82f);
            if(!finishes.TryGetValue(tint,out var cloth)){
                cloth=new Material(shader){color=tint};finishes.Add(tint,cloth);
            }
            coat.sharedMaterial=cloth;
            model.localPosition=InteriorPoint(g.pos.x,g.down?6:!calm&&g.moving?Math.Abs(Math.Sin(Time.time*10)):0,g.pos.y);
            model.localRotation=Quaternion.Euler(0,0,g.down?90:0);
        }
        for(int i=used;i<visitors.Count;i++)visitors[i].gameObject.SetActive(false);
    }
}
#endif
