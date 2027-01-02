using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

// Hits, sparks, slams, explosions, charge glow, weapon trails, the magnet, nets and ropes.
// Everything follows the server's timestamps, in web axes.
public partial class Encounter
{
    const int Ice=0x62ffef,Light=0xffe596,Magenta=0xff5a3c,Minty=0x53ffd1,Violet=0xcb8aff,Blue=0x5deaff;
    struct Mote { public Vector3 at,speed; public float born,spin; public int tint; }
    struct Impact { public Vector3 at; public float born,size; public int tint; public bool flat; }
    struct Boom { public Vector3 at; public float r,born; }
    sealed class Blade { public readonly float[] when=new float[128]; public readonly Vector3[] edge=new Vector3[256]; public int n; public long swing; public string kind=""; }
    HdPaint paint3; readonly Mote[] motes=new Mote[72]; readonly Impact[] impacts=new Impact[6]; int nextMote,nextImpact; readonly List<Boom> booms=new(); readonly System.Random dice=new(41);
    float beatNow,beatWas; readonly Dictionary<string,Blade> blades=new(); readonly Dictionary<string,float> lastPuff=new(); readonly Vector3[] ribbon=new Vector3[16]; readonly Color[] ribbonTint=new Color[16];
    Material[] scars,puffs; Material flux,dome,inside; Mesh fluxRing,globe,floorCard; int scarred,puffed;
    sealed class Cloth { public Mesh mesh; public Material look; public readonly Vector3[] at=new Vector3[33*33]; } readonly List<Cloth> cloths=new();
    Cloth NewCloth()
    {
        var fresh=new Cloth{look=Presentation.Make("HdNet"),mesh=new Mesh{name="hd-net"}};fresh.mesh.MarkDynamic();var uv=new Vector2[33*33];var ids=new int[32*32*6];int q=0;
        for(int k=0;k<33;k++)for(int j=0;j<33;j++){uv[k*33+j]=new(j/32f,k/32f);if(k<32&&j<32){int a0=k*33+j;ids[q++]=a0;ids[q++]=a0+1;ids[q++]=a0+34;ids[q++]=a0;ids[q++]=a0+34;ids[q++]=a0+33;}}
        fresh.mesh.SetVertices(fresh.at);fresh.mesh.SetUVs(0,uv);fresh.mesh.SetTriangles(ids,0);return fresh;
    }
    // warm.js: the lobby makes the first net and draws every effect material once, too small to see (HdRoom WarmRoom).
    void WarmEffects(Matrix4x4 tiny)
    {
        if(cloths.Count==0)cloths.Add(NewCloth());
        Place(cloths[0].mesh,cloths[0].look,tiny,1);Place(fluxRing,flux,tiny,1);Place(Half(),dome,tiny,1);Place(globe,inside,tiny,1);
        Place(floorCard,scars[0],tiny,1);Place(floorCard,scars[1],tiny,1);Place(globe,puffs[0],tiny,1);
        paint3.Solid("~octa",tiny,paint3.Tone(0xffffff));paint3.Lit("~octa",tiny,paint3.Tone(0xffffff));paint3.Veil("~octa",tiny,paint3.Tone(0xffffff,.5f));paint3.Ray("~octa",tiny,paint3.Tone(0xffffff,.5f));
    }
    readonly HashSet<string> joined=new(); readonly Dictionary<string,long> diveLand=new();
    static float Clip(float x)=>Clamp01(x);

    void LoadEffects()
    {
        items.Load("effects");paint3=new HdPaint(Presentation,items);
        var curtain=paint3.Shape("~curtain");curtain.alpha=new float[curtain.at.Length];for(int i=0;i<curtain.at.Length;i++)curtain.alpha[i]=(1-curtain.at[i].y)*.44f;
        flux=Presentation.Make("HdFlux");dome=Presentation.Make("HdFlux");dome.SetFloat("_Dome",1);inside=Presentation.Make("HdInside");fluxRing=HdGuardian.Flat(.09f/2.9f,1,48);globe=Globe(48,32);
        floorCard=new Mesh{name="hd-floor"};floorCard.SetVertices(new[]{new Vector3(-.5f,0,-.5f),new(.5f,0,-.5f),new(.5f,0,.5f),new(-.5f,0,.5f)});floorCard.SetUVs(0,new[]{new Vector2(0,0),new(1,0),new(1,1),new(0,1)});floorCard.SetTriangles(new[]{0,2,1,0,3,2},0);floorCard.RecalculateBounds();
        scars=new Material[8];for(int i=0;i<8;i++){scars[i]=Presentation.Make("HdScar");scars[i].SetTexture("_Map",Presentation.Picture(i%2==0?"scar-fire":"scar-ice"));}
        puffs=new Material[84];for(int i=0;i<84;i++)puffs[i]=Presentation.Make("HdPuff");
        for(int i=0;i<impacts.Length;i++)impacts[i].born=-9;for(int i=0;i<motes.Length;i++)motes[i].born=-9;
    }
    // A round shell with the web's own texture layout.
    static Mesh Globe(int around,int up)
    {
        var P=new List<Vector3>();var N=new List<Vector3>();var U=new List<Vector2>();var I=new List<int>();
        for(int j=0;j<=up;j++)for(int i=0;i<=around;i++){float u=(float)i/around,v=(float)j/up;var p=new Vector3(-Cos(u*2*PI)*Sin(v*PI),Cos(v*PI),-Sin(u*2*PI)*Sin(v*PI));P.Add(p);N.Add(p);U.Add(new(u,1-v));if(i<around&&j<up){int k=j*(around+1)+i;I.AddRange(new[]{k,k+1,k+around+1,k+1,k+around+2,k+around+1});}}
        var m=new Mesh{name="hd-globe"};m.SetVertices(P);m.SetNormals(N);m.SetUVs(0,U);m.SetTriangles(I,0);m.RecalculateBounds();return m;
    }
    void Place(Mesh m,Material look,Matrix4x4 web,float reach){var at=HdMap.Flip(web);Graphics.RenderMesh(new RenderParams(look){camera=view,shadowCastingMode=ShadowCastingMode.Off,worldBounds=new Bounds(new(at.m03,at.m13,at.m23),Vector3.one*reach*2)},m,0,at);}

    // ---- starting effects ----
    void Sparks(Vector3 at,int tint,int count=9,float power=1)
    {
        if(!high)count=(count+1)/2;
        for(int i=0;i<count;i++){float a=i*PI*2/count+(float)dice.NextDouble();motes[nextMote++%motes.Length]=new Mote{at=at+Vector3.up*.8f,speed=new(Cos(a)*2*power,(1+(float)dice.NextDouble()*3)*power,Sin(a)*2*power),born=sceneTime,tint=tint};}
    }
    void Hit(float x,float y,float z,float size=1,int tint=0xffe2a8,bool flat=false)=>impacts[nextImpact++%impacts.Length]=new Impact{at=new(x,y,z),born=sceneTime,size=size,tint=tint,flat=flat};
    // True a fixed number of times a second, whatever the frame rate.
    bool Beat(float times)=>Floor(beatNow*times)!=Floor(beatWas*times);
    bool Due(string key,float t,float gap){if(lastPuff.TryGetValue(key,out float next)&&next>t&&next-t<=gap+.01f)return false;lastPuff[key]=t+gap;return true;}

    // Every spark and ring that a runner's own timestamps set off.
    void Events(JToken p,string id,Vector3 root,float ground,long now,float t)
    {
        float x=root.x,z=root.z,py=Num(p,"y"),dx=Num(p,"dx"),dz=Num(p,"dz"),angle=Num(p,"angle");bool own=id==link.id,flat=Lies(p,now);var feet=new Vector3(x,ground,z);
        if(poses.TryGetValue(id,out var rig)&&Fresh("down"+id,rig.landedAt)&&now-rig.landedAt<200&&!(p["slam"] is JObject s0&&diveLand.TryGetValue(id,out long f0)&&Math.Abs(Ms(s0,"at")-f0)<100&&now-Ms(s0,"at")<650)&&high){Sparks(feet,Ice,6,.55f);Hit(x,ground+.075f,z,.7f+rig.weight*.5f,0xffe4a8,true);}
        long boost=Ms(p,"boost");if(Fresh("boost"+id,boost)&&boost>now)Sparks(feet,Ice);
        long pick=Ms(p,"pick"),hit=Ms(p,"hit"),bank=Ms(p,"banked"),last=Math.Max(pick,Math.Max(hit,bank));
        if(Fresh("event"+id,last)&&now-last<700)Sparks(feet,hit==last?Magenta:pick==last?Light:Ice,bank==last?24:hit==last?16:9,bank==last?1.7f:1.2f);
        if(Fresh("struck"+id,hit)&&now-hit<300){
            var by=Seat(snapshot,Name(p,"by"));string arm=by!=null&&Math.Abs(hit-Ms(by,"swing"))<180?Name(by,"weapon"):"",suit=by==null?"":Name(by,"robot");float taken=Num(p,"taken"),from=Num(p,"from");
            if(suit!=""){Hit(x,py+.1f,z,2.4f,suit=="astral"?0xe075ff:0x79ff82,true);Sparks(feet,suit=="astral"?Violet:Minty,18,1.9f);}
            Hit(x+.35f*Sin(from),py+1.05f,z+.35f*Cos(from),.9f+taken/30,suit=="astral"?0xee87ff:suit!=""?0x81ff70:arm=="hammer"?0xffa429:arm=="spear"||taken==50?0x66edff:0xffe2a8);
        }
        long used=Ms(p,"used");if(Fresh("used"+id,used)&&now-used<350&&Lifts(p))Hit(x,py+.15f,z,1.55f,Name(p,"usedKind")=="bubble"?Ice:0xffbf46,true);
        if(Ms(p,"rocketUntil")>now&&high&&Due("jet"+id,t,.055f))Sparks(new(x-Sin(angle)*2,py-.45f,z-Cos(angle)*2),dice.Next(2)==0?Light:Blue,3,.48f);
        if(Ms(p,"bounce")>now-900&&Num(p,"vy")>4&&high&&Due("pad"+id,t,.065f))Sparks(new(x,py+.08f,z),Blue,3,.55f);
        float slide=Sliding(p,now);bool wall=Yes(p,"wall");
        if((slide>0||wall)&&Due("scuff"+id,t,.08f))Sparks(new(x-dx*.055f,wall?py:ground+.065f,z-dz*.055f),wall?Blue:Light,2,slide>0?.48f:1);
        long warp=Ms(p,"warp"),end=Ms(p,"finish"),cache=Ms(p,"cache"),flash=Math.Max(Math.Max(Ms(p,"parry"),end),Math.Max(Math.Max(warp,Ms(p,"revived")),Math.Max(cache,Ms(p,"double"))));
        if(Fresh("flash"+id,flash)&&now-flash<320){int tone=flash==warp?Violet:flash==end||flash==cache?Light:Minty;Hit(x,py+.14f,z,1.8f,tone,true);Sparks(feet,tone,12,1.45f);}
        if(Yes(p,"returnTrip")&&Beat(30))Sparks(new(x,py+.33f,z),Ice,3,.5f);
        long back=Ms(p,"returned");if(Fresh("back"+id,back)&&now-back<350)Hit(x,.12f,z,2.4f,Ice,true);
        long rush=Ms(p,"goldRush");if(Fresh("gold"+id,rush)&&now-rush<450){Hit(x,py+.1f,z,4,0xffbb32,true);Sparks(new(x,py+.55f,z),Light,24,1.6f);}
        if(p["dive"] is JObject fall&&!(own&&Hands)&&high&&Beat(30)){bool land=Yes(fall,"land");Sparks(new(x,py+1,z),Name(fall,"kind")=="spear"?Blue:Light,land?6:2,land?.88f:.45f);}
        if(Yes(p,"rushAt")&&high&&Due("dust"+id,t,.048f))Sparks(new(x,ground+.18f,z),Light,6,.7f);
        long guard=Ms(p,"shieldHit");if(Fresh("guard"+id,guard)&&now-guard<420){bool popped=guard==Ms(p,"popped");Hit(x,py+.95f,z,popped?2.75f:1.35f,popped?0x83faff:0xffd879);Sparks(new(x,py+.14f,z),Ice,popped?30:8,popped?2:.74f);if(popped)Hit(x,py+.1f,z,2.3f,0x89ddff,true);}
        long pin=Ms(p,"pinned");if(Fresh("pin"+id,pin)&&now-pin<300){Hit(x,py+1,z,1.7f,0x59ebff);Sparks(feet,Blue,10);}
        long swing=Ms(p,"swing");
        if(Name(p,"weapon")=="hammer"&&swing>0&&Ms(p,"heavy")==swing&&now-swing>=80&&now-swing<330&&Fresh("slam"+id,swing)){
            var hitAt=p["slam"] as JObject;if(hitAt!=null&&Ms(hitAt,"at")!=swing)hitAt=null;float aim=Num(p,"swingAngle"),mx=hitAt!=null?Num(hitAt,"x"):x+1.45f*Sin(aim),mz=hitAt!=null?Num(hitAt,"z"):z+1.45f*Cos(aim);bool wide=Yes(snapshot["world"],"expedition");
            Hit(mx,ground+.09f,mz,wide?4:2.3f,0xffac32,true);
            if(wide){Hit(mx,ground+.16f,mz,3.25f,0xffed94,true);if(high)for(int i=0;i<10;i++){float a=i*PI/5;Sparks(new(mx+2.75f*Sin(a),ground-.55f,mz+2.75f*Cos(a)),Light,3,.9f);}}
            Hit(mx,ground+.45f,mz,1.55f,0xffe385);Sparks(new(mx,ground-.48f,mz),Light,18,1.4f);
        }
        // Only a blow that ends a dive cracks the floor.
        if(p["dive"] is JObject drop&&Name(drop,"kind")=="hammer")diveLand[id]=Yes(drop,"land")?Ms(drop,"land"):Ms(drop,"release")+380;
        if(p["slam"] is JObject slam&&diveLand.TryGetValue(id,out long fell)&&Math.Abs(Ms(slam,"at")-fell)<100){float age=now-Ms(slam,"at");if(age>=0&&age<650&&!flat)Landing(new(Num(slam,"x"),ground,Num(slam,"z")),age,false);}
        if(own&&Yes(p,"pour")&&Beat(15))Sparks(new(x,.2f,z),Light,2,.7f);
    }

    // ---- drawing ----
    void DrawImpacts(float t,float dt)
    {
        var eye=Frame3(view.transform);eye.m03=eye.m13=eye.m23=0;
        for(int i=0;i<motes.Length;i++){
            ref var m=ref motes[i];if(t-m.born>.6f||t<m.born)continue;
            m.at+=m.speed*dt;m.speed.y-=13*dt;m.spin+=dt*9;paint3.Solid("~octa",HdItems.Join(m.at,new(0,0,m.spin),new(.07f,.11f,.07f)),paint3.Tone(m.tint));
        }
        foreach(var h in impacts){
            float k=(t-h.born)/(h.flat?.45f:.24f);if(k>=1||k<0)continue;float e=1-(1-k)*(1-k);
            if(!h.flat){
                items.Glow(h.at,h.size*(.7f+1.1f*e),paint3.Tone(h.tint),(1-k)*(1-k));
                if(high&&k<.8f){float s=h.size*(.23f+.53f*e),a=1-k/.8f;paint3.Ray("~spokes",Matrix4x4.Translate(h.at)*eye*HdItems.Join(Vector3.zero,new(0,0,.48f*e),Vector3.one*s),paint3.Tone(h.tint,a*a));}
            }
            float r=h.size*(h.flat?1:.5f)*(.25f+.75f*e);var turn=h.flat?HdItems.Join(h.at,new(-PI/2,0,0),Vector3.one*r):Matrix4x4.Translate(h.at)*eye*Matrix4x4.Scale(Vector3.one*r);
            paint3.Veil("~hit",turn,paint3.Tone(h.tint,.85f*(1-k)));
        }
    }
    // The floor cracks open and throws up rubble. Fire for the hammer, ice for the spear.
    void Landing(Vector3 at,float age,bool ice)
    {
        if(age<0||age>=650)return;at.y+=.065f;float u=age/650,radius=4*(1-Pow(1-Min(1,u*1.52f),3));
        if(scarred<4){var look=scars[scarred++*2+(ice?1:0)];look.SetFloat("_Power",1-Rise(.44f,1,u));Place(floorCard,look,HdItems.Join(at,Vector3.zero,Vector3.one*(2.1f+5.9f*Min(1,u*4))),8);}
        paint3.Veil("~wave",HdItems.Join(at+Vector3.up*(.08f+.19f*Sin(u*PI)),new(-PI/2,0,0),Vector3.one*(.16f+radius)),paint3.Tone(ice?0x36edff:0xffaa19,1-Rise(.32f,.72f,u)));
        for(int i=0;i<(high?64:32);i++){
            float a=i*2.4f,seed=.5f+.5f*Cos(i*17f),f=Min(1,u*(1.04f+seed*.53f)),arc=4*f*(1-f);bool rock=i%3==0;
            float far=(ice?.23f:.65f)+(.95f+seed*3.05f)*(1-Pow(1-f,3)),up=arc*(rock?.42f+seed*.68f:ice?1.65f+seed:1.1f+seed*.55f),size=(rock?.1f:.034f)*(1+seed)*(1-f);if(size<=0)continue;
            var c=paint3.Tone(rock?ice?0x1966bc:0x793425:i%2==1?0xfff9db:ice?0x06daff:0xff8300);
            paint3.Solid("~octa",HdItems.Join(at+new Vector3(Sin(a)*far,up,Cos(a)*far),new(rock?f*9:(ice?.36f:.91f)+f*.69f,a,rock?a+f*7:0),new(size,rock?size*.84f:size*(ice?12:8),size),true),c);
        }
    }
    void DrawBooms(float t)
    {
        puffed=0;Color hot=paint3.Tone(0xfff5ad),fire=paint3.Tone(0xff5009),ash=paint3.Tone(0x382343);
        for(int j=booms.Count-1;j>=0;j--){
            var b=booms[j];float age=t-b.born;if(age>=1.12f||age<0){booms.RemoveAt(j);continue;}
            for(int i=0;i<(high?14:7);i++){
                float k=age-i*.006f;if(k<0||k>=.84f||puffed>=puffs.Length)continue;
                float a=i*2.4f,spread=1-Pow(1-Clip(k*3.8f),3),d=b.r*spread*(i%3==0?.16f:.47f+.14f*Sin(i*19f)),size=b.r*(.22f+.12f*Cos(i*5.7f))*Clip(k*12)*(1-Clip((k-.24f)/.6f));if(size<.001f)continue;
                var look=puffs[puffed++];look.SetVector("_Tint",(Vector4)Color.Lerp(Color.Lerp(hot,fire,Clip(5*k+i*.036f)),ash,Clip(4*(k-.17f)+i*.027f)));
                Place(globe,look,HdItems.Join(b.at+new Vector3(Sin(a)*d,.34f+spread*(i%3==0?1.24f:.45f)+k*1.46f,Cos(a)*d),new(a,k*1.7f,a+k),Vector3.one*size),size*1.2f);
            }
            for(int i=0;i<(high?28:16);i++){
                float a=i*2.4f,v=5.4f+i*37%11*.75f,h=2.1f+i*7%13*.75f,y=.42f+age*(h-9.6f*age),k=1-Clip(age*1.55f);if(y<0||k<=0)continue;
                var go=new Vector3(Sin(a)*v,h-19.2f*age,Cos(a)*v);
                paint3.Solid("~octa",HdPaint.Along(b.at+new Vector3(go.x*age,y,go.z*age),go,new(.054f*k,.04f*k+.52f*Pow(k,5),.054f*k)),Color.Lerp(hot,fire,Clip(age)));
            }
        }
    }

    // Charge gathering on a hammer head or a spear tip. `weapon` already carries its size.
    void Energize(Matrix4x4 weapon,bool hammer,float k,float t,bool first,bool plunge=false)
    {
        if(k<=0)return;
        Vector3 X=weapon.GetColumn(0),Y=weapon.GetColumn(1),Z=weapon.GetColumn(2);float size=X.magnitude;var at=weapon.MultiplyPoint3x4(new(0,0,hammer?-.67f:-1.34f));
        var f=HdPaint.Axes(at,X.normalized,Y.normalized,Z.normalized);Color outer=paint3.Tone(hammer?0xffae24:0x42eaff),core=paint3.Tone(0xfff4bf);
        if(!hammer){
            float beat=1+.09f*Sin(25*t);paint3.Solid("~coil",f*HdItems.Join(Vector3.zero,new(0,0,t*9),new(size*k,size*k,size)),paint3.Tone(0x57edff));
            items.Glow(f.MultiplyPoint3x4(new(0,0,-.12f)),size*(.34f+.91f*k)*beat,paint3.Tone(0x37eaff),.3f+.45f*k);
            paint3.Solid("~octa",f*HdItems.Join(new(0,0,-.18f*size),Vector3.zero,new Vector3(.12f,.12f,.37f)*(k*size*beat)),core);
        }
        float r=(hammer?.35f:.32f)*size*(.55f+.45f*k);
        paint3.Solid("~halo",f*HdItems.Join(new(0,0,hammer?0:.71f*size*(1-k)),new(.44f,.42f,t*4),Vector3.one*r),outer);
        paint3.Solid("~halo",f*HdItems.Join(new(0,0,hammer?0:-.16f*size),new(-.54f,.24f,-t*5),Vector3.one*(r*(.45f+.39f*k))),core);
        int count=CeilToInt((plunge?54:18)*k);bool near=first&&!hammer;
        for(int i=0;i<count;i++){
            if(plunge){
                float h=Repeat(i*.618f+k*(1.35f+1.6f*k),1),b=i*1.73f+5*h+3*k,wide=(.085f+.29f*(1-h))*(.65f+.35f*k)*size,s=Sin(h*PI)*size;
                paint3.Solid("~octa",f*HdItems.Join(new(wide*Cos(b),wide*Sin(b),size*(.68f-.87f*h)),new(.48f*Cos(b),.48f*Sin(b),b),new(.017f*s,.017f*s,(i%3!=0?.025f+.062f*k:.023f)*s)),outer);continue;
            }
            float a=i*2.4f+t*3,u=1-Repeat(t*1.9f+i*.618f,1),q=r*u*(near?1.2f:1.8f);
            paint3.Solid("~octa",f*HdItems.Join(new(Cos(a)*q,Sin(a)*q,r*u*(hammer?Cos(i)*1.8f:near?2.2f:4)),new(0,0,a),new(r*(.12f+.24f*k),r*.065f,r*.08f)),outer);
        }
    }
    // A bright ribbon behind a swung weapon, remembered in the runner's or the camera's own space.
    void Trace(string key,Matrix4x4 frame,Matrix4x4 weapon,string kind,long swing,float age,bool on)
    {
        if(!blades.TryGetValue(key,out var b))blades[key]=b=new Blade();
        if(!on||swing==0||age<0||age>230||kind is not("hammer" or "spear")){b.n=0;return;}
        if(swing!=b.swing||kind!=b.kind||b.n>0&&age-b.when[b.n-1]>120)b.n=0;b.swing=swing;b.kind=kind;
        while(b.n>0&&b.when[b.n-1]>=age)b.n--;
        if(b.n==128){Array.Copy(b.when,1,b.when,0,127);Array.Copy(b.edge,2,b.edge,0,254);b.n--;}
        bool hammer=kind=="hammer";var local=frame.inverse*weapon;b.when[b.n]=age;
        for(int i=0;i<2;i++)b.edge[b.n*2+i]=local.MultiplyPoint3x4(new(hammer?0:i==1?.065f:-.065f,0,hammer?i==1?-.48f:-.87f:i==1?-1.13f:-1.59f));
        b.n++;int count=Min(b.n,8),j=b.n-1;if(count<2)return;Color c=paint3.Tone(hammer?0xffa331:0x4deaff);float power=.74f*(1-Rise(80,230,age));
        for(int i=0;i<count;i++){
            float at=Max(b.when[0],age-i*1000f/60);while(j>0&&b.when[j-1]>=at)j--;float f=j>0?(b.when[j]-at)/(b.when[j]-b.when[j-1]):0,k=(1-i/8f)*(1-i/8f);
            for(int e=0;e<2;e++){var p=b.edge[j*2+e];if(j>0)p+=(b.edge[j*2+e-2]-p)*f;ribbon[i*2+e]=frame.MultiplyPoint3x4(p);var v=c*(e==0?k:k*.09f);v.a=power;ribbonTint[i*2+e]=v;}
        }
        paint3.Ribbon(ribbon,ribbonTint,count);
    }

    void Magnet(JToken p,Vector3 root,float ground,long now)
    {
        float left=Ms(p,"magnet")-now;if(left<=0)return;
        float size=(Yes(snapshot["world"],"chargedGear")?4.5f:2.9f)*Rise(0,260,7000-left)*Rise(0,240,left);if(size<=0)return;
        Place(fluxRing,flux,HdItems.Join(new(root.x,ground+.09f,root.z),Vector3.zero,Vector3.one*size),size);
        Place(Half(),dome,HdItems.Join(new(root.x,ground+.07f,root.z),Vector3.zero,new(size,size*.41f,size)),size);
    }
    Mesh half; Mesh Half(){if(half)return half;var P=new List<Vector3>();var I=new List<int>();for(int j=0;j<=10;j++)for(int i=0;i<=32;i++){float a=i*PI/16,b=j*PI/20;P.Add(new(Sin(b)*Cos(a),Cos(b),Sin(b)*Sin(a)));if(i<32&&j<10){int k=j*33+i;I.AddRange(new[]{k,k+1,k+33,k+1,k+34,k+33});}}half=new Mesh{name="hd-half"};half.SetVertices(P);half.SetTriangles(I,0);half.RecalculateBounds();return half;}

    static float WindUp(JToken p,long now,float full,bool flat)
    {
        if(flat)return 0;long swing=Ms(p,"swing");if(Yes(p,"rushAt"))return 1;if(Yes(p,"charge"))return Rise(0,full,now-Ms(p,"charge"));
        return Name(p,"weapon")=="hammer"&&swing>0&&swing==Ms(p,"heavy")?1-Rise(0,80,now-swing):0;
    }
    // Where a charged blow or a dive is about to land.
    void Marker(JToken p,Vector3 root,float ground,long now,float t,bool own)
    {
        var world=snapshot["world"];var dive=p["dive"] as JObject;bool flat=Lies(p,now),hammer=InHand(p,now)=="hammer";
        if(!Yes(world,"expedition")||flat||Yes(p,"crown")||dive==null&&!(hammer&&(Yes(p,"charge")||Yes(p,"rushAt"))))return;
        float wind=WindUp(p,now,ChargeTime(p),flat);bool rush=Yes(p,"rushAt");var look=Frame3(view.transform);float angle=rush?Num(p,"rushAngle"):own?Atan2(-look.m02,-look.m22):Num(p,"angle");
        var c=paint3.Tone(dive!=null&&Yes(dive,"limited")?0xff6248:dive!=null&&Name(dive,"kind")=="spear"?0x44ebff:wind>=1?0xffef99:0xffa633,.32f+.52f*wind);
        if(dive==null&&Yes(world,"impactGear")){
            var lane=HdItems.Join(new(root.x,ground+.1f,root.z),new(-PI/2,angle,0),Vector3.one,true);
            for(int i=0;i<6;i++){
                float far=rush?-i*.8f:1+i*1.35f+Repeat(t*3,1);
                for(int side=-1;side<2;side+=2)paint3.Veil("~box",lane*HdItems.Join(new(side*(rush?.73f:.32f),-far,0),new(0,0,side*(rush?1.5f:.58f)),new(.76f*(rush?1:.85f+.15f*wind),.035f,.14f)),c);
            }
            return;
        }
        var at=dive!=null?new Vector3(Num(dive,"x"),Num(dive,"y")+.13f,Num(dive,"z")):new Vector3(root.x+1.45f*Sin(angle),ground+.13f,root.z+1.45f*Cos(angle));var zone=HdItems.Join(at,new(-PI/2,0,0),Vector3.one);
        if(dive!=null){paint3.Veil("~disc",zone*Matrix4x4.Translate(new(0,0,-.025f)),paint3.Tone(0x071635,.32f));paint3.Veil("~bullseye",zone,c);}
        paint3.Veil("~edge",zone,c);
        for(int i=0;i<16;i++)paint3.Veil("~mark",zone*HdItems.Join(Vector3.zero,new(0,0,t*1.8f+i*PI/8),Vector3.one*(.25f+.75f*wind)),c);
    }
    void Rope(Vector3 from,JToken hook)
    {
        var to=new Vector3(Num(hook,"x"),Yes(hook,"y")?Num(hook,"y"):WebFloor(Num(hook,"x"),Num(hook,"z"))+.2f,Num(hook,"z"));var way=to-from;if(way.sqrMagnitude<.01f)return;
        paint3.Lit("~drum",HdPaint.Along((from+to)*.5f,way,new(.025f,way.magnitude,.025f)),paint3.Tone(0xffb54a));
    }

    // Woven cord flying open from the launcher, then sagging over whoever it caught.
    void Nets(JToken world,long now)
    {
        if(!(world?["nets"] is JArray list))return;int n=0;const float Reach=2.35f;
        foreach(var d in list){
            float fade=Yes(d,"until")?Max(0,(now-Ms(d,"until"))/720f):0;if(fade>=1)continue;
            if(n==cloths.Count)cloths.Add(NewCloth());
            var c=cloths[n++];bool shut=Yes(d,"caught");long at=Ms(d,"at"),caught=Ms(d,"caught");float nx=Num(d,"x"),ny=Num(d,"y"),nz=Num(d,"z"),fx0=Num(d,"dx"),fz=Num(d,"dz");
            float open=Clip((shut?caught-at:now-at)/135f),radius=Reach*(.07f+.93f*(1-(1-open)*(1-open))),since=shut?Max(0,now-caught):0;var ids2=d["ids"] as JArray;joined.Clear();if(ids2!=null)foreach(var i in ids2)joined.Add((string)i);
            float grab=Min(1,since/(joined.Count>0?315:215)),wrap=grab*grab*(3-2*grab),spring=Sin(since*.025f)*Exp(-since*.005f);
            var bodies=new List<(float x,float z,float top,bool wide)>();
            if(shut){
                foreach(var p in snapshot["players"])if(joined.Contains((string)p["id"])&&Ms(p,"netHit")==caught&&!Yes(p,"departed")&&Num(p,"hp")>0){var b=actors.TryGetValue((string)p["id"],out var m)&&m!=null?Web(m.root.position):new Vector3(Num(p,"x"),0,Num(p,"z"));bodies.Add((b.x,b.z,Num(p,"y")+(Yes(p,"robot")?3.65f:2.4f),Yes(p,"robot")));}
                if(world["guards"] is JArray guards)foreach(var g in guards)if(Num(g,"hp")>0&&joined.Contains("guardian:"+Name(g,"kind"))&&Ms(g,"netHit")==caught)bodies.Add((Num(g,"x"),Num(g,"z"),WebFloor(Num(g,"x"),Num(g,"z"))+4.6f+.45f*Num(g,"tier"),true));
            }
            int knot=0;Vector3 low=Vector3.one*1e9f,top=-low;
            for(int j=0;j<33;j++)for(int k=0;k<33;k++){
                float u=j/16f-1,v=k/16f-1,edge=Max(Abs(u),Abs(v)),corner=Abs(u*v),slack=1-open,across=radius*u*(.86f+.14f*v*v)+slack*.34f,ahead=slack*.74f+open*(.52f*corner-.65f*(1-edge));
                float y=ny+radius*(.18f+.62f*v)-.15f*open*(1-u*u),x=nx+fz*across+fx0*ahead,z=nz-fx0*across+fz*ahead;
                if(shut){
                    float side=u*Sqrt(1-.5f*v*v),along=v*Sqrt(1-.5f*u*u),rx=fz*side+fx0*along,rz=-fx0*side+fz*along,ray=Sqrt(rx*rx+rz*rz),pull=0;if(ray==0)ray=1;
                    foreach(var b in bodies){float px=b.x-nx,pz=b.z-nz,far=(px*rx+pz*rz)/ray,off=(px*rz-pz*rx)/ray;pull=Max(pull,Max(0,far-Reach+(b.wide?2.35f:1.45f))*Exp(-off*off*.4f));}
                    float span=Reach+.17f+pull+.14f*corner+.1f*spring,tx=nx+rx*span,tz=nz+rz*span,ground=WebFloor(tx,tz)+.065f,roof=ground;
                    foreach(var b in bodies){float away=new Vector2(b.x-tx,b.z-tz).magnitude;roof=Max(roof,b.top-.17f*away*away-1.18f*Max(0,away-(b.wide?1.55f:.68f)));}
                    float hem=Rise(.68f,1,edge),sag=.06f*Sin(7*u+3*v)*Cos(8*v-2*u),ty=Max(ground,roof+(spring*.16f+sag)*(1-hem));
                    x+=(tx-x)*wrap;z+=(tz-z)*wrap;y+=(ty-y)*wrap+Sin(grab*PI)*(1.55f-.74f*edge);
                }
                var spot=new Vector3(x,y,-z);c.at[k*33+j]=spot;low=Vector3.Min(low,spot);top=Vector3.Max(top,spot);
                if(corner!=1&&(fade==0||j%4!=0||k%4!=0))continue;
                int id=knot++;float seed=id*2.39996f;
                paint3.Lit("~ball",HdItems.Join(new(x+fade*Sin(seed)*.55f,y+fade*(1.36f+.75f*Sin(seed)+fade),z+fade*Cos(seed)*.55f),new(seed,fade*5,seed+fade*2),Vector3.one*((corner==1?.125f:.058f)*(1-fade))),paint3.Tone(corner==1?0xf57a13:id%3!=0?0x92e1ce:0xffbc35));
            }
            c.mesh.SetVertices(c.at);c.mesh.bounds=new Bounds((low+top)*.5f,top-low+Vector3.one*.1f);c.look.SetFloat("_Fade",fade);
            Graphics.RenderMesh(new RenderParams(c.look){camera=view,shadowCastingMode=ShadowCastingMode.Off,worldBounds=c.mesh.bounds},c.mesh,0,Matrix4x4.identity);
        }
    }
    void Blast(JToken b)
    {
        long at=Ms(b,"at");if(link.Clock-at>500||!Fresh("blast"+RoundToInt(Num(b,"x")*9)+"/"+RoundToInt(Num(b,"z")*9),at))return;
        float x=Num(b,"x"),z=Num(b,"z"),r=Num(b,"r",3),ground=Ground(World(b));bool big=Name(b,"kind") is "bomb" or "rocket" or "mine";
        if(big){if(booms.Count==6)booms.RemoveAt(0);booms.Add(new Boom{at=new(x,ground,z),r=r,born=sceneTime});}
        Hit(x,ground+.12f,z,r,big?0xffa047:0xffe0a0,true);Hit(x,ground+.9f,z,big?3.4f:1.8f,0xffc070);if(!big)Sparks(new(x,ground+.2f,z),Light,22,2);
    }

    // Once per frame, before items.End().
    void Effects(JToken world,long now,float t,Vector3 focus,float dt)
    {
        foreach(var p in snapshot["players"]){
            string id=(string)p["id"];if(!actors.TryGetValue(id,out var body)||body==null||Yes(p,"out")||Yes(p,"departed"))continue;
            var root=Web(body.root.position);float ground=WebFloor(root.x,root.z);bool own=id==link.id;
            Events(p,id,root,ground,now,t);Magnet(p,root,ground,now);Marker(p,root,ground,now,t,own);
            if(p["hook"] is JObject hook&&!(own&&Hands))Rope(new(root.x,1.2f+Num(p,"y"),root.z),hook);
        }
        if(world!=null&&world.Type==JTokenType.Object){
            if(world["plunges"] is JArray dives)foreach(var d in dives){
                float age=now-Ms(d,"land");float x=Num(d,"x"),y=Num(d,"y"),z=Num(d,"z");Landing(new(x,y,z),age,true);
                if(age>=0&&age<350&&Fresh("plunge"+Name(d,"by"),Ms(d,"land"))){Hit(x,y+.1f,z,4,0x37daff,true);Hit(x,y+.18f,z,3.3f,0xdcffff,true);Hit(x,y+.5f,z,1.85f,0x75daff);for(int j=0;j<12;j++){float a=j*PI/6;Sparks(new(x+2*Sin(a),y,z+2*Cos(a)),j%2==1?Blue:Ice,3,1.25f);}}
            }
            if(world["blasts"] is JArray blasts)foreach(var b in blasts)Blast(b);
            if(world["shots"] is JArray shots)foreach(var d in shots)if(Name(d,"kind")=="bomb"&&Beat(20))Sparks(new(Num(d,"x"),Num(d,"y")-.7f,Num(d,"z")),Light,1,.3f);
        }
        Nets(world,now);Springs(world,now,focus,dt);Island(world,now,t,focus);
        if(Hands&&localRunner!=null&&!Yes(localRunner,"out"))FirstPerson(localRunner,now);
        DrawBooms(t);DrawImpacts(t,dt);
    }

    // ---- your own item effects, in front of the camera ----
    Matrix4x4 lens; const int Cyan=0x20eaff,Rose=0xff3983,White3=0xeeffff;
    void Bit(string shape,int tint,float x,float y,float z,float w,float h,float d,float a=0,float b=0,float c=0)=>paint3.Solid(shape,lens*HdPaint.Zxy(new(x,y,z),a,b,c,new(w,h,d)),paint3.Tone(tint));
    void FirstPerson(JToken p,long now)
    {
        lens=Frame3(view.transform);float age=now-Ms(p,"used");string kind=Name(p,"usedKind");
        if(Yes(p,"rushDue")||Yes(p,"throwAt"))Gather(p,now);
        if(Yes(p,"rushAt")){Rush(now,1,0xffa022);Pulse(.26f,-.08f,now-Ms(p,"rushAt"),0xffb629,330,1.35f,.48f);}
        if(Ms(p,"rocketUntil")>now)Rush(now,Rise(0,220,now-Ms(p,"launch")),0xffb343);
        if(Yes(p,"hook"))Rush(now,.66f,Cyan);
        if(Yes(p,"used")&&age>=0&&age<900)switch(kind){
            case "net":Pulse(.21f,-.10f,age,0x53ffb3,290,1.2f,.34f);break;
            case "hook":Pulse(.18f,-.12f,age,Cyan,245,1.45f,.19f);break;
            case "spear":Pulse(.14f,.06f,age,Cyan,260,1.8f,.27f);break;
            case "rocket":Pulse(.04f,-.28f,age,0xffb123,340,.52f,.33f);break;
            case "mine":Pulse(.13f,-.19f,age,0xff5234,355,.92f,.2f);break;
            case "medkit":for(int i=0;i<12;i++){float f=(age-i*29)/530;if(f<0||f>=1)continue;float x=.06f+Sin(i*2.4f)*.21f,y=-.24f+.26f*f,z=-.55f-f*.44f,k=.014f*Sin(PI*f);Bit("~box",0x54ffc2,x,y,z,k*2.8f,k,k);Bit("~box",0x54ffc2,x,y,z,k,k*2.8f,k);}break;
            case "bomb":{float f=age/310;if(f<=1)for(int i=0;i<26;i++){float a=i*2.4f,k=.009f*Sin(f*PI);Bit("~octa",i%2==1?0xff6724:0xffe759,.19f*(1-f)+.16f*f*Cos(a),-.13f+.32f*f+.12f*f*Sin(a),-.54f-f*(.46f+i%6*.13f),k,k*2,k*3,0,a,a);}break;}
        }
        long shield=Ms(p,"shield");float up=now-shield+10000;if(shield>now&&up<660)Iris(up);
        long pull=Ms(p,"magnet");if(pull>now){float m=now-pull+7000;if(m<930)Inhale(m);if(m>460)Field(now);}
        Interior(p,now);
    }
    static float Clock(long now)=>(now%1000000)*.001f;
    void Iris(float age)
    {
        float open=Rise(95,395,age),release=Rise(320,660,age),size=Rise(55,160,age)*(1-release);if(size<=0)return;float r=.061f+open*.103f+release*.55f;
        for(int i=0;i<8;i++){
            float a=i*PI/4+.6f*open,tilt=1.36f*(1-open)+release,x=Sin(a)*r,y=-.035f+Cos(a)*r,z=-.59f+release*.38f;
            var f=Next("plate");foreach(var m in Tinted(f,f.model.name[f.model.parts[0].node]))m.SetVector("_Tint",HdMap.Linear(i%2==1?0x326ac4:0x85cdff));f.root=lens*HdPaint.Zxy(new(x,y,z),tilt,0,-a,new(.078f*size,.089f*size,.076f*size));items.Draw(f,false);
            for(int j=0;j<3;j++){float off=(j-1)*.035f*size,dr=off*Cos(tilt)-.015f*size*Sin(tilt);Bit("~box",j==2?0xffc454:j==1?White3:Cyan,x+Sin(a)*dr,y+Cos(a)*dr,z+off*Sin(tilt)+.015f*size*Cos(tilt),(.06f+j*.022f)*size,.012f*size,.006f*size,tilt,0,-a);}
        }
        for(int i=0;i<2;i++){float w=.045f+open*(.055f+.033f*i)+release*.44f;Bit("~inlay",i==1?Cyan:White3,0,-.035f,-.55f,w,w,.053f*size);}
    }
    void Inhale(float age)
    {
        for(int i=0;i<96;i++){
            int side=i%2==1?1:-1;float f=(age-150-i*2.65f)/515;if(f<=0||f>=1)continue;float a=i*2.4f+f*4.6f,k=Sin(PI*f),u=f*f,r=.029f+.105f*k*(.4f+i%7/8f),w=(.0035f+.003f*(i%5)/4)*Sqrt(k);
            Bit("~octa",i%5==0?White3:side>0?Rose:Cyan,(1-u)*(.026f+side*(.092f+.106f*k)+r*Cos(a)),(-.025f+r*Sin(a)+.10f*k)*(1-u)-.044f*u,-.58f+.495f*u+.048f*Cos(i*7f),w,w,w*(1+3*u),0,-side*.5f*f,a);
        }
    }
    void Field(long now)
    {
        float slope=Tan(view.fieldOfView*PI/360),t=Clock(now),aspect=(float)Screen.width/Screen.height;
        for(int i=0;i<40;i++){int side=i%2==1?1:-1;float f=Repeat(i*.618f+t*.95f,1),z=.54f-.38f*f,y=Sin(i*8.25f+f*1.6f)*.83f,x=side*(.98f-.21f*Sin(f*PI)+.032f*Sin(i)),w=.004f*z*Sin(f*PI);Bit("~octa",i%7==0?White3:side>0?Rose:Cyan,x*z*slope*aspect,y*z*slope,-z,w,w,w*12,.15f*y,-side*.26f);}
    }
    void Pulse(float x,float y,float age,int tint,float span,float reach,float spread)
    {
        float k=age/span;if(k<0||k>=1)return;float fade=Sin(PI*k),r=.025f+spread*k,slow=1-k*.65f;
        for(int i=0;i<2;i++){float s=r*(1-i*.24f);Bit("~inlay",i==1?White3:tint,x*slow,y*slow,-.57f-k*reach,s,s,fade*.14f);}
        for(int i=0;i<21;i++){float a=i*2.4f,d=r*(.65f+i%6*.12f),w=.008f*fade;Bit("~octa",i%4!=0?tint:White3,x*slow+Cos(a)*d,y*slow+Sin(a)*d,-.56f-k*reach*(.44f+i%8*.08f),w,w*3,w*4,0,0,a-1.57f);}
    }
    void Rush(long now,float strength,int tint)
    {
        float high0=Tan(view.fieldOfView*PI/360),t=Clock(now),aspect=(float)Screen.width/Screen.height;
        for(int i=0;i<30;i++){int side=i%2==1?1:-1;float f=Repeat(t*2.3f+i*.618f,1),z=.94f-.73f*f,w=.004f*z*strength*Sin(f*PI),x=(.55f+.52f*f)*side*high0*aspect,y=Sin(i*4.4f)*high0;Bit("~octa",i%3!=0?tint:White3,x*z,y*z,-z,w,w,z*.092f,Atan(y),-side*.29f);}
    }
    void Gather(JToken p,long now)
    {
        bool hammer=Yes(p,"rushDue");float power=Rise(0,850,now-Ms(p,hammer?"rushDue":"throwAt")+1000),x=hammer?.36f:.31f,y=hammer?-.09f:.14f;int tint=hammer?0xffa122:0x59fcff;float ms=now%1000000;
        for(int i=0;i<36;i++){float f=Repeat(ms*.0021f+i*.618f,1),a=i*2.4f+f*2,r=(1-f)*.33f+.034f,w=.007f*Sin(PI*f)*power;Bit("~octa",i%4!=0?tint:White3,x+Cos(a)*r,y+Sin(a)*r,-.5f-.32f*(1-f),w,w*3,w,a,0,a-1.57f);}
        for(int i=0;i<3;i++){float f=Repeat(ms*.0015f+i/3f,1),r=.092f*(1-f)+.034f;Bit("~inlay",tint,x,y,-.49f-f*.18f,r,r,.044f*power,0,-.4f);}
    }
    // Your shield from the inside.
    void Interior(JToken p,long now)
    {
        long shield=Ms(p,"shield"),popped=Ms(p,"popped");bool active=shield>now;float age=now-popped;bool burst=!active&&popped>0&&age>=0&&age<540;if(!active&&!burst)return;
        long hit=Ms(p,"shieldHit");float up=now-shield+10000;
        inside.SetFloat("_Worn",burst||Num(p,"shieldHits")==1?1:0);inside.SetFloat("_Pulse",hit>0?Clip((now-hit)/340f):1);inside.SetFloat("_Pop",burst?age/540:0);
        inside.SetFloat("_Open",burst||hit>0?1:Rise(240,715,up));inside.SetFloat("_Power",burst?1-Rise(100,540,age):hit>0?1:Rise(210,330,up));
        Place(globe,inside,lens*Matrix4x4.Scale(Vector3.one*.82f),2);
    }
}
