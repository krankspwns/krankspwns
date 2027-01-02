#if UNITY_5_3_OR_NEWER
using UnityEngine;
using static MuseumWorld;

partial class PartyTable {
    bool inspectFloor;
    Texture2D museumFloorArt,museumGuests;
    void DrawGuest(MuseumFloor.Guest person,float x,float y,float scale,bool camera){
        if(!museumGuests)museumGuests=Resources.Load<Texture2D>("Museum/guests");
        Color color=person.down?new Color(1,.4f,.3f):person.own||person.bag?Gold:Color.cyan;
        if(museumGuests){
            int row=person.Row(Time.time,reduce);
            var uv=new Rect(person.look/16f,(15-row)/16f,1/16f,1/16f);
            var dest=new Rect(x-32*scale,y-40*scale,64*scale,64*scale);
            var tint=GUI.color;
            if(person.ghost)GUI.color=new Color(1,1,1,.38f);
            GUI.DrawTextureWithTexCoords(dest,museumGuests,uv);
            GUI.color=tint;
        }else Box(new Rect(x-3,y-3,6,6),color);
        // The overview compresses 28-unit spawn spacing to seven pixels.
        // Keep names in the nearby list until the player zooms in.
        if(camera||(scale<1&&!person.own&&!person.down))return;
        float above=y-(person.down?15:31)*scale-17;
        float labelY=above<0?y+17*scale:above;
        float w=person.name.Length*8+12;
        var plate=new Rect(Mathf.Clamp(x-w/2,0,MuseumFloor.PlanWidth-w),labelY,w,17);
        Box(plate,new Color(.03f,.09f,.13f,.86f));
        Label(plate,person.down?MuseumLabel("Down"):person.name,12,color);
    }
    void DrawMuseumGround(MuseumFloor.Projection plan){
        if(!museumFloorArt)museumFloorArt=Resources.Load<Texture2D>("Museum/floor");
        if(museumFloorArt)
            GUI.DrawTexture(new Rect(plan.left,plan.top,Width*plan.sx,Height*plan.sy),museumFloorArt);
        foreach(var tile in state.map){
            if(tile.w<=0)continue;
            var area=new Rect(plan.left+tile.x*plan.sx,plan.top+tile.y*plan.sy,tile.w*plan.sx,tile.h*plan.sy);
            if(tile.label=="X")Box(area,new Color(.85f,.25f,.2f));
            else if(!museumFloorArt)Box(area,tile.actionPlusOne==0?
                new Color(.33f,.48f,.49f):new Color(.12f,.27f,.32f));
        }
        if(!museumFloorArt)foreach(var o in Obstacles)
            Box(new Rect(plan.X(o.at),plan.Y(o.at),o.w*plan.sx,o.h*plan.sy),new Color(.06f,.13f,.18f));
    }
    partial void DrawFloorPlan(ref bool drawn){
        if(!(state.activity is MuseumFloor f))return;
        drawn=true;
        if(f.feed==null&&!privateOpen){
            if(f.vision==110)Box(new Rect(0,63,1280,197),new Color(.04f,.025f,.13f,.58f));
            DrawMuseumCompass(f);
            DrawGuestLabels(f);
            DrawMuseumStick();
            if(f.attackWait>0){
                var badge=new Rect(30,219,365,36);
                Box(badge,new Color(.38f,.08f,.12f,.95f));
                Label(badge,MuseumWords.Cooldown("Knock out "+f.coolingTarget,f.attackWait),17,Color.white);
            }
            if(f.cameraWait>0){
                var badge=new Rect(885,219,365,36);
                Box(badge,new Color(.03f,.22f,.27f,.95f));
                Label(badge,MuseumWords.Cooldown("CCTV",f.cameraWait),17,Color.white);
            }
            var hint=new Rect(f.cameraWait>0&&f.attackWait==0?42:788,219,450,36);
            if(f.attackWait>0&&f.cameraWait>0)hint.y=175;
            Box(hint,new Color(.03f,.06f,.12f,.86f));
            Label(hint,ShowMuseumStick?language.Pick("Drag to look    •    Stick to walk","拖动观察    •    摇杆移动","拖動觀察    •    搖桿移動"):MuseumLabel("Look    Q / T or drag     •     Walk    WASD"),17,Color.white);
        }
        if(directionsPage<0&&!privateOpen&&f.feed==null&&Button(new Rect(524,364,138,32),inspectFloor?MuseumLabel("Full map"):MuseumLabel("Inspect")))
            inspectFloor=!inspectFloor;
        var plan=FloorCamera(f);
        float sx=plan.sx,sy=plan.sy,left=plan.left,top=plan.top;
        var bounds=new Rect(60,364,MuseumFloor.PlanWidth,MuseumFloor.PlanHeight);
        var e=Event.current;
        if(!privateOpen&&!waiting&&e.type==EventType.MouseDown&&e.button==0&&bounds.Contains(e.mousePosition)){
            var target=plan.World(e.mousePosition.x-bounds.x,e.mousePosition.y-bounds.y);
            e.Use();
            if(target.x>=0&&target.y>=0&&target.x<Width&&target.y<Height){f.target=target;Send(-2);}
        }
        GUI.BeginGroup(bounds);
        DrawMuseumGround(plan);
        DrawMuseumExhibits(f,plan);
        foreach(var tile in state.map){
            if(tile.label=="X"&&tile.w>0){
                Box(new Rect(left+tile.x*sx,top+tile.y*sy,tile.w*sx,tile.h*sy),new Color(.85f,.25f,.2f));
                continue;
            }
            if(tile.w<=0||tile.actionPlusOne==0)continue;
            float x=left+tile.x*sx,y=top+tile.y*sy;
            Box(new Rect(x,y+1,tile.w*sx,19),new Color(.04f,.1f,.14f,.86f));
            Label(new Rect(x,y+1,tile.w*sx,19),MuseumLabel(tile.label),13,Color.white);
        }
        DrawDirections(f,plan);
        foreach(var p in f.route)
            Box(new Rect(left+(float)p.x*sx-2,top+(float)p.y*sy-2,5,5),Color.cyan);
        foreach(var job in f.jobs)DrawMuseumJob(job.symbol,plan.X(job.at),plan.Y(job.at));
        foreach(var print in f.prints){
            float x=left+(float)print.at.x*sx,y=top+(float)print.at.y*sy;
            var color=new Color(.91f,.78f,.49f,print.opacity);
            Box(new Rect(x-2,y-4,4,5),color);
            Box(new Rect(x-1.5f,y+2,3,2),color);
        }
        foreach(var guest in f.guests){
            float x=plan.X(guest.pos),y=plan.Y(guest.pos);
            if(x<0||x>MuseumFloor.PlanWidth||y<0||y>MuseumFloor.PlanHeight)continue;
            DrawGuest(guest,x,y,plan.sx==1?1:.4f,false);
        }
        DrawMuseumSignal(f.impact,plan,true);
        DrawMuseumSignal(f.ping,plan,false);
        GUI.EndGroup();
        if(Event.current.type==EventType.Repaint)museumSignalSample=(f.ping.opacity>0,f.impact.opacity>0);
        if(f.feed!=null){DrawCameras(f);return;}
        if(DrawDestinationPicker(f))return;
        if(f.use>=0){
            if(!privateOpen&&!waiting&&Button(new Rect(675,364,365,32),"E    /    "+MuseumWords.FloorAction(state.options[f.use]),true))Send(f.use);
            Label(new Rect(1045,365,160,30),MuseumLabel("R report"),17,Gold);
        }else Label(new Rect(665,365,540,30),MuseumLabel("Tap to walk    /    WASD or arrows    /    E interact    /    R report"),17,Gold);
        Label(new Rect(527,397,680,125),MuseumWords.FloorSummary(f,state.detail),18,Color.white);
    }
    void DrawCameras(MuseumFloor f){
        Label(new Rect(527,358,680,26),MuseumWords.Cameras(f),17,Gold);
        for(int i=0;i<Rooms.Length;i++){
            var room=Rooms[i];
            float x=527+228*(i%3),y=386+88*(i/3);
            Box(new Rect(x,y,224,84),new Color(.05f,.16f,.19f));
            var lens=new MuseumFloor.Projection(room,80);
            GUI.BeginGroup(new Rect(x+4,y+5,80,74));
            DrawMuseumGround(lens);
            string names="";
            foreach(var person in f.feed){
                if(!room.Has(person.pos))continue;
                float px=Mathf.Clamp(lens.X(person.pos),5,74);
                float py=Mathf.Clamp(lens.Y(person.pos),9,69);
                DrawGuest(person,px,py,.28f,true);
                names+=(names.Length==0?"":" ")+person.name+(person.bag?"+":"");
            }
            Box(new Rect(0,0,80,74),new Color(.47f,.77f,.7f,.07f));
            GUI.EndGroup();
            Label(new Rect(x+85,y,138,22),MuseumLabel(room.name),15,Gold);
            Label(new Rect(x+85,y+22,138,60),names,names.Length>38?11:14,Color.white);
        }
    }
    Texture2D museumStatue;
    void DrawStatue(MuseumGrip g){
        if(!museumStatue)museumStatue=Resources.Load<Texture2D>("Museum/statue");
        var e=Event.current;
        var track=new Rect(230,505,820,54);
        bool begin=e.type==EventType.MouseDown&&track.Contains(e.mousePosition);
        if(e.button==0&&(begin||e.type==EventType.MouseDrag)&&g.Drag((e.mousePosition.x-track.x)/track.width,begin))
            e.Use();
        if(e.rawType==EventType.MouseUp)g.Release();
        Box(new Rect(18,70,1244,718),Ink);
        Label(new Rect(100,93,1080,48),MuseumLabel("MOVE STATUE TOGETHER")+"    /    "+MuseumLabel(Room(Statues[g.statue].at)),30,Gold);
        Label(new Rect(100,147,1080,35),MuseumLabel("Two players must hold their handles in the green zone for six seconds."),21,Color.white);
        float fraction=g.progress/6000f;
        var fill=new Rect(230,355,820*fraction,16);
        Box(new Rect(230,355,820,16),new Color(.027f,.114f,.137f));
        if(museumStatue){
            GUI.DrawTextureWithTexCoords(new Rect(512,156,256,220),museumStatue,new Rect(0,36/256f,1,220/256f));
            if(fraction>0)GUI.DrawTextureWithTexCoords(fill,museumStatue,new Rect(0,9/256f,1,10/256f));
        }else if(fraction>0)Box(fill,Gold);
        Label(new Rect(230,386,820,36),g.helpers+MuseumWords.Pick(" pulling    /    "," 人拉动    /    "," 人拉動    /    ")+(g.progress/1000f).ToString("0.0")+MuseumWords.Pick(" of 6 seconds"," / 6 秒"," / 6 秒"),21,Gold);
        string prompt=!g.Strong?"Pull your handle to the right":g.helpers<2?"Keep holding. Waiting for a helper.":"Pulling together";
        Label(new Rect(230,426,820,42),MuseumLabel(prompt),24,Color.white);
        Box(track,new Color(.12f,.23f,.3f));
        Box(new Rect(track.x+track.width*.8f,track.y,track.width*.2f,track.height),new Color(.12f,.54f,.39f));
        float handle=track.x+g.pull*track.width;
        if(g.pull>0)Box(new Rect(track.x,track.y+24,g.pull*track.width,6),Gold);
        Box(new Rect(handle-14,track.y-6,28,66),Gold);
        for(int i=-1;i<=1;i++)Box(new Rect(handle-7,track.y+26+i*6,14,2),Ink);
        Label(new Rect(230,578,820,40),MuseumLabel("Drag and hold, or hold Space or Right Arrow. Release to let go."),19,Color.white);
        DrawTaskOption("Leave statue",new Rect(465,668,350,64));
    }
}
#endif
