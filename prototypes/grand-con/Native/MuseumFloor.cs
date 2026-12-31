using System;
using static MuseumWorld;

// Each rendered plan carries input for one simulation step only.
sealed partial class MuseumFloor {
    public readonly struct Guest {
        public readonly Point pos;
        public readonly string name;
        public readonly int look;
        public readonly bool bag,own,ghost,down,moving;
        public Guest(Point pos,string name,int look,bool bag,bool own=false,bool ghost=false,bool down=false,bool moving=false){
            this.pos=pos;this.name=name;this.look=look;this.bag=bag;
            this.own=own;this.ghost=ghost;this.down=down;this.moving=moving;
        }
        // Each group in the sheet stores still, left stride and right stride.
        public int Row(float time,bool reduced){
            if(down)return 12;
            int stride=0;
            if(moving&&!reduced){
                double step=Math.Sin(time/.105);
                stride=step>.5?1:step<-.5?2:0;
            }
            return (own?6:0)+(bag?3:0)+stride;
        }
    }
    public Guest[] feed,guests;
    public string cameraStatus;
    public Point center;
    public (Point at,string symbol)[] jobs;
    public (Point at,float opacity)[] prints;
    public MuseumGrip grip;
    public const float PlanWidth=445,PlanHeight=190;
    public readonly struct Projection {
        public readonly float sx,sy,left,top;
        public Projection(Point center,bool close){
            if(close)center=Focus(center);
            sx=close?1:PlanWidth/Width;
            sy=close?1:PlanHeight/Height;
            left=close?PlanWidth/2-(float)center.x:0;
            top=close?PlanHeight/2-(float)center.y:0;
        }
        // Match the web camera's 12 world-unit border and uniform scale.
        public Projection(Spot room,float width){
            sx=sy=width/(room.w+24);
            left=(12-(float)room.at.x)*sx;
            top=(12-(float)room.at.y)*sy;
        }
        public float X(Point p)=>left+(float)p.x*sx;
        public float Y(Point p)=>top+(float)p.y*sy;
        public Point World(float x,float y)=>new Point((x-left)/sx,(y-top)/sy);
    }
    public Point? target;
    public Point[] route;
    public double dx,dy;
    public int use=-1,report=-1;
}
partial class MuseumMatch {
    MuseumFloor floor;
    bool walked;
    void MoveOnFloor(long elapsed){
        var input=floor;floor=null;
        if(input==null||phase!="live"||puzzle!=null)return;
        double magnitude=Math.Sqrt(input.dx*input.dx+input.dy*input.dy);
        if(magnitude>=.05){
            me.path=null;me.camera=0;me.hold=-1;me.working=null;
            double distance=Speed*Math.Clamp(elapsed,0L,150L)/1000d;
            double scale=distance/Math.Max(1,magnitude);
            var end=world.ManualStep(me.pos,input.dx*scale,input.dy*scale);
            walked=me.pos.Distance(end)>.0001;me.pos=end;
        }
    }
}
#if UNITY_5_3_OR_NEWER
partial class PartyTable {
    partial void ClearFloorKeys(){
        museumTouch.Clear();
        if(state?.activity is MuseumTasks task)task.ReleaseScanner();
        if(state?.activity is MuseumFloor f){f.dx=f.dy=0;f.grip?.Release();}
    }
    partial void ReadFloorKeys(ref bool ownsArrows){
        if(!(state.activity is MuseumFloor f))return;
        ownsArrows=true;
        if(!state.poll)return;
        if(f.report>=0&&UnityEngine.Input.GetKeyDown(UnityEngine.KeyCode.R)){Send(f.report);return;}
        if(f.use>=0&&UnityEngine.Input.GetKeyDown(UnityEngine.KeyCode.E)){Send(f.use);return;}
        if(f.grip!=null){
            var g=f.grip;
            if(!UnityEngine.Input.GetMouseButton(0)&&g.dragging)g.Release();
            g.Keys(UnityEngine.Input.GetKey(UnityEngine.KeyCode.Space),UnityEngine.Input.GetKey(UnityEngine.KeyCode.RightArrow));
            if(UnityEngine.Time.realtimeSinceStartup-lastPoll>.1f)Send(-2);
            return;
        }
        if(f.feed==null)ReadMuseumPointers();
        else museumTouch.Clear(true);
        int Held(UnityEngine.KeyCode a)=>
            UnityEngine.Input.GetKey(a)?1:0;
        int x=Held(UnityEngine.KeyCode.RightArrow)-Held(UnityEngine.KeyCode.LeftArrow);
        int y=Held(UnityEngine.KeyCode.DownArrow)-Held(UnityEngine.KeyCode.UpArrow);
        var move=x!=0||y!=0?new Point(x,y):MuseumFloor.Relative(
            Held(UnityEngine.KeyCode.D)-Held(UnityEngine.KeyCode.A)+museumTouch.stick.x,
            Held(UnityEngine.KeyCode.S)-Held(UnityEngine.KeyCode.W)+museumTouch.stick.y,
            museumYaw*UnityEngine.Mathf.Deg2Rad);
        f.dx=move.x;f.dy=move.y;
        // Shared polling pauses while the primary mouse button is held.
        // Touch can emulate that button throughout an entire walk.
        if(museumTouch.Active&&UnityEngine.Time.realtimeSinceStartup-lastPoll>.1f)Send(-2);
    }
}
#endif
