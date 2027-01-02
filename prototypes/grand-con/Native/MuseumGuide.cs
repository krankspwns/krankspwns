using System;
using System.Collections.Generic;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif
using static MuseumWorld;

sealed partial class MuseumFloor {
    public readonly struct Destination {
        public readonly Spot site;
        public readonly Point at;
        public readonly string title,room;
        public readonly bool complete;
        public readonly object key;
        public string label=>room==null?title:title+" / "+room;
        public Destination(Spot site,bool complete=false,object key=null,string title=null,bool room=false){
            this.site=site;this.complete=complete;
            this.key=key??site;
            at=room?site.at.Offset(site.w/2,site.h/2):site.at;
            this.title=title??site.name;
            this.room=room?null:Room(at);
        }
    }
    public int selected;
    public Destination[] choices=Array.Empty<Destination>();
    public Point[] guidePath=Array.Empty<Point>();
    public string guidance;
    public bool manual;
    // A request indexes the displayed snapshot, even if a shared job finishes mid-click.
    public int? requestGuide;
    public static double DashOffset(double seconds,bool reduced)=>reduced?0:seconds*25%11;
}

partial class MuseumMatch {
    object manualGuide;
    Spot cachedDoor;
    Point cachedStart,cachedGoal;
    Point[] cachedGuide;
    void ReadGuide(){
        if(phase!="live"||!(floor?.requestGuide is int index)||index<0||index>=floor.choices.Length)return;
        var choice=floor.choices[index];
        if(!choice.complete)manualGuide=choice.key;
    }
    void GuideFloor(){
        // The menu keeps finished entries in place. Automatic guidance considers
        // personal and recovery jobs first, then shared statues for staff.
        var menu=new List<MuseumFloor.Destination>{default};
        MuseumFloor.Destination nearest=default,statue=default;
        void Consider(MuseumFloor.Destination item,bool joint=false){
            menu.Add(item);
            if(item.complete)return;
            var best=joint?statue:nearest;
            if(best.site!=null&&best.at.Distance(me.pos)<=item.at.Distance(me.pos))return;
            if(joint)statue=item;else nearest=item;
        }
        foreach(var job in me.jobs)
            Consider(new MuseumFloor.Destination(job.site,job.done,job.guideKey,job.dest==null?job.site.name:"Move Exhibit"));
        for(int i=0;i<Statues.Length;i++)
            Consider(new MuseumFloor.Destination(Statues[i],pulls[i]>=6000),true);
        for(int i=0;i<recovery.Count;i++){
            var job=recovery[i];
            string title=i==0?"Reset Stolen Display":"Reset Stolen Display "+(i+1);
            Consider(new MuseumFloor.Destination(job.site,job.done,job.guideKey,title));
        }
        foreach(var room in Rooms)menu.Add(new MuseumFloor.Destination(room,room:true));
        floor.choices=menu.ToArray();
        int index=manualGuide==null?0:menu.FindIndex(d=>d.key==manualGuide);
        var manual=index>0?menu[index]:default;
        if(manual.site==null||manual.complete||manual.at.Distance(me.pos)<30)manualGuide=null;
        floor.manual=manualGuide!=null;
        floor.selected=floor.manual?index:0;
        Point target;
        string label;
        if(floor.manual){
            target=manual.at;label=manual.label;
        }else if(me.bag?.dest!=null){
            target=me.bag.dest.at;label="Deliver exhibit / "+Room(target);
        }else{
            if(nearest.site==null&&!me.thief)nearest=statue;
            if(nearest.site==null)return;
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
        if(Event.current.type!=EventType.Repaint)return;
        double offset=MuseumFloor.DashOffset(Time.time,reduce);
        var prev=f.center;
        foreach(var next in f.guidePath){
            double length=prev.Distance(next);
            for(;offset<length;offset+=11){
                var point=prev.Towards(next,offset/length);
                float x=plan.X(point),y=plan.Y(point);
                if(x<0||x>MuseumFloor.PlanWidth||y<0||y>MuseumFloor.PlanHeight)continue;
                float r=plan.sx==1?2:1;
                Box(new Rect(x-2*r,y-2*r,4*r,4*r),new Color(1,.84f,.42f,.22f));
                Box(new Rect(x-r,y-r,2*r,2*r),Gold);
            }
            offset-=length;prev=next;
        }
    }
    bool DrawDestinationPicker(MuseumFloor f){
        if(f.choices.Length==0||privateOpen)return false;
        if(directionsPage<0){
            string target=f.guidance??"No unfinished jobs";
            if(Button(new Rect(528,524,680,34),(f.manual?MuseumLabel("Chosen"):MuseumLabel("Guide"))+"    /    "+MuseumWords.Destination(target)))
                directionsPage=0;
            return false;
        }
        int pages=Math.Max(1,(f.choices.Length-1+5)/6);
        directionsPage=Math.Min(directionsPage,pages-1);
        if(Button(new Rect(528,364,208,36),MuseumLabel("Automatic"),!f.manual)&&f.manual&&!waiting){
            f.requestGuide=0;directionsPage=-1;Send(-2);return true;
        }
        if(Button(new Rect(744,364,246,36),MuseumLabel("Next")+"    "+(directionsPage+1)+" / "+pages))
            directionsPage=(directionsPage+1)%pages;
        if(Button(new Rect(998,364,210,36),MuseumLabel("Close"))){directionsPage=-1;return true;}
        for(int i=0;i<6;i++){
            int slot=1+directionsPage*6+i;
            if(slot>=f.choices.Length)break;
            var rect=new Rect(528+i%2*344,410+i/2*50,336,44);
            var choice=f.choices[slot];
            bool selected=slot==f.selected;
            bool clicked=false;
            if(choice.complete)Box(rect,new Color(.09f,.19f,.20f));
            else clicked=Button(rect,"",selected);
            string action=choice.complete?"Complete":selected?"Guiding":"Show the way";
            action=MuseumLabel(action);
            if(choice.room!=null)action=MuseumLabel(choice.room)+"    /    "+action;
            Label(new Rect(rect.x,rect.y,rect.width,23),MuseumWords.Destination(choice.title),17,selected?Ink:Color.white);
            Label(new Rect(rect.x,rect.y+22,rect.width,20),action,14,
                selected?Ink:choice.complete?new Color(.57f,.92f,.74f):Gold);
            if(clicked&&!waiting){
                f.requestGuide=slot;directionsPage=-1;Send(-2);return true;
            }
        }
        return true;
    }
}
#endif
