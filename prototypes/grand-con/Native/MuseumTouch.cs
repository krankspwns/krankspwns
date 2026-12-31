using System;
using static MuseumWorld;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Pointer positions use the same top-left 1280 x 800 space as the table.
sealed class MuseumTouch {
    public const int X=110,Y=141,Radius=72,Travel=Radius-8;
    public const double PitchLimit=.7;
    public Point knob {get;private set;}
    public Point stick {get;private set;}
    public double pitch {get;private set;}
    public double turn {get;private set;}
    public bool Walking=>walking.HasValue;
    public bool Active=>Walking||looking.HasValue;
    int? walking,looking;
    Point last;
    bool sawWalk,sawLook;

    public void BeginFrame(){
        turn=0;sawWalk=sawLook=false;
    }
    public void Pointer(int id,double x,double y,bool began,bool showStick){
        var p=new Point(x,y);
        double dx=x-X,dy=y-Y,length=Math.Sqrt(dx*dx+dy*dy);
        if(began){
            if(x<0||x>=1280||y<63||y>=260)return;
            if(showStick&&length<=Radius){
                if(walking.HasValue)return;
                walking=id;
            }else{
                if(looking.HasValue)return;
                looking=id;last=p;
            }
        }
        if(walking==id){
            sawWalk=true;
            double scale=1/Math.Max(Travel,length);
            knob=new Point(dx*scale,dy*scale);
            stick=length<Travel*.18?default:knob;
        }else if(looking==id){
            sawLook=true;
            // Unity reflects the web camera's forward axis. Positive pitch looks down.
            turn+=(x-last.x)*.0065;
            pitch=Math.Clamp(pitch+(y-last.y)*.005,-PitchLimit,PitchLimit);
            last=p;
        }
    }
    public void EndFrame(){
        if(!sawWalk){walking=null;knob=stick=default;}
        if(!sawLook)looking=null;
    }
    public void Clear(bool resetPitch=false){
        BeginFrame();EndFrame();
        if(resetPitch)pitch=0;
    }
}

#if UNITY_5_3_OR_NEWER
partial class PartyTable {
    readonly MuseumTouch museumTouch=new();
    void ReadMuseumPointers(){
        var d=Display();
        void Read(int id,Vector2 p,bool began)=>museumTouch.Pointer(id,
            (p.x-d.x)/d.scale,(Screen.height-p.y-d.y)/d.scale,began,Input.touchSupported);
        museumTouch.BeginFrame();
        if(Input.touchCount>0){
            for(int i=0;i<Input.touchCount;i++){
                var finger=Input.GetTouch(i);
                if(finger.phase!=TouchPhase.Ended&&finger.phase!=TouchPhase.Canceled)
                    Read(finger.fingerId,finger.position,finger.phase==TouchPhase.Began);
            }
        }else if(Input.GetMouseButton(0))Read(-1,Input.mousePosition,Input.GetMouseButtonDown(0));
        museumTouch.EndFrame();
        museumYaw+=(float)museumTouch.turn*Mathf.Rad2Deg;
    }
    bool ShowMuseumStick=>Input.touchSupported||museumTouch.Walking;
    void DrawMuseumStick(){
        if(!ShowMuseumStick)return;
        void Disc(float x,float y,float r,Color c)=>Shape(1,new Rect(x-r,y-r,r*2,r*2),c);
        const int x=MuseumTouch.X,y=MuseumTouch.Y,r=MuseumTouch.Radius;
        Disc(x,y,r,new Color(.9f,.96f,1,.7f));
        Disc(x,y,r-4,new Color(.04f,.1f,.18f,.78f));
        var knob=museumTouch.knob;
        Disc(x+(float)knob.x*MuseumTouch.Travel,y+(float)knob.y*MuseumTouch.Travel,22,Gold);
    }
}
#endif
