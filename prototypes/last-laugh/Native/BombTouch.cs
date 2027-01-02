using System;

// Fingers on the Joker Bomb arena. Each finger keeps the job it started with:
// run, look around or press a button. So a thumb may slide off the stick, and a
// button in the stands never throws at the arena behind it.
// Points use the table's 1280 x 800 space, from the top left.
public sealed class BombTouch {
    public const int X=155,Y=638,Radius=86,Top=80;
    // The two buttons under the stands, shared with the drawing code.
    public const int PieX=40,PieW=180,PeelX=232,PeelW=220,ButtonY=640,ButtonH=64;
    // A tap may wobble this far before it counts as a look around.
    const double Wobble=14;
    // The stick, -1..1 on each axis, up positive. Turn and tilt are this frame's drag.
    public double x {get;private set;}
    public double y {get;private set;}
    public double turn {get;private set;}
    public double tilt {get;private set;}
    // A tap from the stands that ended this frame.
    public bool tapped {get;private set;}
    public double tapX {get;private set;}
    public double tapY {get;private set;}
    int? running,looking;
    double lastX,lastY,startX,startY;
    bool dragged,stands,sawRun,sawLook;
    static bool InStick(double x,double y)=>x<320&&y>470;
    static bool OnButton(double x,double y)=>y>=ButtonY&&y<ButtonY+ButtonH&&(x>=PieX&&x<PieX+PieW||x>=PeelX&&x<PeelX+PeelW);
    public void BeginFrame(){turn=tilt=0;tapped=sawRun=sawLook=false;}
    public void Pointer(int id,double px,double py,bool began,bool ended,bool alive){
        if(began){
            if(py<Top||!alive&&OnButton(px,py))return;
            if(alive&&InStick(px,py)){
                if(running.HasValue)return;
                running=id;
            }else{
                if(looking.HasValue)return;
                looking=id;lastX=startX=px;lastY=startY=py;dragged=false;stands=!alive;
            }
        }
        if(running==id){
            // Out players have no stick. Lifting the finger lets go of it.
            if(!alive||ended)return;
            sawRun=true;
            double dx=(px-X)/Radius,dy=(Y-py)/Radius,l=Math.Max(1,Math.Sqrt(dx*dx+dy*dy));
            x=dx/l;y=dy/l;
        }else if(looking==id){
            if((px-startX)*(px-startX)+(py-startY)*(py-startY)>Wobble*Wobble)dragged=true;
            turn+=px-lastX;tilt+=py-lastY;lastX=px;lastY=py;
            if(ended){
                if(!dragged&&stands&&!alive){tapped=true;tapX=px;tapY=py;}
            }else sawLook=true;
        }
    }
    // A finger not seen this frame has lifted or was cancelled.
    public void EndFrame(){
        if(!sawRun){running=null;x=y=0;}
        if(!sawLook)looking=null;
    }
    public void Clear(){BeginFrame();EndFrame();}
}
