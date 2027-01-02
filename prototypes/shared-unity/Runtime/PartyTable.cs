using System;
using UnityEngine;
using System.Diagnostics;
using System.Collections.Concurrent;

// Native practice tables register before the scene loads. Other tables use the legacy bridge.
public sealed partial class PartyTable : MonoBehaviour {
 readonly ConcurrentQueue<string> inbox=new();
 Process engine;
 View state;
 AvatarRig[] seats;
 PartyStage stage;
 bool reduce;
 int page;
 float lastPoll;
 bool refreshSoon; // asked for while drawing, sent at the start of the next frame
 string stageKey;
 Camera cam;

 bool waiting,privateOpen;
 string error;
 float sent,changed;
 Vector2 scroll,privateScroll;
 static Color Ink=new Color(.037f,.062f,.12f), Gold=new Color(1,.78f,.34f);
 const string PortraitKey="party.guest.avatar.v1";
 GuestPortrait portrait;
 void LoadPortrait(){
    bool enabled=GuestPortrait.Enabled(Application.productName,Environment.GetCommandLineArgs());
    string saved=null;
    if(enabled){
       try{saved=PlayerPrefs.GetString(PortraitKey,"");}
       catch(PlayerPrefsException){UnityEngine.Debug.LogWarning("Guest character unavailable.");}
    }
    portrait=new GuestPortrait(enabled,saved);
 }
 void ConfirmPortrait(View view){
    string id=portrait?.Accept(view);
    if(id==null)return;
    try{
       PlayerPrefs.SetString(PortraitKey,id);
       PlayerPrefs.Save();
    }catch(PlayerPrefsException){
       UnityEngine.Debug.LogWarning("Guest character applies for this session only.");
    }
 }
 partial void StartChecks();
 void Start(){
    Application.targetFrameRate=60;
    // Waiting for other players must not lock the phone and cover the table.
    if(Application.isMobilePlatform)Screen.sleepTimeout=SleepTimeout.NeverSleep;
    InitOptions();
    InitLanguage();
    try{
       if(nativeGames.TryGetValue(Application.productName,out var factory)){
          local=factory(null);
          Send(-1);
          return;
       }
       LoadPortrait();
       var node=Environment.GetEnvironmentVariable("PARTY_NODE");
       var rules=Environment.GetEnvironmentVariable("PARTY_RULES");
       if(string.IsNullOrEmpty(node)||string.IsNullOrEmpty(rules)){
          if(Application.productName!="arcade")throw new InvalidOperationException("Missing practice module.");
          OpenOffline(Environment.GetEnvironmentVariable("PARTY_SOCKET"),portrait.initial);
          StartChecks();
          return;
       }
       engine=new Process {StartInfo=new ProcessStartInfo(node,"\""+rules+"\""){
          RedirectStandardInput=true,RedirectStandardOutput=true,UseShellExecute=false
       }};
       engine.StartInfo.EnvironmentVariables.Clear();
       var socket=Environment.GetEnvironmentVariable("PARTY_SOCKET");
       if(!String.IsNullOrEmpty(socket))engine.StartInfo.EnvironmentVariables["PARTY_SOCKET"]=socket;
       if(portrait.initial!=null)engine.StartInfo.EnvironmentVariables["PARTY_GUEST_AVATAR"]=portrait.initial;
       engine.OutputDataReceived+=(_,e)=>{if(e.Data!=null)inbox.Enqueue(e.Data);};
       engine.Start();
       engine.BeginOutputReadLine();
       Send(-1);
    }catch(Exception e){error=e.Message;}
 }
 [Serializable] sealed class RoomMessage {
    public int index;
    public string editor,text;
 }
 string EncodeAction(int index){
    if(index>=0&&state!=null&&!string.IsNullOrEmpty(state.editor)&&state.submitPlusOne==index+1)
       return JsonUtility.ToJson(new RoomMessage{index=index,editor=state.editor,text=state.draft});
    return index.ToString(System.Globalization.CultureInfo.InvariantCulture);
 }
 void Send(int index){
    if(waiting)return;
    if(leave.Open&&index!=-2)return;
    if(leave.Begin(state,index)){
       releaseInput=true;
       return;
    }
    SubmitAction(index);
 }
 // For a page that has already asked.
 void LeaveNow(int index){
    if(waiting)return;
    leave.Cancel();releaseInput=true;SubmitAction(index);
 }
 void ConfirmLeave(){
    if(!waiting&&leave.Confirm(state,out int index))SubmitAction(index);
 }
 void DrawLeave(){
    if(panelLayout)Box(new Rect(0,0,1280,720),new Color(.01f,.02f,.05f,.76f));else Fill(new Rect(-900,-400,3080,1600),0x080915,0,.76f);
    Pane(new Rect(236,193,808,334));
    if(panelLayout)Box(new Rect(236,193,808,4),Gold);
    bool practice=!state.localRoom;
    Label(new Rect(260,225,760,70),practice?
       language.Pick("End this practice?","结束本次练习？","結束本次練習？"):
       language.Pick("Leave this room?","离开此房间？","離開此房間？"),34,Gold);
    Label(new Rect(260,304,760,68),practice?
       language.Pick("Your progress at this table will be lost.","本桌练习进度将丢失。","本桌練習進度將遺失。"):
       language.Pick("You will give up your seat. Room timers keep running.","离开将放弃座位。房间计时仍在继续。","離開將放棄座位。房間計時仍在繼續。"),22,Color.white);
    if(Button(new Rect(306,408,320,70),language.Pick("Stay   (Esc)","留下   (Esc)","留下   (Esc)"),true)){leave.Cancel();return;}
    if(Button(new Rect(654,408,320,70),practice?language.Pick("End practice","结束练习","結束練習"):
       language.Pick("Leave room","离开房间","離開房間")))ConfirmLeave();
 }
 void SubmitAction(int index){
    if(index!=-2||state?.refreshPrivate!=true)privateOpen=false;
    waiting=true;
    sent=Time.realtimeSinceStartup;
    try{
       portrait?.Begin(state,index);
       if(!RouteSeat(state,index,EncodeAction)&&!Dispatch(state,index)){
          engine.StandardInput.WriteLine(EncodeAction(index));
          engine.StandardInput.Flush();
       }
    }
    catch(Exception e){error=e.Message;}
 }
 partial void DrawVoice();
 partial void StopVoice();
 partial void PollVoice();
 partial void TickSpeech();
 partial void ReleaseStation();
 partial void ResetSpeech();
 // Both tables can be in one player, so each has its own frame and clean-up step.
 partial void CrownFrame();
 partial void TrainFrame();
 partial void CrownOff();
 partial void TrainOff();
 void LateUpdate(){CrownFrame();TrainFrame();}
 void OnDisable(){CrownOff();TrainOff();}
 void OnDestroy(){
    ReleaseStation();
    ResetSpeech();StopVoice();
    CloseGear();DisposePracticePiece();
    DisposeOptions();
    if(tableFont)Destroy(tableFont);
    ClearPhotos();
    seat?.Dispose();
    foreach(var mark in marks)if(mark)Destroy(mark);
    UpdateActivity(null,false);
    UpdateArena(null,false);
    UpdateHunt(null,false);
    stage?.Dispose();
    if(seats!=null)foreach(var seat in seats)seat?.Dispose();
    try{if(engine!=null&&!engine.HasExited)engine.StandardInput.Close();engine?.Dispose();}catch(InvalidOperationException){}
 }
 readonly TablePrivacy privacy=new();
 readonly PracticeGuide guide=new();
 bool turnHints;
 string turnHint;
 float checkTableUntil;
 string HeaderTitle=>turnHints&&CanGuide&&turnHint!=null?language.Guide(turnHint):state.title;
 bool CanGuide=>local!=null&&!privateOpen&&PracticeGuide.Find(state?.game)!=null;
 void OpenGuide(){
    if(!CanGuide)return;
    guide.Show(state.game);
    releaseInput=true;
 }
 void ReadGuideKeys(){
    if(Input.GetKeyDown(KeyCode.LeftArrow))guide.Go(guide.Index-1);
    else if(Input.GetKeyDown(KeyCode.RightArrow))guide.Go(guide.Index+1);
    else if(Input.GetKeyDown(KeyCode.Alpha1))guide.Choose(0);
    else if(Input.GetKeyDown(KeyCode.Alpha2))guide.Choose(1);
    else if(Input.GetKeyDown(KeyCode.Alpha3))guide.Choose(2);
 }
 void DrawExample(){
    var ex=guide.Active;
    Label(new Rect(80,98,1120,44),string.Format(language.Guide("Example {0} of 3     /     {1} solved"),guide.Index+1,guide.Solved),22,Gold);
    Box(new Rect(80,155,1120,142),new Color(.09f,.17f,.27f));
    Label(new Rect(135,159,1010,134),language.Guide(ex.prompt),28,Color.white);
    bool solved=guide.Answer==ex.correct;
    for(int i=0;i<3;i++){
       var rect=new Rect(80+i*380,322,360,90);
       if(Button(rect,(i+1)+"    "+language.Guide(ex.choices[i]),guide.Answer==i)&&!solved)guide.Choose(i);
    }
    if(guide.Answer>=0){
       solved=guide.Answer==ex.correct;
       Color tone=solved?new Color(.45f,1,.76f):new Color(1,.74f,.56f);
       Label(new Rect(80,430,1120,44),language.Guide(solved?"Correct":"Try another answer"),24,tone);
       Label(new Rect(110,474,1060,80),language.Guide(ex.reason),22,Color.white);
    }else Label(new Rect(80,440,1120,90),language.Guide("Choose an answer or press 1, 2 or 3. Your table is unchanged."),21,Color.white);
    for(int i=0;i<3;i++)if(Button(new Rect(523+i*82,568,70,48),(i+1).ToString(),guide.Index==i))guide.Go(i);
    if(Button(new Rect(80,568,260,48),language.Guide(guide.Index==0?"Overview":"Back")))guide.Go(guide.Index-1);
    if(Button(new Rect(940,568,260,48),language.Guide(guide.Index==2?"Overview":"Next")))guide.Go(guide.Index==2?-1:guide.Index+1);
 }
 void DrawGuide(){
    var page=guide.Current;
    if(panelLayout)Box(new Rect(0,0,1280,800),Ink);else Fill(new Rect(-900,-400,3080,1600),0x101122);
    DrawLanguage();
    Label(new Rect(290,34,700,56),language.Guide(page.title),36,Gold);
    if(guide.Active!=null)DrawExample();
    else DrawOverview(page);
    Label(new Rect(80,628,1120,46),language.Guide("Timers keep running. Esc or F1 returns to play. Use arrows to change pages."),19,Color.white);
    if(Button(new Rect(70,690,358,68),language.Guide(turnHints?"Turn hints on":"Turn hints off"),turnHints))turnHints=!turnHints;
    if(Button(new Rect(461,690,358,68),language.Guide(guide.Active==null?"Try examples":"Rules overview")))
       guide.Go(guide.Active==null?0:-1);
    if(Button(new Rect(852,690,358,68),language.Guide("Return to table"),true))guide.Close();
 }
 void DrawOverview(PracticeGuide.Page page){
    Label(new Rect(54,98,1172,72),language.Guide(page.goal),24,Color.white);
    // Three steps as a rule. A fourth shares the same space.
    float pitch=438f/Mathf.Max(3,page.steps.Length),tall=pitch-(page.steps.Length>3?8:14);
    for(int i=0;i<page.steps.Length;i++){
       var step=page.steps[i];
       float y=186+pitch*i;
       if(panelLayout)Box(new Rect(80,y,1120,tall),new Color(.09f,.17f,.27f));else Tile(new Rect(80,y,1120,tall),Plum,Rim,16);
       if(panelLayout)Box(new Rect(80,y,5,tall),Gold);else Fill(new Rect(80,y+18,5,tall-36),Champagne,2.5f);
       Label(new Rect(100,y+8,306,tall-16),(i+1)+"   "+language.Guide(step.heading),22,Gold);
       Label(new Rect(420,y+6,750,tall-12),language.Guide(step.text),21,Color.white);
    }
 }
 bool releaseInput;
 void CoverTable(){
    ResetSpeech();StopVoice();
    CancelRotation();
    privateOpen=false;
    guide.Close();
    leave.Cancel();
    privacy.Cover();
    ApplySound();
    releaseInput=true;
 }
 void OnApplicationFocus(bool focus){
    privacy.Focus(focus);
    if(!focus)CoverTable();
 }
 void OnApplicationPause(bool paused){
    privacy.Pause(paused);
    if(paused)CoverTable();
 }
 static TableDisplay Display(){
    Rect area=Screen.safeArea;
    return new TableDisplay(Screen.width,Screen.height,area.x,area.y,area.width,area.height);
 }
 void FitCamera(){
    var display=Display();
    cam.orthographicSize=display.halfHeight;
    cam.transform.position=new Vector3(display.cameraX,display.cameraY,-10);
 }
 void Scene(){
    cam=new GameObject("Portraits").AddComponent<Camera>();
    cam.tag="MainCamera";
    cam.clearFlags=CameraClearFlags.SolidColor;
    cam.backgroundColor=state.train?new Color(.045f,.16f,.17f):new Color(.065f,.095f,.23f);
    cam.orthographic=true;
    FitCamera();
 }
 float SeatScale=>Mathf.Min(1f,5.7f/seats.Length);
 void LayoutStage(){
    string game=state.game??Application.productName;
    int accessory=PracticeAccessory(state);
    string key=game+":"+state.practiceSeat+":"+accessory+":"+string.Join(",",state.actors);
    if(stageKey==key)return;
    stageKey=key;CloseGear();DisposePracticePiece();
    ClearPhotos();
    CancelRotation();turnAngle=0;
    previewAge=0;
    if(state.fitting==0){compareLooks=false;closeLook=false;previewClip=0;}
    cam.backgroundColor=state.train?new Color(.045f,.16f,.17f):new Color(.065f,.095f,.23f);
    if(seats!=null)foreach(var old in seats)old.Dispose();
    stage?.Dispose();
    stage=new PartyStage(game);
    seats=new AvatarRig[state.actors.Length];
    for(int i=0;i<seats.Length;i++){
       // The card table seats its players in the web's studio light (AvatarStudio.cs).
       var studio=state.game=="crown-clash"&&state.fitting==0&&AvatarStudio.For(state.actors[i])!=null?AvatarStudio.Surface():null;
       var actor=seats[i]=studio?new AvatarRig(state.actors[i],studio):new AvatarRig(state.actors[i]);
       if(studio)actor.Seated(state.actors[i]);
       actor.root.position=new Vector3((i-(seats.Length-1)*.5f)*1.95f*SeatScale,.42f,0);
       if(state.fitting>0)actor.PreparePreview(state.actors[i]);
       stage.Base(actor.root.position,state.fitting>0?actor.root.localScale.x:SeatScale);
    }
    DressPracticeSeat(state.practiceSeat,accessory);
 }
 partial void ReadBridgeKeys(ref bool handled);
 partial void ReadTrainKeys(ref bool handled);
 void Update(){
    FollowRoom();TickSpeech();PollVoice();
    if(error!=null)return;
    if(cam)FitCamera();
    bool escape=Input.GetKeyDown(KeyCode.Escape);
    bool help=Input.GetKeyDown(KeyCode.F1);
    if(escape){sheet=null;CancelRotation();CloseGear();leave.Cancel();privateOpen=false;guide.Close();}
    else if(help&&!leave.Open&&!privacy.Hidden){
       if(guide.Open)guide.Close();
       else OpenGuide();
    }
    else if(guide.Open&&!privacy.Hidden)ReadGuideKeys();
    if(sheet==null&&!escape&&!help&&!fittingDrag.Active&&!leave.Open&&!guide.Open&&!privacy.Hidden&&!waiting&&!privateOpen&&state!=null){
       bool taskInput=false;ReadTrainKeys(ref taskInput);
       if(!taskInput)ReadBridgeKeys(ref taskInput);
       bool ownsArrows=taskInput||state.fitting>0;
       if(state.fitting>0)taskInput|=FittingKeys();
       if(!taskInput&&state.draft==null)for(int k=0;k<10;k++){
          int slot=page*10+k;
          if(slot<state.options.Length&&Input.GetKeyDown((KeyCode)((int)KeyCode.Alpha0+(k+1)%10))){Send(slot);break;}
       }
       if(!ownsArrows&&state.draft==null&&page>0&&Input.GetKeyDown(KeyCode.LeftArrow))page--;
       if(!ownsArrows&&state.draft==null&&(page+1)*10<state.options.Length&&Input.GetKeyDown(KeyCode.RightArrow))page++;
    }
    // Refresh before reading the answer: a native table replies at once, so no button
    // is ever drawn while "waiting" and a tap cannot fall into a refresh.
    if(state!=null&&seats!=null&&!waiting&&pending==null&&(refreshSoon||state.poll&&(!privateOpen||state.refreshPrivate)&&
       TableInput.CanPoll(state.game,state.roomActivity,Input.GetMouseButton(0),Input.GetMouseButtonUp(0))&&
       (Time.realtimeSinceStartup-lastPoll>(state.map!=null&&state.map.Length>0?.1f:.5f)||state.localRoom&&RoomWeb.Current?.news==true))){refreshSoon=false;Send(-2);}
    if(waiting&&seat!=null)ReadSeat(line=>JsonUtility.FromJson<View>(line),Time.realtimeSinceStartup-sent>9);
    if(pending==null&&inbox.TryDequeue(out var line))pending=JsonUtility.FromJson<View>(line);
#if UNITY_WEBGL && !UNITY_EDITOR
    if(pending!=null&&!ModelsReady(pending.actors))return;
#endif
    if(pending!=null){
       waiting=false;
       var next=pending;pending=null;
       ConfirmPortrait(next);
       next.RestoreEditor(state);
       if(!next.localRoom||state?.game!=next.game)checkTableUntil=0;
       if(next.localRoom&&next.unconfirmedAction)checkTableUntil=Time.realtimeSinceStartup+6;
       BindRoomActivity(next);
       BindCrownRoom(next);
       PlayCards(next);
       if(state==null||(!state.poll&&!(privateOpen&&next.refreshPrivate))||state.game!=next.game||state.phase!=next.phase){
          changed=Time.time;scroll=Vector2.zero;page=0;privateOpen=false;
       }
       if(state?.game!=next.game||local==null)guide.Close();
       if(state?.game!=next.game||local==null)turnHints=false;
       turnHint=local==null?null:PracticeGuide.Hint(next.game,next.phase,next.options,
           next.map?.Length>0,next.handActions!=null,next.draft!=null);
       if(!leave.Valid(next))leave.Cancel();
       state=next;
       try{if(!cam)Scene();LayoutStage();}
       catch(Exception e){error=e.Message;UnityEngine.Debug.LogException(e);return;}
       lastPoll=Time.realtimeSinceStartup;
    }
    if(waiting&&Time.realtimeSinceStartup-sent>10)error="Rules process timed out. Check the player log.";
    UpdateActivity(state?.activity,!leave.Open&&!guide.Open&&!privacy.Hidden&&!waiting&&!privateOpen);
    UpdateArena(state?.activity,!leave.Open&&!guide.Open&&!privacy.Hidden&&!waiting&&!privateOpen);
    UpdateHunt(state?.activity,!leave.Open&&!guide.Open&&!privacy.Hidden&&!waiting&&!privateOpen);
    if(seats==null)return;
    stage.Animate(reduce?0:Time.time);
    float elapsed=Time.time-changed;
    int[] targets=state.hits;
    bool customStrike=false;
    PrepareShowdown(ref targets,ref elapsed,ref customStrike);
    float phaseTime=Mathf.Clamp01(elapsed/.84f);
    stage.Strike(customStrike||reduce||elapsed<0?null:targets,state.champions,seats,phaseTime,SeatScale);
    float t=reduce?0:Time.time;
    float impact=reduce?0:Mathf.Sin(Mathf.Clamp01(elapsed*2.3f)*Mathf.PI);

    for(int i=0;i<seats.Length;i++){
       if(state.fitting>0){
           if(gear!=null){RotateGear(Time.unscaledDeltaTime);continue;}
           var model=seats[i];
           float delta=reduce||privacy.Hidden||compareLooks?0:Time.deltaTime;
           model.Preview(ref previewClip,ref previewAge,delta,reduce);
           model.root.localRotation=Quaternion.Euler(0,turnAngle,0);
           continue;
       }
       bool leads=state.champions==null?i==state.active:Array.IndexOf(state.champions,i)>=0;
       float lift=leads?impact:0;
       bool hit=!reduce&&targets!=null&&Array.IndexOf(targets,i)>=0;
       float recoil=hit?Mathf.Sin(Mathf.Clamp01((phaseTime-.45f)*2)*Mathf.PI):0;
       var a=seats[i];
       if(a.studio!=null)continue;
       a.Joint("Torso").localRotation=Quaternion.Euler(-18*recoil,0,10*recoil);
       a.Joint("Arm_L").localRotation=Quaternion.Euler(-74*recoil,0,0);
       a.root.localScale=Vector3.one*SeatScale*(1+.09f*lift);
       a.Joint("Head").localRotation=Quaternion.Euler(3*Mathf.Sin(t*2+i)-14*lift,6*Mathf.Sin(t+i),0);
       a.Joint("Arm_R").localRotation=Quaternion.Euler(-100*lift,0,0);
    }
    CheerStandings();
    AnimateTrain();
 }
 // Joker Bomb's first screen, lobby and results (joker-bomb/Native/BombLobby.cs and BombResults.cs).
 partial void CheerStandings();
 partial void DrawResults(ref bool drawn);
 partial void AnimateTrain();
 // A game drawing its own scene behind the seats can hide the portrait name plates.
 partial void SeatPlates(ref bool show);
 // The strip behind the buttons. Joker Bomb fills a wide screen, so its strip is as wide, in its own plum.
 void GameBar(float h){
    if(state.game!="joker-bomb"){TopBar(h);return;}
    Fill(new Rect(-900,0,3080,h),0x1c0b2e);Fill(new Rect(-900,h-2,3080,2),0xb9862f);
 }
 static void Box(Rect r, Color c){GUI.color=c;GUI.DrawTexture(r,Texture2D.whiteTexture);GUI.color=Color.white;}
 static void Label(Rect rect,string text,int size,Color c){
    var s=new GUIStyle(GUI.skin.label){fontSize=size,alignment=TextAnchor.MiddleCenter,wordWrap=true,richText=false};
    if(tableFont)s.font=tableFont;else if(!panelLayout)s.font=inter?inter:inter=Resources.Load<Font>("Legacy/Inter");
    s.normal.textColor=c;GUI.Label(rect,text,s);
 }
 // A game can draw its own buttons. press: -1 if it did not, otherwise whether it was pressed.
 partial void GameButton(Rect rect,string text,bool accent,ref int press);
 bool Button(Rect rect,string text,bool accent=false){
    int press=-1;GameButton(rect,text,accent,ref press);if(press>=0)return press>0;
    if(!panelLayout&&state?.game!="crown-clash"&&state?.game!="last-train")
        return WebButton(rect,text,accent?Champagne:0x2a2c4a,accent?0x2b2008:Ice,19,accent?0xffe7b0:Rim);
    if(state!=null&&(state.game=="crown-clash"||state.game=="last-train"))
        return WebButton(rect,text,accent?0xf7d78c:0x213451,accent?Navy:Ice,20,accent?0xffefbd:0x52688a);
    var fill=accent?Gold:new Color(.13f,.26f,.39f);
    if(rect.Contains(Event.current.mousePosition))fill=Color.Lerp(fill,Color.white,.13f);
    Box(new Rect(rect.x,rect.y+3,rect.width,rect.height),Color.black);
    Box(rect,fill);
    Box(new Rect(rect.x+2,rect.y,rect.width-4,2),Color.Lerp(fill,Color.white,.32f));
    Label(rect,text,19,accent?Ink:Color.white);
    if(!GUI.Button(rect,GUIContent.none,GUIStyle.none))return false;
    Tap();
    return true;
 }
 void DrawHand(){
    bool drawn=false;DrawBridgeHand(ref drawn);if(drawn)return;
    int n=state.cards.Length;
    float pitch=Mathf.Min(123,1130f/n);
    bool crown=n==7&&(state.game??Application.productName)=="crown-clash";
    float progress=reduce?1:Mathf.Clamp01((Time.time-changed)*3);
    for(int i=0;i<n;i++){
       string code=state.cards[i];
       bool selected=state.selected==i;
       float x=(crown?CardArt.CrownCenter(i):CardArt.Center(i,n,pitch))-(pitch-9)/2;
       float y=386+(1-progress)*6-(selected?14:0);
       var slot=new Rect(x,y,pitch-9,113);
       DrawFace(slot,code,selected?Gold:Ink,selected?Color.Lerp(Color.white,Gold,.28f):Color.white);
       int action=state.handActions!=null&&i<state.handActions.Length?state.handActions[i]:
           (state.game??Application.productName)=="crown-clash"&&state.options.Length>=n?i:-1;
       if(!waiting&&!privateOpen&&action>=0&&action<state.options.Length&&GUI.Button(slot,GUIContent.none,GUIStyle.none))Send(action);
    }
    Label(new Rect(40,510,1200,46),state.detail,18,Color.white);
 }
 partial void DrawTrainCorridor(ref bool drawn);
 void DrawMap(){
    bool drawn=false;DrawTrainCorridor(ref drawn);if(drawn)return;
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
 partial void UpdateActivity(object activity,bool interactive);
 partial void DrawActivity(ref bool playing);
 // Joker Bomb's 3D arena (joker-bomb/Native/BombTable.cs).
 partial void UpdateArena(object activity,bool interactive);
 partial void DrawArena(ref bool playing);
 // Museum Hide and Seek's 3D museum (museum-hide/Native/HuntTable.cs).
 partial void UpdateHunt(object activity,bool interactive);
 partial void DrawHunt(ref bool playing);
 partial void DrawBriefing(ref bool drawn);
 partial void DrawTrainBallot(ref float inset);
 partial void DrawTrainChoices(ref bool handled);
 partial void DrawBridgeChoices(ref bool handled);
 partial void DrawBridgeHand(ref bool drawn);
 partial void PrepareShowdown(ref int[] targets,ref float elapsed,ref bool customStrike);
 partial void DrawCrownPanel(ref bool handled);
 partial void DrawBridgeReview(ref bool handled);
 void OnGUI(){
    var display=Display();
    if(privacy.Hidden){
       Box(new Rect(0,0,Screen.width,Screen.height),Ink);
    }
    if(releaseInput){
       GUIUtility.keyboardControl=0;GUIUtility.hotControl=0;releaseInput=false;
    }
    GUI.matrix=Matrix4x4.TRS(new Vector3(display.x,display.y,0),Quaternion.identity,new Vector3(display.scale,display.scale,1));
    if(privacy.Hidden){
       Label(new Rect(220,270,840,90),Caption("Table hidden"),38,Gold);
       Label(new Rect(220,360,840,60),Caption("Turn timers keep running."),22,Color.white);
       if(privacy.CanReveal&&Button(new Rect(465,460,350,76),Caption("Show table"),true)){privacy.Reveal();ApplySound();}
       return;
    }
    if(error!=null||state==null){GUI.Label(new Rect(20,20,900,90),error??"Setting the table...");return;}
    if(leave.Open){DrawLeave();return;}
    if(guide.Open){DrawGuide();return;}
    bool playing=false;DrawActivity(ref playing);if(playing)return;
    DrawArena(ref playing);if(playing)return;
    DrawHunt(ref playing);if(playing)return;
    if(LegacyScreen())return;
    FrameTable();
    GameBar(63);
    if(openTools!=null&&Button(new Rect(284,10,108,42),"Back",true)){openTools=null;return;}
#if PARTY_VOICE
    if(VoiceControls)DrawVoice();
    else
#endif
    DrawOptions();
    DrawLanguage();
    bool hint=turnHints&&CanGuide&&turnHint!=null;
    if(state.localRoom&&Time.realtimeSinceStartup<checkTableUntil)
       Label(new Rect(396,8,480,55),language.Pick("Reconnected. Check before retrying.","已重新连接，请先检查再重试。","已重新連線，請先檢查再重試。"),19,Gold);
    else Label(new Rect(396,8,CanGuide?364:480,55),HomeScreen||state.fitting>0?Caption(HeaderTitle):HeaderTitle,hint?17:CanGuide?23:27,hint?new Color(.52f,1,.86f):Gold);
    if(CanGuide&&Button(new Rect(766,10,106,42),Caption("Rules"))){OpenGuide();return;}
    if(Button(new Rect(880,10,108,42),Caption("Hide"))){CoverTable();return;}
    if(state.fitting>0){DrawFitting();return;}
    bool results=false;DrawResults(ref results);if(results)return;
    bool plates=true;SeatPlates(ref plates);
    if(plates)for(int i=0;i<seats.Length;i++){
       float x=640+(i-(seats.Length-1)*.5f)*1.95f*SeatScale*800/7.1f;
       Box(new Rect(x-102*SeatScale,260,204*SeatScale,37),Ink);
       Label(new Rect(x-105*SeatScale,259,210*SeatScale,40),state.names[i],seats.Length>8?16:20,i==state.active?Gold:Color.white);
    }
    Tile(new Rect(18,305,1244,483),0x101b31,0x4a607e,20);
    string phaseCaption=HomeScreen?Caption(state.phase):state.phase;
    if(!state.localRoom&&(state.game=="crown-clash"||state.game=="last-train")&&
       (state.phase=="Practice settings"||state.phase=="Choose your role"||state.phase=="Arrange seven cards")){
        phaseCaption+=RoomWeb.Current==null?language.Pick("  ·  Offline practice","  ·  离线练习","  ·  離線練習"):
            state.phase=="Arrange seven cards"?language.Pick("  ·  Online via Settings","  ·  在设置中联机","  ·  在設定中連線"):"";
    }
    Label(new Rect(40,315,1200,50),phaseCaption,28,Gold);
    if(state.arcade&&!privateOpen&&Button(new Rect(284,10,106,42),Caption(menu!=null&&menu.game!="arcade"?"Back":"Games"))&&!waiting){Send(-3);return;}
    bool handled=false;
    DrawCrownPanel(ref handled);if(handled)return;
    DrawBridgeReview(ref handled);if(handled)return;
    if(state.balance!=null&&!privateOpen){
       bool held=GUI.RepeatButton(new Rect(465,480,350,65),"Hold to lean in")||Input.GetKey(KeyCode.Space);
       if(Event.current.type==EventType.Repaint){
          var b=state.balance(Time.unscaledDeltaTime,held);
          if(b.progress>=1&&state.roomActivity=="balance"&&!waiting)Send(-4);
          Label(new Rect(60,368,1160,44),b.progress>=1?"Sharp ears tonight":state.detail,20,Color.white);
          Box(new Rect(190,416,900,28),new Color(.28f,.15f,.15f));
          Box(new Rect(532,416,216,28),new Color(.08f,.55f,.36f));
          Box(new Rect(185+900*b.needle,410,10,40),Gold);
          Box(new Rect(190,456,900*b.progress,8),Gold);
       }
    }
    else if(state.map!=null&&state.map.Length>0)DrawMap();
    // A Bridge hand can empty before the last trick finishes animating.
    else if(state.cards!=null&&(state.cards.Length>0||state.game=="bridge"&&state.activity!=null))DrawHand();
    else {
    bool briefingDrawn=false;DrawBriefing(ref briefingDrawn);if(!briefingDrawn){
    float inset=0;DrawTrainBallot(ref inset);
    var layout=new GUIStyle(GUI.skin.label){fontSize=21,wordWrap=true,richText=false};
    string detail=HomeScreen&&offline!=null?offline.HomeCopy(language,state.detail,socketPath!=null):state.detail;
    if(tableFont)layout.font=tableFont;
    float height=Mathf.Max(180,layout.CalcHeight(new GUIContent(detail),1120-inset)+16);
    scroll=GUI.BeginScrollView(new Rect(55+inset,370,1170-inset,state.draft==null?184:125),scroll,new Rect(0,0,1130-inset,height));
    Label(new Rect(0,0,1130-inset,height),detail,21,Color.white);
    GUI.EndScrollView();
    }
    }
    if(privateOpen){
       Tile(new Rect(18,305,1244,483),0x101b31,0x4a607e,20);
       var secretStyle=new GUIStyle(GUI.skin.label){fontSize=22,wordWrap=true,richText=false};
       if(tableFont)secretStyle.font=tableFont;
       string privateText=state.PrivateText(language.index);
       float h=Mathf.Max(336,secretStyle.CalcHeight(new GUIContent(privateText),1100)+18);
       privateScroll=GUI.BeginScrollView(new Rect(60,330,1160,344),privateScroll,new Rect(0,0,1120,h));
       Label(new Rect(0,0,1120,h),privateText,22,Gold);
       GUI.EndScrollView();
       if(Button(new Rect(465,690,350,65),Caption("Hide private card"),true)) privateOpen=false;
       return;
    }
    if(!waiting&&!String.IsNullOrEmpty(state.secret)&&Button(new Rect(1000,16,235,49),Caption("Private card"))){privateScroll=Vector2.zero;privateOpen=true;}
    if(state.draft!=null){
       var style=new GUIStyle(GUI.skin.textField){fontSize=21,richText=false,alignment=TextAnchor.MiddleLeft};
       Label(new Rect(48,503,180,50),state.draftLabel??"Your claim",19,Gold);
       state.draft=GUI.TextField(new Rect(230,503,875,50),state.draft,state.draftLimit*(state.countCodePoints?2:1),style);
       int length=state.draft.Length;
       if(state.countCodePoints)state.draft=PartyText.Limit(state.draft,state.draftLimit,out length);
       Label(new Rect(1107,503,120,50),length+"/"+state.draftLimit,17,Color.white);
    }
    DrawBridgeChoices(ref handled);if(handled)return;
    DrawTrainChoices(ref handled);if(handled)return;
    int total=state.options.Length,gold=state.goldPlusOne==0?total-1:state.goldPlusOne-1;
    const int size=10;
    page=Mathf.Clamp(page,0,Mathf.Max(0,(total-1)/size));
    int count=Mathf.Min(size,total-page*size),cols=count>5?(count+1)/2:count;
    for(int i=0;i<count;i++){
       int index=i+page*size;
       float w=1160f/cols;
       string key=state.options[index];
       string option=HomeScreen?Caption(key):key;
       if(Button(new Rect(60+i%cols*w,566+i/cols*82,w-10,72),option,index==gold)&&!waiting)Send(index);
    }
    if(total>size){
       if(page>0&&Button(new Rect(60,736,210,40),Caption("Previous")))page--;
       Label(new Rect(480,736,320,40),$"{page+1} / {(total+size-1)/size}",18,Gold);
       if((page+1)*size<total&&Button(new Rect(1010,736,210,40),Caption("Next")))page++;
    }
 }
}
