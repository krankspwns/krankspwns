#if UNITY_5_3_OR_NEWER
using UnityEngine;
using static MuseumWorld;

partial class PartyTable {
    partial void DrawFloorPlan(ref bool drawn){
        if(!(state.activity is MuseumFloor f))return;
        drawn=true;
        if(f.grip!=null){
            DrawStatue(f.grip);
            return;
        }
        const float left=60,top=364,sx=.265f,sy=.176f;
        var bounds=new Rect(left,top,Width*sx,Height*sy);
        var e=Event.current;
        if(!privateOpen&&!waiting&&e.type==EventType.MouseDown&&e.button==0&&bounds.Contains(e.mousePosition)){
            f.target=new Point((e.mousePosition.x-left)/sx,(e.mousePosition.y-top)/sy);
            e.Use();Send(-2);
        }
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
        foreach(var m in state.map){
            if(m.w>0)continue;
            float x=left+m.x*sx,y=top+m.y*sy;
            var color=m.label=="You"?Gold:m.label=="Down"?new Color(1,.4f,.3f):Color.cyan;
            Box(new Rect(x-4,y-4,9,9),color);
            Label(new Rect(x-40,y>533?y-22:y+3,80,20),m.label,13,color);
        }
        if(f.feed!=null){DrawCameras(f);return;}
        Label(new Rect(527,365,680,26),"Tap to walk    /    WASD or arrows    /    E job    /    R report",17,Gold);
        Label(new Rect(527,392,680,164),state.detail,18,Color.white);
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
