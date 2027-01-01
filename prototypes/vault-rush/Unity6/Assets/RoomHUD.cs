using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using UnityEngine;
using UnityEngine.UI;
using static UnityEngine.Mathf;

// The match screen: the same buttons, bars, map and wording as the web game, in the same places.
public partial class Encounter {
    HudPaint paint; HudSound sound;
    int moveFinger=-1,lookFinger=-1,fireFinger=-1,peekFinger=-1;
    Vector2 originStick,touchAxis;
    long press; bool lookBack;
    static readonly Color White=Color.white,Jade=Hex(0x45ffcf),Coral=Hex(0xff5367),Amber=Hex(0xffe07a),Cream=Hex(0xffdf8c),Mint=Hex(0x83ffc2),Night=Hex(0x27180a),Pale=Hex(0xfff9e7);
    static Color Hex(int c,float a=1)=>new((c>>16&255)/255f,(c>>8&255)/255f,(c&255)/255f,a);
    struct Key { public string op; public float x,y,r; public bool off; }
    readonly List<Key> keys=new(); // what can be pressed this frame
    readonly string[] counts=Enumerable.Range(0,400).Select(i=>i.ToString()).ToArray();
    string Count(int n)=>n>=0&&n<counts.Length?counts[n]:n.ToString();

    Vector2 ScreenUI(Vector2 p){var safe=Screen.safeArea;return new((p.x-safe.x)/paint.Scale,(safe.yMax-p.y)/paint.Scale);}
    int KeyAt(Vector2 at){for(int i=keys.Count-1;i>=0;i--)if((at-new Vector2(keys[i].x,keys[i].y)).sqrMagnitude<keys[i].r*keys[i].r*1.12f)return i;return -1;}
    bool Allowed(string op){foreach(var k in keys)if(k.op==op)return !k.off;return false;}
    void Fire(bool down){
        if(down&&press==0){
            if(!Allowed("punch"))return;
            if(Yes(localRunner,"robot")||(string)localRunner["item"]=="hammer"){Edge("punch");return;}
            press=link.Clock;Edge("charge");
        }else if(!down&&press!=0){Edge(link.Clock-press>=470?"smash":"punch");press=0;}
    }
    void Tap(string op){
        if(op=="menu"){pausedControls=true;return;}
        if(op.StartsWith("voice")){VoiceTap(op);return;}
        if(!Allowed(op))return;
        if(op=="grab"&&rescueNear)op="revive";
        Edge(op);
        if(op=="jump")sound.Play("jump");if(op=="slide")sound.Play("slide");
    }
    void ClearTouch(){moveFinger=lookFinger=fireFinger=peekFinger=-1;press=0;touchAxis=Vector2.zero;lookBack=false;}
    void OnApplicationFocus(bool focused){
        if(!focused&&Online&&automation==""){ClearTouch();pausedControls=true;if(link!=null)link.input=null;}
        if(focused&&Online)Foreground(); // readiness and friends look again: RoomServers.cs
    }
    static bool Pressed(KeyCode a,KeyCode b)=>Input.GetKeyDown(a)||Input.GetKeyDown(b);
    Vector2 Controls(float dt){
        if(paint==null)return Vector2.zero;
        if(Input.GetMouseButtonDown(0)&&Input.touchCount==0&&Cursor.lockState!=CursorLockMode.Locked&&!pausedControls){int k=KeyAt(ScreenUI(Input.mousePosition));if(k>=0&&keys[k].op=="menu")pausedControls=true;else if(k>=0&&keys[k].op.StartsWith("voice")){VoiceTap(keys[k].op);return Vector2.zero;}}
        if(Pressed(KeyCode.Escape,KeyCode.JoystickButton7))pausedControls=!pausedControls;
        if(Input.GetKeyDown(KeyCode.F9))link.disconnect=true;
        if(pausedControls||Screen.width<Screen.height){Cursor.lockState=CursorLockMode.None;ClearTouch();return Vector2.zero;}
        Vector2 delta=Vector2.zero;
        for(int k=0;k<Input.touchCount;k++){
            var t=Input.GetTouch(k);int id=t.fingerId;var at=ScreenUI(t.position);
            if(t.phase==TouchPhase.Began){
                int b=KeyAt(at);
                if(b>=0){
                    string op=keys[b].op;
                    if(op=="punch"){fireFinger=id;Fire(true);if(lookFinger<0)lookFinger=id;}
                    else if(op=="behind"){peekFinger=id;lookBack=true;}
                    else Tap(op);
                }else if(at.x<paint.W*.36f&&moveFinger<0){originStick=at;moveFinger=id;}
                else if(lookFinger<0)lookFinger=id;
            }
            if(t.phase==TouchPhase.Ended||t.phase==TouchPhase.Canceled){
                if(moveFinger==id){moveFinger=-1;touchAxis=Vector2.zero;}
                if(lookFinger==id)lookFinger=-1;
                if(peekFinger==id){peekFinger=-1;lookBack=false;}
                if(fireFinger==id){fireFinger=-1;Fire(false);}
            }else if(id==moveFinger)touchAxis=Vector2.ClampMagnitude(Vector2.Scale(at-originStick,new Vector2(1,-1))/42,1);
            else if(id==lookFinger)delta+=t.deltaPosition*(.14f*2.3f/paint.Scale);
        }
        if(Input.touchCount==0){
            if(Input.GetMouseButtonDown(0)&&Cursor.lockState!=CursorLockMode.Locked)Cursor.lockState=CursorLockMode.Locked;
            else if(Input.GetMouseButtonDown(0))Fire(true);
            if(Cursor.lockState==CursorLockMode.Locked)delta+=new Vector2(Input.GetAxisRaw("Mouse X"),Input.GetAxisRaw("Mouse Y"))*2;
            if(Input.GetMouseButtonDown(1))Tap("grab");
            if(Input.GetMouseButtonUp(0))Fire(false);
            lookBack=Input.GetKey(KeyCode.Q)||Input.GetKey(KeyCode.JoystickButton5);
        }
        if(Pressed(KeyCode.Space,KeyCode.JoystickButton0))Tap("jump");
        if(Pressed(KeyCode.LeftShift,KeyCode.JoystickButton1)||Input.GetKeyDown(KeyCode.C))Tap("slide");
        if(Pressed(KeyCode.E,KeyCode.JoystickButton3))Tap("grab");
        if(Pressed(KeyCode.X,KeyCode.JoystickButton4)||Input.GetKeyDown(KeyCode.Z))Tap("swap");
        if(Pressed(KeyCode.R,KeyCode.JoystickButton6))Tap("replace");
        if(Pressed(KeyCode.V,KeyCode.JoystickButton9))firstPerson=!firstPerson;
        if(Pressed(KeyCode.F,KeyCode.JoystickButton2))Fire(true);
        if(Input.GetKeyUp(KeyCode.F)||Input.GetKeyUp(KeyCode.JoystickButton2))Fire(false);
        delta+=new Vector2(Input.GetAxisRaw("Aim X"),Input.GetAxisRaw("Aim Y"))*(150*dt);
        orbit=Repeat(orbit+delta.x*sensitivity,360);
        lookPitch=Clamp(lookPitch+delta.y*sensitivity*Deg2Rad,-1.12f,.68f);
        var axis=moveFinger>=0?touchAxis:new Vector2(Input.GetAxisRaw("Horizontal"),Input.GetAxisRaw("Vertical"));
        var dir=Quaternion.Euler(0,orbit,0)*Vector3.ClampMagnitude(new Vector3(axis.x,0,axis.y),1);
        return new Vector2(dir.x,-dir.z);
    }

    // ---- What the player can do right now ----
    static readonly Dictionary<string,string> Verb=new(){{"hop","Hop off"},{"jump","Jump"},{"double","Double"},{"dash","Dash"},{"throw","Throw"},{"counter","Counter"},{"upper","Uppercut"},{"stab","Stab"},{"hammer","Swing"},{"punch","Punch"},{"net","Fire net"},{"spear","Throw"},{"bomb","Throw"},{"medkit","Deploy"},{"rocket","Ride"},{"boost","Boost"},{"hook","Grapple"},{"bubble","Shield"},{"magnet","Attract"},{"mine","Deploy"},{"banana","Throw"}};
    static readonly Dictionary<string,string> Gear=new(){{"net","Net launcher"},{"bubble","Bubble shield"},{"mine","Landmine"},{"banana","Banana"},{"magnet","Magnet"},{"hook","Grappling hook"},{"medkit","Medkit"},{"rocket","Rocket"},{"spear","Spear"},{"hammer","War hammer"},{"bomb","Bombs"}};
    static readonly Dictionary<string,string> Cue=new(){{"titan","Titan Smash · Jump!"},{"rocket","Rocket Fist · Dodge!"},{"barrage","Solar Barrage · Move!"},{"rush","Bull Rush · Sidestep!"},{"judgment","Divine Judgment · Run!"},{"beam","Void Beam · Sidestep!"},{"crystal","Crystal Eruption · Move!"},{"gravity","Black Hole · Run!"},{"blink","Shadow Blink · Dodge!"},{"dimension","Dimensional Rift · Run!"},{"slam","Slam · Jump!"},{"meteor","Meteor · Move!"},{"rift","Rift · Sidestep!"}};
    const int Lying=2400,PourTime=1500,SpringHold=3000;
    static bool Lies(JToken p,long now)=>Ms(p,"ko")>0&&now-Ms(p,"ko")<Lying;
    static int Haul(JToken p)=>(int)(Num(p,"bag")+Num(p,"crown"));
    static float FullHP(JToken p)=>Num(p,"maxHP",100);
    static float Away(JToken p,Vector2 q)=>new Vector2(Num(p,"x")-q.x,Num(p,"z")-q.y).magnitude;
    static float Away(JToken p,JToken q)=>Away(p,new Vector2(Num(q,"x"),Num(q,"z")));
    static string Name(JToken p,string k)=>p[k]==null||p[k].Type!=JTokenType.String?"":(string)p[k];
    static Vector2 Spot(JToken q)=>new((float)q[0],(float)q[1]);
    static int Secs(long ms)=>(int)((ms+999)/1000);
    Vector2[] springSpots,dropSpots,gateSpots,launchSpots,gardenSpots,crateSpots;
    bool Touches=>Input.touchSupported||Application.isMobilePlatform;
    bool rescueNear;

    void LoadScreen(){
        paint=new HudPaint();sound=new HudSound(view);
        Vector2[] List(string k)=>((JArray)paint.Places[k]).Select(Spot).ToArray();
        springSpots=List("springs");dropSpots=List("drops");gateSpots=List("passages");launchSpots=List("launchers");gardenSpots=List("gardens");crateSpots=List("crates");
    }
    static int Near(JToken p,Vector2[] all,float reach){for(int i=0;i<all.Length;i++)if(Away(p,all[i])<reach)return i;return -1;}
    // Which of the four gardens holds the crown now.
    int Rush(long now)=>(int)(System.Math.Max(0,now-roundStart)/30000%4);
    JToken NearGuard(JToken w,JToken p){
        JToken best=null;float d=1e9f;
        if(w["guards"] is JArray all)foreach(var g in all){
            if(Name(g,"target")==link.id)return g;
            if(Name(g,"mode") is "dead" or "daze")continue;float q=Away(p,g);if(q<d){d=q;best=g;}
        }
        return best;
    }
    static bool Aimed(JToken g,JToken p,float pad){
        if(g["zones"] is not JArray zones||zones.Count==0)return false;
        string skill=Name(g,"skill");
        if(skill is "rush" or "beam"&&zones.Count>1){
            Vector2 a=new(Num(zones[0],"x"),Num(zones[0],"z")),b=new(Num(zones[zones.Count-1],"x"),Num(zones[zones.Count-1],"z")),d=(b-a).normalized,q=new Vector2(Num(p,"x"),Num(p,"z"))-(a+b)/2;float r=Num(zones[0],"r");
            return Abs(Vector2.Dot(q,d))<(b-a).magnitude/2+r+pad&&Abs(q.x*d.y-q.y*d.x)<r+pad;
        }
        foreach(var v in zones)if(Away(p,v)<Num(v,"r")+pad)return true;
        return false;
    }

    // A round action button. Icon, word and count sit where the web game puts them.
    readonly Dictionary<string,string> loud=new();
    string Loud(string word){if(!loud.TryGetValue(word,out var up))loud[word]=up=word.ToUpperInvariant();return up;}
    void Button(string op,string icon,string word,float x,float y,bool off,string count="",bool ready=false,float charge=0,Color glow=default){
        bool big=op=="punch";float d=big?89.7f:61.2f,cx=x+d/2,cy=y+d/2;
        if(charge>0)paint.Ring(cx,cy,d-6,charge,glow);
        string face=(big?"big":"btn")+(off?"_off":ready?"_ready":"");var from=paint[face];float w=from.size.x,h=from.size.y;
        paint.Put(face,cx-w/2,cy-h/2+(off||!ready?.8f:0),w,h);
        float a=off?.55f:1,i=big?57.4f:icon=="smash"?36.1f:42.2f;
        paint.Put("i_"+icon,cx-i/2,big?y+10.8f:icon=="smash"?y+7:y+4,i,i,a);
        paint.Text(Loud(word),cx,y+(big?73.5f:49.5f),big?11.7f:8.97f,new Color(1,1,1,a));
        if(count!=""){
            float b=big?Max(29.3f,paint.Width(count,11.7f)+13):16.1f;
            if(big){paint.Pill("badge_big",cx-b/2-3,y-15,b+6,31,1,.45f);paint.Text(count,cx,y+.5f,11.7f,Night);}
            else{paint.Put("badge",x+d-17,y-1,18,18);paint.Text(count,x+d-8,y+8,10,Night);}
        }
        keys.Add(new Key{op=op,x=cx,y=cy,r=d/2,off=off});
    }

    void RoomHUD(){
        if(!roomStarted)return;
        if(paint==null)LoadScreen();
        paint.Begin();keys.Clear();
        float mid=paint.W/2;
        if(Screen.width<Screen.height){paint.Pill("note",mid-130,paint.H/2-20,260,42);paint.Text("Rotate to landscape",mid,paint.H/2,15,Amber);paint.Finish();sound.Mood(-1,0,Time.unscaledDeltaTime);return;}
        bool run=lobby!=null&&(string)lobby["phase"]=="run"&&localRunner!=null&&link!=null;
        if((run||Finished)&&accountOpen){accountOpen=false;if(signInBox)signInBox.gameObject.SetActive(false);} // the account sheet belongs to the lobby
        ShowEntry(link==null&&!accountOpen);
        if(Finished)Results();
        else if(!run)Waiting(mid);
        else if(!link.ready){
            Match();paint.Over();paint.Pill("note",mid-150,120,300,46);paint.Text(link.status,mid,143,14,Coral);
            if(Press("lob_invite","Back",mid-70,180,140))Leave();
        }else Match();
        if(run&&pausedControls)Paused(mid);
        paint.Finish();marks.Clear();
    }

    void Match(){
        var p=localRunner;var w=snapshot["world"]??new JObject();long at=link.Clock;
        float R=paint.W-844,M=R/2,D=paint.H-390,mid=paint.W/2,yaw=orbit*Deg2Rad+(lookBack?PI:0);
        long left=lobby.Value<long>("end")-at,wait=roundStart-at;
        bool gone=Yes(p,"out"),team=Yes(lobby,"team"),robot=Yes(p,"robot"),flat=Lies(p,at),air=Num(p,"y")>WebFloor(Num(p,"x"),Num(p,"z"))+.05f;
        string item=Name(p,"item"),spare=Name(p,"spare");
        Happen(p,w,at,left,yaw);
        Overlays(p,at,flat);
        Labels(p,at,team);
        Radar(p,w,at,yaw,team);

        // Compass and clock
        float dist=new Vector2(Num(p,"x"),Num(p,"z")).magnitude;bool home=dist<2;
        paint.Art("compass",M);paint.Art("dial",M);paint.Art("bearing",M,0,1,-yaw*Rad2Deg);
        paint.Art("needle",M,0,1,(Atan2(-Num(p,"x"),Num(p,"z"))-yaw)*Rad2Deg);
        paint.Text("BANK",358.4f+M,25.7f,8,Cream);paint.Text(home?"Here":Count(CeilToInt(dist))+" m",358.4f+M,38.4f,15,White);
        int secs=Secs(System.Math.Max(0,left));bool last=secs<=10&&secs>0,alert=secs<=30&&secs>=27;
        paint.Text(wait>0?"5:00":last?Count(secs):alert?"30 s":Clockface(secs),493.2f+M,34,last?19:16.9f,last||alert?Hex(0xff8261):left<=60000?Amber:White);
        if(wait<=0&&!Yes(p,"returnTrip")){
            bool claimed=w["claimed"]!=null&&w["claimed"].Type!=JTokenType.Null,contest=Yes(w,"contested");var goal=gardenSpots[Rush(at)];
            paint.Art("rush",M);
            if(!claimed)paint.Art("rush_arrow",M,0,1,(Atan2(goal.x-Num(p,"x"),Num(p,"z")-goal.y)-yaw-PI/2)*Rad2Deg);
            paint.Text(claimed?"Next rush":contest?"Contested":"Gold Rush · 250",(claimed?411:417.8f)+M,69,10.1f,contest&&!claimed?Hex(0xff8d74):Hex(0xffdf91));
            paint.Text(Count(30-(int)(System.Math.Max(0,at-roundStart)/1000%30))+"s",473.8f+M,69,10.1f,White);
        }
        Score(p,R,team);
        paint.Art("menu",R);keys.Add(new Key{op="menu",x=808+R,y=30,r=26});
        VoiceControls(118,6,42,false,true); // beside the radar, where the web's run header puts #voice
        Hunted(p,w,at,M);

        // Health and gold
        float limit=Yes(p,"hull")||robot?300:FullHP(p),hp=flat?0:p["hull"]!=null&&p["hull"].Type!=JTokenType.Null?Num(p,"hull"):Num(p,"hp",limit);
        float full=Clamp01(hp/limit);const float L=.135f,HR=.823f,SR=.675f;
        if(!gone){
            paint.Art("hp_empty",M,D);paint.Part(full<=.3f?"hp_low":"hp_full",L,Lerp(L,HR,full),M,D,White);
            paint.Text(flat?"Up in "+Count(Secs(Lying-(at-Ms(p,"ko")))):Count(CeilToInt(hp))+(limit!=100?"/"+Count((int)limit):""),422.3f+M,333.2f+D,limit!=100&&!flat?11.5f:14.8f,White,2);
            int sack=Haul(p);
            if(sack>0){
                paint.Art("sack_empty",M,D);paint.Part("sack_0",L,Lerp(L,SR,Min(1,sack/260f)),M,D,sack>=200?new Color(1,.62f,.5f):White);
                paint.Text(Count(sack)+(sack>=200?" ×1.5":sack>=100?" ×1.25":""),422.1f+M,365+D,12.6f,White,2);
            }
        }
        // Inventory
        if(!robot){
            paint.Art("slot",M,D);paint.Put(item==""?"i_punch":Portrait(item),441+9.4f+M,322.2f+5.4f+D,35,35);
            paint.Text(item==""?"FISTS":"ACTIVE",467.9f+M,363.1f+D,8.6f,White);
            if(Num(p,"ammo")>1&&item!=""){paint.Art("badge",M,D);paint.Text(Count((int)Num(p,"ammo")),487.8f+M,329+D,10,Night);}
            if(spare==""){paint.Art("vacant",M,D);paint.Text("+",529.7f+M,349+D,20,Hex(0xacc2e0));}
            else{
                bool stuck=Ms(p,"rocketUntil")>at||Yes(p,"blow")||Yes(p,"charge")||Yes(p,"throwAt")||Yes(p,"rushAt")||Yes(p,"returnTrip")||Yes(p,"dive");
                paint.Art("slotb",M,D,stuck?.55f:1);paint.Put(Portrait(spare),502.8f+9.4f+M,322.2f+5.4f+D,35,35,stuck?.55f:1);
                paint.Art("badge_swap",M,D);paint.Text("SWAP",529.7f+M,363.1f+D,8.6f,White);
                keys.Add(new Key{op="swap",x=529.7f+M,y=349+D,r=27,off=stuck});
            }
        }
        Actions(p,w,at,R,D,item,spare,air,robot,flat);

        // Stick
        var stick=moveFinger>=0?originStick:new Vector2(64.7f,325.3f+D);
        if(Touches||Input.touchCount>0||automation!=""){
            paint.Art("stick",stick.x-64.7f,stick.y-325.3f);paint.Art("knob",stick.x-64.7f+touchAxis.x*30,stick.y-325.3f-touchAxis.y*30);
        }
        Aim(p,at,gone);
        if(!pausedControls)Messages(p,w,at,wait,air,robot,M,D);
    }
    static string Portrait(string item)=>item is "spear" or "hammer" or "bomb"?"p_"+item:"i_"+item;
    string Clockface(int secs)=>Count(secs/60)+(secs%60<10?":0":":")+Count(secs%60);

    void Actions(JToken p,JToken w,long at,float R,float D,string item,string spare,bool air,bool robot,bool flat){
        bool riding=Ms(p,"rocketUntil")>at,crown=Yes(p,"crown"),home=Yes(p,"returnTrip"),dive=Yes(p,"dive"),netted=Ms(p,"netUntil")>at;
        bool pad=Near(p,launchSpots,1.48f)>=0&&!air&&!home&&!netted;
        long cool=item=="spear"?700:item=="hammer"?950:500;
        bool swung=Ms(p,"swing")>at-cool,impact=Yes(w,"impactGear"),counter=Ms(p,"counter")>at,upper=item==""&&air&&Num(p,"vy")>1;
        rescueNear=false;
        if(Yes(lobby,"team")&&!flat&&!(Ms(p,"aided")>at-5000))foreach(var q in snapshot["players"])
            if((string)q["id"]!=link.id&&Num(q,"side")==Num(p,"side")&&Lies(q,at)&&Away(p,q)<2.35f&&Abs(Num(p,"y")-Num(q,"y"))<1.6f)rescueNear=true;
        var dock=DockFor(p,w,at);
        Button("behind","peek",lookBack?"Rear":"Peek",618.4f+R,282.3f+D,false,"",lookBack);
        float X(float x)=>x+R;float Y(float y)=>y+D;
        string jump=riding?"hop":air&&!Yes(p,"double")?"double":air&&!Yes(p,"dashed")?"dash":"jump";
        if(robot){
            string kind=Name(p,"robot");bool astral=kind=="astral";int cd=(int)Max(0,Secs(Ms(p,"robotReady")-at)),tech=(int)Max(0,Secs(Ms(p,"techReady")-at));
            Button("grab",astral?"gravity":"quake",cd>0?Count(cd)+"s":astral?"Gravity":"Quake",X(702.1f),Y(175.5f),cd>0||home);
            Button("replace",astral?"plasma":"thorns",tech>0?Count(tech)+"s":astral?"Plasma":"Thorns",X(625.2f),Y(202),tech>0||home);
            Button("jump",jump=="hop"?"jump":jump,pad?"Launch":"Jump",X(768.8f),Y(209.7f),home);
            Button("slide","hop","Exit",X(768.8f),Y(314.8f),home);
            Button("punch","punch","Strike",X(687.9f),Y(248),home||Ms(p,"swing")>at-600);
            return;
        }
        bool armed=item is "spear" or "hammer"&&!crown,sky=Num(p,"y")>WebFloor(Num(p,"x"),Num(p,"z"))+.35f&&armed,rush=item=="hammer"&&impact&&!crown;
        bool winding=Yes(p,"throwAt")||Yes(p,"rushDue")||dive,charging=Yes(w,"chargedGear")&&Yes(p,"charge")&&armed,locked=winding||Yes(p,"rushAt")||home;
        float charge=charging?Clamp01((at-Ms(p,"charge"))/1000f):0;int percent=Min(100,(int)(charge*10)*10);
        var glow=item=="hammer"?Hex(0xffbd47,.6f):Hex(0x57ecff,.6f);
        string Big()=>Yes(p,"throwAt")||p["dive"] is JObject d&&Name(d,"kind")=="spear"?"spear":item=="hammer"?"smash":"stab";
        string Word()=>percent>=100?dive?"Dive":Yes(p,"rushDue")?"Rush":Yes(p,"throwAt")?"Throw":"Smash":Count(percent)+"%";
        bool canGrab=dock!=null||!riding&&(rescueNear||item!=""&&(item!="hammer"||rush));
        if(canGrab){
            int cd=(int)Max(0,Secs((rush?Ms(p,"rushReady"):item=="rocket"?Ms(p,"rocketReady"):0)-at));
            string icon,word,count="";bool off=Ms(p,"used")>at-450;
            if(dock!=null){icon="board";word="Board";off=home;}
            else if(rescueNear){icon="revive";word="Revive";off=false;}
            else if(cd>0){icon=rush?"smash":"rocket";word=Count(cd)+"s";off=true;}
            else if(sky){icon=rush?"smash":"spear";word=rush?"Dive":"Plunge";off=netted||rush&&swung;}
            else if(rush){icon="smash";word="Rush";off=air||netted||swung;}
            else{icon=item=="rocket"&&!Yes(w,"rocketRide")?"boost":item;word=Verb.TryGetValue(icon,out var v)?v:"Use";if(Num(p,"ammo")>1)count=Count((int)Num(p,"ammo"));off|=netted&&item is "hook" or "rocket"&&netted;}
            if(charging&&winding){icon=Big();word=Word();}
            Button("grab",icon,word,X(702.1f),Y(175.5f),dock==null&&!rescueNear&&(off||locked)&&!(charging&&winding),count,false,winding?charge:0,glow);
        }
        if(spare!=""&&!riding&&NearCrate(p,w))Button("replace","replace","Replace",X(625.2f),Y(202),Yes(p,"blow")||Yes(p,"charge")||home||dive);
        Button("jump",jump,pad?"Launch":Verb[jump],X(768.8f),Y(209.7f),Yes(p,"rushDue")||Yes(p,"rushAt")||home||dive);
        Button("slide","slide","Slide",X(768.8f),Y(314.8f),riding||air||locked||Ms(p,"lastSlide")>at-1150);
        string strike=crown?"throw":counter?"counter":upper?"upper":armed?item=="spear"?"stab":"hammer":"punch",say=Verb[strike];
        if(charging&&!winding){strike=Big();say=Word();}
        bool loaded=counter||Yes(p,"charge")&&at-Ms(p,"charge")<3000&&at-Ms(p,"charge")>=(Yes(w,"chargedGear")&&armed?1000:450)&&!crown;
        Button("punch",strike,say,X(687.9f),Y(248),riding||locked||!counter&&swung&&!charging,armed&&item=="hammer"&&!charging?Count((int)Num(p,"ammo"))+"/7":"",loaded,winding?0:charge,glow);
    }
    JToken DockFor(JToken p,JToken w,long at){
        if(Yes(p,"robot")||Yes(p,"crown")||Yes(p,"blow")||Yes(p,"charge")||Yes(p,"returnTrip")||Ms(p,"netUntil")>at||w["sites"] is not JArray sites)return null;
        foreach(var s in sites)if(Num(s,"type")<2&&Name(s,"owner")==link.id&&at<Ms(s,"expires")&&Away(p,s)<3.6f)return s;
        return null;
    }
    bool NearCrate(JToken p,JToken w){
        if(w["crates"] is JArray all)foreach(var c in all){int i=(int)Num(c,"i");if((!Yes(c,"wait")||Yes(c,"exposed"))&&i<crateSpots.Length&&Away(p,crateSpots[i])<1)return true;}
        return false;
    }

    float shown=-1,gainAt=-9;int gained=-1;
    void Score(JToken me,float R,bool team){
        int side=(int)Num(me,"side"),mine=0,theirs=0,rank=1,live=0;
        foreach(var q in snapshot["players"]){
            live++;if(Yes(q,"departed"))continue;int s=(int)Num(q,"score");
            if((int)Num(q,"side")==side)mine+=s;else theirs+=s;
            if(s>Num(me,"score"))rank++;
        }
        int value=team?mine:(int)Num(me,"score");
        if(shown<0)shown=value;
        if(value>gained){if(gained>=0){gainAt=Time.unscaledTime;gainText="+"+(value-gained);}gained=value;}else if(value<gained)gained=value;
        shown=Abs(value-shown)<1?value:Lerp(shown,value,1-Exp(-9*Time.unscaledDeltaTime));
        string digits=Count(RoundToInt(shown));bool many=live>1;
        paint.Art(many?"score_multi":"score",R);
        if(many){
            paint.Text(team?side==1?"JADE":"CORAL":"RANK",629.6f+R,team?31:32,team?9:8,Hex(0xa0ffff));
            paint.Text(team?Count(theirs):rank==1?"1st":rank==2?"2nd":rank==3?"3rd":Count(rank)+"th",629.6f+R,48,16,White);
            paint.Text(team?side==1?"CORAL":"JADE":"SCORE",689.3f+R,28,9.1f,Hex(0xffdc89),0);paint.Text(digits,768.6f+R,28,16,White,2);
            paint.Text("KO",689.3f+R,54.5f,9.1f,Hex(0xff9685),0);paint.Text(Count((int)Num(me["st"]??new JObject(),"kos")),768.6f+R,54.5f,16,White,2);
        }else{paint.Text("SCORE",701.6f+R,31.6f,9.1f,Hex(0xffdc89),0);paint.Text(digits,767.8f+R,31.7f,16,White,2);}
        float f=(Time.unscaledTime-gainAt)/1.1f;
        if(f<1)paint.Text(gainText,768.6f+R,(many?80:62)-8*Clamp01((f-.78f)/.22f),15.2f,new Color(1,.957f,.518f,f>.78f?1-(f-.78f)/.22f:1),2);
    }
    string gainText="";

    void Hunted(JToken p,JToken w,long at,float M){
        if(w["guards"] is not JArray guards||Yes(p,"out"))return;
        int i=-1;
        for(int k=0;k<guards.Count;k++)if(Name(guards[k],"target")==link.id){i=k;break;}
        if(i<0)for(int k=0;k<guards.Count;k++)if(Num(guards[k],"hp")>0&&Name(guards[k],"by")==link.id&&Ms(guards[k],"hit")>at-3000){i=k;break;}
        if(i<0)return;
        var g=guards[i];bool danger=Name(g,"mode")=="wind",mine=Name(g,"target")==link.id;float max=Num(g,"maxHP",150),hp=Num(g,"hp");
        string who=i==1?"Obsidian":"Golden",say=danger&&mine?Cue.TryGetValue(Name(g,"skill"),out var c)?c:"Dodge!":who+(mine?" hunts you":"");
        float wide=Max(105.6f,paint.Width(say,12)+4),x=136+M-wide/2+147.2f;
        var art=paint[i==1&&!danger?"hunted_dark":"hunted"];float grow=wide-105.6f;
        paint.Pill(i==1&&!danger?"hunted_dark":"hunted",x-16,54,art.size.x+grow,art.size.y,1,.3f);
        paint.Text(say,x+wide/2,71.5f,12,White);
        paint.Text((Yes(g,"tier")?"T"+Count((int)Num(g,"tier")):Count((int)Num(g,"lives",3))+" lives")+" · "+Count((int)hp)+"/"+Count((int)max),x+wide/2,87,11,Hex(0xffecab));
        paint.Put("white",x,95,wide,4,Hex(0x111a3a));paint.Put("white",x,95,wide*Clamp01(hp/max),4,i==1?Hex(0xcf9aff):Hex(0xffca4d));
    }

    void Overlays(JToken p,long at,bool flat){
        var b=paint.Bleed;void Full(string n,float a){if(a>0)paint.Put(n,b.x,b.y,b.width,b.height,a);}
        Full("fx_grade",1);
        if(flat){float f=(at-Ms(p,"ko"))/(float)Lying;Full("fx_veil",Min(1,Min(f*9,(1-f)*5)));}
        if(threatNear>0){var q=paint["fx_threat"];paint.Put("fx_threat",b.x+b.width*.46f*Sin(threatTurn),b.y,b.width,b.height,Min(.95f,1.25f-threatNear/5.2f));}
        long hurt=at-Ms(p,"hit");
        if(hurt>=0&&hurt<900&&Ms(p,"hit")>0){
            float a=1-hurt/900f,turn=(-Num(p,"from")+PI-orbit*Deg2Rad)*Rad2Deg;float s=paint.H*844/390;
            paint.Mid("fx_blow",paint.W/2,paint.H/2,s,paint.H,new Color(1,1,1,a),turn);
        }
        bool safe=Ms(p,"shield")>at,burst=!safe&&at-Ms(p,"popped")<750&&Ms(p,"popped")>0;float M=(paint.W-844)/2;
        if(safe||burst){
            Full("fx_shield",safe?1:1-(at-Ms(p,"popped"))/750f);paint.Art("shield_tag",M);
            paint.Text(burst?"Burst!":(Num(p,"shieldHits")==2?"2 hits":"1 hit")+" · "+Count(Secs(Ms(p,"shield")-at))+"s",563.8f+M,74,12,Hex(0xd4ffff));
        }
        if(Ms(p,"magnet")>at){Full("fx_magnet",1);paint.Art("magnet_tag",M);paint.Text(Count(Secs(Ms(p,"magnet")-at))+"s",330+M,119,12,Hex(0xfff2bf));}
    }

    void Labels(JToken me,long at,bool team){
        foreach(var q in snapshot["players"]){
            string id=(string)q["id"];
            if(Yes(q,"departed")||Yes(q,"out")||!actors.TryGetValue(id,out var a))continue;
            bool self=id==link.id;var head=a.root.position;
            long hit=Ms(q,"hit");float f=(at-hit)/720f;
            if(hit>0&&f>=0&&f<1&&Num(q,"taken")>0&&!(self&&firstPerson)){
                var v=view.WorldToScreenPoint(head+Vector3.up*((Yes(q,"robot")?3.6f:2.35f)+1.12f*Sqrt(f)));
                if(v.z>.2f){var s=ScreenUI(v);float k=(1+.36f*Sin(PI*Min(1,f*4)))*Clamp(230/v.z,14,46);paint.Text("−"+Count(RoundToInt(Num(q,"taken"))),s.x,s.y,k*.72f,new Color(1,.88f,.48f,1-Rise(.55f,1,f)));}
            }
            if(self)continue;
            var at3=view.WorldToScreenPoint(head+Vector3.up*1.95f);if(at3.z<.3f||at3.z>34)continue;
            var pos=ScreenUI(at3);if(pos.x<-60||pos.x>paint.W+60)continue;
            bool ally=team&&Num(q,"side")==Num(me,"side"),flat=Lies(q,at);
            string name=(Name(snapshot["world"]??new JObject(),"wanted")==id?"60 · ":"")+(string)q["name"];
            var tone=team?ally?Jade:Coral:Hex(0xffcc69);
            float limit=Yes(q,"robot")?300:FullHP(q),hp=flat?0:q["hull"]!=null&&q["hull"].Type!=JTokenType.Null?Num(q,"hull"):Num(q,"hp",limit);
            string health=flat?"KO":Count(CeilToInt(hp))+(limit!=100?"/"+Count((int)limit):"")+(Yes(q,"robot")?" Hull":" HP"),gold=Count(Haul(q))+" G";
            if(at3.z>19){float bw=paint.Width(name,10)+12;if(UnderBanner(pos,bw/2,18))continue;paint.Put("white",pos.x-bw/2,pos.y-18,bw,16,Hex(0x180e21,.88f));paint.Text(name,pos.x,pos.y-10,10,team?tone:White);continue;}
            float wn=paint.Width(name,13.5f),wh=paint.Width(health,12.2f),wg=paint.Width(gold,12.2f),wide=Max(wn,wh+wg+7)+16,x=pos.x-wide/2,y=pos.y-50;if(UnderBanner(pos,wide/2+5,53))continue;float fade=flat?.65f:1;
            paint.Pill("tag",x-5,y-3,wide+10,53,fade,.22f);
            paint.Put("white",x+6,y+40.5f,wide-12,4,new Color(.17f,.14f,.2f,fade));
            paint.Put("white",x+6,y+40.5f,(wide-12)*Clamp01(hp/limit),4,hp<=.3f*limit?Hex(0xff5a45):Hex(0x5fdc62));
            paint.Text(name,pos.x,y+11.5f,13.5f,team?tone:White);
            float row=(wh+wg+7)/2;
            paint.Text(health,pos.x-row,y+30,12.2f,flat||hp<=.3f*limit?Hex(0xff877d):Mint,0);paint.Text(gold,pos.x+row,y+30,12.2f,Hex(0xffdb76),2);
        }
        foreach(var (where,text,tone) in plaques){
            var v=view.WorldToScreenPoint(where);if(v.z<.3f)continue;var s=ScreenUI(v);
            // The web hangs a 4.3 by .94 metre plate here, so it shrinks with distance.
            float high=.94f*paint.H/(2*v.z*Tan(view.fieldOfView*Deg2Rad/2)),k=high/112;if(high<5||s.x<-high*3||s.x>paint.W+high*3)continue;
            paint.Pill("tag",s.x-250*k,s.y-48*k,500*k,94*k,1,32*k/34);
            paint.Text(text,s.x+(paint.Width(text,40*k)>382*k?0:12*k),s.y,Min(40*k,40*k*430*k/Max(1,paint.Width(text,40*k))),tone);
        }
        // Spring timers, and the board over each garden bridge. Scenery hides them, as on the web.
        foreach(var (where,top,text,tone,full,wide) in signs){
            var v=view.WorldToScreenPoint(where);if(v.z<.3f)continue;var s=ScreenUI(v);
            float high=(wide?3.875f:.72f)*paint.H/(2*v.z*Tan(view.fieldOfView*Deg2Rad/2)),k=high/(wide?160:96),half=wide?249*k:91*k;
            if(high<(wide?12:7)||s.x<-half||s.x>paint.W+half||Physics.Linecast(view.transform.position,where,1<<8,QueryTriggerInteraction.Ignore))continue;
            if(!wide){paint.Pill("tag",s.x-91*k,s.y-43*k,182*k,86*k,1,.5f);paint.Text(text,s.x,s.y,48*k,Hex(0xfff4d4));continue;}
            // Keep bridge signs below the fixed score panel at phone aspect ratios.
            if(s.x+half>paint.W-248&&s.y+61*k>0&&s.y-74*k<76)
                s.y=76+74*k;
            paint.Put("white",s.x-249*k,s.y-74*k,498*k,135*k,new Color(tone.r*.16f,tone.g*.24f,tone.b*.3f,.94f));
            paint.Put("white",s.x-249*k,s.y-74*k,498*k,4*k,tone);paint.Put("white",s.x-249*k,s.y+57*k,498*k,4*k,tone);
            paint.Text(top,s.x,s.y-40*k,Min(30*k,30*k*444*k/Max(1,paint.Width(top,30*k))),tone);
            paint.Text(text,s.x,s.y+13*k,Min(44*k,44*k*444*k/Max(1,paint.Width(text,44*k))),White);
            paint.Put("white",s.x-223*k,s.y+46*k,446*k*Clamp01(full),5*k,tone);
        }
        if(marks!=null)foreach(var (where,full,tier) in marks){
            var v=view.WorldToScreenPoint(where);if(v.z<.3f)continue;var s=ScreenUI(v);float k=Clamp(9/v.z,.45f,1.3f)*58;
            paint.Put("white",s.x-k/2-1.5f,s.y-4,k+3,8,Hex(0x111b32,.9f));paint.Put("white",s.x-k/2,s.y-2.5f,k*Clamp01(full),5,tier==2?Hex(0xff9adf):tier==1?Hex(0xffcb58):Hex(0x72e6ff));
        }
    }

    void Radar(JToken me,JToken w,long now,float yaw,bool team){
        const float U=1.032f,CX=57,CY=57;
        int deal=0;if(lobby["tricks"] is JArray t&&t.Count==4)deal=(int)t[0];
        paint.Art("map_"+deal);
        float X(float x)=>CX+x*U;float Y(float z)=>CY+z*U;
        void Dot(float x,float z,float r,Color c,Color edge,float line=.55f){float d=2*(r+line/2)*U,i=2*(r-line/2)*U;paint.Mid("disc",X(x),Y(z),d,d,edge);paint.Mid("disc",X(x),Y(z),i,i,c);}
        void Bar(float x,float z,float a,float b,Color c)=>paint.Mid("white",X(x),Y(z),a*U,b*U,c);
        void Crown(float x,float z,float k=1){paint.Mid("crown",X(x),Y(z)-.4f*k*U,8*k*U,6*k*U,Hex(0x5b3205));paint.Mid("crown",X(x),Y(z)-.4f*k*U,7.2f*k*U,5.2f*k*U,Hex(0xffd84a));}
        int prize=w["claimed"]==null||w["claimed"].Type==JTokenType.Null?Rush(now):-1;
        foreach(var q in launchSpots)Dot(q.x,q.y,1.35f,Hex(0x123a52),Hex(0x70ffff));
        if(snapshot["loot"] is JArray loot)foreach(var g in loot)if(!Yes(g,"wait")&&(Yes(g,"crown")||g["garden"]!=null&&g["garden"].Type!=JTokenType.Null&&(int)Num(g,"garden",-1)==prize))Crown(Num(g,"x"),Num(g,"z"),Yes(g,"royal")?1.25f:1);
        if(w["pads"] is JArray pads)foreach(var q in pads)Dot(Num(q,"x"),Num(q,"z"),.85f,Hex(0x04dada),White);
        var springs=w["springs"] as JArray;
        for(int i=0;i<springSpots.Length;i++){
            var s=springSpots[i];var pad=springs!=null&&i<springs.Count?springs[i]:null;
            if(pad!=null&&pad.Type==JTokenType.Object&&Ms(pad,"until")>now){Dot(s.x,s.y,2.05f,Hex(0x373344),Hex(0xffba54));Bar(s.x,s.y,2.4f,.85f,Hex(0xffcf64));}
            else if(pad!=null&&pad.Type==JTokenType.Object&&Name(pad,"owner")!=""){Dot(s.x,s.y,2.35f,Hex(0x136681),Hex(0x93ffff));Dot(s.x,s.y,.89f,Hex(0xeaffff),Hex(0xeaffff));}
            else{Dot(s.x,s.y,2.05f,Hex(0x00755a),Hex(0xe3fff0));Bar(s.x,s.y,2.9f,.95f,White);Bar(s.x,s.y,.95f,2.9f,White);}
        }
        foreach(var q in gateSpots)Dot(q.x,q.y,1.15f,Hex(0x5f2b97),Hex(0xf3ccff));
        if(w["drop"] is JObject drop){var q=dropSpots[(int)Num(drop,"i")];Dot(q.x,q.y,2.4f+.25f*Sin(now%100000*.008f),Yes(drop,"contested")?Hex(0xdf4621):Hex(0xffb915),Hex(0xfffddd));}
        if(w["stations"] is JArray fields)foreach(var s in fields)if(now>=Ms(s,"active")&&now<Ms(s,"until")){
            bool kind=Name(s,"by")==link.id||team&&Num(me,"side")==Num(s,"side");
            Dot(Num(s,"x"),Num(s,"z"),3.4f,kind?Hex(0x07d9a6,.45f):Hex(0xff7820,.4f),kind?Hex(0x74ffdb,.4f):Hex(0xffa358,.4f));Dot(Num(s,"x"),Num(s,"z"),.65f,White,White);
        }
        foreach(var q in snapshot["players"]){
            if((string)q["id"]==link.id||Yes(q,"out")||Yes(q,"departed"))continue;float x=Num(q,"x"),z=Num(q,"z");
            if(Name(w,"wanted")==(string)q["id"])Dot(x,z,2.5f,Hex(0x481522),Hex(0xffbd44));
            if(team&&Num(q,"side")==Num(me,"side")){paint.Mid("ally",X(x),Y(z)+.55f*U,8.2f*U,7.2f*U,Hex(0x06233b));paint.Mid("ally",X(x),Y(z)+.5f*U,6.6f*U,5.7f*U,Jade);if(Num(q,"hp")<=0){Bar(x,z,5,1.3f,Hex(0xb31832));Bar(x,z,1.3f,5,Hex(0xb31832));}}
            else{Dot(x,z,2.22f,Hex(0xfffbeb),Hex(0x080e26));Dot(x,z,1.77f,Coral,Coral,0);}
            if(Yes(q,"crown"))Crown(x,z-2.6f,.62f);
        }
        if(w["guards"] is JArray guards)for(int i=0;i<guards.Count;i++){
            var g=guards[i];if(Name(g,"mode") is "dead" or "daze"||Num(g,"hp")<=0)continue;float x=Num(g,"x"),z=Num(g,"z");bool owned=Name(g,"owner")!="";
            paint.Mid("white",X(x),Y(z),4.6f*U,4.6f*U,owned?Num(g,"side")==Num(me,"side")?Hex(0x50ffbf):Hex(0xff475a):White,45);
            paint.Mid("white",X(x),Y(z),3*U,3*U,Name(g,"mode")=="wind"?Hex(0xff2f2f):i==1?Hex(0x9846ff):Hex(0xf5a210),45);
            if(owned)Crown(x,z-1.8f,.82f);
        }
        if(!Yes(me,"out")){
            float x=X(Num(me,"x")),y=Y(Num(me,"z")),s=Sin(yaw),c=Cos(yaw),deg=yaw*Rad2Deg;
            paint.Mid("beam",x+10.5f*U*s,y-10.5f*U*c,42*U*.62f,21*U,White,deg);
            paint.Mid("me",x,y,8.6f*U,10*U,Hex(0x12102b),deg);paint.Mid("me",x,y,6.5f*U,7.7f*U,White,deg);
        }
    }

    float popAt=-9;int popped;bool poppedKo;
    void Aim(JToken p,long at,bool gone){
        if(gone||Ms(p,"assembleUntil")>at)return;
        float x=paint.W/2,y=paint.H/2;var a=paint["aim"].size;paint.Put("aim",x-a.x/2,y-a.y/2,a.x,a.y);
        float f=(Time.unscaledTime-popAt)/.5f;
        if(f<1){
            float k=29*(f<.18f?Lerp(1.5f,1,f/.18f):1),fade=f<.6f?1:1-(f-.6f)/.4f;paint.Put(poppedKo?"mark_1":"mark_0",x-k/2,y-k/2,k,k,fade);
            if(popped>0)paint.Text(Count(popped),x+24,y-22,22,new Color(1,.88f,.48f,fade),0);
        }
        if(Yes(p,"pour")){
            float full=Clamp01(Num(p,"fill")/PourTime);paint.Ring(x,y-26,92,1,Hex(0x131b2e,.6f));paint.Ring(x,y-26,92,full,Hex(0x7dffe0));
            paint.Ring(x,y-26,74,1,Hex(0x131b2e,.95f));paint.Text("Banking",x,y-26,12,Hex(0xa5ffe9));
        }
    }

    // ---- Before and after the match ----
    int hot=-1,drawn; // buttons are pressed on release over the same one
    bool Press(string art,string word,float x,float y,float w,float h=41,float size=14,bool off=false,Color tint=default){
        int me=drawn++;var shade=tint==default?Color.white:tint;shade.a=off?.5f:1;
        paint.Pill(art,x-3,y-3,w+6,h+6,shade,.5f,art=="lob_roomCode");paint.Text(word,x+w/2,y+h/2,size,new Color(1,.96f,.84f,off?.5f:1),1,art=="lob_start"&&tint==default?2:1); // Lilita has no arrows
        // Under an open sheet the panel still shows, but only the sheet takes presses.
        bool over=!off&&!inert&&!(accountOpen&&me<500)&&new Rect(x,y,w,h).Contains(ScreenUI(Input.mousePosition));
        if(over&&Input.GetMouseButtonDown(0))hot=me;
        if(!Input.GetMouseButtonUp(0)||!over||hot!=me)return false;
        hot=-1;sound.Play("click");return true;
    }
    void Leave(){
        if(voice!=null)voice.Leave(); // the web's stop() leaves voice first
        if(automation=="")ForgetSeat(); // the web's stop() clears vr-seat: RoomServers.cs
        // Out of a run the seat is given back, as the web's Leave does. A run keeps it, as before.
        if(link!=null&&lobby!=null&&(string)lobby["phase"]!="run"){link.Farewell();link=null;Cursor.lockState=CursorLockMode.None;}
        ExitRoom();UnityEngine.SceneManagement.SceneManager.LoadScene(0);
    }
    InputField nameBox,codeBox;
    void ShowEntry(bool on){
        if(on&&nameBox==null){
            if(!FindAnyObjectByType<UnityEngine.EventSystems.EventSystem>())new GameObject("Events",typeof(UnityEngine.EventSystems.EventSystem),typeof(UnityEngine.EventSystems.StandaloneInputModule));
            nameBox=paint.Entry(16);nameBox.text=guest;codeBox=paint.Entry(4);codeBox.text=joinCode;
        }
        if(nameBox==null)return;
        if(nameBox.gameObject.activeSelf!=on){nameBox.gameObject.SetActive(on);codeBox.gameObject.SetActive(on);}
        if(on){guest=nameBox.text;joinCode=codeBox.text.ToUpperInvariant();}
    }
    void Waiting(float mid){
        drawn=0;sound.Mood(-1,0,Time.unscaledDeltaTime);
        paint.Text("VAULT",36,32,32,White,0,2);paint.Text("RUSH",36+paint.Width("VAULT ",32,2),32,32,Hex(0xffc24a),0,2);
        if(link==null){
            // The web's entry card: what the game is, your name, and create or join.
            paint.Sheet("panel",22,92,302,298,24);
            paint.Text("SKY VAULTS · 1–12 PLAYERS",38,114,12.5f,Hex(0xffdf8c),0);
            paint.Text("Five minutes. Bank treasure. Earn 150 gold per KO.",38,134,11,Hex(0xc8def6),0,0);
            paint.Pill("lob_roomCode",35,154,275,44,1,.5f,true);paint.Text("Name",54,176,11,Hex(0xacc2e0),0);paint.Move(nameBox,104,156,190,40);
            paint.Pill("lob_roomCode",35,206,275,44,1,.5f,true);paint.Text("Room",54,228,11,Hex(0xacc2e0),0);paint.Move(codeBox,104,208,190,40);
            if(Press("lob_start",joinCode==""?"Create room":"Join room",35,270,267,41,18))ConnectRoom();
            if(MapButton(35,324,267,34))return;
            paint.Text(ServerLabel,173,374,9.5f,Hex(0x8fa6c4),1,0); // which servers rooms use: RoomServers.cs
            AccountChip(paint.W-14);AccountSheet();
            return;
        }
        Lobby(mid);
        if(link!=null&&!link.failed&&lobby!=null&&(string)lobby["phase"]=="lobby"){paint.Base();AccountChip(VoiceControls(paint.W-86-8,12,30,true,false)-8);AccountSheet();} // account, voice, then Leave, as the web's header
    }
    void Paused(float mid){
        paint.Over();drawn=100;var b=paint.Bleed;paint.Put("white",b.x,b.y,b.width,b.height,Hex(0x060c1d,.62f));
        float x=mid-160,y=paint.H/2-140;paint.Sheet("panel",x,y,320,280,24);
        paint.Text("MENU",mid,y+26,20,Hex(0xffdf8c),1,2);
        VoiceControls(x+320-14,y+6,30,true,false); // the mouse is free here, so voice can be reached on desktop
        paint.Text("Look speed",x+24,y+60,12,White,0);
        if(Press("lob_invite","−",x+170,y+42,50,36,18))sensitivity=Max(.3f,sensitivity-.1f);
        paint.Text(sensitivity.ToString("F1"),x+241,y+60,14,White);
        if(Press("lob_invite","+",x+262,y+42,50,36,18))sensitivity=Min(2.5f,sensitivity+.1f);
        if(Press("lob_invite",sound.effects?"Sounds on":"Sounds off",x+16,y+92,140)){sound.effects=!sound.effects;sound.Keep();}
        if(Press("lob_invite",sound.music?"Music on":"Music off",x+164,y+92,140)){sound.music=!sound.music;sound.Keep();}
        if(Press("lob_invite",firstPerson?"First person":"Third person",x+16,y+142,140,41,12.5f))firstPerson=!firstPerson;
        if(Press("lob_roomCode","Leave match",x+164,y+142,140,41,12.5f))Leave();
        if(Press("lob_start","Resume",x+16,y+196,288,41,19))pausedControls=false;
        paint.Text(link.status+" · "+link.ping+" ms · retries "+link.retries,mid,y+256,10,Hex(0xacc2e0));
    }
}
