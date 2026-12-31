#if UNITY_5_3_OR_NEWER
using UnityEngine;
using static MuseumWorld;

partial class PartyTable {
    partial void DrawFloorPlan(ref bool drawn){
        if(!(state.activity is MuseumFloor f))return;
        drawn=true;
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
        Label(new Rect(527,365,680,26),"Tap to walk    /    WASD or arrows    /    E job    /    R report",17,Gold);
        Label(new Rect(527,392,680,164),state.detail,18,Color.white);
    }
}
#endif
