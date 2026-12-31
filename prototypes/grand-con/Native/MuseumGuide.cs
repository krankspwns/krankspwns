using System;
using System.Collections.Generic;
using System.Linq;
using static MuseumWorld;

sealed partial class MuseumFloor {
    public readonly struct Destination {
        public readonly Spot site;
        public readonly Point at;
        public readonly string label;
        public Destination(Spot site,bool room=false){
            this.site=site;
            at=room?site.at.Offset(site.w/2,site.h/2):site.at;
            label=room?site.name:site.name+" / "+Room(at);
        }
    }
    public Destination[] choices=Array.Empty<Destination>();
    public Point[] guidePath=Array.Empty<Point>();
    public string guidance;
    public bool manual;
    // A request indexes the displayed snapshot, even if a shared job finishes mid-click.
    public int? requestGuide;
    public static double DashOffset(double seconds,bool reduced)=>reduced?0:seconds*25%11;
}

partial class MuseumMatch {
    Spot manualGuide,cachedDoor;
    Point cachedStart,cachedGoal;
    Point[] cachedGuide;
    void ReadGuide(){
        if(floor?.requestGuide is int index&&phase=="live"&&index>=0&&index<floor.choices.Length)
            manualGuide=floor.choices[index].site;
    }
    void GuideFloor(){
        var open=new List<MuseumFloor.Destination>();
        foreach(var j in me.jobs.Concat(recovery))
            if(!j.done)open.Add(new MuseumFloor.Destination(j.site));
        int personal=open.Count;
        for(int i=0;i<Statues.Length;i++)
            if(pulls[i]<6000)open.Add(new MuseumFloor.Destination(Statues[i]));
        int eligible=personal>0||me.thief?personal:open.Count;
        foreach(var room in Rooms)open.Add(new MuseumFloor.Destination(room,true));
        open.Insert(0,default);
        floor.choices=open.ToArray();
        var manual=open.Find(d=>d.site==manualGuide);
        if(manual.site==null||manual.at.Distance(me.pos)<30)manualGuide=null;
        floor.manual=manualGuide!=null;
        Point target;
        string label;
        if(floor.manual){
            target=manual.at;label=manual.label;
        }else if(me.bag?.dest!=null){
            target=me.bag.dest.at;label="Deliver exhibit / "+Room(target);
        }else{
            if(eligible==0)return;
            // Stable distance order keeps private jobs ahead of recovery jobs on ties.
            var nearest=open[1];
            for(int i=2;i<=eligible;i++)
                if(open[i].at.Distance(me.pos)<nearest.at.Distance(me.pos))nearest=open[i];
            target=nearest.at;label=nearest.label;
        }
        floor.guidance=label;
        if(target.Distance(me.pos)<26)return;
        if(cachedGuide==null||cachedDoor!=world.closed||!cachedStart.Equals(me.pos)||!cachedGoal.Equals(target)){
            cachedDoor=world.closed;cachedStart=me.pos;cachedGoal=target;
            cachedGuide=world.Route(me.pos,target)?.ToArray()??Array.Empty<Point>();
        }
        floor.guidePath=cachedGuide;
    }
}

#if UNITY_5_3_OR_NEWER
partial class PartyTable {
    int directionsPage=-1;
    void DrawDirections(MuseumFloor f,MuseumFloor.Projection plan){
        if(UnityEngine.Event.current.type!=UnityEngine.EventType.Repaint)return;
        double offset=MuseumFloor.DashOffset(UnityEngine.Time.time,reduce);
        var prev=f.center;
        foreach(var next in f.guidePath){
            double length=prev.Distance(next);
            for(;offset<length;offset+=11){
                var point=prev.Towards(next,offset/length);
                float x=plan.X(point),y=plan.Y(point);
                if(x<0||x>MuseumFloor.PlanWidth||y<0||y>MuseumFloor.PlanHeight)continue;
                float r=plan.sx==1?2:1;
                Box(new UnityEngine.Rect(x-2*r,y-2*r,4*r,4*r),new UnityEngine.Color(1,.84f,.42f,.22f));
                Box(new UnityEngine.Rect(x-r,y-r,2*r,2*r),Gold);
            }
            offset-=length;prev=next;
        }
    }
    bool DrawDestinationPicker(MuseumFloor f){
        if(f.choices.Length==0||privateOpen)return false;
        if(directionsPage<0){
            string target=f.guidance??"No unfinished jobs";
            if(Button(new UnityEngine.Rect(528,524,680,34),(f.manual?"Chosen":"Guide")+"    /    "+target))
                directionsPage=0;
            return false;
        }
        int pages=Math.Max(1,(f.choices.Length-1+5)/6);
        directionsPage=Math.Min(directionsPage,pages-1);
        if(Button(new UnityEngine.Rect(528,364,208,36),"Automatic",!f.manual)&&!waiting){
            f.requestGuide=0;directionsPage=-1;Send(-2);return true;
        }
        if(Button(new UnityEngine.Rect(744,364,246,36),"Next    "+(directionsPage+1)+" / "+pages))
            directionsPage=(directionsPage+1)%pages;
        if(Button(new UnityEngine.Rect(998,364,210,36),"Close")){directionsPage=-1;return true;}
        for(int i=0;i<6;i++){
            int slot=1+directionsPage*6+i;
            if(slot>=f.choices.Length)break;
            var rect=new UnityEngine.Rect(528+i%2*344,410+i/2*50,336,44);
            if(Button(rect,f.choices[slot].label)&&!waiting){
                f.requestGuide=slot;directionsPage=-1;Send(-2);return true;
            }
        }
        return true;
    }
}
#endif
