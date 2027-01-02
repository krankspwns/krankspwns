using System;
using System.Collections.Generic;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// One fixed paper coordinate system across window sizes and safe areas.
// The strokes are authoritative. The paper is a lazy display cache for this journey.
sealed class TrainSketch {
    // The web's landscape paper, 764 by 199.
    public const int Width=1080,Height=281;
    public static readonly int[] Colors={0xf4ecd9,0x293248,0xa22d46,0x22745b,0x275fbc,0x7747a8,0x976313};
    sealed class Stroke {
        public int ink;
        public readonly List<(float x,float y)> points=new();
    }
    List<Stroke> strokes=new(),cleared;
    Stroke current;
    int pointer;
    public int ink {get;private set;}=1;
    public bool eraser {get;private set;}
    public bool Drawing=>current!=null;
    public int Count=>strokes.Count;
    public int Version {get;private set;}
    public bool CanUndo=>Count>0||cleared!=null;
    public readonly int[] pixels=new int[Width*Height];
    // Texture rows run bottom to top. Pack the RGBA bytes once per colour.
    static readonly int[] rgba=Array.ConvertAll(Colors,c=>BitConverter.ToInt32(
        new[]{Linear(c>>16),Linear(c>>8),Linear(c),(byte)255},0));
    // The paper is shown in linear light, so its colours are stored that way to match the web's exactly.
    static byte Linear(int c){
        double v=(c&255)/255.0;
        return (byte)Math.Round(255*(v<=.04045?v/12.92:Math.Pow((v+.055)/1.055,2.4)));
    }
    public TrainSketch()=>Array.Fill(pixels,rgba[0]);
    public int At(int x,int y)=>Array.IndexOf(rgba,pixels[(Height-1-y)*Width+x]);
    public void Pen(int color){
        if(color<0||color>=Colors.Length)return;
        Finish();eraser=color==0;
        if(!eraser)ink=color;
    }
    public void Begin(int id,float x,float y){
        if(Drawing||!(x>=0&&y>=0&&x<=Width&&y<=Height))return;
        pointer=id;current=new Stroke{ink=eraser?0:ink};
        strokes.Add(current);cleared=null;
        Move(id,x,y);
    }
    public void Move(int id,float x,float y){
        if(!Drawing||pointer!=id||current.points.Count>=6000||float.IsNaN(x)||float.IsNaN(y))return;
        x=Math.Clamp(x,0,Width);y=Math.Clamp(y,0,Height);
        var points=current.points;
        if(points.Count>0){
            var last=points[points.Count-1];
            float dx=(x-last.x)/Width,dy=(y-last.y)/Height;
            if(dx*dx+dy*dy<=.000001f)return;
        }
        points.Add((x,y));Paint(current,points.Count-1);Version++;
    }
    public void End(int id){if(pointer==id)Finish();}
    public void Finish()=>current=null;
    public void Clear(){
        Finish();
        if(Count==0)return;
        cleared=strokes;strokes=new List<Stroke>();
        Array.Fill(pixels,rgba[0]);Version++;
    }
    public void Undo(){
        Finish();
        if(cleared!=null){strokes=cleared;cleared=null;}
        else if(Count>0)strokes.RemoveAt(Count-1);
        else return;
        Array.Fill(pixels,rgba[0]);
        foreach(var stroke in strokes)for(int i=0;i<stroke.points.Count;i++)Paint(stroke,i);
        Version++;
    }
    void Paint(Stroke stroke,int index){
        var a=stroke.points[Math.Max(0,index-1)];
        var b=stroke.points[index];
        float dx=b.x-a.x,dy=b.y-a.y;
        float r=stroke.ink==0?30:3.3f;
        int steps=(int)Math.Ceiling(Math.Sqrt(dx*dx+dy*dy)/(stroke.ink==0?3:1));
        for(int i=steps==0?0:1;i<=steps;i++){
            float t=steps==0?0:(float)i/steps;
            float x=a.x+t*dx,y=a.y+t*dy;
            for(int row=Math.Max(0,(int)(y-r));row<=Math.Min(Height-1,y+r);row++){
                float delta=row-y;
                if(Math.Abs(delta)>r)continue;
                float side=(float)Math.Sqrt(r*r-delta*delta);
                int first=Math.Max(0,(int)Math.Ceiling(x-side)),last=Math.Min(Width-1,(int)(x+side));
                if(last>=first)Array.Fill(pixels,rgba[stroke.ink],(Height-1-row)*Width+first,last-first+1);
            }
        }
    }
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyTable {
    Texture2D bookPaper;
    partial void TrainOff(){CloseBook();}
    int paperVersion;
    void ReleasePaper(){
        openBook?.FinishSketch();
        if(bookPaper)Destroy(bookPaper);
        bookPaper=null;
    }
    void DrawSketch(TrainSketch sketch){
        var paper=new Rect(100,254,TrainSketch.Width,TrainSketch.Height);
        string T(string en,string zh,string tw)=>language.Pick(en,zh,tw);
        if(Button(new Rect(100,178,110,54),T("Pen","画笔","畫筆"),!sketch.eraser))sketch.Pen(sketch.ink);
        if(Button(new Rect(219,178,115,54),T("Eraser","橡皮擦","橡皮擦"),sketch.eraser))sketch.Pen(0);
        if(Button(new Rect(343,178,110,54),T("Undo","撤销","復原"))&&sketch.CanUndo)sketch.Undo();
        if(Button(new Rect(462,178,210,54),T("Clear drawing","清空画布","清空畫布")))sketch.Clear();
        for(int i=1;i<TrainSketch.Colors.Length;i++){
            float x=699+(i-1)*82;
            var rect=new Rect(x,178,70,54);
            int c=TrainSketch.Colors[i];
            Box(rect,!sketch.eraser&&sketch.ink==i?Gold:Color.white);
            Box(new Rect(x+5,183,60,44),new Color32((byte)(c>>16),(byte)(c>>8),(byte)c,255));
            if(GUI.Button(rect,GUIContent.none,GUIStyle.none)){sketch.Pen(i);Tap();}
        }
        SketchPaper(sketch,paper);
    }
    // The drawing surface itself, at any size.
    const int Pointer=1;
    void SketchPaper(TrainSketch sketch,Rect paper){
        var e=Event.current;
        var p=Vector2.Scale(e.mousePosition-paper.position,new Vector2(TrainSketch.Width/paper.width,TrainSketch.Height/paper.height));
        int id=GUIUtility.GetControlID(FocusType.Passive);
        if(e.type==EventType.MouseDown&&e.button==0&&paper.Contains(e.mousePosition)){
            GUIUtility.hotControl=id;sketch.Begin(Pointer,p.x,p.y);e.Use();
        }else if(sketch.Drawing){
            // The stroke itself says it is under way, whatever number this control has now.
            if(e.type==EventType.MouseDrag){sketch.Move(Pointer,p.x,p.y);e.Use();}
            else if(e.rawType==EventType.MouseUp){sketch.End(Pointer);GUIUtility.hotControl=0;}
        }
        if(e.type!=EventType.Repaint)return;
        // A held pen must not pause the clock while the normal mouse poll is suspended.
        if(openBook!=null&&privateOpen&&state.poll&&!waiting&&Input.GetMouseButton(0)&&
            Time.realtimeSinceStartup-lastPoll>.5f)refreshSoon=true;
        if(sketch.Drawing&&!Input.GetMouseButton(0)){sketch.Finish();GUIUtility.hotControl=0;}
        if(!bookPaper){
            bookPaper=new Texture2D(TrainSketch.Width,TrainSketch.Height,TextureFormat.RGBA32,false,GuiTone.Plain);
            paperVersion=-1;
        }
        if(paperVersion!=sketch.Version){
            bookPaper.SetPixelData(sketch.pixels,0);bookPaper.Apply(false,false);
            paperVersion=sketch.Version;
        }
        GUI.DrawTexture(paper,bookPaper);
    }
}
#endif
