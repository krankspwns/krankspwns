using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

// Places every HD item from the latest server snapshot: treasure, chests, crates, gear in the hand,
// shots, traps, healing stations, the supply drop, gates and both Guardians. Web axes throughout.
public partial class Encounter
{
    static readonly string[] AllGear={"bubble","mine","magnet","hook","medkit","rocket","spear","hammer","bomb","net"}; // the server's ITEMS order
    HdItems items; HdGuardian[] hdGuards; readonly Dictionary<string,List<HdItems.Figure>> pool=new(); readonly Dictionary<string,int> taken=new();
    readonly Dictionary<HdItems.Figure,Material[]> tinted=new(); readonly Dictionary<string,long> bankSeen=new(); readonly Dictionary<long,float> healSince=new();
    Material supplyEdge,supplyFill,bubbleLook,bubbleWorn; Mesh supplyRing,supplyBand,bubbleMesh,footRing,footShade; Material shadeLook; readonly Material[] footLooks=new Material[5];

    static float Num(JToken g,string k,float other=0)=>g[k]==null||g[k].Type==JTokenType.Null?other:g[k].Type==JTokenType.Boolean?((bool)g[k]?1:0):(float)g[k];
    static long Ms(JToken g,string k)=>g[k]==null||g[k].Type==JTokenType.Null?0:(long)(double)g[k];
    static bool Yes(JToken g,string k)=>g[k]!=null&&g[k].Type!=JTokenType.Null&&(g[k].Type!=JTokenType.Boolean||(bool)g[k])&&!(g[k].Type is JTokenType.Integer or JTokenType.Float&&(float)g[k]==0);
    static float WebFloor(float x,float z)=>Ground(new Vector3(x,0,-z));
    static Vector3 Web(Vector3 p)=>new(p.x,p.y,-p.z);
    static float Rise(float x)=>Rise(0,1,x);
    static float Rise(float a,float b,float x){x=Clamp01((x-a)/(b-a));return x*x*(3-2*x);}
    static Matrix4x4 Set(Vector3 at,float turn=0,float size=1)=>HdItems.Join(at,new(0,turn,0),Vector3.one*size);

    void LoadItems(){foreach(var _ in ItemSteps()){}}
    System.Collections.Generic.IEnumerable<int> ItemSteps()
    {
        items=new HdItems(Presentation);
        yield return 1;
        hdGuards=new HdGuardian[2];
        hdGuards[0]=new HdGuardian(Presentation,items,false,WebFloor);
        yield return 2;
        hdGuards[1]=new HdGuardian(Presentation,items,true,WebFloor);
        yield return 3;
        supplyEdge=Presentation.Make("HdSheet");supplyFill=Presentation.Make("HdSheet");supplyFill.SetVector("_Tint",HdMap.Linear(Minty));supplyFill.SetFloat("_Power",1);supplyEdge.SetFloat("_Power",1);
        footRing=HdGuardian.Flat(.635f/.71f,1,48);footShade=HdGuardian.Flat(0,1,24);shadeLook=Presentation.Make("HdSheet");shadeLook.SetVector("_Tint",HdMap.Linear(0x141a24));shadeLook.SetFloat("_Power",.22f);
        // Ally, rival, sped up, you, and anyone in a free-for-all.
        for(int i=0;i<5;i++){footLooks[i]=Presentation.Make("HdSheet");footLooks[i].SetVector("_Tint",HdMap.Linear(new[]{0x45ffcf,0xff5367,0xfff4a9,0x62ffef,0xffcc69}[i]));footLooks[i].SetFloat("_Power",1);}
        supplyRing=HdGuardian.Flat(.94f,1,64);supplyBand=HdGuardian.Flat(.955f,1,64);LoadEffects();
    }
    HdItems.Figure Next(string name)
    {
        if(!pool.TryGetValue(name,out var list))pool[name]=list=new();
        taken.TryGetValue(name,out int n);taken[name]=n+1;
        if(n==list.Count)list.Add(items.Take(name));
        var f=list[n];for(int i=0;i<f.show.Length;i++)f.show[i]=!f.model.hidden[i];return f;
    }
    Material[] Tinted(HdItems.Figure f,params string[] nodes)
    {
        if(tinted.TryGetValue(f,out var m))return m;
        var all=new List<Material>();foreach(var n in nodes)all.AddRange(items.Own(f,n));return tinted[f]=all.ToArray();
    }
    // Moving sections slide out as an item is drawn, and jump when it is used.
    static void Unfold(HdItems.Figure f,string kind,float age,float force)
    {
        float open=Rise(0,260,age),act=force+Sin(PI*open)*.32f;var m=f.model;
        foreach(int i in m.hinges){
            string axis=m.axis[i];float s=m.sign[i];f.at[i]=m.at[i];f.turn[i]=m.turn[i];
            if(kind=="bomb")f.at[i].y=.009f*act;
            else if(kind=="medkit")f.at[i].y=s*.014f*force;
            else if(axis=="roll")f.turn[i].z=s*(open*.65f+act*1.2f+.42f*Sin(age*.002f));
            else if(axis=="fin")f.turn[i].x=-.9f*(1-open)+.62f*act;
            else{float v=s*((open-1)*.038f+act*.055f);if(axis=="x")f.at[i].x=v;else if(axis=="y")f.at[i].y=v;else f.at[i].z=v;}
        }
    }

    // The four gems around the avatar on the join page (world.js 1467).
    static readonly (float x,float z,int value)[] JoinGems={(-1.45f,1.3f,21),(1.42f,1.5f,65),(-1.04f,1.65f,11),(1.17f,.8f,25)};
    // Soft light at the foot of the Classic map's vault and round its diamond (kingdom-models.js).
    void VaultLights(){
        float t=VaultOptions.Gentle?1:Time.time;Color Tint(int hex)=>(Color)HdMap.Linear(hex);
        items.Glow(new(0,3.19f,-27.46f),16,5,Tint(0xffac25),.83f+.12f*Cos(t*2));
        items.Glow(new(0,5.3f+.25f*Sin(t*1.76f),-27),6,Tint(0xedeeff),.48f+.08f*Sin(t*3));
        foreach(int side in new[]{-1,1})items.Glow(new(side*4.6f,3.35f,-29.4f),9,5,Tint(0xff9726),1);
    }
    void LobbyLights(){if(items==null)LoadItems();items.Classic=!HdOn;items.Begin(view);VaultLights();items.End();}
    void EntryGems(){
        if(items==null)LoadItems();
        items.Classic=!HdOn;items.Begin(view);VaultLights();paint3.Begin(view);float t=Time.time;bool strong=!VaultOptions.Gentle;
        for(int i=0;i<JoinGems.Length;i++){var g=JoinGems[i];items.Gem(new(g.x,.62f+(strong?.1f*Sin(t*3+i):0),g.z),HdItems.Tier(g.value),strong?t*1.8f+i:i,t);}
        items.End();paint3.End();
    }

    // Called once per frame, after the camera has settled.
    void DrawRoomItems()
    {
        if(items==null)LoadItems();
        taken.Clear();signs.Clear();items.Classic=!HdOn;items.Begin(view);VaultLights();paint3.Begin(view);scarred=0;
        long now=link.Clock;float t=sceneTime,step=Min(.1f,Time.deltaTime);beatWas=beatNow;beatNow=t;var world=snapshot["world"];string me=link.id;
        Vector3 focus=actors.TryGetValue(me??"",out var self)&&self!=null?Web(self.root.position):Web(view.transform.position);
        Treasure(now,t,focus);Chests(now,t,focus);Crates(world,now,t,focus);
        if(world!=null&&world.Type==JTokenType.Object){Supply(world,now,t,focus);Stations(world,now);Traps(world,now);Flights(world,now,t);}
        Gates(t);SpeedLanes(now,t);Carried(now,t);Summons(world,now,t);
        if(Hands&&localRunner!=null&&!Yes(localRunner,"returnTrip")&&!Yes(localRunner,"robot")&&!Yes(localRunner,"out"))DrawHands(localRunner,now,Min(.1f,Time.deltaTime));
        var guards=world?["guards"] as JArray;
        for(int i=0;i<2;i++){
            JToken g=null;Vector2 spot=default;
            if(guards!=null)for(int j=0;j<guards.Count;j++)if((string)guards[j]["kind"]==(i==0?"golden":"obsidian")||guards[j]["kind"]==null&&j==i){g=guards[j];var p=GuardPosition(g,j);spot=new(p.x,-p.z);}
            hdGuards[i].Draw(view,g,spot,now,t,Min(.1f,Time.deltaTime),me);
        }
        Effects(world,now,t,focus,step);items.End();paint3.End();
    }

    int Jackpot(long now)=>(int)(Math.Max(0,now-Ms(lobby,"start"))/30000)%4;
    void Prize(Vector3 at,bool royal,float t)
    {
        var f=Next(royal?"royal":"crown");f.root=HdItems.Join(at,new(.12f,t*1.4f,0),Vector3.one*(royal?1.7f:1.35f));items.Draw(f);
        var beam=Next("shaft");beam.root=Set(new(at.x,0,at.z));items.Draw(beam,false);
    }
    void Treasure(long now,float t,Vector3 focus)
    {
        if(!(snapshot["loot"] is JArray loot))return;
        int active=Yes(snapshot["world"]??new JObject(),"claimed")?-1:Jackpot(now);var chests=snapshot["chests"] as JArray;int i=-1;
        // Reduced motion holds the gems still (world.js strong). In first person your own pulls gather under the reticle.
        bool strong=!VaultOptions.Gentle,first=Hands&&localRunner!=null&&!Yes(localRunner,"returnTrip")&&!Yes(localRunner,"robot")&&!Yes(localRunner,"out");
        var eye=Web(view.transform.position);
        foreach(var g in loot){
            i++;float x=Num(g,"x"),z=Num(g,"z");bool garden=g["garden"]!=null&&g["garden"].Type!=JTokenType.Null;
            if(garden&&(int)g["garden"]==active)continue; // that garden's crown is the one still being fought over
            if(Abs(x-focus.x)>27||Abs(z-focus.z)>27)continue;
            int tier=HdItems.Tier((int)Num(g,"value"));float floor=Ground(World(g));
            if(g["pullTo"]!=null&&g["pullTo"].Type!=JTokenType.Null&&actors.TryGetValue((string)g["pullTo"],out var owner)&&owner!=null){
                float u=Rise(Ms(g,"pullAt"),Ms(g,"arrive"),now),bend=strong?.29f*Sin(u*PI):0;var o=Web(owner.root.position);float dx=x-o.x,dz=z-o.z;
                var p=new Vector3(o.x+dx*(1-u)-dz*bend,(floor+.62f)*(1-u)+(o.y+.87f)*u+2*bend,o.z+dz*(1-u)+dx*bend);
                bool local=first&&(string)g["pullTo"]==link.id;
                if(local){
                    // Converge below the reticle even if the runner passes the spawn; the server still awards it at `arrive` (world.js:1490-1506).
                    float draw=Rise(.09f,.93f,u);var v=view.transform.InverseTransformPoint(new Vector3(p.x,p.y,-p.z));float side=v.x<0?-1:1;
                    v.x=v.x*(1-draw)+side*.16f*Sin(PI*u)*draw;v.y=v.y*(1-draw)-.165f*draw;v.z=Max(.36f,v.z*(1-draw)+.43f*draw);
                    var back=view.transform.TransformPoint(v);p=new Vector3(back.x,back.y,-back.z);
                }
                float size=local?1-Rise(.15f,.98f,u):1;
                if(Yes(g,"crown"))Prize(p,Yes(g,"royal"),t);
                else{
                    items.Gem(p,tier,strong?t*7+i:i,t,local?size:1-.45f*Rise(.7f,1,u),size*size);
                    // A rose and cyan jewel trail back along the pull (activation.js:170-175).
                    if(local&&strong)for(int j=1;j<=7;j++){float w=j*.022f,k=(1-j/8f)*.046f*Sin(u*PI);paint3.Solid("~octa",HdPaint.Zxy(p+new Vector3(dx,floor+.62f-p.y,dz)*w,0,0,j,Vector3.one*k),paint3.Tone(j<3?0xeeffff:i%2==1?0xff3983:0x20eaff));}
                }
                continue;
            }
            if(Yes(g,"wait")){
                float age=Yes(g,"claimAt")?now-Ms(g,"claimAt"):now-Ms(g,"wait")+(garden?20000:Yes(g,"slow")?Num(g,"slow"):16000);
                // No sparkle right at the lens, and none with reduced motion.
                if(!Yes(g,"magnetic")&&age>=0&&age<480&&strong&&(!first||(x-eye.x)*(x-eye.x)+(z-eye.z)*(z-eye.z)>1))Collected(new(x,.62f+Max(0,floor),z),tier,t*1.8f+i,age,t);
                continue;
            }
            if(Yes(g,"crown")){Prize(new(x,floor+1.15f+.1f*Sin(t*2.4f),z),Yes(g,"royal"),t);continue;}
            float y=.62f+Max(0,floor)+(strong?.1f*Sin(t*3+i):0);long hold=Ms(g,"hold");
            bool thrown=g["fromX"]!=null&&g["fromX"].Type!=JTokenType.Null;
            if(Yes(g,"loose")&&hold>now&&!thrown&&chests!=null){
                JToken from=null;foreach(var c in chests)if(Ms(c,"open")==hold-420&&Abs(new Vector2(x-Num(c,"x"),z-Num(c,"z")).magnitude-1.5f)<.01f)from=c;
                if(from!=null&&!strong){items.Gem(new(x,y,z),tier,t*1.8f+i,t);continue;} // props.js release: no flight with reduced motion
                if(from!=null){
                    float age=now-Ms(from,"open"),u=Min(1,(age-150)/270),cx=Num(from,"x"),cz=Num(from,"z");if(age<150)continue;
                    float go=1-(1-u)*(1-u),arc=3.95f+.8f*(x-cx);
                    items.Gem(new(cx+(x-cx)*go,y+(.91f-y)*(1-u)+arc*u*(1-u),cz+(z-cz)*go),tier,t*1.8f+i+PI*2*u,t,Min(1,u*2.5f)*(.46f+.54f*Rise(.58f,1,u)));continue;
                }
            }
            if(thrown&&hold>now){
                float u=Rise(0,650,now-hold+650);
                items.Gem(new(Num(g,"fromX")+(x-Num(g,"fromX"))*u,y+1.6f*(1-u)+Sin(PI*u)*2.1f,Num(g,"fromZ")+(z-Num(g,"fromZ"))*u),tier,t*6+i,t);continue;
            }
            if(hold>now)y+=Sin(Min(1,(hold-now)/450f)*PI)*1.2f;
            if(first&&(x-eye.x)*(x-eye.x)+(z-eye.z)*(z-eye.z)+(y-eye.y)*(y-eye.y)<.72f)continue; // a gem right at the eye would fill the lens
            items.Gem(new(x,y,z),tier,strong?t*1.8f+i:i,t);
        }
    }
    void Collected(Vector3 at,int tier,float turn,float age,float t)
    {
        float u=age/480;if(u<.48f)items.Gem(at+Vector3.up*.82f*u,tier,turn+u*5,t,1-Rise(.08f,.48f,u));
        for(int i=0;i<9;i++){float a=i*2.4f,r=(.33f+.11f*(i%4))*Sqrt(u);items.Glow(at+new Vector3(Sin(a)*r,u*(1.8f-.18f*(i%5))-u*u,Cos(a)*r),.26f,Color.white,.56f*Sin(u*PI));}
    }

    static float Kick(float age,float a,float b)=>Rise(a,b,age);
    void Chests(long now,float t,Vector3 focus)
    {
        if(!(snapshot["chests"] is JArray list))return;
        for(int i=0;i<list.Count;i++){
            var c=list[i];bool gone=Yes(c,"wait");float age=gone&&Yes(c,"open")?now-Ms(c,"open"):-1;if(gone&&!(age>=0&&age<1100))continue;
            int tier=Clamp((int)Num(c,"tier"),0,2);var f=Next("chest"+tier);float x=Num(c,"x"),z=Num(c,"z"),near=0;
            if(age<0)foreach(var a in actors.Values)if(a!=null&&a.root.gameObject.activeInHierarchy&&a.root.position.y<1)near=Max(near,1-Rise(1.25f,4,new Vector2(a.root.position.x-x,-a.root.position.z-z).magnitude));
            float hitAge=Yes(c,"hit")?now-Ms(c,"hit"):1e9f;bool open=age>=0;float ms=age-160,hit=open||hitAge<0?0:1-Kick(hitAge,0,240);
            int model=f["model"],lid=f["lid"],latch=f["lock"];
            f.turn[model].z=hit*.16f*Sin(hitAge*.052f);f.at[model].y=hit*hit*.095f*Sin(hitAge*.03f);
            float u=open?Kick(age,85,160):0,fade=open?1-Kick(age,800,1100):1,wobble=open?0:near*Sin(near*near*24+t*10);
            float spring=open?-.24f*Kick(age,0,58)+.47f*Kick(age,58,104)-.29f*Kick(age,104,160)+.06f*Kick(ms,56,164):0;
            f.root=HdItems.Join(new(x,WebFloor(x,z),z),new(0,i*.8f,.093f*wobble),new(fade*(1-.48f*spring),fade*(1+spring-.058f*Abs(wobble)),fade*(1-.48f*spring)));
            f.at[latch]=new(0,.59f-.26f*u,.53f+.11f*Sin(PI*u));float swirl=tier==2?Sin(PI*(open?Kick(age,0,420):0))+hit*.32f:0;f.turn[latch].z=(open?Kick(age,0,93)*PI/4:0)+swirl*PI*2;
            float settle=Max(0,ms-56);f.turn[lid].x=-2.08f*u+.25f*Kick(settle,0,120)+.22f*Sin(settle*.03f)*Exp(-settle/137);
            for(int k=0;k<f.glow.Length;k++)f.glow[k]=open?u*.8f*fade:.1f+.07f*Sin(t*3)+near*.25f+hit*.85f;
            foreach(var m in Tinted(f,ChestBeam(f)))if(m.shader.name.EndsWith("Beam"))m.SetFloat("_Power",u*.54f*fade);
            foreach(var p in f.model.parts)if(items.LookOf(f,Array.IndexOf(f.model.parts,p)).EndsWith("Beam"))f.show[p.node]=u>0;
            items.Draw(f);
            if(!open&&(new Vector2(x-focus.x,z-focus.z)).sqrMagnitude<64)marks.Add((new Vector3(x,WebFloor(x,z)+1.99f,-z),Num(c,"hp")/Chestful[tier],tier));
            if(!open&&hitAge<180&&Fresh("chest"+i,Ms(c,"hit"))){Hit(x,.74f,z,.74f);Sparks(new(x,WebFloor(x,z),z),Light,6,.84f);}
        }
    }
    static readonly float[] Chestful={100,150,200};
    readonly List<(Vector3 at,float full,int tier)> marks=new(); // bars the HUD draws over chests
    string ChestBeam(HdItems.Figure f){for(int i=0;i<f.model.parts.Length;i++)if(items.LookOf(f,i).EndsWith("Beam"))return f.model.name[f.model.parts[i].node];return "";}
    readonly Dictionary<string,long> noticed=new();
    // True once for each new event time.
    bool Fresh(string key,long at){if(at==0||noticed.TryGetValue(key,out long old)&&old==at)return false;noticed[key]=at;return true;}

    void Crates(JToken world,long now,float t,Vector3 focus)
    {
        var list=world?["crates"] as JArray;var spots=items.places["crates"];
        for(int i=0;i<spots.Length;i++){
            var c=list!=null&&i<list.Count?list[i]:null;long wait=c==null?0:Ms(c,"wait");bool shown=c!=null&&Yes(c,"exposed");
            float x=spots[i].x,z=spots[i].y,y=c?["y"]!=null?Num(c,"y"):WebFloor(x,z),near=1-Rise(1,4,new Vector2(focus.x-x,focus.z-z).magnitude);
            float age=wait>0?now-(wait-16000):1e9f,gone=Rise(0,260,age);
            if(wait>0&&!shown&&gone>=1)continue;
            var f=Next("crate");int core=f["core"];float s=t+i,out1=wait>0?gone:0;
            f.at[core].y=.84f+near*.115f+.055f*Sin(s*2.6f)+(wait>0?.18f*Sin(gone*PI):0);f.turn[core].y=s+near*.6f+out1*1.57f;f.size[core]=Vector3.one*(wait>0?1-gone:1+near*.09f);
            float power=(.33f+.32f*near)*(wait>0&&!shown?1-gone:1);for(int k=0;k<f.glow.Length;k++)f.glow[k]=power;
            foreach(var m in Tinted(f,""))if(m.shader.name.EndsWith("Beam"))m.SetFloat("_Power",power);
            f.root=Set(new(x,y,z));items.Draw(f);
            if(shown){
                int roll=(int)Num(c,"roll");if(roll<0||roll>=AllGear.Length)continue;string kind=AllGear[roll];var gear=Next(kind);
                Unfold(gear,kind,1000,0);gear.root=Set(new(x,y+f.at[core].y,z),s*1.7f,kind=="spear"?.47f:kind=="hammer"?.83f:1.65f);items.Draw(gear);
            }
            if(c!=null&&Yes(c,"broken")&&now-Ms(c,"broken")<450&&Fresh("crate"+i,Ms(c,"broken"))){Sparks(new(x,y,z),Light,16,1.6f);Hit(x,y+.8f,z,1.35f);}
        }
    }
    void Gates(float t)
    {
        var at=items.places["passages"];
        for(int i=0;i<at.Length;i++){var f=Next(i==3?"gate3":"gate");f.root=Set(new(at[i].x,WebFloor(at[i].x,at[i].y),at[i].y));items.Draw(f,false);}
    }
    void Lay(Mesh m,Material look,Vector3 web,float size)=>Graphics.RenderMesh(new RenderParams(look){camera=view,shadowCastingMode=ShadowCastingMode.Off,worldBounds=new Bounds(new(web.x,web.y,-web.z),Vector3.one*size*3)},m,0,HdMap.Flip(Set(web,0,size)));
    void Supply(JToken world,long now,float t,Vector3 focus)
    {
        var d=world["drop"];if(d==null||d.Type!=JTokenType.Object)return;
        var spot=items.places["drops"][Clamp((int)Num(d,"i"),0,3)];float age=now-Ms(d,"at"),x=spot.x,z=spot.y;
        // world.js:169-181 and 1570-1574. In first person the parcel rises to meet you as you reach it.
        float lift=0;if(Hands&&localRunner!=null&&!Yes(localRunner,"returnTrip")&&!Yes(localRunner,"robot"))lift=2.38f*(1-Rise(.85f,2.1f,Away(localRunner,spot)));
        float y=.82f+lift+12*(1-Rise(0,2500,age))+.08f*Sin(4*t);
        var f=Next("parcel");f.root=Set(new(x,y,z),t*.65f);items.Draw(f);
        // The gold star turns on top of the parcel, which glows from inside.
        paint3.Lit("~octa",HdItems.Join(new(x,y+1,z),new(0,t*2.65f,0),new(.34f,.53f,.34f)),paint3.Tone(0xffb54a));
        items.Glow(new(x,y+1,z),2.5f,(Color)HdMap.Linear(0xffb730),.7f);
        // A soft gold beam and a pulsing pool of light on the floor.
        if(supplyBeam==null){supplyBeam=items.Take("shaft");foreach(var m in items.Own(supplyBeam)){m.SetVector("_Tint",HdMap.Linear(0xffaa29));m.SetFloat("_Power",.28f);}}
        supplyBeam.root=Set(new(x,0,z))*Matrix4x4.Scale(new(2.06f/.55f,5/16f,2.06f/.55f));items.Draw(supplyBeam,false);
        paint3.Ray(SupplyPool(),HdItems.Join(new(x,.07f,z),Vector3.zero,Vector3.one*2.1f),paint3.Tone(0xffac32,.6f+.2f*Sin(t*4)));
        supplyEdge.SetVector("_Tint",HdMap.Linear(Yes(d,"contested")?Magenta:Light));
        Lay(supplyRing,supplyEdge,new(x,.075f,z),2.1f);Lay(supplyBand,supplyFill,new(x,.09f,z),1.92f*(1-.73f*Num(d,"progress")/2000));
    }

    // ---- speed lanes (boost.js:53-95) ----
    // vaultMap.routes in web axes: each pad and 65 evenly spaced points along its lane, with the way forward.
    static Vector2[] lanePads; static Vector4[][] laneSteps;
    readonly long[] laneUntil=new long[8]; readonly Vector4[] laneState=new Vector4[8];
    static void MakeLanes()
    {
        if(lanePads!=null)return;
        lanePads=new Vector2[8];laneSteps=new Vector4[8][];int[,] axes={{1,0},{0,1},{-1,0},{0,-1}};
        for(int g=0;g<4;g++)for(int h=0;h<2;h++){
            int i=g*2+h,k=(g+h)%4;var end=new Vector2(axes[g,0]*31-axes[g,1]*31,axes[g,1]*31+axes[g,0]*31);var a=new Vector2(axes[k,0]*12,axes[k,1]*12);
            var d=end-a;var pad=a+d*(6.9f/d.magnitude);var control=pad*1.32f;lanePads[i]=pad;
            // The web's Catmull-Rom runs through 17 points of this curve; the curve itself is close enough.
            const int Fine=256;var at=new Vector2[Fine+1];var run=new float[Fine+1];
            for(int j=0;j<=Fine;j++){float u=j/(float)Fine,v=1-u;at[j]=v*v*pad+2*u*v*control+u*u*end*.51f;if(j>0)run[j]=run[j-1]+(at[j]-at[j-1]).magnitude;}
            var steps=laneSteps[i]=new Vector4[65];int c=0;
            for(int j=0;j<=64;j++){
                float want=run[Fine]*j/64;while(c<Fine-1&&run[c+1]<want)c++;
                float f=Clamp01((want-run[c])/Max(1e-5f,run[c+1]-run[c]));var p=Vector2.Lerp(at[c],at[c+1],f);var w=(at[c+1]-at[c]).normalized;
                steps[j]=new(p.x,p.y,w.x,w.y);
            }
        }
    }
    void SpeedLanes(long now,float t)
    {
        MakeLanes();bool still=VaultOptions.Gentle;var people=snapshot["players"] as JArray;var eye=Web(view.transform.position);
        for(int i=0;i<8;i++){
            var pad=lanePads[i];
            if(people!=null)foreach(var p in people){
                long boost=Ms(p,"boost"),remaining=boost-now;
                if(remaining>900&&remaining<=1350&&Ms(p,"cache")+3500!=boost&&new Vector2(pad.x-Num(p,"x"),pad.y-Num(p,"z")).sqrMagnitude<5.76f)laneUntil[i]=Math.Max(laneUntil[i],boost);
            }
            float left=Clamp01((laneUntil[i]-now)/1350f),age=1-left;bool active=left>0;laneState[i]=new(left,0,0,0);
            if(still||(pad-new Vector2(eye.x,eye.z)).sqrMagnitude>60*60)continue;
            var steps=laneSteps[i];
            for(int s=-1;s<=1;s+=2)for(int j=0;j<10;j++){
                if(!active&&j>=3)break;
                float f=active?age*1.52f-j*.055f:Repeat(t*.52f-j*.12f+2,1);if(f<=0||f>=1)continue;
                float u=f*63;int n=Min(63,(int)u);float k=u-n;var a=steps[n];var b=steps[n+1];float glow=Sin(f*PI);
                float w=s*(active?1.05f+.26f*Sin(j*7):1.53f),y=active?.29f+glow*(.3f+.62f*(j%4)/3f):.092f,size=active?.064f:.034f;
                var at=new Vector3(a.x+(b.x-a.x)*k-a.w*w,y,a.y+(b.y-a.y)*k+a.z*w);
                paint3.Solid("~octa",HdItems.Join(at,new(0,Atan2(-a.w,a.z),0),new Vector3((active?.98f:.46f)*glow,size*glow,size*glow)),paint3.Tone(active&&j%2==1?0xffee81:0x08e7ff));
            }
        }
        Shader.SetGlobalVectorArray("_HdLanes",laneState);
    }

    void BubbleLooks(){if(!bubbleLook){bubbleLook=Presentation.Make("HdBubble");bubbleWorn=Presentation.Make("HdBubble");bubbleWorn.SetFloat("_Cracked",1);bubbleMesh=Ball(28,18);}}

    // ---- warm-up (warm.js) ----
    // A match would build its items, effects, suits and their shaders the first time each is needed, which is a pause.
    // The lobby does it instead, one step a frame: load, make the pooled materials, then draw every figure once,
    // far too small to see, just ahead of the lens, a few parts a frame.
    int warmStage; int warmNext; readonly List<HdItems.Figure> warmFigures=new();
    void WarmRoom()
    {
        if(warmStage<0||Presentation==null||view==null)return;
        if(warmStage==0){if(items==null)LoadItems();warmStage=1;return;}
        if(warmStage==1){if(!suitsReady){suitsReady=true;items.Load("suits");}warmStage=2;return;}
        if(warmStage==2){
            foreach(var name in items.Names)warmFigures.Add(items.Take(name));
            for(int i=0;i<2;i++){var s=suits[i]??=Build(i==1);warmFigures.Add(s.body);warmFigures.Add(s.wave);warmFigures.Add(s.skill);warmFigures.Add(s.drop);}
            for(int i=0;i<4;i++){warmFigures.Add(altars[i]??=items.Take("altar"+i));warmFigures.Add(rituals[i]??=items.Take("ritual"+i));}
            for(int i=0;i<2;i++)if(arrivals[i]==null){var f=arrivals[i]=items.Take("arrive"+i);foreach(var m in items.Own(f,"beam"))arriveBeam[i]=m;warmFigures.Add(f);}
            if(supplyBeam==null){supplyBeam=items.Take("shaft");foreach(var m in items.Own(supplyBeam)){m.SetVector("_Tint",HdMap.Linear(0xffaa29));m.SetFloat("_Power",.28f);}}
            BubbleLooks();for(int i=0;i<shells.Length;i++){shells[i]??=Presentation.Make("HdSpring");shells[i].SetFloat("_Radius",1);}
            warmStage=3;return;
        }
        var lens=view.transform;var spot=Web(lens.position+lens.forward*(view.nearClipPlane+2.4f));var tiny=HdItems.Join(spot,Vector3.zero,Vector3.one*.0015f);
        items.Classic=!HdOn;items.Begin(view);VaultLights();paint3.Begin(view);int parts=0;
        if(warmStage==3){
            // The loose pieces first: nets, shells, the magnet, scorch marks, the Guardians' lanes and strikes, the painter's layers.
            WarmEffects(tiny);Place(bubbleMesh,bubbleLook,tiny,1);Place(bubbleMesh,bubbleWorn,tiny,1);foreach(var m in shells)Place(globe,m,tiny,1);
            foreach(var g in hdGuards)g.Warm(view,tiny);
            for(int i=0;i<4;i++)items.Gem(spot,i,0,0,.012f);
            warmStage=4;parts=12;
        }
        while(warmNext<warmFigures.Count&&parts<16){
            var f=warmFigures[warmNext++];var keep=(bool[])f.show.Clone();var root=f.root;
            for(int i=0;i<f.show.Length;i++)f.show[i]=true;f.root=tiny;items.Draw(f);
            f.root=root;Array.Copy(keep,f.show,keep.Length);parts+=Max(1,f.model.parts.Length);
        }
        items.End();paint3.End();
        if(warmNext>=warmFigures.Count){warmFigures.Clear();warmStage=-1;}
    }

    HdItems.Figure supplyBeam;
    // A flat disc that fades from the middle out, like the web's radial canvas glow. Kept once with the painter.
    string SupplyPool()
    {
        const string name="~pool";
        if(poolKept)return name;poolKept=true;
        const int n=32;var at=new Vector3[n+1];var up=new Vector3[n+1];var alpha=new float[n+1];var ids=new int[n*3];
        at[0]=Vector3.zero;up[0]=Vector3.up;alpha[0]=1;
        for(int i=0;i<n;i++){float a=i*2*PI/n;at[i+1]=new(Sin(a),0,Cos(a));up[i+1]=Vector3.up;alpha[i+1]=0;ids[i*3]=0;ids[i*3+1]=i+1;ids[i*3+2]=(i+1)%n+1;}
        paint3.Keep(name,new HdPaint.Stamp{at=at,normal=up,ids=ids,alpha=alpha});return name;
    }
    bool poolKept;
    void Stations(JToken world,long now)
    {
        if(!(world["stations"] is JArray list))return;
        string side=(string)localRunner?["side"];bool team=Yes(lobby,"team");
        foreach(var s in list){
            float x=Num(s,"x"),y=Num(s,"y"),z=Num(s,"z"),angle=Num(s,"angle");bool friendly=(string)s["by"]==link.id||team&&side!=null&&side==(string)s["side"];
            float ms=now-Ms(s,"active")+900;bool healing=false;
            if(ms>=900)foreach(var p in snapshot["players"])if(Yes(p,"healing")&&Num(p,"hp")>0){float dx=Num(p,"x")-x,dz=Num(p,"z")-z;if(dx*dx+dz*dz<3.4f*3.4f)healing=true;}
            var f=Next("station");var looks=Tinted(f,"mint","node","edge","tint","wave");
            long id=Ms(s,"active");if(!healing)healSince.Remove(id);else if(!healSince.ContainsKey(id))healSince[id]=now%1000000;
            float pulse=healing?Repeat(now%1000000-healSince[id],960)/960:0;
            float flight=Rise((ms-85)/365),open=Rise((ms-440)/310),rise=Rise((ms-570)/255);
            int body=f["body"],core=f["core"],plus=f["plus"],field=f["field"];
            f.root=Set(new(x,y,z),angle);f.show[body]=ms>=85;
            float fx0=(Num(s,"fromX")-x)*(1-flight),fz=(Num(s,"fromZ")-z)*(1-flight);
            f.at[body]=new(fx0*Cos(angle)-fz*Sin(angle),.265f+(Num(s,"fromY")-y-.265f)*(1-flight)+.56f*Sin(PI*flight),fz*Cos(angle)+fx0*Sin(angle));
            f.turn[body].x=.52f*Sin(PI*flight);f.size[body]=Vector3.one*(1.1f+1.12f*flight);
            for(int i=0;i<2;i++){int w=f["wing"+i],k=i*2-1;f.at[w]=new(k*(.085f+.177f*open),-.03f*open,0);f.turn[w].z=-k*open*PI/2;}
            f.show[core]=open>.18f;f.size[core].y=Max(.02f,rise);f.at[core].y=.05f*rise;f.turn[plus].y=.44f*Sin(ms*.003f);f.at[plus].y=.24f+.023f*Sin(ms*.006f);
            f.show[field]=ms>670;f.size[field]=Vector3.one*Rise((ms-670)/230);f.glow[0]=healing?.94f:.58f;
            int wave=f["wave"];f.show[wave]=healing;f.size[wave]=Vector3.one*(.27f+.73f*pulse);
            Vector4 main=HdMap.Linear(friendly?0x76ffdb:0xff9857),soft=HdMap.Linear(friendly?0x16ebac:0xff7621);
            for(int i=0;i<looks.Length;i++){var m=looks[i];if(!m.shader.name.EndsWith("Sheet"))m.SetVector("_Tint",main);else if(i==looks.Length-1){m.SetVector("_Tint",friendly?HdMap.Linear(0xffe599):main);m.SetFloat("_Power",1-pulse);}else{m.SetVector("_Tint",soft);m.SetFloat("_Power",healing?.24f:.11f);}}
            for(int i=0;i<12;i++){int n=f["node"+i];float a=i*PI/6,lift=healing?.65f+.35f*Cos(a*3-pulse*2*PI):0;f.at[n]=new(Sin(a)*3.16f,.095f+.26f*lift,Cos(a)*3.16f);f.model.yxz[n]=true;f.turn[n]=new(lift*1.48f,a,0);f.size[n]=new(.104f,.061f,.21f+.06f*lift);}
            items.Draw(f,false);
        }
    }
    void Traps(JToken world,long now)
    {
        if(!(world["peels"] is JArray list))return;
        foreach(var d in list){
            float age=now-Ms(d,"land"),k=Clamp01(1+age/565);if(age<-565||Ms(d,"until")<=now)continue;
            float x=Num(d,"x"),z=Num(d,"z"),fx0=Num(d,"fromX",x),fz=Num(d,"fromZ",z),fy=Num(d,"fromY"),ground=Ground(World(d))+.035f;
            var at=new Vector3(fx0+(x-fx0)*k,fy+(ground-fy)*k+3.8f*k*(1-k),fz+(z-fz)*k);
            if(!Yes(world,"solidGear")){
                // The old banana trap: the fruit flies, then lies where it lands.
                var b=Next("banana");b.root=HdItems.Join(at,new(0,0,k*PI*2),Vector3.one*1.3f);items.Draw(b);continue;
            }
            var f=Next("trap");var looks=Tinted(f,"ring","beacon");int ring=f["ring"],beacon=f["beacon"],body=f["body"];float delay=Max(1,Ms(d,"arm")-Ms(d,"land"));
            bool flying=age<0,armed=age>=delay,friendly=(string)d["by"]==link.id||Yes(lobby,"team")&&SideOf((string)d["by"])==(string)localRunner?["side"];
            float pulse=armed?.5f+.5f*Cos(age*.013f):1;
            f.root=Set(at);f.size[body]=Vector3.one*(flying?1:1.5f);f.turn[body].x=flying?age/565*PI*2:0;f.show[ring]=f.show[beacon]=!flying;
            f.size[ring]=Vector3.one*(.5f+.65f*Clamp01(age/delay));f.size[beacon].y=.045f+.04f*pulse;
            foreach(var m in looks){m.SetVector("_Tint",HdMap.Linear(!armed?0xffbc30:friendly?0x45ffdd:0xff293e));if(m.shader.name.EndsWith("Sheet"))m.SetFloat("_Power",.42f+.52f*pulse);}
            items.Draw(f);
        }
    }
    string SideOf(string id)=>(string)Seat(snapshot,id)?["side"];
    void Flights(JToken world,long now,float t)
    {
        if(world["toss"] is JArray toss)foreach(var d in toss){var f=Next("crown");f.root=HdItems.Join(new(Num(d,"x"),Num(d,"y"),Num(d,"z")),new(t*9,t*5,0),Vector3.one);items.Draw(f);}
        float ahead=Clamp((now-Ms(snapshot,"tick"))/1000f,0,.05f);
        var flying=world["shots"] is JArray shots?new List<JToken>(shots):new List<JToken>();
        if(world["plunges"] is JArray dives)foreach(var d in dives){
            long land=Ms(d,"land"),release=Ms(d,"release");float age=now-land,span=Math.Max(1,land-release),f=Clamp01(1+age/span),x=Num(d,"x"),y=Num(d,"y"),z=Num(d,"z"),sx=Num(d,"sx"),sy=Num(d,"sy"),sz=Num(d,"sz"),fall=(y-sy-1.4f)*1000/span;
            flying.Add(new JObject{["kind"]="spear",["plunge"]=true,["by"]=d["by"],["at"]=release,["vx"]=(x-sx)*1000/span,["vy"]=fall,["vz"]=(z-sz)*1000/span,["x"]=sx+(x-sx)*f,["z"]=sz+(z-sz)*f,["y"]=sy+1.4f+fall*f*span/1000,["pinAt"]=age>=0?land:0,["until"]=land+650});
        }
        foreach(var d in flying){
            string kind=(string)d["kind"];if(kind==null||!items.Has(kind))continue;
            float vx=Num(d,"vx"),vy=Num(d,"vy"),vz=Num(d,"vz"),age=now-Ms(d,"at");bool lodged=Yes(d,"pinAt");var at=new Vector3(Num(d,"x"),Num(d,"y"),Num(d,"z"));if(!lodged)at+=new Vector3(vx,vy,vz)*ahead;
            var f=Next(kind);Unfold(f,kind,age,kind=="bomb"?.45f+.45f*Sin(age*.026f):1);
            if(kind=="spear"){
                float bloom=Rise(0,155,age),length=1.25f+1.75f*Rise(50,300,age),width=lodged?2.2f:Yes(d,"plunge")?1.3f+2.5f*Rise(95,245,age):1.25f+6.15f*bloom,leave=lodged?0:1-Rise(0,110,age);if(lodged&&now>=Ms(d,"until"))continue;
                var aim=HdItems.Join(at,new(Atan2(vy,Sqrt(vx*vx+vz*vz)),Atan2(-vx,-vz),0),Vector3.one,true);float spin=((lodged?Ms(d,"pinAt"):now)-Ms(d,"at"))*.012f;
                f.root=aim*HdItems.Join(new(.38f*leave,-.16f*leave,(lodged?-.35f:0)+1.42f*length*(1-leave)),new(0,0,spin),new(width,width,length));items.Draw(f);
                if(!lodged){var w=Next("wake");w.root=aim*HdItems.Join(Vector3.zero,new(0,0,spin),Vector3.one*1.3f*(.18f+.82f*bloom));items.Draw(w,false);}
            }else{
                var turn=HdItems.Join(at,new(age*.008f,age*.005f,0),Vector3.one*(1.55f+.39f*Rise(800,1150,age)));f.root=turn;items.Draw(f);
                if(kind=="bomb"){var fuse=turn.MultiplyPoint3x4(new(.074f,.338f,-.078f));items.Glow(fuse,.9f,(Color)HdMap.Linear(0xff8e20),.55f+.25f*Sin(t*35)+.2f*Rise(650,1100,age));}
            }
        }
    }

    // What the web shows in each player's fist.
    static string InHand(JToken p,long now)
    {
        if(Yes(p,"crown"))return "";
        long used=Ms(p,"used"),swing=Ms(p,"swing");string kind=(string)p["usedKind"];
        if(now-used<340&&!string.IsNullOrEmpty(kind)){
            if(kind=="bubble"&&now-used>150)return "";
            if(kind is "bubble" or "magnet" or "rocket" or "hook" or "net")return kind;
            return now-used<85&&kind is "medkit" or "banana" or "mine"?kind:"";
        }
        string item=(string)p["item"];if(!string.IsNullOrEmpty(item))return item;
        string arm=(string)p["weapon"];return !string.IsNullOrEmpty(arm)&&swing>=used&&now-swing<(Ms(p,"heavy")==swing?440:310)?arm:"";
    }
    readonly Dictionary<string,(string kind,float since)> holding=new(); readonly Dictionary<VaultModel,Transform[]> palms=new();
    void Carried(long now,float t)
    {
        foreach(var p in snapshot["players"]){
            string id=(string)p["id"];if(!actors.TryGetValue(id,out var body)||body==null||!body.root.gameObject.activeInHierarchy)continue;
            var root=body.root;var feet=Web(root.position);var rig=Frame3(root);
            // A soft shadow and a coloured ring mark where everyone stands.
            float floor=WebFloor(feet.x,feet.z);bool team=Yes(lobby,"team")&&localRunner!=null,ally=team&&Num(p,"side")==Num(localRunner,"side"),self=id==link.id;
            Lay(footShade,shadeLook,new(feet.x,floor+.05f,feet.z),.5f);
            Lay(footRing,footLooks[team?ally?0:1:Ms(p,"boost")>now?2:self?3:4],new(feet.x,floor+.07f,feet.z),team&&ally&&!self?.71f*1.22f:.71f);
            // The sack grows quickly at first, then keeps bulging.
            float bag=Num(p,"bag"),load=bag>0?.13f+.05f*Sqrt(bag/25):0;
            if(load>0){var s=Next("sack");s.show[s["coins"]]=bag>=60;s.root=rig*Set(new(0,.62f+load*.5f,-.3f-load),0,load);items.Draw(s);}
            if(Yes(p,"crown")){
                var c=Next("crown");c.root=rig*Set(new(0,2.02f,0),t,.72f);items.Draw(c);
                if(id!=link.id){var beam=Next("pillar");beam.root=Set(feet);items.Draw(beam,false);}
            }
            if(Ms(p,"shield")>now||Ms(p,"safe")>now||Yes(p,"popped")&&now-Ms(p,"popped")<145)Shell(feet+Vector3.up*.95f,p,now,t);
            long banked=Ms(p,"banked");if(banked>0&&now-banked<1600){if(!bankSeen.TryGetValue(id,out long old)||old!=banked){bankSeen[id]=banked;hd?.Banked(Shader.GetGlobalFloat("_RushTime"));}}
            if(Ms(p,"rocketUntil")>now&&items.Has("rocket")){
                // The rocket lies under both boots, nose forward, with its flame behind.
                float age=now-Ms(p,"launch"),big=Rise(0,180,age)*Rise(0,160,Ms(p,"rocketUntil")-now);
                var ride=Set(feet+Vector3.up*(-.43f*big-.42f*Sin(PI*Rise(0,340,age))),Num(p,"angle")+PI,Max(.001f,big));
                var board=Next("rocket");Unfold(board,"rocket",age,.35f);board.root=ride*HdItems.Join(new(0,-.12f,.72f),Vector3.zero,Vector3.one*6);items.Draw(board);
                float lick=1+.13f*Sin(t*38);
                for(int i=0;i<5;i++)items.Glow(ride.MultiplyPoint3x4(new(0,0,1.45f+i*.26f*lick)),(1.5f-.22f*i)*big,(Color)HdMap.Linear(i<2?0xd8ffff:0x6fffff),.55f-.08f*i);
                continue;
            }
            string kind=InHand(p,now);
            if(!holding.TryGetValue(id,out var had)||had.kind!=kind)holding[id]=had=(kind,t);
            if(kind==""||!items.Has(kind))continue;
            if(!palms.TryGetValue(body,out var hands))palms[body]=hands=new[]{body.Joint("HandSocket_R")??body.Joint("Arm_R"),body.Joint("HandSocket_L")??body.Joint("Arm_L")};
            var hand=hands[kind is "bubble" or "magnet"?1:0];if(!hand)continue;
            var palm=rig.inverse.MultiplyPoint3x4(Web(hand.position));float ms=now-Ms(p,"swing"),use=Rise(0,90,now-Ms(p,"used"))*(1-Rise(180,360,now-Ms(p,"used")));
            var shift=Vector3.zero;var pose0=poses[id];float grip=pose0.grip,wind=pose0.wind;float? cast=Lies(p,now)?null:Cast(p,now);
            // Gear points along the web model's -Z, so it is turned to face the way the player does.
            float tip=kind=="hammer"?-1.24f+1.52f*grip+.38f*(pose0.sweep-grip)-.83f*wind:kind=="medkit"?0:kind=="net"?-.06f+.26f*use:-.38f+.38f*grip+(kind=="spear"?.33f*grip+.29f*wind:0),spun=PI-pose0.twist*1.5f+(kind=="spear"?.18f*wind:0);
            Matrix4x4 pose;
            if(kind=="hammer")pose=HdMap.Turn(2,(palm.x<0?1:-1)*(.36f-.21f*wind)*(1-grip))*HdMap.Turn(0,tip)*HdMap.Turn(1,spun);
            else if(kind=="spear"&&cast is float thrown){
                // While it is being thrown, the spear points where the player aims, whatever the body does.
                float back=1-Rise(75,480,thrown),snap=Rise(-184,0,thrown);var level=rig;level.m03=level.m13=level.m23=0;for(int i=0;i<3;i++){Vector3 col=level.GetColumn(i);col=col.normalized;level.SetColumn(i,new(col.x,col.y,col.z,0));}
                pose=level.inverse*HdMap.Turn(1,pose0.face+PI)*HdMap.Turn(0,.38f-.35f*Rise(-790,-490,thrown)*back-.21f*snap*back+.37f*Rise(-550,-245,thrown)*(1-snap));
            }else pose=HdMap.Turn(0,tip)*HdMap.Turn(1,spun)*HdMap.Turn(2,Lifts(p)?.42f*use:0);
            const float size=1.25f;float roll=kind=="hammer"?PI/2:0;
            if(kind=="medkit")shift.y=-.155f*size;else if(kind=="hook")shift.y=.105f;else if(kind is not("hammer" or "spear" or "bomb" or "net"))shift.z=-.105f;
            var g=Next(kind);Unfold(g,kind,(t-had.since)*1000,Max(grip,use));
            g.root=rig*Matrix4x4.Translate(palm)*pose*HdItems.Join(shift,new(0,0,roll),Vector3.one*size);items.Draw(g);
            if(kind is "hammer" or "spear"){Energize(g.root,kind=="hammer",WindUp(p,now,ChargeTime(p),Lies(p,now)),t,false);Trace(id,rig,g.root,kind,Ms(p,"swing"),ms,high&&grip>0&&kind==Name(p,"weapon"));}
        }
    }
    void Shell(Vector3 web,JToken p,long now,float t)
    {
        bool shield=Ms(p,"shield")>now;float hit=Yes(p,"shieldHit")?1-Rise(0,420,now-Ms(p,"shieldHit")):0,grow=shield?Rise(0,220,now-Ms(p,"used")):1;
        BubbleLooks();
        bool worn=Yes(p,"popped")&&now-Ms(p,"popped")<145||shield&&Num(p,"shieldHits")==1;
        float pop=now-Ms(p,"popped");if(Yes(p,"popped")&&pop>=0&&pop<145){Lay(bubbleMesh,bubbleWorn,web,(1+.48f*Rise(0,145,pop))*1.15f);return;}
        Lay(bubbleMesh,worn?bubbleWorn:bubbleLook,web,(shield?.35f+.65f*Max(grow,.01f)+.015f*Sin(t*3)-.17f*hit:.95f)*1.15f);
    }
    static Mesh Ball(int around,int up)
    {
        var P=new List<Vector3>();var I=new List<int>();
        for(int j=0;j<=up;j++)for(int i=0;i<=around;i++){float a=i*2*PI/around,b=j*PI/up;P.Add(new(Sin(b)*Cos(a),Cos(b),Sin(b)*Sin(a)));if(i<around&&j<up){int k=j*(around+1)+i;I.AddRange(new[]{k,k+1,k+around+1,k+1,k+around+2,k+around+1});}}
        var m=new Mesh{name="hd-ball"};m.SetVertices(P);m.SetNormals(P);m.SetTriangles(I,0);m.RecalculateBounds();return m;
    }
}
