using System;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// The studio turns 1.6 pi radians per canvas width. Unity mirrors the Z axis.
// Starting from the press avoids accumulating deltas across repeated IMGUI passes.
sealed class FittingDrag {
    public const float Left=20,Top=130,Width=866,Height=415;
    public bool Active {get;private set;}
    public static float Turn(float radians,int direction)=>radians-direction*(float)(Math.PI/8);
    int? owner;
    float origin,angle;
    public bool Begin(float x,float y,float radians,int? finger){
        if(Active||x<Left||x>=Left+Width||y<Top||y>=Top+Height)return false;
        Active=true;origin=x;angle=radians;owner=finger;
        return true;
    }
    public bool Retain(int? finger,bool interrupted){
        if(Active&&!interrupted&&finger==owner)return true;
        Cancel();
        return false;
    }
    public bool Move(float x,int? finger,out float radians){
        radians=0;
        if(!Retain(finger,false))return false;
        radians=angle-(x-origin)*(float)(1.6*Math.PI)/Width;
        return true;
    }
    public void Cancel(){owner=null;Active=false;}
}

#if UNITY_5_3_OR_NEWER
partial class PartyTable {
    readonly FittingDrag fittingDrag=new FittingDrag();
    int fittingControl;
    void CancelRotation(){
        if(fittingDrag.Active)releaseInput=true;
        fittingDrag.Cancel();
        fittingControl=0;
    }
    void SetRotation(float radians){
        if(gear==null)turnAngle=radians*Mathf.Rad2Deg;
        else{gearSpin=false;gearYaw=radians;RotateGear(0);}
    }
    bool FittingKeys(){
        bool left=Input.GetKeyDown(KeyCode.LeftArrow),right=Input.GetKeyDown(KeyCode.RightArrow);
        bool reset=Input.GetKeyDown(KeyCode.Home);
        if(!left&&!right&&!reset)return gear!=null;
        if(reset||Input.GetKey(KeyCode.LeftShift)||Input.GetKey(KeyCode.RightShift)){
            if(gear!=null||!compareLooks){
                float yaw=gear==null?turnAngle*Mathf.Deg2Rad:gearYaw;
                SetRotation(reset?0:FittingDrag.Turn(yaw,left?-1:1));
            }
        }else if(gear!=null)InspectGear(gearIndex+(left?-1:1));
        else Send(left?0:1);
        return true;
    }
    void ReadRotation(){
        int id=GUIUtility.GetControlID(FocusType.Passive);
        var e=Event.current;
        int? finger=null;
        bool interrupted=waiting||Input.touchCount>1||e.rawType==EventType.Ignore;
        if(Input.touchCount==1){
            var touch=Input.GetTouch(0);
            finger=touch.fingerId;
            interrupted|=touch.phase==TouchPhase.Canceled;
        }
        if(e.type==EventType.MouseDown&&e.button==0&&!interrupted&&GUIUtility.hotControl==0&&
            fittingDrag.Begin(e.mousePosition.x,e.mousePosition.y,gear==null?turnAngle*Mathf.Deg2Rad:gearYaw,finger)){
            GUIUtility.hotControl=fittingControl=id;
            if(gear!=null)gearSpin=false;
            e.Use();
            return;
        }
        if(!fittingDrag.Active)return;
        bool release=e.rawType==EventType.MouseUp&&e.button==0;
        bool lost=!finger.HasValue&&!Input.GetMouseButton(0)&&!Input.GetMouseButtonUp(0)&&!release;
        if(!fittingDrag.Retain(finger,interrupted||lost||GUIUtility.hotControl!=fittingControl)){
            if(GUIUtility.hotControl==fittingControl)GUIUtility.hotControl=0;
            fittingControl=0;
            return;
        }
        if((release||e.type==EventType.MouseDrag&&e.button==0)&&fittingDrag.Move(e.mousePosition.x,finger,out float radians)){
            SetRotation(radians);
            if(release){
                fittingDrag.Cancel();
                GUIUtility.hotControl=fittingControl=0;
            }
            e.Use();
        }
    }
}
#endif
