using UnityEngine;
using Newtonsoft.Json.Linq;
using static UnityEngine.Mathf;
using System.Linq;
public partial class Encounter {
    int moveFinger=-1,lookFinger=-1,fireFinger=-1;
    Vector2 originStick,touchAxis;
    long press;
    float scale,wide,tall;
    Rect safe;
    static readonly Color Jade=new(.22f,1,.82f),Coral=new(1,.39f,.36f),Amber=new(1,.79f,.31f),Ink=new(.03f,.07f,.16f,.86f);
    readonly string[] commands={"Attack","Jump","Slide","Use","Swap","View"};
    Rect ButtonArea(int i)=>new(wide-106-i%3*100,tall-84-i/3*73,93,65);
    void Dimensions(){
        safe=Screen.safeArea;
        scale=Min(safe.width/960,safe.height/440);
        scale=Max(.1f,scale);wide=safe.width/scale;tall=safe.height/scale;
    }
    Vector2 ScreenUI(Vector2 p)=>new((p.x-safe.x)/scale,(safe.yMax-p.y)/scale);
    void Fire(bool down){
        if(down&&press==0){
            if(localRunner["robot"]!=null&&localRunner["robot"].ToString()!=""||(string)localRunner["item"]=="hammer"){Edge("punch");return;}
            press=link.Clock;Edge("charge");
        }else if(!down&&press!=0){Edge(link.Clock-press>=470?"smash":"punch");press=0;}
    }
    void ClearTouch(){moveFinger=lookFinger=fireFinger=-1;press=0;touchAxis=Vector2.zero;}
    void OnApplicationFocus(bool focused){
        if(!focused&&Online&&automation==""){ClearTouch();pausedControls=true;if(link!=null)link.input=null;}
    }
    Vector2 Controls(float dt){
        Dimensions();
        if(Input.GetMouseButtonDown(0)&&Input.touchCount==0&&Cursor.lockState!=CursorLockMode.Locked&&new Rect(wide-75,9,66,42).Contains(ScreenUI(Input.mousePosition)))pausedControls=true;
        if(Input.GetKeyDown(KeyCode.Escape)||Input.GetKeyDown(KeyCode.JoystickButton7))pausedControls=!pausedControls;
        if(Input.GetKeyDown(KeyCode.F9))link.disconnect=true;
        if(pausedControls||wide<tall){Cursor.lockState=CursorLockMode.None;ClearTouch();return Vector2.zero;}
        Vector2 delta=Vector2.zero;
        for(int k=0;k<Input.touchCount;k++){
            var t=Input.GetTouch(k);int id=t.fingerId;var at=ScreenUI(t.position);
            if(t.phase==TouchPhase.Began){
                if(at.x>wide-76&&at.y<68){pausedControls=true;continue;}
                int button=-1;
                for(int b=0;b<commands.Length;b++)if(ButtonArea(b).Contains(at)){button=b;break;}
                if(button>=0){
                    if(button==0){fireFinger=id;Fire(true);}
                    else if(button==5)firstPerson=!firstPerson;
                    else Edge(button==1?"jump":button==2?"slide":button==3?"grab":"swap");
                }else if(at.x<wide*.42f&&moveFinger<0){originStick=at;moveFinger=id;}
                else if(lookFinger<0)lookFinger=id;
            }
            if(t.phase==TouchPhase.Ended||t.phase==TouchPhase.Canceled){
                if(moveFinger==id){moveFinger=-1;touchAxis=Vector2.zero;}
                if(lookFinger==id)lookFinger=-1;
                if(fireFinger==id){fireFinger=-1;Fire(false);}
            }else if(id==moveFinger)touchAxis=Vector2.ClampMagnitude(Vector2.Scale(at-originStick,new Vector2(1,-1))/58,1);
            else if(id==lookFinger)delta+=t.deltaPosition*(.14f/scale);
        }
        if(Input.touchCount==0){
            if(Input.GetMouseButtonDown(0))Cursor.lockState=CursorLockMode.Locked;
            if(Cursor.lockState==CursorLockMode.Locked)delta+=new Vector2(Input.GetAxisRaw("Mouse X"),Input.GetAxisRaw("Mouse Y"))*2;
            if(Input.GetMouseButtonDown(1))Edge("grab");
            if(Input.GetMouseButtonDown(0))Fire(true);
            if(Input.GetMouseButtonUp(0))Fire(false);
        }
        if(Input.GetKeyDown(KeyCode.Space)||Input.GetKeyDown(KeyCode.JoystickButton0))Edge("jump");
        if(Input.GetKeyDown(KeyCode.LeftShift)||Input.GetKeyDown(KeyCode.JoystickButton1))Edge("slide");
        if(Input.GetKeyDown(KeyCode.E)||Input.GetKeyDown(KeyCode.JoystickButton3))Edge("grab");
        if(Input.GetKeyDown(KeyCode.Q)||Input.GetKeyDown(KeyCode.JoystickButton4))Edge("swap");
        if(Input.GetKeyDown(KeyCode.V)||Input.GetKeyDown(KeyCode.JoystickButton9))firstPerson=!firstPerson;
        if(Input.GetKeyDown(KeyCode.F)||Input.GetKeyDown(KeyCode.JoystickButton2))Fire(true);
        if(Input.GetKeyUp(KeyCode.F)||Input.GetKeyUp(KeyCode.JoystickButton2))Fire(false);
        delta+=new Vector2(Input.GetAxisRaw("Aim X"),Input.GetAxisRaw("Aim Y"))*(150*dt);
        orbit=Repeat(orbit+delta.x*sensitivity,360);
        lookPitch=Clamp(lookPitch+delta.y*sensitivity*Deg2Rad,-1.12f,.68f);
        var axis=moveFinger>=0?touchAxis:new Vector2(Input.GetAxisRaw("Horizontal"),Input.GetAxisRaw("Vertical"));
        var dir=Quaternion.Euler(0,orbit,0)*Vector3.ClampMagnitude(new Vector3(axis.x,0,axis.y),1);
        return new Vector2(dir.x,-dir.z);
    }
    Color Team(JToken p)=>lobby.Value<bool>("team")?p.Value<int>("side")==0?Jade:Coral:(string)p["id"]==link.id?Jade:Coral;
    GUIStyle label;
    static Texture2D disc;
    void Circle(float x,float y,float diameter,Color tint){
        if(!disc){
            disc=new Texture2D(96,96,TextureFormat.RGBA32,false);
            for(int i=0;i<96;i++)for(int j=0;j<96;j++){
                float d=new Vector2(i-47.5f,j-47.5f).magnitude;
                disc.SetPixel(i,j,new Color(1,1,1,Clamp01(47.8f-d)));
            }
            disc.Apply(false,true);
        }
        GUI.color=tint;GUI.DrawTexture(new Rect(x-diameter/2,y-diameter/2,diameter,diameter),disc);GUI.color=Color.white;
    }
    void Panel(Rect rect,Color tint){
        GUI.color=tint;GUI.DrawTexture(rect,Texture2D.whiteTexture);GUI.color=Color.white;
    }
    void Tag(Rect rect,string text,Color color,int size=16){
        Panel(rect,Ink);Panel(new Rect(rect.x,rect.yMax-2,rect.width,2),color);
        label.fontSize=size;label.normal.textColor=color;GUI.Label(rect,text,label);
    }
    void RoomHUD(){
        if(!roomStarted)return;
        Dimensions();
        GUI.matrix=Matrix4x4.TRS(new Vector3(safe.x,Screen.height-safe.yMax,0),Quaternion.identity,Vector3.one*scale);
        label??=new GUIStyle(GUI.skin.label){alignment=TextAnchor.MiddleCenter,fontStyle=FontStyle.Bold,richText=false,clipping=TextClipping.Clip};
        float x=wide/2,y=tall/2;
        if(wide<tall){Tag(new Rect(10,y-26,wide-20,52),"Rotate for landscape",Amber);return;}
        if(lobby==null||(string)lobby["phase"]!="run"){
            bool results=(string)lobby?["phase"]=="results";
            Tag(new Rect(x-245,12,490,46),"VAULT RUSH    /    "+(results?"RESULTS":link?.code??"LOCAL PLAY"),Amber,21);
            Tag(new Rect(x-245,63,490,34),link?.status??"Classic   •   Local guest",Jade);
            if(link==null){
                Tag(new Rect(x-208,134,140,42),"Name",Amber);
                guest=GUI.TextField(new Rect(x-60,134,268,42),guest,16);
                Tag(new Rect(x-208,184,140,42),"Room code",Amber);
                joinCode=GUI.TextField(new Rect(x-60,184,268,42),joinCode,4).ToUpperInvariant();
                if(GUI.Button(new Rect(x-208,244,416,56),joinCode==""?"Create room":"Join room"))ConnectRoom();
            }else if(lobby?["players"] is JArray roster){
                int i=0;
                foreach(var p in roster.OrderByDescending(p=>p.Value<int>("score"))){
                    Tag(new Rect(x-245+250*(i/6),107+(i%6)*41,240,37),(string)p["name"]+(results?"   "+p["score"]:(string)p["id"]==link.id?"   • You":""),Team(p));i++;
                }
                if(!results&&link.id==(string)lobby["hostId"]&&GUI.Button(new Rect(x-180,362,360,52),"Start run"))link.launch=true;
            }
            if(link!=null&&(link.failed||results)&&GUI.Button(new Rect(wide-124,10,115,42),"Back"))UnityEngine.SceneManagement.SceneManager.LoadScene(0);
            return;
        }
        if(localRunner==null)return;
        if(link!=null&&!link.ready){
            Tag(new Rect(x-210,y-66,420,47),link.status,Coral);
            if(GUI.Button(new Rect(x-130,y,260,44),"Back"))UnityEngine.SceneManagement.SceneManager.LoadScene(0);
            return;
        }
        var me=localRunner;long now=link.Clock;
        int secs=Max(0,CeilToInt((lobby.Value<long>("end")-now)*.001f));
        string compass=new[]{"N","NE","E","SE","S","SW","W","NW"}[RoundToInt(orbit/45)&7];
        Tag(new Rect(x-111,8,222,40),$"{compass}    {secs/60}:{secs%60:00}    {RoundToInt(orbit)}°",Amber,19);
        Tag(new Rect(wide-290,9,207,36),$"{link.status}   {link.ping} ms   ·   {link.retries}↻",Jade,14);
        Tag(new Rect(wide-75,9,66,42),"Menu",Amber);
        Tag(new Rect(wide-272,51,260,33),$"Gold {me["score"]}  +{me.Value<int>("bag")+me.Value<int>("crown")}    KO {me["st"]?["kos"]??0}",Amber);
        Panel(new Rect(12,10,146,146),Ink);
        Circle(85,83,98,Amber);
        Circle(85,83,94,new Color(.13f,.28f,.36f));
        for(int corner=0;corner<4;corner++){
            int a=corner<2?1:-1,b=corner%2==0?1:-1;
            for(int j=33;j<45;j+=3)Circle(85+a*j,83+b*j,8,Amber);
            Circle(85+a*51,83+b*51,37,Amber);
            Circle(85+a*51,83+b*51,34,new Color(.11f,.2f,.34f));
        }
        Circle(85,83,9,Amber);
        foreach(var p in snapshot["players"]){
            if(p.Value<bool>("out")||p.Value<bool>("departed"))continue;
            bool self=(string)p["id"]==link.id;var pos=World(p);float r=self?5:3;
            Circle(85+1.64f*pos.x,83-1.64f*pos.z,2*r+2,Ink);
            Circle(85+1.64f*pos.x,83-1.64f*pos.z,2*r,self?Color.white:Team(p));
            if(!self&&actors.TryGetValue((string)p["id"],out var a)){
                var v=view.WorldToScreenPoint(a.root.position+Vector3.up*1.89f);
                if(v.z>.1f&&v.z<28){var point=ScreenUI(v);Tag(new Rect(point.x-68,point.y-16,136,24),p["name"]+"  "+p["hp"],Team(p),13);}
            }
        }
        Tag(new Rect(12,162,178,36),$"HP {me["hp"]} / {me["maxHP"]??100}",Team(me),18);
        float health=Clamp01(me.Value<float>("hp")/(me["maxHP"]==null?100:me.Value<float>("maxHP")));
        Panel(new Rect(12,198,178,6),Ink);
        Panel(new Rect(12,198,178*health,6),health>.25f?Jade:Coral);
        string held=(string)me["item"];
        Tag(new Rect(x-96,tall-50,192,41),string.IsNullOrEmpty(held)?"Fists":$"{held}  {me["ammo"]}    {me["spare"]}",Amber);
        if(now<roundStart)Tag(new Rect(x-72,y-37,144,74),CeilToInt((roundStart-now)*.001f).ToString(),Amber,36);
        else{
            bool hit=now-me.Value<long>("landed")<350;
            Tag(new Rect(x-12,y-12,24,24),hit?"×":"+",hit?Amber:Color.white,20);
            string notice=me.Value<long>("stun")>now?"Stunned":now-me.Value<long>("koed")<1200?"Knockout!":hit?$"+{me["dealt"]} hit   ×{me["combo"]}":press>0?(now-press>=470?"Charged":"Charging"):"";
            if(notice!="")Tag(new Rect(x-98,y+21,196,30),notice,Amber);
        }
        for(int i=0;i<6;i++){
            long wait=i==0?me.Value<long>("swing")+500-now:i==2?me.Value<long>("lastSlide")+1150-now:i==3?me.Value<long>("rushReady")-now:0;
            Tag(ButtonArea(i),wait>0?(wait*.001f).ToString("F1"):commands[i],wait>0?Color.gray:i==0?Amber:Jade);
        }
        var stick=moveFinger>=0?originStick:new Vector2(101,tall-95);
        Circle(stick.x,stick.y,116,new Color(.34f,.85f,1,.52f));
        Circle(stick.x,stick.y,111,Ink);
        Circle(stick.x+touchAxis.x*40,stick.y-touchAxis.y*40,34,Jade);
        if(pausedControls){
            Panel(new Rect(x-235,y-110,470,220),Ink);
            Tag(new Rect(x-211,y-93,422,38),$"Gap {link.gap} ms   ·   Jitter {variance:F1} ms   ·   Correction {correction:F2} m",Jade);
            Tag(new Rect(x-211,y-50,422,32),"Look sensitivity",Amber);
            sensitivity=GUI.HorizontalSlider(new Rect(x-173,y,346,32),sensitivity,.3f,2.5f);
            if(GUI.Button(new Rect(x-170,y+37,340,52),"Resume"))pausedControls=false;
        }
    }
}
