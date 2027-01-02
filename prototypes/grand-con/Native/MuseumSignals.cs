using System;
using static MuseumWorld;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

sealed partial class MuseumFloor {
    public readonly struct Signal {
        public readonly Point at;
        public readonly float radius,opacity,tapRemaining;
        public Signal(Point at,long elapsed,bool knockout){
            this.at=at;
            tapRemaining=!knockout&&elapsed>=0&&elapsed<700?(700-elapsed)/1000f:0;
            int life=knockout?1200:600;
            float k=elapsed/(float)life;
            radius=knockout?18+24*k:6+13*k;
            opacity=elapsed>=0&&elapsed<life?1-k:0;
        }
    }
    public Signal ping,impact;
    // The web plan fades in 600 ms, but the destination in the room lasts 700 ms.
    public (float scale,float alpha) TapRing(float seconds,bool calm){
        float remaining=ping.tapRemaining-Math.Max(0,seconds);
        if(remaining<=0||feed!=null||grip!=null||center.Distance(ping.at)>vision)return default;
        float alpha=remaining/.7f;
        return calm?(2.1f,1f):(1+2.2f*(1-alpha),alpha);
    }
    // The snapshot already contains only trails visible to this player.
    public float TrailAlpha(int index,float seconds){
        if(ghost||feed!=null||grip!=null||prints==null||index<0||index>=prints.Length)return 0;
        return .8f*Math.Max(0,prints[index].opacity-Math.Max(0,seconds)/18f);
    }
    // First-person dimensions are in scene units. The plan uses a separate arc.
    public (float scale,float alpha) ImpactRing(float seconds,bool calm){
        float alpha=impact.opacity-Math.Max(0,seconds)/1.2f;
        if(alpha<=0||feed!=null||grip!=null||center.Distance(impact.at)>vision)return default;
        return calm?(2.5f,1f):(1+3*(1-alpha),alpha);
    }
    public static Point Focus(Point center)=>new Point(
        Math.Clamp(center.x,PlanWidth/2,Width-PlanWidth/2),
        Math.Clamp(center.y,PlanHeight/2,Height-PlanHeight/2));
    public static Point Follow(Point camera,Point center,float seconds)=>
        Focus(camera).Towards(Focus(center),1-Math.Pow(.87,60*Math.Max(0,seconds)));
}

#if UNITY_5_3_OR_NEWER
partial class PartyTable {
    Texture2D museumSignals;
    Point? museumPan;
    int panFrame;
    (bool ping,bool impact) museumSignalSample;
    MuseumFloor.Projection FloorCamera(MuseumFloor f){
        bool close=inspectFloor&&f.feed==null;
        bool snap=!close||!state.poll||reduce||!museumPan.HasValue||Time.frameCount-panFrame>1;
        if(snap)museumPan=MuseumFloor.Focus(f.center);
        else if(panFrame!=Time.frameCount)museumPan=MuseumFloor.Follow(museumPan.Value,f.center,Time.unscaledDeltaTime);
        panFrame=Time.frameCount;
        return new MuseumFloor.Projection(museumPan.Value,close);
    }
    void DrawMuseumSignal(MuseumFloor.Signal s,MuseumFloor.Projection plan,bool knockout){
        if(s.opacity<=0)return;
        if(!museumSignals){
            const int size=128;
            museumSignals=new Texture2D(size*2,size,TextureFormat.RGBA32,false){hideFlags=HideFlags.HideAndDontSave};
            var pixels=new Color32[size*size*2];
            for(int y=0;y<size;y++)for(int x=0;x<size;x++){
                float dx=x-63.5f,dy=63.5f-y;
                float angle=Mathf.Atan2(dy,dx),r=Mathf.Sqrt(dx*dx+dy*dy);
                int i=y*size*2+x;
                if(Mathf.Abs(r-56)<3)pixels[i]=Color.white;
                if(Mathf.Abs(r-56)<4&&angle>=-2.5f&&angle<=-.3f)pixels[i+size]=Color.white;
            }
            museumSignals.SetPixels32(pixels);museumSignals.Apply(false,true);
        }
        float x0=plan.X(s.at),y0=plan.Y(s.at)-(knockout?10*plan.sy:0);
        float r0=reduce?(knockout?25:13):s.radius;
        float w=Mathf.Max(5,r0*plan.sx)*64/56,h=Mathf.Max(5,r0*plan.sy)*64/56;
        var prior=GUI.color;
        float a=reduce?1:s.opacity;
        GUI.color=knockout?new Color(.953f,.557f,.675f,a):new Color(.949f,.875f,.639f,a);
        GUI.DrawTextureWithTexCoords(new Rect(x0-w,y0-h,w*2,h*2),museumSignals,new Rect(knockout?.5f:0,0,.5f,1));
        GUI.color=prior;
    }
}
#endif
