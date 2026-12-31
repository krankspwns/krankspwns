using System;

// Unity gives the safe area from the bottom left. IMGUI starts at the top left.
readonly struct TableDisplay {
    public const float FittingX=-1.64f,FittingY=-2.18f,FittingScale=2.16f;
    public readonly float x,y,scale,cameraX,cameraY,halfHeight;
    public TableDisplay(float width,float height,float left,float bottom,float safeWidth,float safeHeight){
        width=Math.Max(1,width);height=Math.Max(1,height);
        if(safeWidth<=0||safeHeight<=0||left<0||bottom<0||left+safeWidth>width||bottom+safeHeight>height){
            left=bottom=0;safeWidth=width;safeHeight=height;
        }
        scale=Math.Min(safeWidth/1280f,safeHeight/800f);
        x=left+(safeWidth-1280*scale)/2;
        y=height-bottom-(safeHeight+800*scale)/2;
        float units=7.1f/(800*scale);
        halfHeight=height*units/2;
        cameraX=(width/2-left-safeWidth/2)*units;
        cameraY=-.9f+(height/2-bottom-safeHeight/2)*units;
    }
}

sealed class TablePrivacy {
    bool focused=true,paused,covered;
    public bool Hidden=>covered||!focused||paused;
    public bool CanReveal=>focused&&!paused;
    public void Cover()=>covered=true;
    public void Focus(bool active){
        focused=active;
        if(!active)Cover();
    }
    public void Pause(bool value){
        paused=value;
        if(value)Cover();
    }
    public void Reveal(){
        if(CanReveal)covered=false;
    }
}

// Update runs before IMGUI processes MouseUp. Replacing a card view
// on that frame would discard the held card before the drop reaches the rules.
static class TableInput {
    public static bool CanPoll(string game,string roomActivity,bool pressed,bool released)=>
        !string.IsNullOrEmpty(roomActivity)||(!pressed&&!(released&&(game=="last-laugh"||game=="crown-clash"||game=="last-train")));
}
