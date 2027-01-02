using System;

// Fingers on the Joker Bomb arena. Each finger keeps the job it started with:
// move the joystick, drag the view or press a button. So a thumb may slide off the
// joystick, and a button never touches the arena behind it. Players who are out aim
// with the same joystick and throw with the same big button.
// Points use the table's 1280 x 800 space, from the top left.
public sealed class BombTouch {
    // The joystick's home, measured from the left edge of the screen. About 10 mm across its radius on a phone.
    public const int X=170,Y=622,Radius=118,Top=80;
    // Near the middle does nothing, and full speed comes a little before the rim.
    const double Dead=.12,Full=.8;
    // The screen's left edge. Below 0 where a wide screen shows more than the table.
    public double left;
    // Pie over Peel, above the big button in the stands. Also measured from the right edge,
    // and close to it, so they never cover the ring.
    public const int PickX=88,PieY=306,PeelY=444,PickR=60;
    // The big button: Pass in the ring, Throw in the stands. Measured from the right edge, under the other thumb.
    public const int PassX=160,PassY=630,PassR=96;
    // The screen's right edge, and whether the button is there to press.
    public double right=1280;
    public bool canPass;
    // 1 when Pie was pressed this frame, 2 for Peel.
    public int picked {get;private set;}
    // A finger landed on the big button this frame. It counts at once, while the other thumb runs.
    public bool passed {get;private set;}
    public bool OnPass(double x,double y)=>(x-right+PassX)*(x-right+PassX)+(y-PassY)*(y-PassY)<=(PassR+14)*(PassR+14);
    bool OnPick(double x,double y,int from)=>(x-right+PickX)*(x-right+PickX)+(y-from)*(y-from)<=(PickR+8)*(PickR+8);
    // Where the joystick is now: at home, or under the thumb that started elsewhere.
    public double baseX=>running?fromX:left+X;
    public double baseY=>running?fromY:Y;
    // The button's place inside its ring, for drawing.
    public double knobX {get;private set;}
    public double knobY {get;private set;}
    public bool running=>runner.HasValue;
    public bool looking=>looker.HasValue;
    // The stick, -1..1 on each axis, up positive. Turn and tilt are this frame's drag.
    public double x {get;private set;}
    public double y {get;private set;}
    public double turn {get;private set;}
    public double tilt {get;private set;}
    // Where the dragging finger is, and whether it landed this frame.
    public bool lookBegan {get;private set;}
    public double lastX {get;private set;}
    public double lastY {get;private set;}
    int? runner,looker;
    double fromX,fromY;
    bool ranAlive,sawRun,sawLook;
    // The lower left of the screen belongs to the running thumb.
    bool InStick(double x,double y)=>x<left+470&&y>340;
    public void BeginFrame(){turn=tilt=0;picked=0;passed=lookBegan=sawRun=sawLook=false;}
    public void Pointer(int id,double px,double py,bool began,bool ended,bool alive){
        if(began){
            if(py<Top)return;
            if(canPass&&OnPass(px,py)){passed=true;return;}
            if(!alive&&OnPick(px,py,PieY)){picked=1;return;}
            if(!alive&&OnPick(px,py,PeelY)){picked=2;return;}
            if(InStick(px,py)){
                if(running)return;
                runner=id;ranAlive=alive;
                // A thumb that lands off the joystick brings it along, whole and on the screen.
                double hx=px-left-X,hy=py-Y;
                bool home=hx*hx+hy*hy<=Radius*Radius;
                fromX=home?left+X:Math.Max(left+Radius+12,px);
                fromY=home?Y:Math.Min(800-Radius-12,py);
            }else{
                if(looking)return;
                looker=id;lastX=px;lastY=py;lookBegan=true;
            }
        }
        if(runner==id){
            // Lifting the finger lets go, and so does being blown out of the ring.
            if(ended||alive!=ranAlive)return;
            sawRun=true;
            double dx=(px-fromX)/Radius,dy=(fromY-py)/Radius,far=Math.Sqrt(dx*dx+dy*dy),l=Math.Max(1,far);
            knobX=dx/l;knobY=dy/l;
            double push=Math.Max(0,Math.Min(1,(far-Dead)/(Full-Dead)));
            x=push>0?dx/far*push:0;y=push>0?dy/far*push:0;
        }else if(looker==id){
            turn+=px-lastX;tilt+=py-lastY;lastX=px;lastY=py;
            if(!ended)sawLook=true;
        }
    }
    // A finger not seen this frame has lifted or was cancelled.
    public void EndFrame(){
        if(!sawRun){runner=null;x=y=knobX=knobY=0;}
        if(!sawLook)looker=null;
    }
    public void Clear(){BeginFrame();EndFrame();}
}
