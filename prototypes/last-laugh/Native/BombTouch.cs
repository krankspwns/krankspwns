using System;

// Fingers on the Joker Bomb arena. Each finger keeps the job it started with:
// move the joystick, drag the view or press a button. So a thumb may slide off the
// joystick, and a button never touches the arena behind it. Players who are out
// have a Throw pad instead of the joystick: drag to aim, let go to throw.
// Points use the table's 1280 x 800 space, from the top left.
public sealed class BombTouch {
    // The joystick's home, measured from the left edge of the screen. About 10 mm across its radius on a phone.
    public const int X=170,Y=622,Radius=118,Top=80;
    // Near the middle does nothing, and full speed comes a little before the rim.
    const double Dead=.12,Full=.8;
    // The screen's left edge. Below 0 where a wide screen shows more than the table.
    public double left;
    // The Throw pad stands where the joystick was, wider for a finer aim.
    public const int ThrowR=150;
    // A finger must move this far before it aims, so a tap never throws.
    const double Nudge=14;
    // Pie over Peel in the stands, under the other thumb. Measured from the right edge.
    public const int PickX=104,PieY=500,PeelY=648,PickR=64;
    // The round button: Pass with the Joker, Dodge without it. Measured from the right edge, under the other thumb.
    public const int PassX=160,PassY=630,PassR=96;
    // Your secret card, standing over that button. Measured from the right edge.
    public const int PowerX=112,PowerY=428,PowerHalfX=56,PowerHalfY=78;
    public bool canPower;
    public bool played {get;private set;}
    public bool OnPower(double x,double y)=>Math.Abs(x-right+PowerX)<=PowerHalfX+10&&Math.Abs(y-PowerY)<=PowerHalfY+8;
    // The screen's right edge, and whether the button is there to press.
    public double right=1280;
    public bool canPass;
    // 1 when Pie was pressed this frame, 2 for Peel.
    public int picked {get;private set;}
    // A finger landed on that button this frame. It counts at once, while the other thumb runs.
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
    // The Throw pad. Pulled back to the middle it stops aiming, and letting go there throws nothing.
    public bool aiming=>running&&!ranAlive&&moved&&!Resting;
    public bool cancelling=>running&&!ranAlive&&moved&&Resting;
    bool Resting=>knobX*knobX+knobY*knobY<Dead*Dead;
    // Let go this frame while aiming, and the last aim: -1..1 on each axis, up positive.
    public bool thrown {get;private set;}
    public double aimX {get;private set;}
    public double aimY {get;private set;}
    int? runner,looker;
    double fromX,fromY,startX,startY,lastX,lastY;
    bool ranAlive,moved,sawRun,sawLook;
    // The lower left of the screen belongs to the running thumb.
    bool InStick(double x,double y)=>x<left+470&&y>340;
    public void BeginFrame(){turn=tilt=0;picked=0;passed=played=thrown=sawRun=sawLook=false;}
    public void Pointer(int id,double px,double py,bool began,bool ended,bool alive){
        if(began){
            if(py<Top)return;
            if(alive&&canPass&&OnPass(px,py)){passed=true;return;}
            if(alive&&canPower&&OnPower(px,py)){played=true;return;}
            if(!alive&&OnPick(px,py,PieY)){picked=1;return;}
            if(!alive&&OnPick(px,py,PeelY)){picked=2;return;}
            if(InStick(px,py)){
                if(running)return;
                runner=id;ranAlive=alive;moved=false;startX=px;startY=py;
                double size=alive?Radius:ThrowR;
                // A thumb that lands off the joystick brings it along, whole and on the screen.
                double hx=px-left-X,hy=py-Y;
                // The Throw pad always does, so an aim starts from its middle.
                bool home=alive&&hx*hx+hy*hy<=size*size;
                fromX=home?left+X:Math.Max(left+size+12,px);
                fromY=home?Y:Math.Min(800-size-12,py);
            }else{
                if(looking)return;
                looker=id;lastX=px;lastY=py;
            }
        }
        if(runner==id){
            // Lifting the finger lets go, and so does being blown out of the ring.
            if(alive!=ranAlive||alive&&ended)return;
            double size=alive?Radius:ThrowR,dx=(px-fromX)/size,dy=(fromY-py)/size,far=Math.Sqrt(dx*dx+dy*dy),l=Math.Max(1,far);
            knobX=dx/l;knobY=dy/l;
            if(!alive){
                if((px-startX)*(px-startX)+(py-startY)*(py-startY)>Nudge*Nudge)moved=true;
                if(aiming){aimX=knobX;aimY=knobY;thrown=ended;}
                sawRun=!ended;
                return;
            }
            sawRun=true;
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
