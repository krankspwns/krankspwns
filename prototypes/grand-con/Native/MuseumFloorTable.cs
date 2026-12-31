#if UNITY_5_3_OR_NEWER
using UnityEngine;
using static MuseumWorld;

partial class PartyTable {
    bool inspectFloor;
    partial void DrawFloorPlan(ref bool drawn){
        if(!(state.activity is MuseumFloor f))return;
        drawn=true;
        if(f.grip!=null){
            DrawStatue(f.grip);
            return;
        }
        if(!privateOpen&&f.feed==null&&Button(new Rect(524,364,138,32),inspectFloor?"Full map":"Inspect"))
            inspectFloor=!inspectFloor;
        var plan=new MuseumFloor.Projection(f.center,inspectFloor&&f.feed==null);
        float sx=plan.sx,sy=plan.sy,left=plan.left,top=plan.top;
        var bounds=new Rect(60,364,MuseumFloor.PlanWidth,MuseumFloor.PlanHeight);
        var e=Event.current;
        if(!privateOpen&&!waiting&&e.type==EventType.MouseDown&&e.button==0&&bounds.Contains(e.mousePosition)){
            var target=plan.World(e.mousePosition.x-bounds.x,e.mousePosition.y-bounds.y);
            e.Use();
            if(target.x>=0&&target.y>=0&&target.x<Width&&target.y<Height){f.target=target;Send(-2);}
        }
        GUI.BeginGroup(bounds);
        foreach(var tile in state.map){
            if(tile.w<=0)continue;
            var area=new Rect(left+tile.x*sx,top+tile.y*sy,tile.w*sx,tile.h*sy);
            Box(area,tile.label=="X"?new Color(.85f,.25f,.2f):tile.actionPlusOne==0?
                new Color(.33f,.48f,.49f):new Color(.12f,.27f,.32f));
            if(tile.actionPlusOne>0)Label(new Rect(area.x,area.y+1,area.width,20),tile.label,13,Color.white);
        }
        foreach(var o in Obstacles)
            Box(new Rect(left+(float)o.at.x*sx,top+(float)o.at.y*sy,o.w*sx,o.h*sy),new Color(.06f,.13f,.18f));
        foreach(var p in f.route)
            Box(new Rect(left+(float)p.x*sx-2,top+(float)p.y*sy-2,5,5),Gold);
        foreach(var job in f.jobs){
            float x=left+(float)job.at.x*sx,y=top+(float)job.at.y*sy;
            var color=job.symbol=="II"?new Color(.73f,.69f,.9f):job.symbol=="Deliver"?new Color(.61f,.94f,.76f):Gold;
            float w=job.symbol=="Deliver"?56:16;
            Box(new Rect(x-w/2,y-8,w,16),color);
            Label(new Rect(x-w/2,y-10,w,20),job.symbol,12,Ink);
        }
        foreach(var m in state.map){
            if(m.w>0)continue;
            float x=left+m.x*sx,y=top+m.y*sy;
            var color=m.label=="You"?Gold:m.label=="Down"?new Color(1,.4f,.3f):Color.cyan;
            Box(new Rect(x-4,y-4,9,9),color);
            Label(new Rect(x-40,y>168?y-22:y+3,80,20),m.label,13,color);
        }
        foreach(var print in f.prints){
            float x=left+(float)print.at.x*sx,y=top+(float)print.at.y*sy;
            var color=new Color(.91f,.78f,.49f,print.opacity);
            Box(new Rect(x-2,y-4,4,5),color);
            Box(new Rect(x-1.5f,y+2,3,2),color);
        }
        GUI.EndGroup();
        if(f.feed!=null){DrawCameras(f);return;}
        if(f.use>=0){
            if(!privateOpen&&!waiting&&Button(new Rect(675,364,365,32),"E    /    "+state.options[f.use],true))Send(f.use);
            Label(new Rect(1045,365,160,30),"R report",17,Gold);
        }else Label(new Rect(665,365,540,30),"Tap to walk    /    WASD or arrows    /    E interact    /    R report",17,Gold);
        Label(new Rect(527,397,680,134),state.detail,18,Color.white);
        Label(new Rect(527,532,680,24),"! Job     /     ↑ Exhibit     /     II Statue     /     Inspect to see footprints",15,Gold);
    }
    void DrawCameras(MuseumFloor f){
        Label(new Rect(527,358,680,26),f.cameraStatus,17,Gold);
        for(int i=0;i<Rooms.Length;i++){
            var room=Rooms[i];
            float x=527+228*(i%3),y=386+88*(i/3);
            Box(new Rect(x,y,224,84),new Color(.05f,.16f,.19f));
            Box(new Rect(x+4,y+5,80,74),new Color(.12f,.32f,.34f));
            string names="";
            foreach(var person in f.feed){
                if(!room.Has(person.pos))continue;
                float px=x+4+80*(float)(person.pos.x-room.at.x)/room.w;
                float py=y+5+74*(float)(person.pos.y-room.at.y)/room.h;
                Box(new Rect(px-3,py-3,6,6),person.bag?Gold:Color.cyan);
                names+=(names.Length==0?"":" ")+person.name+(person.bag?"+":"");
            }
            Label(new Rect(x+85,y,138,22),room.name,15,Gold);
            Label(new Rect(x+85,y+22,138,60),names,names.Length>38?11:14,Color.white);
        }
    }
    void DrawStatue(MuseumGrip g){
        var e=Event.current;
        var track=new Rect(230,477,820,54);
        if(!waiting&&!privateOpen&&e.type==EventType.MouseDown&&e.button==0&&track.Contains(e.mousePosition))
            g.dragging=true;
        if(g.dragging&&(e.type==EventType.MouseDown||e.type==EventType.MouseDrag)){
            g.pull=Mathf.Clamp01((e.mousePosition.x-track.x)/track.width);
            e.Use();
        }
        if(e.rawType==EventType.MouseUp)g.Release();
        Label(new Rect(230,365,820,30),"MOVE STATUE    /    "+Room(Statues[g.statue].at),22,Gold);
        Label(new Rect(230,400,820,28),g.helpers+" pulling    /    "+(g.progress/1000f).ToString("0.0")+" of 6 seconds",19,Color.white);
        Box(new Rect(230,437,820,10),new Color(.17f,.27f,.32f));
        Box(new Rect(230,437,820*g.progress/6000f,10),Gold);
        Box(track,new Color(.12f,.23f,.3f));
        Box(new Rect(track.x+track.width*.8f,track.y,track.width*.2f,track.height),new Color(.12f,.54f,.39f));
        Box(new Rect(track.x+g.pull*track.width-12,track.y-4,24,62),Gold);
        Label(new Rect(230,540,820,28),"Drag into green or hold Space. Two players must pull together.",18,Color.white);
    }
}
#endif
