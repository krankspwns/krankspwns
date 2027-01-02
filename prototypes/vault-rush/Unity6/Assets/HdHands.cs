using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using UnityEngine;
using static UnityEngine.Mathf;

// First-person hands for every avatar, moved the way the web game moves them.
// Everything is in web axes in front of the camera: x right, y up, -z ahead.
public partial class Encounter
{
    struct Spring { float x,v; public float To(float goal,float dt,float k,float c){int n=Clamp(CeilToInt(dt/.012f),1,4);for(int i=0;i<n;i++){v+=((goal-x)*k-v*c)*dt/n;x+=v*dt/n;}return x;} public void Kick(float n)=>v+=n; }
    struct Hand { public Vector3 at,turn; public bool yxz; public string pose; public Vector3 arm; public float free; }
    readonly struct Piece { public readonly int shape; public readonly Material look; public Piece(int s,Material m){shape=s;look=m;} }
    sealed class Gloves { public readonly Dictionary<string,Piece[]> sets=new(); public bool bare; }
    static readonly string[] HandSets={"fist","grip","open","arm"};
    static readonly Dictionary<string,float> HandSize=new(){{"net",.67f},{"hammer",.67f},{"spear",.8f},{"bomb",.62f},{"medkit",.66f},{"bubble",.7f},{"hook",.72f},{"rocket",.75f},{"magnet",.8f}};
    JObject handsHead; int firstHand; readonly Dictionary<string,Gloves> gloves=new(); readonly Dictionary<string,Material> handLooks=new(); Piece cuff;
    Spring swayX,swayY,fallSway,draw0,tilt; float lastYaw,lastPitch,gait; string heldKind=""; long kicked; bool footed=true;

    Gloves Wear(string avatar)
    {
        if(handsHead==null){
            var data=HdCodec.Unzip(HdMap.File("hands"));int size=BitConverter.ToInt32(data,0);
            handsHead=JObject.Parse(System.Text.Encoding.UTF8.GetString(data,4,size));firstHand=items.Add(data,4+size,handsHead["shapes"]);
            var m=items.Plain();m.SetFloat("_Metal",.42f);m.SetFloat("_Rough",.32f);cuff=new Piece(firstHand+(int)handsHead["bracer"],m);
        }
        if(avatar==null||handsHead["people"][avatar]==null)avatar="";
        if(gloves.TryGetValue(avatar,out var g))return g;
        g=gloves[avatar]=new Gloves();var from=handsHead["people"][avatar];g.bare=(bool)from["bare"];
        foreach(string set in HandSets){
            var list=(JArray)from[set];var all=g.sets[set]=new Piece[list.Count];
            for(int i=0;i<all.Length;i++){
                var q=(JArray)list[i];string finish=(string)q[1],key=q.ToString(Newtonsoft.Json.Formatting.None).Split(new[]{','},2)[1];int slot=(int)q[2];
                if(!handLooks.TryGetValue(key,out var m)){
                    m=handLooks[key]=items.Plain();m.SetVector("_Tint",new((float)q[3],(float)q[4],(float)q[5],1));
                    m.SetFloat("_Metal",finish=="metal"?.62f:0);m.SetFloat("_Rough",finish=="metal"?.3f:finish=="sheen"?.34f:.72f);
                    if(finish=="glow")m.SetFloat("_Kind",7);else if(slot>=0){m.SetFloat("_Kind",8);m.SetVector("_Emit",new(slot%8,slot/8,0,0));}
                }
                all[i]=new Piece(firstHand+(int)q[0],m);
            }
        }
        return g;
    }
    static float StrikeCurve(float age,bool heavy)=>Rise(0,80,age)*(1-Rise(heavy?140:105,heavy?440:310,age));
    static float After(float ms,bool heavy)=>Rise(0,92,ms)*(1-Rise(92,heavy?447:332,ms));
    static float Sliding(JToken p,long now)=>Yes(p,"slide")&&Num(p,"y")<=WebFloor(Num(p,"x"),Num(p,"z"))+.05f?Rise(0,95,now-Ms(p,"slide"))*(1-Rise(415,620,now-Ms(p,"slide"))):0;
    static float Using(JToken p,long now)=>Yes(p,"used")?Rise(0,90,now-Ms(p,"used"))*(1-Rise(180,360,now-Ms(p,"used"))):0;
    static float Guarding(JToken p,long now)=>Yes(p,"block")?Rise(0,55,now-Ms(p,"block"))*(1-Rise(290,395,now-Ms(p,"block"))):0;
    static bool Lifts(JToken p)=>Name(p,"usedKind") is "bubble" or "magnet";
    float ChargeTime(JToken p)=>Yes(snapshot["world"],"chargedGear")&&Name(p,"item") is "spear" or "hammer"&&Yes(snapshot["world"],"chargedGear")?1000:450;
    // When the spear leaves, or left, the hand. Milliseconds since then, or null.
    static float? Cast(JToken p,long now){
        long release=p["dive"] is JObject d&&Name(d,"kind")=="spear"&&Yes(d,"release")?Ms(d,"release"):Yes(p,"throwAt")?Ms(p,"throwAt"):Name(p,"usedKind")=="spear"?Ms(p,"used"):0;
        return release==0||now-release>=480?null:now-release;
    }

    void DrawHands(JToken p,long now,float dt)
    {
        long ko=Ms(p,"ko");bool flat=ko>0&&now-ko<2400;var g=Wear(Name(p,"av"));
        float yaw=orbit*Deg2Rad,t=sceneTime,speed=new Vector2(Num(p,"dx"),Num(p,"dz")).magnitude;bool grounded=Abs(Num(p,"y")-WebFloor(Num(p,"x"),Num(p,"z")))<.03f;
        float sliding=Sliding(p,now),sway=grounded?(1-sliding)*Min(1,speed/4.65f):0;var me=poses[link.id];
        float turnX=DeltaAngle(lastYaw*Rad2Deg,yaw*Rad2Deg)*Deg2Rad,turnY=lookPitch-lastPitch;lastYaw=yaw;lastPitch=lookPitch;
        long swing=Ms(p,"swing");bool heavy=swing>0&&Ms(p,"heavy")==swing,left=Num(p,"hand")==-1;float age=now-Ms(p,"used");string used=Name(p,"usedKind");
        bool activating=Lifts(p)&&age>=0&&age<620&&!(swing>Ms(p,"used"))&&!Yes(p,"crown"),riding=Ms(p,"rocketUntil")>now;
        string kind=riding?"":Yes(p,"hook")?"hook":activating?(age<440?used:""):InHand(p,now);bool weapon=kind is "hammer" or "spear";
        if(kind!=heldKind){heldKind=kind;if(!activating)draw0.Kick(-4.2f);}
        float sw=swing>0?StrikeCurve(now-swing,heavy):0,wind=Yes(p,"rushAt")?1:Yes(p,"charge")?Rise(0,ChargeTime(p),now-Ms(p,"charge")):0;
        float run=Min(1,Num(p,"run")/900)*sway,s1=Sin(gait),s2=Abs(Cos(gait)),strafe=(Num(p,"dx")*Cos(yaw)+Num(p,"dz")*Sin(yaw))/4.65f;
        float lx=swayX.To(Clamp(-turnX*1.5f,-.08f,.08f),dt,150,17),ly=swayY.To(Clamp(turnY*1.3f,-.06f,.06f),dt,170,18);
        float fall=fallSway.To(grounded?0:Clamp(-Num(p,"vy")*.007f,-.05f,.05f),dt,210,19),up=draw0.To(0,dt,120,17),lean=tilt.To(-strafe*.1f,dt,90,16);
        if(grounded&&!footed)fallSway.Kick(-.9f);footed=grounded;
        if(Ms(p,"landed")>kicked){kicked=Ms(p,"landed");swayY.Kick(heavy?-1.1f:-.6f);}
        if(flat||lookBack)return;
        float y0=-.215f-me.squash*.13f*.25f+fall+up*.35f+ly-s2*.012f*sway,toss=Max(0,1-(now-Ms(p,"hurl"))/300f);

        float r0=left?0:sw;Hand R=default,L=default;
        R.at=new(.235f-.15f*r0+lx+s1*.018f*sway-wind*.02f,y0+.1f*r0+run*.02f*s1+wind*.09f,-.42f-.25f*r0+wind*.05f-toss*.22f);
        R.turn=new(.16f+.14f*run*s1-.12f*r0+wind*.35f,.2f+.16f*r0,-.16f+lean-.55f*r0*(kind==""?1:0));
        if(kind=="hammer"){float arc=Sin(r0*PI);R.at+=new Vector3(.055f+.045f*arc-.08f*r0+.075f*wind,.025f+.07f*arc-.105f*r0,-.14f-.045f*wind);R.turn=new(-.42f+.69f*wind+.22f*arc-1.36f*r0,.08f+.25f*r0,-1.73f+lean);R.yxz=true;}
        if(kind=="spear"){R.at+=new Vector3(.04f*r0,.055f-.07f*r0,-.12f*r0+.08f*wind);R.turn=new(-1.41f-.08f*r0,.12f,-1.56f);R.yxz=true;}
        if(kind=="medkit"){R.at+=new Vector3(-.025f,.166f,-.115f);R.turn=new(.08f,.08f,-.08f+lean);}
        else if(kind=="net"){float k=used=="net"?Using(p,now):0;R.at+=new Vector3(.032f,.042f,k*.064f);R.turn=new(.04f+.23f*k,.14f,.02f+lean);}
        else if(kind!=""&&!weapon&&kind!="hook"){R.at.y+=.05f;R.turn.z=-2.96f+lean;}
        R.pose=kind!=""?"grip":r0>0||wind>0||run>.3f?"fist":"open";

        float l0=left?sw:0;
        L.at=new(-.235f+.15f*l0+lx-s1*.018f*sway,y0+.1f*l0-run*.02f*s1-(kind!=""&&kind!="hammer"?.05f:0),-.42f-.25f*l0);
        L.turn=new(.16f-.14f*run*s1-.12f*l0,-.2f-.16f*l0,.16f+lean+.55f*l0);L.pose=l0>0||run>.3f?"fist":"open";
        if(Yes(p,"upper")&&Ms(p,"upper")==swing){if(left){L.at.y+=.17f*sw;L.turn.x+=.9f*sw;}else{R.at.y+=.17f*sw;R.turn.x+=.9f*sw;}}
        if(!weapon)L.at.y+=.03f;if(kind=="")R.at.y+=.03f;
        // The other fist stays up while this one is out.
        float cover=swing>0&&kind==""&&!Yes(p,"upper")&&now-swing<520?Rise(0,60,now-swing)*(1-Rise(210,430,now-swing)):0;
        if(cover>0){if(left){R.at.y+=.06f*cover;R.at.x-=.05f*cover;if(cover>.3f)R.pose="fist";}else{L.at.y+=.06f*cover;L.at.x+=.05f*cover;if(cover>.3f)L.pose="fist";}}
        float guard=Guarding(p,now);
        if(guard>0){L.at.x+=.095f*guard;R.at.x-=.095f*guard;L.at.y+=.18f*guard;R.at.y+=.18f*guard;L.turn.z-=.95f*guard;R.turn.z+=.95f*guard;L.pose="fist";if(kind=="")R.pose="fist";}
        if(sliding>0){L.at.y+=.05f*sliding;L.at.x-=.07f*sliding;L.turn.z+=.95f*sliding;L.pose="open";R.at.z+=.06f*sliding;R.turn.z-=.52f*sliding;}
        float through=swing>0?After(now-swing,heavy):0;
        if(kind=="hammer"){R.turn.y+=.38f*(through-r0);R.turn.z+=.32f*through;R.at.y-=.04f*through;}
        else if(kind=="spear"){R.turn.x-=.16f*wind;R.at.z+=.065f*wind+.05f*(through-r0);}
        if(sliding==0&&guard==0){L.at.y+=.055f*me.drive-.035f*me.squash;L.turn.z+=.32f*me.drive;R.at.y-=.036f*me.drive+.025f*me.squash;}

        float? cast=Cast(p,now);float use=Using(p,now),shrink=0,raise=0;
        if(activating){
            raise=Rise(0,205,age);float reach=raise*(1-Rise(205,520,age));
            R.at=Vector3.Lerp(R.at,new(.024f,-.115f,-.564f),reach);L.at=Vector3.Lerp(L.at,new(-.175f,-.135f,-.52f),reach);L.turn.z-=.48f*reach;
            if(age>200)R.pose=L.pose="open";shrink=Rise(used=="bubble"?235:175,440,age);
        }else if(use>0&&cast==null&&used=="banana"){R.at+=new Vector3(-.14f*use,.12f*use,-.12f*use);R.turn.x-=.65f*use;}
        Gesture(ref R,ref L,p,now,kind,used,age);
        // Around a held handle the forearm keeps pointing at the elbow.
        bool held=kind!=""||used=="bomb"&&age<490;var home=new Vector3(.5972f,-.3985f,.6961f);
        R.arm=home;R.free=held?1:0;
        float wide=Min(1.19f,(float)Screen.width/Screen.height/1.78f);
        if(cast is float c)Throw(ref R,ref L,c,p["dive"] is JObject,wide,home);
        if(kind=="hammer"){
            if(p["dive"] is JObject dive&&Name(dive,"kind")=="hammer")slamAt=Yes(dive,"land")?Ms(dive,"land"):Ms(dive,"release")+380;
            else if(!(p["slam"] is JObject s)||Abs(Ms(s,"at")-slamAt)>40)slamAt=0;
            if(slamAt>0&&now-slamAt<530)Plunge(ref R,ref L,now-slamAt,wide,home);
        }
        var eye=Frame3(view.transform);
        if(Yes(p,"crown")){
            var hat=Next("crown");hat.root=eye*HdItems.Join(new(lx,y0+.015f,-.6f),new(.35f,t*.6f,0),Vector3.one*.34f);items.Draw(hat,false);
            R.at=new(.15f+lx,y0-.02f,-.5f);L.at=new(-.15f+lx,y0-.02f,-.5f);R.turn=new(.25f,.35f,-.2f);L.turn=new(.25f,-.35f,.2f);R.yxz=false;R.pose=L.pose="grip";R.free=0;
        }
        if(riding&&items.Has("rocket")){
            float lift=Rise(0,235,now-Ms(p,"launch"));var n=Next("rocket");Unfold(n,"rocket",now-Ms(p,"launch"),.48f);
            n.root=eye*HdItems.Join(new(.22f*(1-lift),-.17f-.43f*lift,-.46f+.035f*lift),new(.13f*(1-lift),0,0),Vector3.one*(.75f+.91f*lift));items.Draw(n,false);
        }
        var right=eye*HdItems.Join(R.at,R.turn,Vector3.one,R.yxz);
        Show(g,R,right,eye,1);var leftHand=eye*HdItems.Join(L.at,L.turn,Vector3.one);Show(g,L,leftHand,eye,-1);
        if(high&&sw>.01f&&Name(p,"weapon")==""&&!Yes(p,"crown"))paint3.Veil("~streak",(left?leftHand*Matrix4x4.Scale(new(-1,1,1)):right),paint3.Tone(heavy?0xffcd57:0xe3faff,.66f*sw));
        bool ready=Ms(p,"counter")>now;if(kind=="")items.Glow(right.MultiplyPoint3x4(new(0,-.05f,0)),.5f,paint3.Tone(ready||guard>0?0x53ffeb:0xffb14a),ready?.8f:Max(guard,wind)*.9f);
        if(p["hook"] is JObject line)Rope(right.MultiplyPoint3x4(Vector3.zero),line);
        if(kind=="hammer"&&g.bare)items.Put(cuff.shape,cuff.look,Forearm(R,right,eye),false);
        if(kind==""||!items.Has(kind)||shrink>=.99f)return;
        float size=(HandSize.TryGetValue(kind,out var z)?z:1)*(1-shrink);var spot=new Vector3(0,-.033f,-.027f);var roll=Vector3.zero;var twist=Matrix4x4.identity;bool turned=false;
        if(weapon)roll=new(0,PI/2,kind=="hammer"?0:-PI/2);
        else if(kind=="medkit")spot.y-=.155f*size;
        else if(kind=="hook")spot.y+=.06f;
        else if(kind=="magnet"){spot=new(0,-.035f,-.026f);turned=true;twist=HdMap.Turn(2,PI)*HdMap.Turn(0,1.22f);} // Z, then X
        else if(kind=="mine"){spot=new(0,.035f,-.065f);roll.x=.38f;}
        else if(kind=="banana"){spot=new(.079f,-.011f,.002f);roll.z=PI;}
        else{spot=new(0,kind=="rocket"?-.061f:-.052f,-.038f);roll.z=PI;}
        if(activating)spot=new(0,-.052f-.063f*raise,-.038f-.045f*raise);
        var gear=Next(kind);Unfold(gear,kind,(t-handDrawn(kind,t))*1000,Max(r0,Max(wind,use)));
        gear.root=right*(turned?HdItems.Join(spot,Vector3.zero,Vector3.one)*twist*Matrix4x4.Scale(Vector3.one*size):HdItems.Join(spot,roll,Vector3.one*size));items.Draw(gear,false);
        if(!weapon)return;
        bool diving=p["dive"] is JObject fall0&&Name(fall0,"kind")=="spear";Energize(gear.root,kind=="hammer",cast is float since&&diving?Clamp01(1+since/1000):wind,t,true,diving&&cast!=null);
        Trace("me",eye,gear.root,kind,swing,now-swing,high&&kind==Name(p,"weapon"));
    }
    long slamAt; string drawnKind=""; float drawnAt;
    float handDrawn(string kind,float t){if(kind!=drawnKind){drawnKind=kind;drawnAt=t;}return drawnAt;}
    // A camera or a runner as a web matrix. Both face down their own -Z there.
    static Matrix4x4 Frame3(Transform c)
    {
        Vector3 r=c.right,u=c.up,f=c.forward,p=c.position;var m=Matrix4x4.identity;
        m.m00=r.x;m.m10=r.y;m.m20=-r.z;m.m01=u.x;m.m11=u.y;m.m21=-u.z;m.m02=-f.x;m.m12=-f.y;m.m22=f.z;m.m03=p.x;m.m13=p.y;m.m23=-p.z;return m;
    }
    static Matrix4x4 Forearm(Hand h,Matrix4x4 hand,Matrix4x4 eye)
    {
        if(h.free<=0)return hand;
        return eye*Matrix4x4.Translate(h.at)*Aim(h.arm);
    }
    // Turns +Z onto a direction by the shortest way.
    static Matrix4x4 Aim(Vector3 to)
    {
        to=to.normalized;float c=to.z,x=-to.y,y=to.x,k=1/(1+Max(c,-.999f));var m=Matrix4x4.identity;
        m.m00=c+x*x*k;m.m01=x*y*k;m.m02=y;m.m10=x*y*k;m.m11=c+y*y*k;m.m12=-x;m.m20=-y;m.m21=x;m.m22=c;return m;
    }
    void Show(Gloves g,Hand h,Matrix4x4 hand,Matrix4x4 eye,int side)
    {
        int Of(Piece q)=>side<0?items.Twin(q.shape):q.shape;
        foreach(var q in g.sets[h.pose??"open"])items.Put(Of(q),q.look,hand,false);
        var arm=Forearm(h,hand,eye);foreach(var q in g.sets["arm"])items.Put(Of(q),q.look,arm,false);
    }
    static void Gesture(ref Hand R,ref Hand L,JToken p,long now,string kind,string used,float age)
    {
        if(Yes(p,"rushDue")||Yes(p,"rushAt")){
            float brace=Yes(p,"rushAt")?1:Rise(0,670,now-Ms(p,"charge")),drive=Yes(p,"rushAt")?Rise(0,110,now-Ms(p,"rushAt")):0;
            R.at+=new Vector3(-.055f*brace-.155f*drive,.06f*brace-.063f*drive,.09f*brace-.32f*drive);R.turn.x+=.32f*brace-.6f*drive;
            L.at+=new Vector3(.19f*brace,.08f*brace,-.14f*brace-.13f*drive);L.pose="grip";return;
        }
        if(Ms(p,"rocketUntil")>now){float k=Rise(0,225,now-Ms(p,"launch"));R.at+=new Vector3(-.08f,-.02f,-.13f)*k;L.at+=new Vector3(.08f,-.02f,-.13f)*k;R.pose=L.pose="grip";return;}
        if(age<0||age>520&&!Yes(p,"hook")||Ms(p,"swing")>Ms(p,"used")||Ms(p,"charge")>Ms(p,"used"))return;
        float send=Rise(0,105,age)*(1-Rise(155,495,age)),recoil=Rise(0,64,age)*(1-Rise(65,320,age));
        switch(used){
            case "hook":float pull=Yes(p,"hook")?Rise(0,135,age):send;R.at+=new Vector3(-.11f*pull,.085f*pull,.075f*recoil-.19f*pull);R.turn.x+=.32f*recoil;L.at+=new Vector3(.24f*pull,.09f*pull,-.22f*pull);if(pull>.4f)L.pose="grip";break;
            case "net":R.at+=new Vector3(-.12f*send,0,.06f*recoil-.115f*send);R.turn.x+=.16f*recoil;R.turn.z-=.12f*recoil;L.at+=new Vector3(.3f,.08f,-.19f)*send;if(send>.4f)L.pose="grip";break;
            case "medkit":L.at+=new Vector3(.17f,.09f,-.26f)*send;R.at+=new Vector3(-.11f,.06f,-.3f)*send;if(kind==""&&send>.1f)R.pose=L.pose="open";break;
            case "mine":R.at+=new Vector3(-.205f,.056f,-.25f)*send;R.turn.z-=.92f*send;L.at.x-=.07f*send;if(kind==""&&send>.1f)R.pose="open";break;
            case "bomb":R.at+=new Vector3(-.21f*send,.19f*recoil+.07f*send,0);R.turn.x-=.86f*send;R.turn.z-=.62f*send;L.at.z+=.07f*send;L.turn.z+=.24f*send;if(kind==""&&send>.1f)R.pose="open";break;
        }
    }
    static void Throw(ref Hand R,ref Hand L,float age,bool plunge,float wide,Vector3 home)
    {
        float raise=Rise(-1000,-620,age),coil=Rise(-650,-285,age),drive=Rise(-138,12,age),follow=Rise(0,170,age),blend=Rise(-1000,-821,age)*(1-Rise(105,440,age));
        var at=new Vector3((.235f-.061f*raise+.118f*coil-.169f*drive-.065f*follow)*wide,-.16f+.218f*raise+.081f*coil-.155f*drive-.125f*follow,-.42f-.19f*raise+.307f*coil-.48f*drive+.11f*follow);
        float tuck=plunge?Rise(-1000,-835,age)*(1-drive):0;at=Vector3.Lerp(at,new((.53f+.167f*coil)*wide,.337f+.312f*coil,-.325f+.24f*coil),tuck);R.at=Vector3.Lerp(R.at,at,blend);
        if(age<0){R.yxz=true;R.turn=plunge?new(-1.41f-.48f*tuck-.13f*coil-.06f*drive,.12f+.17f*tuck+.077f*coil-.04f*drive,-1.56f):new(-1.41f+.1f*raise-.3f*coil+.06f*drive,.12f-.29f*raise+.078f*coil+.12f*drive,-1.56f);}
        else{R.pose="open";R.yxz=false;R.turn=new(.16f-.39f*blend,.2f+.18f*blend,-.16f-.78f*blend);}
        float guide=raise*(1-drive);L.at+=new Vector3(.142f*guide-.075f*drive*blend,.171f*guide-.065f*drive*blend,-.31f*guide);L.turn.z-=.42f*guide;
        var elbow=(new Vector3(.49f*wide,-.32f+.14f*coil-.16f*drive,-.06f)-R.at).normalized;R.arm=Vector3.Lerp(home,elbow,blend);R.free=1;
    }
    static void Plunge(ref Hand R,ref Hand L,float age,float wide,Vector3 home)
    {
        float fold=Rise(-1380,-1010,age),lift=Rise(-1130,-420,age),swing=Pow(Rise(-310,8,age),1.5f),snap=Rise(-168,12,age),guard=fold*(1-swing),bounce=Rise(40,172,age)*(1-Rise(172,335,age)),blend=Rise(-1380,-1220,age)*(1-Rise(128,530,age));
        R.at=Vector3.Lerp(R.at,new(.29f+(.095f*wide-.29f)*swing+(.526f*wide-.29f)*guard,-.19f+.112f*fold+.64f*lift-.78f*swing+.073f*bounce,-.56f+guard*(.067f+.18f*lift)-.188f*Sin(PI*swing)-.04f*swing),blend);
        R.turn=Vector3.Lerp(R.turn,new(-.42f-1.77f*snap+.31f*bounce,.08f,-1.73f+.17f*swing),blend);
        var elbow=(new Vector3(.49f*wide,-.28f,-.05f)-R.at).normalized;float a=PI/2+.12f+.92f*lift;
        R.arm=Vector3.Lerp(home,Vector3.Lerp(new(0,-Sin(a),Cos(a)),elbow,swing),fold*blend);
        L.at+=blend*new Vector3(.084f*fold-.135f*lift-.054f*swing,.105f*fold-.12f*lift-.076f*swing,-.235f*lift+.18f*swing);L.turn.z-=.45f*lift*blend;
    }
}
