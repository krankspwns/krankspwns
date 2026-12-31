#if UNITY_5_3_OR_NEWER
using UnityEngine;

partial class PartyTable {
    static readonly Color32[] plugs={
        new(239,152,171,255),new(135,215,230,255),new(239,210,131,255),
        new(153,223,178,255),new(195,166,238,255),new(243,177,132,255)
    };
    static readonly Color32[] pads={
        new(231,153,176,255),new(142,222,196,255),new(241,209,132,255),new(156,188,235,255)
    };
    // One reusable mask strip keeps plug and memory shapes independent of font coverage.
    static Texture2D shapes;
    static void Shape(int index,Rect area,Color tint){
        if(!shapes){
            const int size=64;
            shapes=new Texture2D(6*size,size,TextureFormat.RGBA32,false){hideFlags=HideFlags.HideAndDontSave};
            var pixels=new Color32[6*size*size];
            for(int y=0;y<size;y++)for(int x=0;x<size;x++){
                float u=(x-31.5f)/29,v=(y-31.5f)/29,a=Mathf.Abs(u),b=Mathf.Abs(v);
                float angle=Mathf.Repeat(Mathf.Atan2(u,v)+Mathf.PI/5,2*Mathf.PI/5)-Mathf.PI/5;
                float radius=Mathf.Sqrt(u*u+v*v);
                for(int k=0;k<6;k++){
                    bool inside=k switch{
                        0=>a+b<=1,1=>radius<=.94f,2=>v>=-.82f&&a<=(1-v)*.55f,
                        3=>Mathf.Max(a,b)<.82f,
                        4=>radius*(Mathf.Cos(angle)+1.38f*Mathf.Abs(Mathf.Sin(angle)))<=1,
                        _=>Mathf.Min(a,b)<.31f&&Mathf.Max(a,b)<.96f
                    };
                    if(inside)pixels[(y*6+k)*size+x]=new Color32(255,255,255,255);
                }
            }
            shapes.SetPixels32(pixels);shapes.Apply(false,true);
        }
        GUI.color=tint;
        GUI.DrawTextureWithTexCoords(area,shapes,new Rect(index/6f,0,1/6f,1));
        GUI.color=Color.white;
    }
    partial void ReadTaskKeys(ref bool handled){
        if(state.activity is MuseumBallots||state.activity is MuseumFinale){handled=true;return;}
        if(!(state.activity is MuseumTasks m))return;
        handled=true;
        int finish=System.Array.IndexOf(state.options,"Finish");
        if(finish>=0){Send(finish);return;}
        if(Input.GetMouseButton(0)&&Time.realtimeSinceStartup-lastPoll>.3f){Send(-2);return;}
        if(m.task!=2)return;
        int Axis(KeyCode up,KeyCode down)=>(Input.GetKeyDown(up)?1:0)-(Input.GetKeyDown(down)?1:0);
        int x=Axis(KeyCode.RightArrow,KeyCode.LeftArrow),y=Axis(KeyCode.DownArrow,KeyCode.UpArrow);
        if(x==0&&y==0)return;
        m.Scan(m.cursor.x+x*.05,m.cursor.y+y*.05);
        Send(-2);
    }
    void DrawTaskOption(string text,Rect area,bool accent=false){
        int slot=System.Array.IndexOf(state.options,text);
        if(slot>=0&&Button(area,text,accent)&&!waiting)Send(slot);
    }
    void DrawBallots(MuseumBallots board){
        if(board.ledger!=null){
            int rows=(board.ledger.Length+1)/2;
            for(int i=0;i<board.ledger.Length;i++){
                var group=board.ledger[i];
                float x=60+i/rows*584,y=374+i%rows*54;
                Box(new Rect(x,y,574,50),new Color(.09f,.16f,.23f));
                Label(new Rect(x,y,145,50),group.target+"  ("+group.count+")",19,Gold);
                Label(new Rect(x+145,y,425,50),group.voters,17,Color.white);
            }
            DrawTaskOption("Ghost chat",new Rect(465,710,350,52));
            return;
        }
        Label(new Rect(55,366,1170,68),state.detail,20,Color.white);
        for(int i=0;i<board.status.Length;i++){
            var r=new Rect(62+i%6*194,443+i/6*94,184,82);
            string name=state.names[i];
            int slot=System.Array.IndexOf(state.options,name);
            bool selected=name==board.choice;
            Box(r,selected?Gold:slot<0?new Color(.09f,.16f,.23f):new Color(.13f,.26f,.39f));
            Label(new Rect(r.x,r.y+6,r.width,36),name,21,selected?Ink:Color.white);
            Label(new Rect(r.x,r.y+42,r.width,32),board.status[i],16,selected?Ink:Gold);
            if(slot>=0&&!waiting&&GUI.Button(r,GUIContent.none,GUIStyle.none))Send(slot);
        }
        if(!board.eligible)DrawTaskOption("Ghost chat",new Rect(465,659,350,65));
        else if(board.locked)Label(new Rect(260,659,760,64),"Sealed    /    "+board.choice,24,Gold);
        else{
            DrawTaskOption("Skip",new Rect(220,659,260,65),board.choice=="Skip");
            if(board.choice!=null)DrawTaskOption("Seal vote / "+board.choice,new Rect(524,659,510,65),true);
            else Label(new Rect(524,659,510,65),"Select a vote before sealing it",20,Color.white);
        }
    }
    partial void DrawMuseumTask(ref bool handled){
        if(state.activity is MuseumFinale finale){
            handled=true;DrawFinale(finale);return;
        }
        if(state.activity is MuseumBallots board&&!privateOpen){
            handled=true;DrawBallots(board);return;
        }
        if(!(state.activity is MuseumTasks m))return;
        handled=true;
        Box(new Rect(18,70,1244,718),Ink);
        Label(new Rect(100,80,1080,48),state.phase,31,Gold);
        Label(new Rect(80,129,1120,72),state.detail,21,Color.white);
        switch(m.task){
            case 0: DrawWires(m);break;
            case 1: DrawSequence(m);break;
            case 2: DrawScanner(m);break;
            case 3: DrawCircuit(m);break;
        }
        DrawTaskOption(state.options[state.options.Length-1],new Rect(195,701,245,55));
        if(System.Array.IndexOf(state.options,"Finish")>=0)Label(new Rect(840,701,245,55),"Finishing...",21,Gold);
    }
    void DrawWires(MuseumTasks m){
        for(int i=0;i<6;i++){
            int j=m.answers[i];
            if(j<0)continue;
            Color c=plugs[m.target[i]];
            float y=247+i*76,end=247+j*76,bend=510+i*52;
            Box(new Rect(438,y-4,bend-438,8),c);
            Box(new Rect(bend-4,Mathf.Min(y,end)-4,8,Mathf.Abs(y-end)+8),c);
            Box(new Rect(bend,end-4,846-bend,8),c);
        }
        for(int i=0;i<12;i++){
            bool left=i<6;
            int row=i%6,shape=left?m.target[row]:m.right[row];
            var r=new Rect(left?195:842,218+row*76,243,58);
            bool connected=left?m.answers[row]>=0:m.answers.Contains(row);
            if(left&&m.selected==row)Box(new Rect(r.x-5,r.y-5,r.width+10,r.height+10),Color.white);
            Box(r,plugs[shape]);
            Shape(shape,new Rect(r.x+10,r.y+10,38,38),Ink);
            Label(new Rect(r.x+46,r.y,193,r.height),MuseumTasks.Colors[shape]+(connected?"   OK":""),21,Ink);
            if(GUI.Button(r,GUIContent.none,GUIStyle.none)&&!waiting)Send(i);
        }
    }
    void DrawSequence(MuseumTasks m){
        long age=m.watchAge+(long)((Time.realtimeSinceStartup-lastPoll)*1000);
        int active=m.Flash(age);
        for(int i=0;i<4;i++){
            var r=new Rect(355+i%2*290,230+i/2*208,280,198);
            Color c=pads[i];
            Box(r,active==i?c:Color.Lerp(Ink,c,.22f));
            Shape(i,new Rect(r.x+100,r.y+25,80,80),active==i?Ink:c);
            Label(new Rect(r.x,r.y+108,r.width,75),MuseumTasks.Colors[i],active==i&&!reduce?33:25,active==i?Ink:c);
            if(GUI.Button(r,GUIContent.none,GUIStyle.none)&&!waiting&&state.options[0]==MuseumTasks.Colors[0])Send(i);
        }
        DrawTaskOption("Watch again",new Rect(518,701,244,55));
    }
    void DrawScanner(MuseumTasks m){
        var r=new Rect(296,212,688,458);
        Box(r,new Color(.06f,.18f,.22f));
        var grid=new Color(.12f,.28f,.31f);
        for(int i=1;i<12;i++)Box(new Rect(r.x+i*r.width/12,r.y,1,r.height),grid);
        for(int i=1;i<8;i++)Box(new Rect(r.x,r.y+i*r.height/8,r.width,1),grid);
        foreach(int index in m.target){
            var s=MuseumTasks.Spots[index];
            float x=r.x+(float)s.x*r.width,y=r.y+(float)s.y*r.height;
            bool hit=m.answers.Contains(index);
            Box(new Rect(x-19,y-19,38,38),hit?Color.cyan:Gold);
            Label(new Rect(x-19,y-19,38,38),hit?"OK":"+",17,Ink);
        }
        float cx=r.x+(float)m.cursor.x*r.width,cy=r.y+(float)m.cursor.y*r.height;
        Box(new Rect(r.x,cy-1,r.width,2),Color.white);
        Box(new Rect(cx-1,r.y,2,r.height),Color.white);
        var e=Event.current;
        if(!waiting&&e.button==0&&(e.type==EventType.MouseDown||e.type==EventType.MouseDrag)&&r.Contains(e.mousePosition)){
            m.Scan((e.mousePosition.x-r.x)/r.width,(e.mousePosition.y-r.y)/r.height);
            e.Use();Send(-2);
        }
    }
    void DrawCircuit(MuseumTasks m){
        Color track=new Color(.52f,.96f,.76f);
        for(int i=0;i<6;i++){
            float x=310+i%3*220,y=220+i/3*220;
            var r=new Rect(x,y,220,220);
            Box(new Rect(x+2,y+2,216,216),new Color(.09f,.23f,.29f));
            int rotation=m.answers[i];
            void Port(int side){
                switch((side+rotation)%4){
                    case 0:Box(new Rect(x+96,y,28,124),track);break;
                    case 1:Box(new Rect(x+96,y+96,124,28),track);break;
                    case 2:Box(new Rect(x+96,y+96,28,124),track);break;
                    case 3:Box(new Rect(x,y+96,124,28),track);break;
                }
            }
            Port(1);Port(i%3==2?0:3);
            if(GUI.Button(r,GUIContent.none,GUIStyle.none)&&!waiting)Send(i);
        }
        Label(new Rect(218,300,92,60),"IN",22,track);
        Label(new Rect(218,520,92,60),"OUT",22,track);
    }
}
#endif
