using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using UnityEngine;
using static UnityEngine.Mathf;

// The healing springs, return cannons, garden signs, jackpot beacon, bridge arrows, petals and wind.
public partial class Encounter
{
    const float SpringWide=1.85f,ShellWide=1.85f/.8f,ShellHeart=.13f+.6f*ShellWide,SpringRest=10000; const int Honey=0xffe599,Mint3=0x55ffce,Ivory=0xf4fff3;
    sealed class Pool { public float open,phase; public bool inside; public long entered,last,closed; }
    readonly Pool[] pools={new(),new(),new(),new()}; readonly Material[] shells=new Material[4]; Color budTint;
    static float ShellAt(float age)=>ShellWide*Rise(0,460,age);
    static readonly (string name,string effect,int tint)[] Powers={("Verdant","Verdant robot",0x56ff95),("Astral","Astral robot",0xd784ff),("Glacier","Obsidian Guardian",0x54eaff),("Inferno","Golden Guardian",0xff873b)};
    // Floating signs for the HUD: a small timer, or a wide two-line board.
    readonly List<(Vector3 at,string top,string text,Color tone,float full,bool wide)> signs=new();
    // Feet rest on the raised rim of a spring.
    float SpringLift(float x,float z){foreach(var s in springSpots){float d=new Vector2(x-s.x,z-s.y).magnitude;if(d<SpringWide+.17f)return .21f*(1-Rise(SpringWide-.28f,SpringWide+.17f,d));}return 0;}

    void Metal(string name,Vector3 at,Vector3 turn,Vector3 size,Color tint,Matrix4x4? facing=null)
    {
        var f=Next(name);foreach(var m in Tinted(f,f.model.name[f.model.parts[0].node]))m.SetVector("_Tint",(Vector4)tint);
        f.root=facing is Matrix4x4 e?Matrix4x4.Translate(at)*e*Matrix4x4.Scale(size):HdItems.Join(at,turn,size,true);items.Draw(f);
    }
    void Shine(string shape,float x,float y,float z,float w,float h,float d,int tint,float turn=0)=>paint3.Veil(shape,HdItems.Join(new(x,y,z),new(0,turn,0),new(w,h,d)),paint3.Tone(tint,.94f));
    void Barrier(int i,Vector2 at,float y,float r)
    {
        var m=shells[i]??=Presentation.Make("HdSpring");m.SetFloat("_Radius",r);m.SetVector("_Heart",new(at.x,y,at.y,1));Place(globe,m,HdItems.Join(new(at.x,y,at.y),Vector3.zero,Vector3.one*r),r);
    }
    void Springs(JToken world,long now,Vector3 focus,float dt)
    {
        var eye=Web(view.transform.position);var facing=Frame3(view.transform);facing.m03=facing.m13=facing.m23=0;var pads=world is JObject?world["springs"] as JArray:null;float t=Clock(now);
        for(int i=0;i<springSpots.Length&&i<4;i++){
            var s=pools[i];Vector2 p=springSpots[i];float x=p.x,z=p.y,near=new Vector2(eye.x-x,eye.z-z).magnitude;var pad=pads!=null&&i<pads.Count&&pads[i].Type==JTokenType.Object?pads[i]:null;
            long until=pad==null?0:Ms(pad,"until");float remaining=Max(0,until-now);string owner=pad==null?"":Name(pad,"owner");
            if(remaining>0&&near>2.5f)signs.Add((new(x,2.38f,-z),"",CeilToInt(remaining/1000)+"s",Hex(0xffc45d),1,false));
            bool occupied=false,healing=false;
            foreach(var q in snapshot["players"]){
                if(Yes(q,"out")||Yes(q,"departed")||Num(q,"hp")<=0||Num(q,"y")>.05f||new Vector2(Num(q,"x")-x,Num(q,"z")-z).magnitude>SpringWide)continue;
                occupied=true;if(Yes(q,"healing")&&(pad==null||(string)q["id"]==owner))healing=true;
            }
            if(occupied&&!s.inside)s.entered=now;s.inside=occupied;float gap=Clamp(now-s.last,0,100);s.last=now;
            if(owner!=""&&remaining<=0){if(s.closed==0)s.closed=now;long from=Yes(pad,"sealed")?Ms(pad,"sealed"):s.closed;Barrier(i,p,ShellHeart,Max(.01f,ShellAt(now-from)));}else s.closed=0;
            if(remaining>0){
                // Shut for ten seconds. The petals fold in and light up again one by one.
                long end=until-(long)SpringRest;float close=Rise(0,1150,now-end),peak=ShellAt(end-(Yes(pad,"sealed")?Ms(pad,"sealed"):end-460)),k=(1-close)*peak/ShellWide;s.open=k;
                if(k>.005f){
                    float r=ShellWide*k;Barrier(i,p,.13f+(ShellHeart-.13f)*k,r);Shine("~hoop",x,.225f,z,SpringWide*k,k,SpringWide*k,Honey);
                    int count=high?12:6;for(int j=0;j<count;j++){float a=j*PI*2/count+close*1.7f,h=Sin(PI*close)*.06f;Shine("~octa",x+Sin(a)*r,.23f+k*(.42f+.24f*(j%3)),z+Cos(a)*r,h,2*h,h,j%2==1?Mint3:Honey);}
                }
                Metal("basin",new(x,0,z),Vector3.zero,Vector3.one,new(.25f+.75f*k,.18f+1.53f*k,.21f+1.21f*k,1));int lit=FloorToInt((1-remaining/SpringRest)*12);
                for(int j=0;j<12;j++){float a=j*PI/6,lift=k*(1+.13f*Cos(t*5+j*PI/3));Metal("bud",new(x+1.61f*Sin(a),.142f+.19f*lift,z+1.61f*Cos(a)),new(-.22f-lift*.96f,a,0),Vector3.one,j<lit?new(1.4f,.88f,.32f,1):new(.21f+1.41f*k,.17f+1.25f*k,.2f+1.8f*k,1));}
                continue;
            }
            float age=until>0?now-until:1e9f;bool ready=age<1400;float flare=ready?Sin(PI*Rise(0,1050,age)):0,goal=healing?1:occupied?.42f:0;
            s.open+=(goal-s.open)*(1-Exp(-gap*.012f));float open=s.open;s.phase=Repeat(s.phase+gap*(.46f+.62f*open)*.001f,1);
            Metal("basin",new(x,0,z),Vector3.zero,Vector3.one,new(1+flare,1+open*.71f+flare,1+open*.42f+flare,1));
            for(int j=0;j<12;j++){float a=j*PI/6,ripple=ready?Sin(PI*Rise(0,620,age-j*32)):0,lift=Max(open*(1+.13f*Cos(t*5+j*PI/3)),ripple);Metal("bud",new(x+1.61f*Sin(a),.142f+.19f*lift,z+1.61f*Cos(a)),new(-.22f-lift*.96f,a,0),Vector3.one,new(1+lift*.62f,1+lift*.42f,1+lift,1));}
            bool far=near>3.6f;
            if(ready){
                for(int j=0;j<2;j++){float u=Rise(0,850,age-145*j);if(u<=0||u>=1)continue;float r=.22f+u*(j==1?1.78f:2.42f);Shine("~hoop",x,.21f+.09f*Sin(PI*u),z,r,2*(1-u),r,j==1?Mint3:Honey);}
                if(far&&!occupied&&flare>.01f)Curtain(x,.17f,z,1.28f,2.36f*flare);
                int count=high?24:12;for(int j=0;j<count;j++){float u=(age-j%6*60)/1060;if(u<=0||u>=1)continue;float a=PI*2*j/count+u*1.8f,r=.55f+u*1.4f+.26f*Sin(j*3.7f),h=4*u*(1-u)*(!far?.49f:1.24f+.79f*Sin(j*2.4f)),w=.084f*Sin(PI*u);Shine("~octa",x+r*Cos(a),.24f+h,z+r*Sin(a),w,w*2.3f,w,j%2==1?Honey:Mint3);}
            }
            if(!occupied&&far){float rise=ready?Rise(0,525,age):1,bounce=ready?.27f*Sin(PI*Rise(260,880,age)):0,size=.84f*rise+bounce*.5f;if(size>.01f)Metal("crest",new(x,.27f+(1.64f+.11f*Sin(t*2.6f+i))*rise+bounce,z),Vector3.zero,Vector3.one*size,Color.white,facing);}
            float flash=Rise(0,445,now-s.entered);if(flash<1){float r=.46f+1.35f*flash;Shine("~hoop",x,.25f,z,r,1-flash,r,Honey);}
            float ring=1.39f+.062f*Cos(t*3.8f);Shine("~hoop",x,.194f,z,ring,1,ring,healing?Ivory:Mint3);
            for(int j=0;j<(high?8:4);j++){float u=Repeat(s.phase+j*.381f+i*.21f,1),a=t*.65f+j*2.4f,w=(.038f+.04f*open)*Sin(PI*u);Shine("~octa",x+1.5f*Sin(a),.29f+u*(.49f+1.06f*open),z+1.5f*Cos(a),w,2*w,w,j%2==1?Honey:Mint3);}
        }
        foreach(var q in snapshot["players"]){
            // Anyone pushed out by a closing shell leaves a ripple on it.
            if(q["springPush"] is JObject push&&!Yes(q,"out")&&Num(q,"hp")>0){
                int i=(int)Num(push,"i");float d=Num(push,"d"),px=Num(push,"x"),pz=Num(push,"z");long start=Ms(push,"start");float entry=Clip((d-.24f)/ShellWide),contact=Max(Ms(push,"at")-start,460*(.5f-Sin(Asin(1-2*entry)/3))),since=now-start-contact;
                if(since>=0&&since<380&&i<springSpots.Length){
                    var c=springSpots[i];float r=ShellAt(now-start),u=since/380,turn=Atan2(px,pz);
                    for(int j=0;j<2;j++){float w=.12f+u*(j==1?.66f:.96f);Shine("~shock",c.x+px*r,1.28f,c.y+pz*r,w,w,1-u,j==1?Honey:Ivory,turn);}
                    for(int j=0;j<8;j++){float a=j*PI/4,w=.085f*(1-u),wide=.24f+u*.89f;Shine("~octa",c.x+px*(r+.3f*u)+pz*Sin(a)*wide,1.28f+Cos(a)*wide,c.y+pz*(r+.3f*u)-px*Sin(a)*wide,w,w*1.8f,w,j%2==1?Honey:Mint3);}
                }
            }
            if(!Yes(q,"healing")||Num(q,"hp")<=0||Yes(q,"out")||Yes(q,"departed"))continue;
            var at=actors.TryGetValue((string)q["id"],out var body)&&body!=null?Web(body.root.position):new Vector3(Num(q,"x"),0,Num(q,"z"));float X=at.x,Y=Num(q,"y"),Z=at.z,secs=Max(0,now-Ms(q,"healing"))*.001f;bool close0=new Vector2(X-eye.x,Z-eye.z).magnitude<.94f;
            if(!close0)Curtain(X,Y+.17f,Z,.86f,1.28f+.21f*Sin(secs*6));
            for(int j=0;j<2;j++){float u=Repeat(secs*.92f+j*.5f,1),r=.91f-.38f*u;Shine("~hoop",X,Y+.23f+u*(close0?.44f:1.19f),Z,r,Sin(PI*u),r,j==1?Mint3:Honey);}
            for(int j=0;j<(high?6:3);j++){float u=Repeat(secs*.86f+j/6f,1),a=j*2.4f+secs*2.1f,w=.215f*Sin(PI*u),r=.91f+.16f*Sin(u*PI);paint3.Veil("~cross",Matrix4x4.Translate(new(X+r*Sin(a),Y+.28f+u*(close0?.76f:2.14f),Z+r*Cos(a)))*facing*Matrix4x4.Scale(Vector3.one*w),paint3.Tone(j%2==1?Ivory:Mint3,.94f));}
            for(int j=0;j<(high?12:5);j++){float u=Repeat(secs*1.21f+j/12f,1),a=u*4.6f+j*PI,w=.045f*Sin(PI*u);Shine("~octa",X+.83f*Sin(a),Y+.22f+u*(close0?.82f:2.12f),Z+.83f*Cos(a),w,2*w,w,j%3!=0?Mint3:Honey);}
        }
    }
    // ---- jump mushrooms ----
    readonly List<Vector3> caps=new(); readonly Dictionary<int,long> sprung=new();
    // A little load, a quick launch, then a fading wobble.
    static float Bounce(float ms){if(ms<48)return -.6f-.4f*Rise(0,48,ms);if(ms<161)return -1+2*Rise(48,161,ms);float s=(ms-161)/1000;return Cos(s*24)*Exp(-s*7.8f)*(1-Rise(510,800,ms));}
    // Feet ride on the cap until the jump clears it.
    float PadLift(float x,float z){float y=0;foreach(var c in caps){float d=new Vector2(x-c.x,z-c.z).magnitude;if(d<1.46f)y=Max(y,c.y*(1-Rise(.65f,1.46f,d)));}return y;}
    void Mushrooms(JToken world,long now)
    {
        caps.Clear();if(world is not JObject||world["pads"] is not JArray pads){sprung.Clear();return;}
        var eye=Web(view.transform.position);
        for(int i=0;i<pads.Count;i++){
            float x=Num(pads[i],"x"),z=Num(pads[i],"z"),y=WebFloor(x,z),load=0;sprung.TryGetValue(i,out long at);
            foreach(var p in snapshot["players"]){
                float d=new Vector2(Num(p,"x")-x,Num(p,"z")-z).magnitude;long up=Ms(p,"bounce");
                if(up>0&&now-up<840&&(p["bouncePad"]==null||p["bouncePad"].Type==JTokenType.Null?d<1.65f:(int)Num(p,"bouncePad")==i))at=System.Math.Max(at,up);
                if(d<1.58f&&Num(p,"y")-y<.35f&&Num(p,"vy")<=0&&!Yes(p,"out")&&!Yes(p,"departed"))load=Max(load,1-Rise(.8f,1.58f,d));
            }
            sprung[i]=at;float age=now-at;bool active=at>0&&age>=0&&age<840;float spring=active?Bounce(age):-.6f*load,stem=1+.74f*spring,cap=1+.32f*spring,wide=1-.18f*spring,pulse=active?1-Rise(120,510,age):0;
            caps.Add(new(x,.11f+.62f*stem+.63f*cap,z));string far=(eye-new Vector3(x,y+1,z)).sqrMagnitude>169?"Far":"";
            var foot=Next("padPedestals"+far);foot.root=Set(new(x,y,z));items.Draw(foot);
            var trunk=Next("padStems"+far);trunk.root=HdItems.Join(new(x,y+.11f,z),Vector3.zero,new(wide,stem,wide));items.Draw(trunk);
            var top=Next("padCaps"+far);foreach(var m in Tinted(top,"body"))m.SetVector("_Tint",new(1+1.7f*pulse,1+.41f*pulse,1+.1f*pulse,1));
            top.root=HdItems.Join(new(x,y+.11f+.62f*stem,z),Vector3.zero,new(wide,cap,wide));items.Draw(top);
            if(!active)continue;
            for(int j=0;j<3;j++){float u=(age-58-j*53)/(j>0?405:535);if(u<0||u>=1)continue;float r=(.58f+(j>0?.67f:1.54f)*(1-Pow(1-u,3)))*(1-Rise(.75f,1,u));paint3.Veil("~launch",HdItems.Join(new(x,y+(j>0?.56f+u*(j==1?2.35f:1.72f):.14f),z),Vector3.zero,new(r,1-u,r)),paint3.Tone(j==1?0xffab16:0x00faff,.9f));}
            int count=high?24:12;
            for(int j=0;j<count;j++){float u=(age-60-j%5*19)/(480+38*(j%6));if(u<0||u>=1)continue;float a=j*2.4f+.35f*u,r=.57f+u*(.62f+.22f*(j%4)),size=Sin(u*PI),w=(.059f+.015f*(j%3))*size;
                paint3.Veil("~octa",HdItems.Join(new(x+Sin(a)*r,y+.73f+u*(4.1f+.55f*(j%7))-3.7f*u*u,z+Cos(a)*r),new(.17f+u*.42f,a,0),new(w,(j%3!=0?.31f:.14f)*size,w),true),paint3.Tone(j%3==0?0xfffbd9:j%2==1?0xffab16:0x00faff,.9f));}
        }
    }
    void Curtain(float x,float y,float z,float wide,float tall)=>paint3.Veil("~curtain",HdItems.Join(new(x,y,z),Vector3.zero,new(wide,tall,wide)),new(.02f,.96f,.64f,1));

    void Island(JToken world,long now,float t,Vector3 focus)
    {
        var tricks=lobby["tricks"] as JArray;int Kind(int i)=>tricks!=null&&tricks.Count>i?(int)tricks[i]:i;bool live=world is JObject;
        var mid=Next("centre");int gem=mid["diamond"];mid.at[gem].y=6.5f+.12f*Sin(t*1.7f);mid.turn[gem].y=t*.6f;mid.root=Matrix4x4.identity;items.Draw(mid);
        Mushrooms(world,now);
        // A ring closes in while your gold is being counted.
        if(localRunner!=null&&Yes(localRunner,"pour")){float w=1.05f-.85f*Min(1,Num(localRunner,"fill")/PourTime);paint3.Solid("~count",Set(new(0,.05f,0),0,w),paint3.Tone(0x8dfff0));}
        // Return cannons, tilted back towards the bank.
        for(int i=0;i<launchSpots.Length;i++){
            var g=launchSpots[i];float away=new Vector2(focus.x-g.x,focus.z-g.y).magnitude;if(away>=32)continue;
            JToken rider=null;foreach(var p in snapshot["players"])if(p["returnTrip"] is JObject trip&&(int)Num(trip,"i",-1)==i)rider=trip;
            float age=rider!=null?now-Ms(rider,"at"):-1,load=rider!=null?Min(1,age/240):0;bool firing=age>=240&&age<620;float u=firing?(age-240)/380:Repeat(t,1),near=Clip((2.75f-away)/1.35f);
            var f=Next("cannon");int barrel=f["barrel"],ring=f["ring"],trail=f["trail"];
            f.turn[barrel].x=-.68f-load*.2f;f.at[barrel].y=.93f-(firing?.32f*Sin(u*PI):0);f.size[barrel].y=1-.62f*near*(1-load);
            f.at[ring].y=u*(firing?3.7f:.78f);f.size[ring]=Vector3.one*(firing?1+u:1-u*.51f);float tall=firing?1+4*(1-u):1;f.size[trail].y=tall;f.at[trail].y=tall*.5f;
            f.root=Set(new(g.x,0,g.y),Atan2(g.x,g.y));items.Draw(f);
        }
        for(int i=0;i<4;i++){
            float h=PI/4+i*PI/2,ox=Cos(h),oz=Sin(h),gx=31*Sign(ox),gz=31*Sign(oz),away=new Vector2(focus.x-gx,focus.z-gz).magnitude;
            if(live&&away<53)Seal(world,i,Kind(i),new(gx,gz),h,away,now,t);
            // Arrows run both ways over each bridge.
            if(new Vector2(focus.x-ox*31,focus.z-oz*31).magnitude<=28)for(int k=0;k<6;k++)for(int dir=-1;dir<2;dir+=2)for(int side=-1;side<2;side+=2){
                float d=31.5f+dir*(Repeat(t*4+k*1.4f,8.4f)-4.2f),l=dir*1.12f+side*.26f;paint3.Solid("~box",HdItems.Join(new(ox*d-oz*l,.098f,oz*d+ox*l),new(0,-h+dir*side*.94f,0),new(.72f,.04f,.11f)),paint3.Tone(0xffdf75));
            }
        }
        int prize=live&&(world["claimed"]==null||world["claimed"].Type==JTokenType.Null)?Jackpot(now):-1;
        if(prize>=0){
            float h=PI/4+prize*PI/2,gx=31*Sign(Cos(h)),gz=31*Sign(Sin(h)),floor=WebFloor(gx,gz);var f=Next("beacon");int crown=f["coronet"];
            f.at[crown].y=1.35f+.15f*Sin(t*3);f.turn[crown].y=t*1.7f;f.root=Set(new(gx,floor+(world["sites"] is JArray?5.1f:0),gz));items.Draw(f,false);
            paint3.Solid("~crownring",Set(new(gx,floor+.06f,gz)),paint3.Tone(Yes(world,"contested")?0xff6044:0xffdd62));
            for(int i=0;i<32;i++){float a=i*2.4f+t,y=Repeat(t*2+i*3.25f,7);paint3.Solid("~octa",HdItems.Join(new(gx+Sin(a)*(2-y*.2f),floor+y,gz+Cos(a)*(2-y*.2f)),new(0,a,.25f),new(.1f,.18f,.1f)),paint3.Tone(0xffee8b));}
        }
        if(focus.z<-8&&Abs(focus.x)<26)for(int i=0;i<32;i++){float h=Repeat(i*1.71f+t*.68f,4);paint3.Solid("~octa",HdItems.Join(new((i%2==1?1:-1)*(8+6*Repeat(i*.17f,1))+.54f*Sin(i+t),4.6f-h,-24+1.4f*Sin(i*3.7f+h*.4f)),new(i+h*2,t+i,h),new Vector3(.95f,.26f,.62f)*.09f),paint3.Tone(0xffb6cd));}
        // Gusts cross the windy garden.
        int windy=-1;if(tricks!=null)for(int i=0;i<tricks.Count;i++)if((int)tricks[i]==1)windy=i;float left=Ms(lobby,"end")-now,phase=Repeat(left,5000);
        if(windy>=0&&left>0&&phase<=1700){
            float a=Floor(left/5000)*2.4f,push=2.7f*Sin(PI*phase/1700),ux=Cos(a),uz=Sin(a),h=PI/4+windy*PI/2,gx=31*Sign(Cos(h)),gz=31*Sign(Sin(h));
            for(int i=0;i<22;i+=high?1:2){float s=Repeat(t*9+i*3.1f,15)-7.5f,w=(i*37%22/22f-.5f)*12,x=gx+ux*s-uz*w,z=gz+uz*s+ux*w;paint3.Veil("~box",HdItems.Join(new(x,WebFloor(x,z)+.4f+i%6*.38f,z),new(0,-Atan2(uz,ux),0),new(1.1f+.5f*push,.025f,.002f)),paint3.Tone(0xffffff,.5f*Min(1,push/1.4f)*(1-Abs(s)/7.5f)));}
        }
    }
    void Seal(JToken world,int i,int kind,Vector2 at,float heading,float away,long now,float t)
    {
        long readyAt=world["sealReady"] is JArray list&&list.Count>i?(long)(double)(list[i].Type==JTokenType.Null?0:list[i]):0;int left=Max(0,CeilToInt((readyAt-now)/1000f)),slot=3-kind;
        JToken Item(string key,int k)=>world[key] is JArray a&&k>=0&&k<a.Count&&a[k].Type!=JTokenType.Null?a[k]:null;
        var site=Item("sites",i);var used=Item("summoners",slot) as JArray;var boss=Item("guards",slot);bool mine=false;if(used!=null)foreach(var id in used)if((string)id==link.id)mine=true;
        bool robot=site!=null&&Num(site,"type")<2,awake=boss!=null&&Num(boss,"hp")>0;float hp=site==null?0:Num(site,"hp");string title=slot==1?"Obsidian":"Golden";var power=Powers[kind];
        string effect=site==null?power.effect:robot?(Num(site,"type")==1?"Gravity":"Quake")+(hp>0?" • "+(int)hp+" HP":""):awake?title+" • "+(int)Num(boss,"hp")+" HP":used!=null&&used.Count==3?"Summons used":mine?"New summoner needed":title+" "+((used?.Count??0)+1)+"/3 • "+(int)hp+" HP";
        string status=robot&&Name(site,"pilot")!=""?"ACTIVE":robot&&Name(site,"owner")!=""?Name(site,"owner")==link.id?"BOARD":"RESERVED":awake?"ACTIVE":left>0?"RECHARGE "+left+"s":robot?hp>0?"BREAK CORE":"LOCKED":mine?"LOCKED":hp>0?"BREAK CORE":site!=null?"LOCKED":"READY";
        bool closed=status is "LOCKED" or "RESERVED" or "ACTIVE"||left>0&&status.StartsWith("RECHARGE");int tone=closed?0xff586a:0x49ffac;
        var f=Next("seal");var looks=Tinted(f,"light","trim");looks[0].SetVector("_Tint",HdMap.Linear(left>0?0x475979:power.tint));looks[looks.Length-1].SetVector("_Tint",HdMap.Linear(tone));
        int spin=f["spin"],gate=f["gate"];f.show[spin]=away<26;f.turn[spin].y=t*(left>0?0:.26f);float gx=34.6f*Cos(heading),gz=34.6f*Sin(heading);f.at[gate]=new(gx-at.x,0,gz-at.y);f.turn[gate].y=-heading;
        float floor=WebFloor(at.x,at.y);f.root=Set(new(at.x,floor,at.y));items.Draw(f);
        signs.Add((new(gx,floor+6.24f+.11f*Sin(t*2+i),-gz),power.name.ToUpperInvariant()+"   /   "+status,effect,Hex(tone),left>0?1-left/30f:1,true));
    }
}
