using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using UnityEngine;
using UnityEngine.UI;

// Draws the match screen with Unity UI from one sprite sheet cut out of the web game.
// Pieces are asked for every frame, but an object is only touched when something about it changed.
public sealed class HudPaint
{
    public struct Piece { public Rect uv; public Vector2 size; public Rect at; }
    struct Look { public string text; public Rect uv; public Vector2 pos,size; public float spin; public Color tint; public int font; public bool on; }
    sealed class Slot { public float soft=-1; public RectTransform box; public RawImage art; public Text text; public Image ring; public Shadow shade; public TextRamp ramp; public Look look; }
    sealed class Layer { public Transform arts,texts,rings; public readonly List<Slot> art=new(),text=new(),ring=new(); public int a,t,r; }
    readonly Dictionary<string,Piece> pieces=new();
    readonly Layer[] layers=new Layer[4];
    readonly Canvas canvas; readonly RectTransform root; readonly Texture2D sheet; readonly Font bold,black,title; readonly Sprite discSprite;
    readonly Dictionary<(string,int,int),float> widths=new();
    Layer to;
    public float Soft=.75f; // how dark the lettering's drop shadow is: the web's match HUD has one, its menus hardly do
    public float W=844,H=390,Scale=1;
    public float Pixel=1; // screen pixels in one web pixel
    public float Css=1;   // one web pixel in these units, for sheets the web sizes in pixels
    public bool Desk;     // a large desktop window, where the web shrinks or grows some controls
    // Draws what follows larger or smaller about a point. Zoom() goes back to normal.
    float zx,zy,zk=1;
    public void Zoom(float x=0,float y=0,float k=1){zx=x;zy=y;zk=k;}
    public Rect Bleed; // the whole screen in these units, past any notch
    public readonly JObject Places;
    public bool Has(string name)=>pieces.ContainsKey(name);
    public Piece this[string name]=>pieces[name];

    public HudPaint()
    {
        sheet=Resources.Load<Texture2D>("HUD/sheet");
        bold=Resources.Load<Font>("HUD/Inter700");black=Resources.Load<Font>("HUD/Inter900");title=Resources.Load<Font>("HUD/Lilita");
        var data=JObject.Parse(Resources.Load<TextAsset>("HUD/hud").text);Places=(JObject)data["places"];
        float side=2048;
        foreach(var q in (JObject)data["art"]){
            float V(int i)=>(float)q.Value[i];
            pieces[q.Key]=new Piece{uv=new Rect(V(0)/side,1-(V(1)+V(3))/side,V(2)/side,V(3)/side),at=new Rect(V(4),V(5),V(6),V(7)),size=new Vector2(V(6),V(7))};
        }
        var go=new GameObject("Match screen");canvas=go.AddComponent<Canvas>();canvas.renderMode=RenderMode.ScreenSpaceOverlay;canvas.sortingOrder=10;
        root=Box("Safe area",go.transform);
        for(int i=0;i<4;i++)layers[i]=new Layer{rings=Box("Rings "+i,root),arts=Box("Art "+i,root),texts=Box("Text "+i,root)};
        var d=pieces["disc"].uv;
        discSprite=Sprite.Create(sheet,new Rect(d.x*side,d.y*side,d.width*side,d.height*side),new Vector2(.5f,.5f));
    }
    public void Dispose(){if(canvas)Object.Destroy(canvas.gameObject);}
    static RectTransform Box(string name,Transform parent)
    {
        var box=new GameObject(name).AddComponent<RectTransform>();box.SetParent(parent,false);
        box.anchorMin=box.anchorMax=box.pivot=new Vector2(0,1);box.sizeDelta=Vector2.zero;return box;
    }
    public void Begin()
    {
        var safe=Screen.safeArea;
        Scale=Mathf.Max(.1f,Mathf.Min(safe.height/390,safe.width/730));
        // A large desktop window gets smaller controls, as the web's key-hints layout does (arcade.css, 960 by 580 and up).
#if UNITY_WEBGL && !UNITY_EDITOR
        float css=Mathf.Max(.5f,Screen.dpi/96); // the browser reports 96 for each device pixel in a web pixel
#else
        float css=Screen.dpi>0?Mathf.Max(1,Mathf.Round(Screen.dpi/110)):1;
#endif
        Desk=!Application.isMobilePlatform&&safe.width/css>=960&&safe.height/css>=580;
        if(Desk)Scale*=.8f;
#if !UNITY_WEBGL || UNITY_EDITOR
        if(Application.isMobilePlatform&&Screen.dpi>0)css=Mathf.Max(1,Mathf.Round(Screen.dpi/160));
#endif
        Pixel=css;
        Css=Mathf.Clamp(css/Scale,.6f,1.1f);Zoom();
        W=safe.width/Scale;H=safe.height/Scale;
        if(canvas.scaleFactor!=Scale)canvas.scaleFactor=Scale;
        var corner=new Vector2(safe.x,safe.yMax-Screen.height)/Scale;if(root.anchoredPosition!=corner)root.anchoredPosition=corner;
        Bleed=new Rect(-corner.x,corner.y,Screen.width/Scale,Screen.height/Scale);
        foreach(var l in layers)l.a=l.t=l.r=0;to=layers[0];
    }
    public void Base()=>to=layers[0];
    public void Over()=>to=layers[1];
    // Above Over, for a card opened on top of a sheet.
    public void Top()=>to=layers[2];
    // Above Top, for a confirm step opened over a Top sheet (hd-play-012).
    public void Front()=>to=layers[3];
    // An opaque fill under a panel, so nothing drawn beneath shows through it, as the web's dialogs are solid.
    // The panel's own art drawn dark several times, so the fill has exactly the panel's rounded shape and builds up
    // to nearly opaque; rectangles showed square steps past the round corners (hd-play-013, hd-play-014).
    public void Solid(float x,float y,float w,float h,float edge,Color c){for(int i=0;i<5;i++)Sheet("panel",x,y,w,h,edge,c);}
    public void Finish(){foreach(var l in layers){Rest(l.art,l.a);Rest(l.text,l.t);Rest(l.ring,l.r);}}
    static void Rest(List<Slot> list,int used){for(int i=used;i<list.Count;i++)if(list[i].look.on){list[i].look.on=false;list[i].box.gameObject.SetActive(false);}}
    Slot Take(List<Slot> list,ref int n,Transform parent,int kind)
    {
        if(n==list.Count){
            var s=new Slot{box=Box("",parent)};s.box.pivot=new Vector2(.5f,.5f);
            if(kind==0){s.art=s.box.gameObject.AddComponent<RawImage>();s.art.texture=sheet;s.art.raycastTarget=false;}
            else if(kind==1){
                s.text=s.box.gameObject.AddComponent<Text>();s.text.raycastTarget=false;s.text.supportRichText=false;
                s.text.horizontalOverflow=HorizontalWrapMode.Overflow;s.text.verticalOverflow=VerticalWrapMode.Overflow;
                s.shade=s.box.gameObject.AddComponent<Shadow>();s.shade.effectDistance=new Vector2(0,-1.2f);
            }else{
                s.ring=s.box.gameObject.AddComponent<Image>();s.ring.sprite=discSprite;s.ring.raycastTarget=false;
                s.ring.type=Image.Type.Filled;s.ring.fillMethod=Image.FillMethod.Radial360;s.ring.fillOrigin=(int)Image.Origin360.Top;s.ring.fillClockwise=true;
            }
            list.Add(s);
        }
        var slot=list[n++];if(!slot.look.on){slot.look.on=true;slot.box.gameObject.SetActive(true);}
        return slot;
    }
    static void Place(Slot s,Vector2 pos,Vector2 size,float spin,Color tint)
    {
        if(s.look.pos!=pos){s.look.pos=pos;s.box.anchoredPosition=pos;}
        if(s.look.size!=size){s.look.size=size;s.box.sizeDelta=size;}
        if(s.look.spin!=spin){s.look.spin=spin;s.box.localRotation=Quaternion.Euler(0,0,-spin);}
        s.look.tint=tint;
    }
    void Quad(Rect uv,float x,float y,float w,float h,float spin,Color tint)
    {
        var s=Take(to.art,ref to.a,to.arts,0);
        if(s.look.uv!=uv){s.look.uv=uv;s.art.uvRect=uv;}
        var from=picture?picture:sheet;if(!ReferenceEquals(s.art.texture,from))s.art.texture=from;
        if(s.look.tint!=tint)s.art.color=tint;
        Place(s,new Vector2(zx+(x+w/2-zx)*zk,-(zy+(y+h/2-zy)*zk)),new Vector2(w*zk,h*zk),spin,tint);
    }
    static Color Fade(Color c,float alpha){c.a*=alpha;return c;}
    // Where the web game has it, moved by dx,dy.
    public void Art(string name,float dx=0,float dy=0,float alpha=1,float spin=0)
    {
        if(alpha<=0)return;var p=pieces[name];Quad(p.uv,p.at.x+dx,p.at.y+dy,p.at.width,p.at.height,spin,new Color(1,1,1,alpha));
    }
    public void Put(string name,float x,float y,float w,float h,Color tint,float spin=0){if(tint.a>0)Quad(pieces[name].uv,x,y,w,h,spin,tint);}
    public void Put(string name,float x,float y,float w,float h,float alpha=1)=>Put(name,x,y,w,h,new Color(1,1,1,alpha));
    public void Mid(string name,float x,float y,float w,float h,Color tint,float spin=0)=>Put(name,x-w/2,y-h/2,w,h,tint,spin);
    // Only the part between from and until, 0 to 1 across.
    public void Part(string name,float from,float until,float dx,float dy,Color tint)
    {
        if(until<=from)return;var p=pieces[name];
        Quad(new Rect(p.uv.x+p.uv.width*from,p.uv.y,p.uv.width*(until-from),p.uv.height),p.at.x+dx+p.at.width*from,p.at.y+dy,p.at.width*(until-from),p.at.height,0,tint);
    }
    // A plain box with round corners.
    public void Round(float x,float y,float w,float h,float r,Color tint)
    {
        var p=pieces["disc"].uv;r=Mathf.Min(r,Mathf.Min(w,h)/2);
        float[] X={0,r,w-r,w},Y={0,r,h-r,h},U={0,.49f,.51f,1};
        for(int i=0;i<3;i++)for(int j=0;j<3;j++)if(X[i+1]>X[i]&&Y[j+1]>Y[j])
            Quad(new Rect(p.x+p.width*U[i],p.y+p.height*(1-U[j+1]),p.width*(U[i+1]-U[i]),p.height*(U[j+1]-U[j])),x+X[i],y+Y[j],X[i+1]-X[i],Y[j+1]-Y[j],0,tint);
    }
    // A solid box with round corners whose colour runs from top to bottom through the given stops.
    public void Shade(float x,float y,float w,float h,float r,params Color[] stops)
    {
        Color At(float t){t=Mathf.Clamp01(t)*(stops.Length-1);int i=Mathf.Min((int)t,Mathf.Max(0,stops.Length-2));return stops.Length==1?stops[0]:Color.Lerp(stops[i],stops[i+1],t-i);}
        var p=pieces["disc"].uv;r=Mathf.Min(r,Mathf.Min(w,h)/2);var plain=pieces["white"].uv;
        // The round ends in thin slices, so the colour runs through them too.
        int n=Mathf.Clamp(Mathf.CeilToInt(r/3),1,8);
        for(int end=0;end<2;end++)for(int i=0;i<n;i++){
            float a=r*i/n,b=r*(i+1)/n,top=end==0?a:h-r+a,t=(top+(b-a)/2)/h,v=end==0?a/r*.5f:.5f+a/r*.5f,dv=.5f/n;var c=At(t);
            var left=new Rect(p.x,p.y+p.height*(1-v-dv),p.width*.5f,p.height*dv);
            Quad(left,x,y+top,r,b-a+.3f,0,c);left.x+=p.width*.5f;Quad(left,x+w-r,y+top,r,b-a+.3f,0,c);
            if(w>2*r)Quad(plain,x+r-.3f,y+top,w-2*r+.6f,b-a+.3f,0,c);
        }
        float mid=h-2*r;int rows=mid<=0?0:stops.Length==1?1:Mathf.Clamp(Mathf.CeilToInt(mid/5),1,40);
        for(int i=0;i<rows;i++)Quad(plain,x,y+r+mid*i/rows,w,mid/rows+.4f,0,At((r+mid*(i+.5f)/rows)/h));
    }
    // One quarter of a piece: 0 or 1 across, 0 or 1 down.
    public void Quarter(string name,int across,int down,float dx=0,float dy=0)
    {
        var p=pieces[name];float w=p.uv.width/2,h=p.uv.height/2;
        Quad(new Rect(p.uv.x+w*across,p.uv.y+h*(1-down),w,h),p.at.x+dx+p.at.width/2*across,p.at.y+dy+p.at.height/2*down,p.at.width/2,p.at.height/2,0,Color.white);
    }
    // A round portrait.
    Texture2D faces; string[] faceNames; Texture picture;
    public void Face(string name,float x,float y,float size)
    {
        if(!faces){faces=Resources.Load<Texture2D>("HUD/faces");faceNames=Resources.Load<TextAsset>("HUD/faces").text.Split(' ');}
        int i=System.Array.IndexOf(faceNames,name);if(i<0)i=System.Array.IndexOf(faceNames,"fox");
        Picture(faces,new Rect((i%10*102+1)/1024f,1-(i/10*102+101)/512f,100/1024f,100/512f),x,y,size,size);
    }
    // Any other picture, such as a replay in the guide.
    public void Picture(Texture from,Rect uv,float x,float y,float w,float h){picture=from;Quad(uv,x,y,w,h,0,Color.white);picture=null;}
    // Lets go of a picture that is about to be destroyed.
    public void Forget(Texture gone){foreach(var l in layers)foreach(var s in l.art)if(ReferenceEquals(s.art.texture,gone))s.art.texture=sheet;}
    // A capsule of any width. The round ends keep their shape.
    public void Pill(string name,float x,float y,float w,float h,float alpha=1,float cap=.5f,bool plain=false)=>Pill(name,x,y,w,h,new Color(1,1,1,alpha),cap,plain);
    // The same capsule, tinted, for the lobby's red and team buttons.
    public void Pill(string name,float x,float y,float w,float h,Color tint,float cap=.5f,bool plain=false)
    {
        var p=pieces[name];float k=h/p.size.y,end=Mathf.Min(w/2,h*cap),u=end/(p.size.x*k);
        Quad(new Rect(p.uv.x,p.uv.y,p.uv.width*u,p.uv.height),x,y,end,h,0,tint);
        Quad(new Rect(p.uv.x+p.uv.width*u,p.uv.y,p.uv.width*(plain?.02f:1-2*u),p.uv.height),x+end,y,w-2*end,h,0,tint);
        Quad(plain?new Rect(p.uv.x+p.uv.width*u,p.uv.y,-p.uv.width*u,p.uv.height):new Rect(p.uv.x+p.uv.width*(1-u),p.uv.y,p.uv.width*u,p.uv.height),x+w-end,y,end,h,0,tint);
    }
    // A panel of any size, in nine pieces.
    public void Sheet(string name,float x,float y,float w,float h,float edge)=>Sheet(name,x,y,w,h,edge,Color.white);
    public void Sheet(string name,float x,float y,float w,float h,float edge,Color tint)
    {
        var p=pieces[name];float[] X={0,edge,w-edge,w},Y={0,edge,h-edge,h},U={0,edge/p.size.x,1-edge/p.size.x,1},V={0,edge/p.size.y,1-edge/p.size.y,1};
        for(int i=0;i<3;i++)for(int j=0;j<3;j++)
            Quad(new Rect(p.uv.x+p.uv.width*U[i],p.uv.y+p.uv.height*(1-V[j+1]),p.uv.width*(U[i+1]-U[i]),p.uv.height*(V[j+1]-V[j])),x+X[i],y+Y[j],X[i+1]-X[i],Y[j+1]-Y[j],0,tint);
    }
    public void Ring(float x,float y,float across,float full,Color tint)
    {
        var s=Take(to.ring,ref to.r,to.rings,2);
        if(s.look.tint!=tint)s.ring.color=tint;
        if(s.look.uv.x!=full){s.look.uv.x=full;s.ring.fillAmount=full;}
        Place(s,new Vector2(zx+(x-zx)*zk,-(zy+(y-zy)*zk)),new Vector2(across*zk,across*zk),0,tint);
    }
    // y is the middle of the line. align: 0 starts at x, 1 is centred on it, 2 ends there.
    public void Text(string value,float x,float y,float size,Color tint,int align=1,int weight=1,float spin=0)
    {
        if(string.IsNullOrEmpty(value)||tint.a<=0)return;
        x=zx+(x-zx)*zk;y=zy+(y-zy)*zk;size*=zk;
        var s=Take(to.text,ref to.t,to.texts,1);if(s.ramp&&!ramping)s.ramp.Use(null,0);int whole=Mathf.CeilToInt(size),kind=whole*32+align*8+weight;
        if(s.look.font!=kind){
            s.look.font=kind;s.text.font=weight==0?bold:weight==2?title:black;s.text.fontSize=whole;s.text.fontStyle=weight==3?FontStyle.Italic:FontStyle.Normal;
            s.text.alignment=align==0?TextAnchor.MiddleLeft:align==1?TextAnchor.MiddleCenter:TextAnchor.MiddleRight;
            s.box.pivot=new Vector2(align*.5f,.5f);
        }
        float k=size/whole;if(s.box.localScale.x!=k)s.box.localScale=new Vector3(k,k,1);
        if(s.look.text!=value){s.look.text=value;s.text.text=value;}
        if(s.look.tint!=tint||s.soft!=Soft){s.soft=Soft;s.text.color=tint;s.shade.effectColor=new Color(.02f,.05f,.12f,tint.r+tint.g+tint.b<1.2f?0:Soft*tint.a);}
        Place(s,new Vector2(x,-y),new Vector2(4,size*1.3f),spin,tint);
    }
    bool ramping;
    // Big lettering whose colour runs down through the stops (at, colour), as the web's titles do. Returns where it ends.
    public float Ramp(string value,float x,float y,float size,float gap,int weight,(float at,Color tint)[] stops)
    {
        float soft=Soft;Soft=0;ramping=true;
        foreach(char c in value){
            var one=c.ToString();int mine=to.t;Text(one,x,y,size,Color.white,0,weight);
            if(to.t>mine){var s=to.text[mine];s.ramp=s.ramp?s.ramp:s.box.gameObject.AddComponent<TextRamp>();s.ramp.Use(stops,Mathf.CeilToInt(size*zk));}
            x+=Width(one,size,weight)+gap;
        }
        Soft=soft;ramping=false;return x;
    }
    // Letter-spaced, as the web's small headings are. Returns where the line ends.
    public float Spaced(string value,float x,float y,float size,float gap,Color tint,int weight=1)
    {
        foreach(char c in value){var one=c.ToString();Text(one,x,y,size,tint,0,weight);x+=Width(one,size,weight)+gap;}
        return x;
    }
    public float Width(string value,float size,int weight=1)
    {
        if(widths.TryGetValue((value,0,weight),out float w))return w*size;
        if(widths.Count>600)widths.Clear();
        var font=weight==0?bold:weight==2?title:black;font.RequestCharactersInTexture(value,40);w=0;
        foreach(char c in value)if(font.GetCharacterInfo(c,out var info,40))w+=info.advance/40f;
        widths[(value,0,weight)]=w;return w*size;
    }
    // A text field, for the player's name and the room code.
    public InputField Entry(int longest)
    {
        var box=Box("Entry",root);box.gameObject.AddComponent<RawImage>().color=new Color(0,0,0,.01f);
        var line=Box("Line",box);line.anchorMin=Vector2.zero;line.anchorMax=Vector2.one;line.pivot=new Vector2(.5f,.5f);
        var t=line.gameObject.AddComponent<Text>();t.font=black;t.fontSize=17;t.color=Color.white;t.alignment=TextAnchor.MiddleLeft;t.supportRichText=false;
        var field=box.gameObject.AddComponent<InputField>();field.textComponent=t;field.characterLimit=longest;
        if(!canvas.GetComponent<GraphicRaycaster>())canvas.gameObject.AddComponent<GraphicRaycaster>();
        return field;
    }
    public void Move(InputField field,float x,float y,float w,float h)
    {
        var box=(RectTransform)field.transform;var pos=new Vector2(x,-y);var size=new Vector2(w,h);
        if(box.anchoredPosition!=pos)box.anchoredPosition=pos;if(box.sizeDelta!=size)box.sizeDelta=size;
    }
}
// Recolours a line of text from top to bottom, cutting each letter at the stops so the colours meet where they should.
sealed class TextRamp:BaseMeshEffect
{
    (float at,Color tint)[] stops; float size;
    static readonly List<UIVertex> from=new(),to=new();
    public void Use((float,Color)[] next,float tall){if(ReferenceEquals(stops,next)&&size==tall)return;stops=next;size=tall;if(graphic)graphic.SetVerticesDirty();}
    public override void ModifyMesh(VertexHelper mesh)
    {
        if(!IsActive()||stops==null)return;
        from.Clear();to.Clear();mesh.GetUIVertexStream(from);
        for(int i=0;i+5<from.Count;i+=6){
            UIVertex a=from[i],b=from[i+1],c=from[i+2],d=from[i+4]; // top left, top right, bottom right, bottom left
            float up=.5f-a.position.y/size,low=.5f-d.position.y/size;if(low<=up)continue;
            float t=up;UIVertex l=Mix(a,d,0,up),r=Mix(b,c,0,up);
            for(int k=0;k<=stops.Length;k++){
                float next=k<stops.Length?Mathf.Clamp(stops[k].at,up,low):low;if(next<=t)continue;
                var m=Mix(a,d,(next-up)/(low-up),next);var n=Mix(b,c,(next-up)/(low-up),next);
                to.Add(l);to.Add(r);to.Add(n);to.Add(n);to.Add(m);to.Add(l);l=m;r=n;t=next;
            }
        }
        mesh.Clear();mesh.AddUIVertexTriangleStream(to);
    }
    UIVertex Mix(UIVertex a,UIVertex b,float k,float at)
    {
        var v=a;v.position=Vector3.Lerp(a.position,b.position,k);v.uv0=Vector4.Lerp(a.uv0,b.uv0,k);
        Color c=stops[0].tint;for(int i=1;i<stops.Length;i++)if(at>stops[i-1].at)c=Color.Lerp(stops[i-1].tint,stops[i].tint,(at-stops[i-1].at)/(stops[i].at-stops[i-1].at));
        v.color=c;return v;
    }
}
