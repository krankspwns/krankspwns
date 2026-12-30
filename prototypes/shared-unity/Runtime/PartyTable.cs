using System;
using UnityEngine;
using System.Diagnostics;
using System.Collections.Concurrent;

// One private rules process per practice table. Only the local seat view reaches Unity.
public sealed class PartyTable : MonoBehaviour {
 [Serializable] public class View {
    public string title,phase,detail,secret;
    public string[] options,actors,names;
    public int active=-1;
    public bool train;
 }
 readonly ConcurrentQueue<string> inbox=new();
 Process engine;
 View state;
 AvatarRig[] seats;
 bool waiting,privateOpen;
 string error;
 float sent,changed;
 Vector2 scroll;
 static Color Ink=new Color(.037f,.062f,.12f), Gold=new Color(1,.78f,.34f);
 void Start(){
    Application.targetFrameRate=60;
    try{
       var node=Environment.GetEnvironmentVariable("PARTY_NODE");
       var rules=Environment.GetEnvironmentVariable("PARTY_RULES");
       engine=new Process {StartInfo=new ProcessStartInfo(node,"\""+rules+"\""){
          RedirectStandardInput=true,RedirectStandardOutput=true,UseShellExecute=false
       }};
       engine.StartInfo.EnvironmentVariables.Clear();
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
    try{engine.StandardInput.WriteLine(index);engine.StandardInput.Flush();}
    catch(Exception e){error=e.Message;}
 }
 void OnDestroy(){
    try{engine?.StandardInput.Close();engine?.Dispose();}catch(InvalidOperationException){}
 }
 void OnApplicationFocus(bool focus){if(!focus)privateOpen=false;}
 void Scene(){
    var cam=new GameObject("Portraits").AddComponent<Camera>();
    cam.tag="MainCamera";
    cam.clearFlags=CameraClearFlags.SolidColor;
    cam.backgroundColor=state.train?new Color(.045f,.16f,.17f):new Color(.065f,.095f,.23f);
    cam.orthographic=true;
    cam.orthographicSize=3.55f;
    cam.transform.position=new Vector3(0,-.9f,-10);
    var lamp=new GameObject("Key").AddComponent<Light>();
    lamp.type=LightType.Directional;
    lamp.transform.rotation=Quaternion.Euler(38,-25,0);
    seats=new AvatarRig[state.actors.Length];
    for(int i=0;i<seats.Length;i++){
       var actor=seats[i]=new AvatarRig(state.actors[i]);
       actor.root.position=new Vector3((i-(seats.Length-1)*.5f)*1.95f,.42f,0);
       var plinth=GameObject.CreatePrimitive(state.train?PrimitiveType.Cube:PrimitiveType.Cylinder);
       plinth.transform.position=actor.root.position-Vector3.up*.09f;
       plinth.transform.localScale=new Vector3(1.78f,.09f,1.5f);
       plinth.GetComponent<Renderer>().material.color=state.train?new Color(.44f,.21f,.11f):Gold;
    }
 }
 void Update(){
    if(seats!=null)Camera.main.orthographicSize=3.55f*Mathf.Max(1,1.6f*Screen.height/Screen.width);
    if(Input.GetKeyDown(KeyCode.Escape))privateOpen=false;
    if(inbox.TryDequeue(out var line)){
       waiting=false;changed=Time.time;scroll=Vector2.zero;
       state=JsonUtility.FromJson<View>(line);
       if(seats==null)Scene();
    }
    if(waiting&&Time.realtimeSinceStartup-sent>10)error="Rules process timed out. Check the player log.";
    if(seats==null)return;
    float impact=Mathf.Exp(-4*(Time.time-changed));
    for(int i=0;i<seats.Length;i++){
       float lift=i==state.active?impact:0;
       var a=seats[i];
       a.root.localScale=Vector3.one*(1+.09f*lift);
       a.Joint("Head").localRotation=Quaternion.Euler(3*Mathf.Sin(Time.time*2+i)-14*lift,6*Mathf.Sin(Time.time+i),0);
       a.Joint("Arm_R").localRotation=Quaternion.Euler(-100*lift,0,0);
    }
 }
 static void Box(Rect r, Color c){GUI.color=c;GUI.DrawTexture(r,Texture2D.whiteTexture);GUI.color=Color.white;}
 static void Label(Rect rect,string text,int size,Color c){
    var s=new GUIStyle(GUI.skin.label){fontSize=size,alignment=TextAnchor.MiddleCenter,wordWrap=true,richText=false};
    s.normal.textColor=c;GUI.Label(rect,text,s);
 }
 static bool Button(Rect rect,string text,bool accent=false){
    Box(rect,accent?Gold:new Color(.13f,.26f,.39f));
    Label(rect,text,19,accent?Ink:Color.white);
    return GUI.Button(rect,GUIContent.none,GUIStyle.none);
 }
 void OnGUI(){
    if(error!=null||state==null){GUI.Label(new Rect(20,20,900,90),error??"Setting the table...");return;}
    float scale=Mathf.Min(Screen.width/1280f,Screen.height/800f);
    GUI.matrix=Matrix4x4.TRS(new Vector3((Screen.width-1280*scale)/2,(Screen.height-800*scale)/2,0),Quaternion.identity,new Vector3(scale,scale,1));
    Label(new Rect(0,8,1280,55),state.title,36,Gold);
    for(int i=0;i<seats.Length;i++){
       float x=640+(i-(seats.Length-1)*.5f)*1.95f*800/7.1f;
       Label(new Rect(x-105,259,210,40),state.names[i],20,i==state.active?Gold:Color.white);
    }
    Box(new Rect(18,305,1244,483),Ink);
    Label(new Rect(40,315,1200,50),state.phase,28,Gold);
    scroll=GUI.BeginScrollView(new Rect(55,370,1170,184),scroll,new Rect(0,0,1130,Mathf.Max(184,32*(state.detail.Split('\n').Length+1))));
    Label(new Rect(0,0,1130,Mathf.Max(180,32*(state.detail.Split('\n').Length+1))),state.detail,21,Color.white);
    GUI.EndScrollView();
    if(privateOpen){
       Box(new Rect(18,305,1244,483),Ink);
       Label(new Rect(60,330,1160,344),state.secret,22,Gold);
       if(Button(new Rect(465,690,350,65),"Hide private card",true)) privateOpen=false;
       return;
    }
    if(!String.IsNullOrEmpty(state.secret)&&Button(new Rect(1000,16,235,49),"Private card"))privateOpen=true;
    int count=state.options.Length,cols=count>4?(count+1)/2:count;
    for(int i=0;i<count;i++){
       float w=1160f/cols;
       if(Button(new Rect(60+i%cols*w,574+i/cols*93,w-10,80),state.options[i],i==count-1)&&!waiting)Send(i);
    }
 }
}
