using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

// One boss: its joints, its glowing eyes and the marks on the ground before it strikes.
// The timing is the web game's. The server owns every hit.
public sealed class HdGuardian : IDisposable
{
    sealed class Side { public int s,upper,elbow,hand,shoulder,leg,socket,seam; public float armX,armZ,bend,wrist,cap; }
    readonly HdMap map; readonly HdItems items; readonly HdItems.Figure body; readonly bool dark; readonly Side[] sides=new Side[2];
    readonly int spine,chest,head,crest,iris,wheel; readonly Vector3 spineRest; readonly int[] cracks={-1,-1}; readonly int glow,eyeGlow;
    readonly Material[] plates,energy,lenses; readonly Material shade,warn,charge,edge,rubble,laneLook;
    readonly Mesh disc,rim,shard,lane; readonly Vector3[] laneAt=new Vector3[9*37]; readonly List<UnityEngine.Object> owned=new();
    readonly Func<float,float,float> floor; bool placed; Vector3 at; float yaw,turn,last=-1; string laneKey;
    static readonly Dictionary<string,(float wind,float flight)> Casts=new(){
        {"titan",(1590,0)},{"rocket",(1370,340)},{"barrage",(1880,680)},{"rush",(1460,400)},{"judgment",(2140,460)},{"beam",(1970,520)},{"crystal",(1370,210)},
        {"gravity",(2110,720)},{"blink",(1310,530)},{"dimension",(2270,550)},{"slam",(950,0)},{"meteor",(1500,0)},{"rift",(1250,0)}};
    readonly HdStrikes strikes; readonly List<HdStrikes.Zone> strikeZones=new();
    static float Ease(float x){x=Clamp01(x);return x*x*(3-2*x);}
    static float Num(JToken g,string k,float other=0)=>g[k]==null||g[k].Type==JTokenType.Null?other:(float)g[k];
    static long Time(JToken g,string k)=>g[k]==null||g[k].Type==JTokenType.Null?0:(long)(double)g[k];

    // `floor` takes web x and z.
    public HdGuardian(HdMap map,HdItems items,bool dark,Func<float,float,float> floor)
    {
        this.map=map;this.items=items;this.dark=dark;this.floor=floor;body=items.Take(dark?"obsidian":"golden");
        spine=body["spine"];chest=body["Chest"];head=body["Helmet"];crest=body["Crest"];wheel=body["Gear"];iris=body.model.node.TryGetValue("Iris",out int found)?found:-1;spineRest=body.at[spine];
        for(int i=0;i<2;i++){
            int s=i*2-1;var a=sides[i]=new Side{s=s,upper=body["Upper arm "+s],elbow=body["Gauntlet "+s],hand=body["Fist "+s],shoulder=body["Shoulder "+s],leg=body["hip "+s],socket=body["socket"+i],seam=body["seam"+i]};
            a.armX=body.turn[a.upper].x;a.armZ=body.turn[a.upper].z;a.bend=body.turn[a.elbow].x;a.wrist=body.turn[a.hand].x;a.cap=body.turn[a.shoulder].z;cracks[i]=body["crack"+i];
        }
        glow=eyeGlow=-1;for(int i=0;i<body.glow.Length;i++)if(body.model.name[body.model.halos[i].node]=="glow")glow=i;else eyeGlow=i;
        // This boss flashes and charges on its own, so it cannot share materials.
        var a1=new List<Material>();var a2=new List<Material>();var a3=new List<Material>();
        foreach(var m in items.Own(body)){
            if(m.shader.name.EndsWith("Eye"))a3.Add(m);else if(m.shader.name.EndsWith("Item")){float kind=m.GetFloat("_Kind");if(kind>4.5f&&kind<6.5f)a1.Add(m);else if(kind>6.5f&&m.GetVector("_Emit").w>.5f)a2.Add(m);}
        }
        plates=a1.ToArray();energy=a2.ToArray();lenses=a3.ToArray();
        Material Sheet(int hex,float power){var m=map.Make("HdSheet");m.SetVector("_Tint",HdMap.Linear(hex));m.SetFloat("_Power",power);return m;}
        shade=Sheet(0x160f26,.33f);warn=Sheet(0xfa3526,.32f);charge=Sheet(0xffbe42,.45f);edge=Sheet(0xffefb2,1);rubble=Sheet(dark?0xb560ff:0xff9936,1);
        strikes=new HdStrikes(map,items,dark,floor);disc=Flat(0,1,48);rim=Flat(.95f,1,48);shard=Gemstone();
        laneLook=map.Make("HdLane");laneLook.SetVector("_Tint",HdMap.Linear(dark?0xa332ff:0xff4119));laneLook.SetVector("_Edge",HdMap.Linear(dark?0x72faff:0xffde60));
        lane=new Mesh{name="hd-lane"};lane.MarkDynamic();owned.Add(lane);
        var uv=new Vector2[laneAt.Length];var ids=new List<int>();
        for(int j=0;j<37;j++)for(int i=0;i<9;i++){int k=j*9+i;uv[k]=new(i/8f,j/36f);if(i<8&&j<36)ids.AddRange(new[]{k,k+9,k+1,k+1,k+9,k+10});}
        lane.SetVertices(laneAt);lane.SetUVs(0,uv);lane.SetTriangles(ids,0);
    }
    // warm.js: drawn once in the lobby, too small to see, so the first fight makes no shaders (Encounter.WarmRoom).
    public void Warm(Camera eye,Matrix4x4 tiny)
    {
        var g=HdMap.Flip(tiny);var spot=new Bounds(new(g.m03,g.m13,g.m23),Vector3.one);
        Graphics.RenderMesh(new RenderParams(shade){camera=eye,shadowCastingMode=ShadowCastingMode.Off,worldBounds=spot},disc,0,g);
        Graphics.RenderMesh(new RenderParams(laneLook){camera=eye,shadowCastingMode=ShadowCastingMode.Off,worldBounds=spot},lane,0,g);
        var keep=(bool[])body.show.Clone();var root=body.root;for(int i=0;i<keep.Length;i++)body.show[i]=true;
        body.root=tiny;items.Draw(body);body.root=root;Array.Copy(keep,body.show,keep.Length);
        strikes.Warm(eye,tiny);
    }
    public static Mesh Flat(float inner,float outer,int n)
    {
        var P=new List<Vector3>();var I=new List<int>();
        for(int i=0;i<=n;i++){float a=i*2*PI/n;P.Add(new(Sin(a)*inner,0,Cos(a)*inner));P.Add(new(Sin(a)*outer,0,Cos(a)*outer));if(i>0){int b=i*2;I.AddRange(new[]{b-2,b-1,b+1,b-2,b+1,b});}}
        var m=new Mesh{name="hd-flat"};m.SetVertices(P);m.SetTriangles(I,0);m.RecalculateBounds();return m;
    }
    static Mesh Gemstone(){var m=new Mesh{name="hd-shard"};m.SetVertices(new[]{Vector3.up,Vector3.right,Vector3.forward,-Vector3.right,-Vector3.forward,-Vector3.up});m.SetTriangles(new[]{0,2,1,0,3,2,0,4,3,0,1,4,5,1,2,5,2,3,5,3,4,5,4,1},0);m.RecalculateBounds();return m;}
    void Lay(Mesh m,Material look,Vector3 p,Vector3 size,Camera eye,float roll=0){
        var web=HdItems.Join(p,new(0,roll,0),size);var g=HdMap.Flip(web);
        Graphics.RenderMesh(new RenderParams(look){camera=eye,shadowCastingMode=ShadowCastingMode.Off,worldBounds=new Bounds(new(p.x,p.y,-p.z),Vector3.one*(2+2*Max(size.x,Max(size.y,size.z))))},m,0,g);}

    public bool Visible {get;private set;}
    public Vector3 Position=>at; // web axes
    // `spot` is the smoothed web position. `age` clocks are server milliseconds.
    public void Draw(Camera eye,JToken g,Vector2 spot,long now,float t,float dt,string viewer)
    {
        Visible=false;if(g==null){placed=false;return;}
        string mode=(string)g["mode"],skill=(string)g["skill"]??"";float age=Max(0,(now-Time(g,"at"))/1000f);bool fallen=mode=="daze"||mode=="dead";
        if(fallen&&age>=.95f){placed=false;return;}
        int lives=(int)Num(g,"tier",Num(g,"lives",3)+(fallen?1:0));float scale=.73f+.18f*lives,fall=fallen?Ease(age/.5f):0,rise=mode=="rise"?Ease(age/2.25f):1;
        bool wind=mode=="wind",rest=mode=="rest",impact=rest&&age<.46f,moving=g["travel"] is JObject&&(wind||rest);
        float k=placed&&!moving?1-Exp(-dt*12):1;at.x+=(spot.x-at.x)*k;at.z+=(spot.y-at.z)*k;at.y=-6*(1-rise);
        float to=Num(g,"angle");yaw+=Atan2(Sin(to-yaw),Cos(to-yaw))*(placed?1-Exp(-dt*24):1);placed=true;
        long until=Time(g,"until"),start=Time(g,"at");float progress=wind?Clamp01((now-start)/(float)Math.Max(1,until-start)):Clamp01(age/.46f);
        float hit=Time(g,"hit")>0?1-Ease((now-Time(g,"hit"))/290f):0;
        Pose(g,skill,mode,t,age,lives,hit,fall,wind?progress:0,rest,(until-start)/1000f);
        float size=scale*(fallen?1-Ease((age-.32f)/.42f):1);
        if(moving&&wind&&skill=="blink"){float left=until-now;size*=1-.999f*Ease((560-left)/150)*Ease((left-140)/150);}
        Visible=true;
        // Seconds from impact: negative while the strike is still coming.
        float until0=(now-(wind?until:start))/1000f;bool striking=!fallen&&(wind||rest)&&g["kind"]!=null&&g["zones"] is JArray marked&&marked.Count>0;body.show[sides[0].hand]=!striking||HdStrikes.Launched(skill,until0)<=.001f;
        if(size>.01f){body.root=HdItems.Join(at,new(0,yaw,0),Vector3.one*size);Focus(g,skill,wind||rest,rest?age:age-(until-start)/1000f);items.Draw(body);}
        if(striking){
            strikeZones.Clear();foreach(var z in (JArray)g["zones"])strikeZones.Add(new HdStrikes.Zone{x=(float)z["x"],z=(float)z["z"],r=(float)z["r"]});
            var way=g["travel"] as JObject;strikes.Draw(eye,skill,until0,at,yaw,strikeZones,body,way==null?null:new Vector4(Num(way,"x"),Num(way,"z"),Num(way,"toX"),Num(way,"toZ")));
        }
        if(rise>=1&&!fallen)Lay(disc,shade,at+Vector3.up*(.035f+floor(at.x,at.z)),new(1.69f*scale,1,1.07f*scale),eye,yaw);
        if(fallen&&age>.22f)Scatter(Clamp01((age-.22f)/.73f),scale,eye);
        if(!wind&&!impact||!(g["zones"] is JArray zones)||zones.Count==0)return;
        bool focused=(string)g["target"]==viewer;
        if((skill=="beam"||skill=="rush")&&zones.Count>1){Lane(zones,progress,wind,focused,eye);return;}
        bool violet=dark||skill=="rift";
        warn.SetFloat("_Power",focused?.36f:.08f);charge.SetFloat("_Power",focused?.48f:.1f);warn.SetVector("_Tint",HdMap.Linear(violet?0xa627ff:0xfa3526));edge.SetFloat("_Power",wind?(focused?1:.3f):1-progress);
        foreach(var z in zones){
            var p=new Vector3((float)z["x"],0,(float)z["z"]);p.y=floor(p.x,p.z);float r=(float)z["r"];
            if(wind){Lay(disc,warn,p+Vector3.up*.065f,new(r,1,r),eye);Lay(disc,charge,p+Vector3.up*.08f,new(r*progress,1,r*progress),eye);}
            float w=r*(wind?1:1+progress*.4f);Lay(rim,edge,p+Vector3.up*.1f,new(w,1,w),eye);
        }
    }
    void Lane(JArray zones,float progress,bool wind,bool focused,Camera eye)
    {
        var a=zones[0];var b=zones[zones.Count-1];float x=(float)a["x"],z=(float)a["z"],X=(float)b["x"],Z=(float)b["z"],r=(float)a["r"],d=Sqrt((X-x)*(X-x)+(Z-z)*(Z-z));if(d<1e-4f)return;
        float dx=(X-x)/d,dz=(Z-z)/d,half=d/2+r,cx=(x+X)/2,cz=(z+Z)/2;string key=cx+"/"+cz+"/"+dx+"/"+half;
        if(key!=laneKey){
            laneKey=key;
            for(int j=0;j<37;j++)for(int i=0;i<9;i++){float side=(i/4f-1)*r,along=(j/18f-1)*half,px=cx+side*dz+along*dx,pz=cz-side*dx+along*dz;laneAt[j*9+i]=new(px,floor(px,pz)+.105f,-pz);}
            lane.SetVertices(laneAt);lane.RecalculateBounds();
        }
        laneLook.SetFloat("_Length",2*half);laneLook.SetFloat("_Charge",wind?progress:1);laneLook.SetFloat("_Scroll",VaultOptions.Gentle?0:(wind?progress:1)*5.55f);laneLook.SetFloat("_Power",(focused?1:.47f)*(wind?1:1-progress));
        Graphics.RenderMesh(new RenderParams(laneLook){camera=eye,shadowCastingMode=ShadowCastingMode.Off,worldBounds=lane.bounds},lane,0,Matrix4x4.identity);
    }
    // guardian.js:123-128 with guardian-strikes.js beamFocus: the Void Beam's helmet tracks the point the beam is burning.
    // Called once the root is set; `time` is seconds from impact. Aimed in the head's parent space, so the bow counts once.
    void Focus(JToken g,string skill,bool casting,float time)
    {
        if(skill!="beam"||iris<0||!casting||g["kind"]==null||g["zones"] is not JArray zones||zones.Count<2)return;
        var a=zones[0];var b=zones[zones.Count-1];float ax=Num(a,"x"),az=Num(a,"z"),bx=Num(b,"x"),bz=Num(b,"z"),d=Sqrt((bx-ax)*(bx-ax)+(bz-az)*(bz-az));if(d<1e-4f)return;
        float dx=(bx-ax)/d,dz=(bz-az)/d,cx=(ax+bx)/2,cz=(az+bz)/2,half=d/2+Num(a,"r"),u=Clamp01(1+time/.52f); // casts.beam.flight is 520 ms
        float reach=Max(half*(2*u*u*(3-2*u)-1),(Num(g,"x")-cx)*dx+(Num(g,"z")-cz)*dz+1.82f),ex=cx+reach*dx,ez=cz+reach*dz;
        var focus=new Vector3(ex,floor(ex,ez)+.12f+Ease(time/.42f)*4.5f,ez);
        body.Settle();int holder=body.model.parent[head];if(holder<0)return;
        var local=body.World(holder).inverse.MultiplyPoint3x4(focus)-body.at[head];
        float pitch=Atan2(-local.y,local.z)+Asin(Clamp(body.at[iris].y/Max(.1f,local.magnitude),-1,1));
        body.turn[head]=new(pitch*Ease((time+1.17f)/.56f)*(1-Ease((time-.67f)/.23f)),0,0);
    }
    void Scatter(float u,float scale,Camera eye)
    {
        for(int i=0;i<18;i++){
            float a=i*2.39996f,r=(.65f+u*(2+i%4*.55f))*scale*(VaultOptions.Gentle?.54f:1),size=(.16f+.04f*(i%3))*(1-u);
            Lay(shard,rubble,at+new Vector3(Sin(a)*r,scale*(1.92f+u*(1.3f+i%5*.65f)-6*u*u),Cos(a)*r),new(size,2.3f*size,size),eye,a+u*7);
        }
    }

    void Pose(JToken g,string cast,string mode,float t,float age,int lives,float hit,float fall,float wind,bool rest,float length)
    {
        float stride=mode=="hunt"?Sin(Num(g,"steps")*2.1f):0,swing=wind>0?Ease((wind-.83f)/.17f):0,strike=wind>0?Ease(wind/.72f)*(1-swing):0,follow=rest?1-Ease((age-.15f)/.85f):swing;
        string skill=g["kind"]!=null&&(mode=="wind"||rest)?cast:"";
        bool rift=cast=="rift"||skill=="blink"||skill=="rocket",sky=cast is "meteor" or "judgment" or "barrage" or "dimension" or "crystal";
        float load=sky?.15f:.27f,smash=sky?.18f:.69f,charged=Clamp01(strike+follow*.6f);bool wounded=Num(g,"hp")<=Num(g,"maxHP",150)*.5f;
        bool gentle=VaultOptions.Gentle;float wave=gentle?.35f:1; // guardian.js:71
        float pulse=.5f+.5f*Sin(t*(lives==1?8:3)),heat=Clamp01(.06f+(3-lives)*.13f+charged*.5f+(wounded?.12f:0));
        Vector4 fire=HdMap.Linear(dark?0xa442ff:0xff4b09)*(heat*(.13f+.08f*pulse)),flash=HdMap.Linear(0xffeee0);var emit=Vector4.Lerp(fire,flash,hit*.86f);emit.w=0;
        foreach(var m in plates)m.SetVector("_Emit",emit);
        float power=1.3f+charged*2+.32f*pulse;foreach(var m in energy)m.SetVector("_Tint",new(power,power,power,1));
        turn+=Min(.1f,Max(0,last<0?0:t-last))*(gentle?.15f:.32f+charged*5);last=t;body.turn[wheel].z=-turn;
        foreach(var m in lenses){m.SetVector("_Heat",new(power,0,0,0));m.SetVector("_Look",new(Sin(t*.7f)*.5f*wave,Sin(t*1.1f+1)*.25f*wave,0,0));}
        if(glow>=0){body.glow[glow]=(.23f+charged*.51f+heat*.17f+wave*.1f*pulse)*(1-fall);body.size[body.model.halos[glow].node]=Vector3.one*(1.3f+charged*1.6f+fall*3);}
        if(eyeGlow>=0)body.glow[eyeGlow]=0; // these eyes carry their own glow
        for(int i=0;i<2;i++)body.show[cracks[i]]=lives<=i+1||wounded;
        body.show[crest]=lives==3;
        Vector3 lean=new(-load*strike+smash*follow-.23f*hit+.95f*fall,.08f*stride+(rift?.58f*strike-.65f*follow:0),.08f*wave*stride+.09f*hit+.17f*fall),nod=new(.15f*strike-.34f*follow+.24f*hit+.5f*fall,0,.045f*wave*Sin(t*1.6f)+.13f*hit);
        float high=1.48f+wave*(.038f*Abs(stride)+.026f*Sin(t*2))-.14f*strike-.32f*follow-.75f*fall;
        if(iris>=0){float spin=skill=="beam"?Ease(wind/.92f):0;body.turn[iris].z=spin*spin*PI*(gentle?2:6);body.size[iris]=Vector3.one*(1+.21f*Sin(spin*PI));}
        // Seconds from the moment of impact.
        float time=rest?age:age-length;bool known=Casts.TryGetValue(skill,out var c);float release=-c.flight/1000,ready=known?Ease(age/(c.wind*.00049f)):0,hold=(rest?1:ready)*(1-Ease((time-.29f)/.63f));
        float send=Ease((time-release+.25f)/.25f)*hold,land=Ease((time+.23f)/.23f)*hold,gather=hold-land,lift=Ease((time+.16f)/.26f)*hold;
        switch(skill){
            case "beam":{float brace=Ease((time+1.26f)/.64f)*(1-Ease((time+.46f)/.57f));lean=new(.43f*brace,0,0);high-=.21f*brace;nod=new(.62f*Ease((time+1.17f)/.56f)*(1-Ease((time-.67f)/.23f))*(1-.45f*Ease(time/.42f))-lean.x,0,0);break;}
            case "titan":lean.x=-.32f*gather+.77f*land;high=1.48f+.14f*gather-.51f*land;nod.x=.33f*gather-.43f*land;break;
            case "rocket":{float pull=hold-send;lean=new(-.14f*pull+.24f*send,-.54f*pull+.38f*send,0);nod=new(.23f*pull,-lean.y*.84f,0);break;}
            case "barrage":case "judgment":case "dimension":lean.x=-.23f*hold+.51f*send;nod.x=-.22f*hold+.13f*send;break;
            case "crystal":high=1.48f-.53f*hold+.65f*lift;lean.x=.48f*hold-.68f*lift;nod.x=-.19f*hold+.48f*lift;break;
            case "gravity":lean.x=.34f*hold-.53f*land;nod.x=-.17f*hold+.31f*land;break;
            case "blink":lean.x=-.17f*gather+.12f*land;lean.y=.79f*gather-.88f*land;nod.y=-.52f*lean.y;break;
            case "rush":lean=new(.62f*charged,.54f*charged,0);nod.x=-.47f*charged;high-=.26f*charged;break;
        }
        body.at[spine]=new(spineRest.x,high,spineRest.z);body.turn[spine]=lean;body.turn[head]=nod;
        foreach(var a in sides){
            int s=a.s;float step=stride*s,power1=rift&&s<0?.22f:1;Vector3 leg=new(.34f*step,0,0);
            float ux=a.armX-.32f*step-power1*(sky?2.37f:rift?1.28f:2.01f)*strike-power1*(rift?1.39f:.33f)*follow+.25f*hit+.63f*fall,uz=a.armZ+s*(sky?.9f*strike:.17f*strike)+s*.45f*fall;
            float ex=a.bend-.35f*strike*power1+.48f*follow*power1+.12f*hit;
            switch(skill){
                case "rush":{float beat=Sin(age*33)*charged*s;leg.x+=beat*.72f;ux=a.armX+charged*(s<0?-.58f:.85f)-beat*.31f;break;}
                case "beam":ux=a.armX-charged*.48f;uz=a.armZ+s*charged*.52f;break;
                case "titan":ux=a.armX-2.37f*gather-.32f*land;uz=a.armZ+s*(.33f*gather-.4f*land);ex=a.bend-.24f*gather+.76f*land;leg.x+=.22f*land*s;break;
                case "rocket":ux=a.armX+(s<0?.5f*hold-1.55f*send:-.85f*hold+1.16f*send);uz=a.armZ-s*.48f*send;ex=a.bend+(s<0?-.58f*hold+1.43f*send:-.39f*hold);break;
                case "barrage":case "judgment":case "dimension":{float call=skill=="judgment"&&s>0?.32f:1,drop=skill=="dimension"?land:send;ux=a.armX+call*(-2.48f*hold+1.53f*drop);uz=a.armZ+s*call*((skill=="barrage"?1.1f:.49f)*hold-.57f*drop);ex=a.bend+.51f*call*hold;break;}
                case "crystal":ux=a.armX+.26f*hold-2.36f*lift;uz=a.armZ+s*(.37f*lift-.27f*hold);ex=a.bend+.43f*hold-.68f*lift;break;
                case "gravity":ux=a.armX-1.01f*hold+.67f*land;uz=a.armZ+s*(.65f*hold-1.08f*land);ex=a.bend+.45f*hold-1.14f*land;break;
                case "blink":{float cut=Ease((time+(s<0?.19f:.11f))/.2f)*hold;uz=a.armZ+s*(.81f*hold-1.33f*cut);ux=a.armX-1.88f*hold+1.08f*cut;break;}
            }
            body.turn[a.leg]=leg;body.at[a.leg]=new(body.model.at[a.leg].x,1.18f+Max(0,step)*.28f,body.model.at[a.leg].z+.17f*step);
            body.turn[a.upper].x=ux;body.turn[a.upper].z=uz;body.turn[a.elbow].x=ex;body.turn[a.hand].x=a.wrist-.34f*follow+.46f*fall;body.turn[a.shoulder].z=a.cap+s*(.12f*strike+.07f*hit);
            bool broken=lives==1||lives==2&&s<0;body.show[a.shoulder]=!broken;body.show[a.socket]=broken;body.size[a.seam]=Vector3.one*(.95f+.06f*pulse);
        }
    }
    public void Dispose(){strikes.Dispose();foreach(var o in owned)if(o)UnityEngine.Object.Destroy(o);UnityEngine.Object.Destroy(disc);UnityEngine.Object.Destroy(rim);UnityEngine.Object.Destroy(shard);}
}
