using System;
using UnityEngine;
using System.Diagnostics;
using System.Collections.Concurrent;

// Native practice tables register before the scene loads. Other tables use the legacy bridge.
public sealed partial class PartyTable : MonoBehaviour {
 [Serializable] public class MapItem {public int actionPlusOne;public float x,y,w,h;public string label;}
 [Serializable] public class View {
    public string title,phase,detail,secret,game;
    public bool poll,arcade;
    public MapItem[] map;
    public int[] hits;
    public string[] options,actors,names,cards,routes;
    public int[] handActions;
    public int hiddenCount,drawNumber,shuffleAction=-1,sourceSeat=-1,targetSeat=-1;
    public string pairRank,drawNotice;
    public int selected=-1;
    public int active=-1;
    public bool train;
 }
 public delegate View Step(int index);
 static readonly System.Collections.Generic.Dictionary<string,Func<string,Step>> nativeGames=new();
 public static void Register(string game,Func<string,Step> factory)=>nativeGames[game]=factory;
 Step local;
 View menu,pending;
 void LocalAction(int index){
    if(index==-3&&menu!=null){
       pending=menu;menu=null;local=null;
       return;
    }
    pending=local(index);
    pending.arcade=menu!=null;
 }
 readonly ConcurrentQueue<string> inbox=new();
 Process engine;
 View state;
 AvatarRig[] seats;
 PartyStage stage;
 bool reduce;
 int page;
 float lastPoll;
 string stageKey;
 Camera cam;

 bool waiting,privateOpen;
 string error;
 float sent,changed;
 Vector2 scroll,privateScroll;
 static Color Ink=new Color(.037f,.062f,.12f), Gold=new Color(1,.78f,.34f);
 void Start(){
    Application.targetFrameRate=60;
    try{
       if(nativeGames.TryGetValue(Application.productName,out var factory)){
          local=factory(null);
          Send(-1);
          return;
       }
       var node=Environment.GetEnvironmentVariable("PARTY_NODE");
       var rules=Environment.GetEnvironmentVariable("PARTY_RULES");
       if(string.IsNullOrEmpty(node)||string.IsNullOrEmpty(rules)){
          if(Application.productName=="grand-con"&&nativeGames.TryGetValue("museum-tasks",out var tasks)){
             local=tasks(null);
             Send(-1);
             return;
          }
          if(Application.productName!="arcade")throw new InvalidOperationException("Missing practice module.");
          pending=new View{
             title="THE GAME ROOM",game="arcade",phase="Offline practice",
             detail="Museum tasks only for The Grand Con. Use the desktop launcher for full museum matches, shops and local rooms.",
             actors=new[]{"fox","panda","rabbit","ninja"},names=new[]{"You","Mochi","Pip","Kira"},
             options=new[]{"Crown Clash","Last Train","Hidden Alliance","Last Laugh","Museum tasks","Gallery"},
             routes=new[]{"crown-clash","last-train","bridge","last-laugh","museum-tasks","gallery"}
          };
          foreach(var route in pending.routes)if(!nativeGames.ContainsKey(route))
             throw new InvalidOperationException("Missing practice module: "+route);
          return;
       }
       engine=new Process {StartInfo=new ProcessStartInfo(node,"\""+rules+"\""){
          RedirectStandardInput=true,RedirectStandardOutput=true,UseShellExecute=false
       }};
       engine.StartInfo.EnvironmentVariables.Clear();
       var socket=Environment.GetEnvironmentVariable("PARTY_SOCKET");
       if(!String.IsNullOrEmpty(socket))engine.StartInfo.EnvironmentVariables["PARTY_SOCKET"]=socket;
       engine.OutputDataReceived+=(_,e)=>{if(e.Data!=null)inbox.Enqueue(e.Data);};
       engine.Start();
       engine.BeginOutputReadLine();
       Send(-1);
    }catch(Exception e){error=e.Message;}
 }
 void Send(int index){
    if(waiting)return;
    privateOpen=false;
    waiting=true;
    sent=Time.realtimeSinceStartup;
    try{
       if(local==null&&index>=0&&state?.routes!=null&&index<state.routes.Length&&
          nativeGames.TryGetValue(state.routes[index],out var factory)){
          menu=state;
          local=factory(menu.actors[0]);
          index=-1;
       }
       if(local!=null)LocalAction(index);
       else{engine.StandardInput.WriteLine(index);engine.StandardInput.Flush();}
    }
    catch(Exception e){error=e.Message;}
 }
 void OnDestroy(){
    stage?.Dispose();
    try{if(engine!=null&&!engine.HasExited)engine.StandardInput.Close();engine?.Dispose();}catch(InvalidOperationException){}
 }
 void OnApplicationFocus(bool focus){if(!focus)privateOpen=false;}
 void Scene(){
    cam=new GameObject("Portraits").AddComponent<Camera>();
    cam.tag="MainCamera";
    cam.clearFlags=CameraClearFlags.SolidColor;
    cam.backgroundColor=state.train?new Color(.045f,.16f,.17f):new Color(.065f,.095f,.23f);
    cam.orthographic=true;
    cam.orthographicSize=3.55f;
    cam.transform.position=new Vector3(0,-.9f,-10);
 }
 float SeatScale=>Mathf.Min(1f,5.7f/seats.Length);
 void LayoutStage(){
    string game=state.game??Application.productName;
    string key=game+":"+string.Join(",",state.actors);
    if(stageKey==key)return;
    stageKey=key;
    if(seats!=null)foreach(var old in seats)old.Dispose();
    stage?.Dispose();
    stage=new PartyStage(game);
    seats=new AvatarRig[state.actors.Length];
    for(int i=0;i<seats.Length;i++){
       var actor=seats[i]=new AvatarRig(state.actors[i]);
       actor.root.position=new Vector3((i-(seats.Length-1)*.5f)*1.95f*SeatScale,.42f,0);
       stage.Base(actor.root.position,SeatScale);
    }
 }
 void Update(){
    if(error!=null)return;
    if(seats!=null)cam.orthographicSize=3.55f*Mathf.Max(1,1.6f*Screen.height/Screen.width);
    if(Input.GetKeyDown(KeyCode.Escape))privateOpen=false;
    if(!waiting&&!privateOpen&&state!=null){
       for(int k=0;k<10;k++){
          int slot=page*10+k;
          if(slot<state.options.Length&&Input.GetKeyDown((KeyCode)((int)KeyCode.Alpha0+(k+1)%10))){Send(slot);break;}
       }
       if(page>0&&Input.GetKeyDown(KeyCode.LeftArrow))page--;
       if((page+1)*10<state.options.Length&&Input.GetKeyDown(KeyCode.RightArrow))page++;
    }
    if(pending==null&&inbox.TryDequeue(out var line))pending=JsonUtility.FromJson<View>(line);
    if(pending!=null){
       waiting=false;
       var next=pending;pending=null;
       if(state==null||!state.poll||state.game!=next.game||state.phase!=next.phase){
          changed=Time.time;scroll=Vector2.zero;page=0;privateOpen=false;
       }
       state=next;
       try{if(!cam)Scene();LayoutStage();}
       catch(Exception e){error=e.Message;UnityEngine.Debug.LogException(e);return;}
       lastPoll=Time.realtimeSinceStartup;
    }
    if(waiting&&Time.realtimeSinceStartup-sent>10)error="Rules process timed out. Check the player log.";
    if(seats==null)return;
    if(state.poll&&!waiting&&!privateOpen&&!Input.GetMouseButton(0)&&Time.realtimeSinceStartup-lastPoll>.5f)Send(-2);
    stage.Animate(reduce?0:Time.time);
    float phaseTime=Mathf.Clamp01((Time.time-changed)/.84f);
    stage.Strike(reduce?null:state.hits,seats,phaseTime);
    float t=reduce?0:Time.time;
    float impact=reduce?0:Mathf.Sin(Mathf.Clamp01((Time.time-changed)*2.3f)*Mathf.PI);

    for(int i=0;i<seats.Length;i++){
       float lift=i==state.active?impact:0;
       bool hit=!reduce&&state.hits!=null&&Array.IndexOf(state.hits,i)>=0;
       float recoil=hit?Mathf.Sin(Mathf.Clamp01((phaseTime-.45f)*2)*Mathf.PI):0;
       var a=seats[i];
       a.Joint("Torso").localRotation=Quaternion.Euler(-18*recoil,0,10*recoil);
       a.Joint("Arm_L").localRotation=Quaternion.Euler(-74*recoil,0,0);
       a.root.localScale=Vector3.one*SeatScale*(1+.09f*lift);
       a.Joint("Head").localRotation=Quaternion.Euler(3*Mathf.Sin(t*2+i)-14*lift,6*Mathf.Sin(t+i),0);
       a.Joint("Arm_R").localRotation=Quaternion.Euler(-100*lift,0,0);
    }
 }
 static void Box(Rect r, Color c){GUI.color=c;GUI.DrawTexture(r,Texture2D.whiteTexture);GUI.color=Color.white;}
 static void Label(Rect rect,string text,int size,Color c){
    var s=new GUIStyle(GUI.skin.label){fontSize=size,alignment=TextAnchor.MiddleCenter,wordWrap=true,richText=false};
    s.normal.textColor=c;GUI.Label(rect,text,s);
 }
 static bool Button(Rect rect,string text,bool accent=false){
    var fill=accent?Gold:new Color(.13f,.26f,.39f);
    if(rect.Contains(Event.current.mousePosition))fill=Color.Lerp(fill,Color.white,.13f);
    Box(new Rect(rect.x,rect.y+3,rect.width,rect.height),Color.black);
    Box(rect,fill);
    Box(new Rect(rect.x+2,rect.y,rect.width-4,2),Color.Lerp(fill,Color.white,.32f));
    Label(rect,text,19,accent?Ink:Color.white);
    return GUI.Button(rect,GUIContent.none,GUIStyle.none);
 }
 void DrawHand(){
    int n=state.cards.Length;
    float pitch=Mathf.Min(123,1130f/n);
    float progress=reduce?1:Mathf.Clamp01((Time.time-changed)*3);
    for(int i=0;i<n;i++){
       string code=state.cards[i];
       bool joker=code=="JK";
       string suit=joker?"Joker":code.Substring(code.Length-1);
       string face=joker?"J":code.Substring(0,code.Length-1);
       string mark=suit switch{"S"=>"Spades","D"=>"Diamonds","C"=>"Clubs","H"=>"Hearts",_=>suit};
       var tint=(suit=="D"||suit=="H")?new Color(.73f,.1f,.18f):Ink;
       float x=640+(i-n*.5f)*pitch;
       float y=386+(1-progress)*32-(state.selected==i?14:0);
       Box(new Rect(x+3,y+5,pitch-9,113),Color.black);
       Box(new Rect(x,y,pitch-9,113),state.selected==i?Gold:Color.white);
       Label(new Rect(x,y+10,pitch-9,56),face,35,tint);
       Label(new Rect(x,y+64,pitch-9,24),mark,15,tint);
       int action=state.handActions!=null&&i<state.handActions.Length?state.handActions[i]:
           (state.game??Application.productName)=="crown-clash"&&state.options.Length>=n?i:-1;
       if(!waiting&&!privateOpen&&action>=0&&action<state.options.Length&&GUI.Button(new Rect(x,y,pitch-9,113),GUIContent.none,GUIStyle.none))Send(action);
    }
    Label(new Rect(40,510,1200,46),state.detail,18,Color.white);
 }
 void DrawMap(){
    foreach(var q in state.map){
       float x=66+q.x*.245f,y=365+q.y*.176f;
       if(q.w>0){
          var bounds=new Rect(x,y,q.w*.245f-1,q.h*.176f-1);
          Box(bounds,new Color(.15f,.29f,.37f));
          if(!privateOpen&&!waiting&&q.actionPlusOne>0&&q.actionPlusOne<=state.options.Length&&
             GUI.Button(bounds,GUIContent.none,GUIStyle.none))Send(q.actionPlusOne-1);
          Label(new Rect(x,y+1,q.w*.245f,24),q.label,14,Color.white);
       }else{
          var col=q.label=="You"?Gold:Color.cyan;
          Box(new Rect(x-4,y-4,9,9),col);
          Label(new Rect(x-41,y+3,82,20),q.label,13,col);
       }
    }
    Label(new Rect(510,370,690,184),state.detail,20,Color.white);
 }
 partial void DrawCardTable(ref bool handled);
 void OnGUI(){
    if(error!=null||state==null){GUI.Label(new Rect(20,20,900,90),error??"Setting the table...");return;}
    float scale=Mathf.Min(Screen.width/1280f,Screen.height/800f);
    GUI.matrix=Matrix4x4.TRS(new Vector3((Screen.width-1280*scale)/2,(Screen.height-800*scale)/2,0),Quaternion.identity,new Vector3(scale,scale,1));
    Box(new Rect(0,0,1280,63),Ink);
    if(Button(new Rect(18,10,176,42),reduce?"Motion off":"Motion on"))reduce=!reduce;
    Label(new Rect(324,8,632,55),state.title,30,Gold);
    for(int i=0;i<seats.Length;i++){
       float x=640+(i-(seats.Length-1)*.5f)*1.95f*SeatScale*800/7.1f;
       Box(new Rect(x-102*SeatScale,260,204*SeatScale,37),Ink);
       Label(new Rect(x-105*SeatScale,259,210*SeatScale,40),state.names[i],seats.Length>8?16:20,i==state.active?Gold:Color.white);
    }
    Box(new Rect(18,305,1244,483),Ink);
    Label(new Rect(40,315,1200,50),state.phase,28,Gold);
    if(state.arcade&&!privateOpen&&Button(new Rect(202,10,120,42),menu!=null&&menu.game!="arcade"?"Back":"Games")&&!waiting)Send(-3);
    bool handled=false;
    DrawCardTable(ref handled);
    if(handled)return;
    if(state.map!=null&&state.map.Length>0)DrawMap();
    else if(state.cards!=null&&state.cards.Length>0)DrawHand();
    else {
    var layout=new GUIStyle(GUI.skin.label){fontSize=21,wordWrap=true,richText=false};
    float height=Mathf.Max(180,layout.CalcHeight(new GUIContent(state.detail),1120)+16);
    scroll=GUI.BeginScrollView(new Rect(55,370,1170,184),scroll,new Rect(0,0,1130,height));
    Label(new Rect(0,0,1130,height),state.detail,21,Color.white);
    GUI.EndScrollView();
    }
    if(privateOpen){
       Box(new Rect(18,305,1244,483),Ink);
       var secretStyle=new GUIStyle(GUI.skin.label){fontSize=22,wordWrap=true,richText=false};
       float h=Mathf.Max(336,secretStyle.CalcHeight(new GUIContent(state.secret),1100)+18);
       privateScroll=GUI.BeginScrollView(new Rect(60,330,1160,344),privateScroll,new Rect(0,0,1120,h));
       Label(new Rect(0,0,1120,h),state.secret,22,Gold);
       GUI.EndScrollView();
       if(Button(new Rect(465,690,350,65),"Hide private card",true)) privateOpen=false;
       return;
    }
    if(!waiting&&!String.IsNullOrEmpty(state.secret)&&Button(new Rect(1000,16,235,49),"Private card")){privateScroll=Vector2.zero;privateOpen=true;}
    int total=state.options.Length;
    const int size=10;
    page=Mathf.Clamp(page,0,Mathf.Max(0,(total-1)/size));
    int count=Mathf.Min(size,total-page*size),cols=count>5?(count+1)/2:count;
    for(int i=0;i<count;i++){
       int index=i+page*size;
       float w=1160f/cols;
       if(Button(new Rect(60+i%cols*w,566+i/cols*82,w-10,72),state.options[index],index==total-1)&&!waiting)Send(index);
    }
    if(total>size){
       if(page>0&&Button(new Rect(60,736,210,40),"Previous"))page--;
       Label(new Rect(480,736,320,40),$"{page+1} / {(total+size-1)/size}",18,Gold);
       if((page+1)*size<total&&Button(new Rect(1010,736,210,40),"Next"))page++;
    }
 }
}
