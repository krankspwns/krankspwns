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
        if(state.activity is MuseumDiscussion||state.activity is MuseumBallots||state.activity is MuseumFinale){handled=true;return;}
        if(!(state.activity is MuseumTasks m))return;
        handled=true;
        int finish=System.Array.IndexOf(state.options,"Finish");
        if(finish>=0){Send(finish);return;}
        if(Input.GetMouseButton(0)&&Time.realtimeSinceStartup-lastPoll>.3f){Send(-2);return;}
        int Axis(KeyCode up,KeyCode down)=>(Input.GetKeyDown(up)?1:0)-(Input.GetKeyDown(down)?1:0);
        int x=Axis(KeyCode.RightArrow,KeyCode.LeftArrow),y=Axis(KeyCode.DownArrow,KeyCode.UpArrow);
        if(m.task!=2){
            if(Input.GetMouseButtonDown(0))m.focus=-1;
            if(x!=0||y!=0)m.Navigate(x,y);
            if(m.task==1&&Input.GetKeyDown(KeyCode.R)){
                int replay=System.Array.IndexOf(state.options,"Watch again");
                if(replay>=0)Send(replay);
                return;
            }
            if(Input.GetKeyDown(KeyCode.Return)||Input.GetKeyDown(KeyCode.KeypadEnter)||Input.GetKeyDown(KeyCode.Space)){
                int slot=m.Activate();
                if(slot>=0)Send(slot);
            }
            return;
        }
        if(x==0&&y==0)return;
        m.Scan(m.cursor.x+x*.05,m.cursor.y+y*.05);
        Send(-2);
    }
    void DrawTaskOption(string text,Rect area,bool accent=false){
        int slot=System.Array.IndexOf(state.options,text);
        if(slot>=0&&Button(area,MuseumWords.Action(text),accent)&&!waiting)Send(slot);
    }
    void DrawBallots(MuseumBallots board){
        if(board.ledger!=null){
            DrawMuseumVerdict(board);
            return;
        }
        if(language.index!=0){
            Box(new Rect(40,315,1200,50),Ink);
            Label(new Rect(40,315,1200,50),MuseumWords.MeetingClock(board.call,board.seconds,true,state.phase),28,Gold);
        }
        Label(new Rect(55,366,1170,68),MuseumWords.Ballot(board,state.detail),20,Color.white);
        for(int i=0;i<board.status.Length;i++){
            var r=new Rect(62+i%6*194,443+i/6*94,184,82);
            string name=state.names[i];
            int slot=System.Array.IndexOf(state.options,name);
            bool selected=name==board.choice;
            Box(r,selected?Gold:slot<0?new Color(.09f,.16f,.23f):new Color(.13f,.26f,.39f));
            MeetingFace(board.looks[i],new Rect(r.x+3,r.y+10,60,60),board.status[i]=="Out");
            Label(new Rect(r.x+62,r.y+6,r.width-65,36),name,18,selected?Ink:Color.white);
            Label(new Rect(r.x+62,r.y+42,r.width-65,32),MuseumLabel(board.status[i]),16,selected?Ink:Gold);
            if(slot>=0&&!waiting&&GUI.Button(r,GUIContent.none,GUIStyle.none))Send(slot);
        }
        if(!board.eligible)DrawTaskOption("Ghost chat",new Rect(465,659,350,65));
        else if(board.locked)Label(new Rect(260,659,760,64),MuseumLabel("Sealed")+"    /    "+(board.choice=="Skip"?MuseumLabel("Skip"):board.choice),24,Gold);
        else{
            DrawTaskOption("Skip",new Rect(220,659,260,65),board.choice=="Skip");
            if(board.choice!=null)DrawTaskOption("Seal vote / "+board.choice,new Rect(524,659,510,65),true);
            else Label(new Rect(524,659,510,65),MuseumLabel("Select a vote before sealing it"),20,Color.white);
        }
    }
    partial void DrawMuseumTask(ref bool handled){
        if(state.activity is MuseumBriefing briefing){
            handled=true;DrawMuseumBriefing(briefing);return;
        }
        if(privateOpen&&state.activity is MuseumFloor plan&&plan.card!=null){
            handled=true;DrawMuseumPass(plan.card);return;
        }
        if(state.activity is MuseumFloor floor&&floor.grip!=null){
            handled=true;DrawStatue(floor.grip);return;
        }
        if(state.activity is MuseumDiscussion discussion&&!privateOpen){
            handled=true;DrawDiscussion(discussion);MuseumRole();return;
        }
        if(state.activity is MuseumFinale finale){
            handled=true;DrawFinale(finale);return;
        }
        if(state.activity is MuseumBallots board&&!privateOpen){
            handled=true;DrawBallots(board);MuseumRole();return;
        }
        if(state.game=="grand-con"&&state.activity==null&&language.index!=0&&
            (state.phase=="Museum practice"||state.detail=="Task complete"||state.detail=="Time expired")){
            handled=true;
            Box(new Rect(18,305,1244,483),Ink);
            Label(new Rect(40,330,1200,60),MuseumLabel(state.phase),28,Gold);
            Label(new Rect(50,418,1180,86),MuseumLabel(state.detail),23,Color.white);
            float width=1160f/state.options.Length;
            for(int i=0;i<state.options.Length;i++)
                DrawTaskOption(state.options[i],new Rect(60+i*width,566,width-10,72),i==0);
            return;
        }
        if(!(state.activity is MuseumTasks m))return;
        handled=true;
        Box(new Rect(18,70,1244,718),Ink);
        Label(new Rect(100,80,1080,48),MuseumLabel(state.phase),31,Gold);
        Label(new Rect(80,129,1120,72),MuseumWords.Task(state.detail),21,Color.white);
        if(!museumPuzzles)museumPuzzles=Resources.Load<Texture2D>("Museum/puzzles");
        switch(m.task){
            case 0: DrawWires(m);break;
            case 1: DrawSequence(m);break;
            case 2: DrawScanner(m);break;
            case 3: DrawCircuit(m);break;
        }
        DrawTaskOption(state.options[state.options.Length-1],new Rect(195,701,245,55));
        if(m.task!=2&&System.Array.IndexOf(state.options,"Finish")<0)
            Label(new Rect(780,701,453,55),MuseumWords.Pick("Arrows + Enter","方向键 + 回车","方向鍵 + Enter")+
                (m.task==1?MuseumWords.Pick("    R to replay","    R 重播","    R 重播"):""),17,Gold);
        if(System.Array.IndexOf(state.options,"Finish")>=0)Label(new Rect(840,701,245,55),MuseumLabel("Finishing..."),21,Gold);
    }
    Texture2D museumPuzzles;
    void PuzzleStamp(Rect area,int x,int y,int w,int h,Color tint,bool flip=false){
        var saved=GUI.color;
        GUI.color=tint;
        GUI.DrawTextureWithTexCoords(area,museumPuzzles,
            new Rect(x/1024f,1-(y+(flip?0:h))/1024f,w/1024f,(flip?-h:h)/1024f));
        GUI.color=saved;
    }
    void TaskFocus(Rect rect){
        Box(new Rect(rect.x-4,rect.y-4,rect.width+8,rect.height+8),Gold);
        Box(new Rect(rect.x-2,rect.y-2,rect.width+4,rect.height+4),Ink);
    }
    void DrawWires(MuseumTasks m){
        for(int i=0;i<6;i++){
            int j=m.answers[i];
            if(j<0)continue;
            Color c=plugs[m.target[i]];
            var mask=MuseumTasks.WireMask(i,j);
            float top=239+Mathf.Min(i,j)*76;
            PuzzleStamp(new Rect(438,top,404,mask.height),6+mask.column*340,mask.top,328,mask.height,c,mask.reverse);
        }
        for(int i=0;i<12;i++){
            bool left=i<6;
            int row=i%6,shape=left?m.target[row]:m.right[row];
            var r=new Rect(left?195:842,218+row*76,243,58);
            bool connected=left?m.answers[row]>=0:m.answers.Contains(row);
            if(left&&m.selected==row)Box(new Rect(r.x-5,r.y-5,r.width+10,r.height+10),Color.white);
            if(m.focus==i)TaskFocus(r);
            Box(r,plugs[shape]);
            Box(new Rect(r.x+2,r.y+2,r.width-4,r.height-4),connected?Color.Lerp(Ink,plugs[shape],.22f):Ink);
            Shape(shape,new Rect(r.x+10,r.y+10,38,38),plugs[shape]);
            Label(new Rect(r.x+46,r.y,193,r.height),MuseumLabel(MuseumTasks.Colors[shape])+(connected?"   OK":""),21,plugs[shape]);
            if(GUI.Button(r,GUIContent.none,GUIStyle.none)&&!waiting)Send(i);
        }
    }
    void DrawSequence(MuseumTasks m){
        long age=m.watchAge+(long)((Time.realtimeSinceStartup-lastPoll)*1000);
        int active=m.Flash(age);
        if(age<4200||m.RepeatFailed)
            Label(new Rect(355,641,570,49),age<4200?MuseumLabel("WATCH"):MuseumLabel("TRY AGAIN"),22,Gold);
        else for(int j=0;j<m.target.Length;j++){
            var dot=new Rect(538+j*31,656,18,18);
            Shape(1,dot,Gold);
            if(j>=m.answers.Count)Shape(1,new Rect(dot.x+3,dot.y+3,12,12),Ink);
        }
        for(int i=0;i<4;i++){
            var r=new Rect(355+i%2*290,230+i/2*208,280,198);
            Color c=pads[i];
            if(active==i&&!reduce)Box(new Rect(r.x-4,r.y-4,r.width+8,r.height+8),Color.Lerp(Ink,c,.4f));
            if(m.focus==i)TaskFocus(r);
            Box(r,c);
            if(active!=i)Box(new Rect(r.x+3,r.y+3,r.width-6,r.height-6),new Color(.078f,.173f,.192f));
            Shape(i,new Rect(r.x+100,r.y+25,80,80),active==i?Ink:c);
            Label(new Rect(r.x,r.y+108,r.width,75),MuseumLabel(MuseumTasks.Colors[i]),active==i&&!reduce?33:25,active==i?Ink:c);
            if(GUI.Button(r,GUIContent.none,GUIStyle.none)&&!waiting&&state.options[0]==MuseumTasks.Colors[0])Send(i);
        }
        DrawTaskOption("Watch again",new Rect(518,701,244,55));
    }
    void DrawScanner(MuseumTasks m){
        var r=new Rect(296,212,688,458);
        GUI.BeginGroup(r);
        PuzzleStamp(new Rect(0,0,r.width,r.height),0,0,688,458,Color.white);
        for(int i=0;i<m.target.Length;i++){
            int index=m.target[i];
            var s=MuseumTasks.Spots[index];
            float x=(float)s.x*r.width,y=(float)s.y*r.height;
            bool hit=m.answers.Contains(index);
            PuzzleStamp(new Rect(x-48,y-48,96,96),hit?928:864,32,64,64,Color.white);
            Label(new Rect(x-20,y-20,40,40),(i+1).ToString(),18,hit?Color.white:Gold);
        }
        float cx=(float)m.cursor.x*r.width,cy=(float)m.cursor.y*r.height;
        PuzzleStamp(new Rect(cx-96,cy-96,192,192),704,0,128,128,Color.white);
        GUI.EndGroup();
        var e=Event.current;
        if(e.rawType==EventType.MouseUp)m.ReleaseScanner();
        if(!waiting&&e.button==0&&(e.type==EventType.MouseDown||e.type==EventType.MouseDrag)&&
            m.DragScanner((e.mousePosition.x-r.x)/r.width,(e.mousePosition.y-r.y)/r.height,e.type==EventType.MouseDown)){
            e.Use();Send(-2);
        }
    }
    void DrawCircuit(MuseumTasks m){
        Color track=new Color(.56f,.95f,.74f);
        Box(new Rect(295,205,690,470),new Color(.027f,.114f,.145f));
        for(int i=0;i<6;i++){
            float x=310+i%3*220,y=220+i/3*220;
            var r=new Rect(x+4,y+4,212,212);
            if(m.focus==i)TaskFocus(r);
            Box(r,new Color(.216f,.38f,.416f));
            Box(new Rect(x+6,y+6,208,208),new Color(.09f,.2f,.24f));
            var saved=GUI.matrix;
            GUIUtility.RotateAroundPivot(90*m.answers[i],r.center);
            PuzzleStamp(new Rect(x+14,y+14,192,192),784,i%3==2?296:132,160,160,Color.white);
            GUI.matrix=saved;
            if(GUI.Button(r,GUIContent.none,GUIStyle.none)&&!waiting)Send(i);
        }
        Box(new Rect(290,324,12,12),track);
        Box(new Rect(290,544,12,12),track);
        Label(new Rect(195,300,92,60),MuseumLabel("IN"),22,track);
        Label(new Rect(195,520,92,60),MuseumLabel("OUT"),22,track);
    }
}
#endif
