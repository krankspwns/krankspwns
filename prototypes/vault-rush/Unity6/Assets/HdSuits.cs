using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using UnityEngine;
using static UnityEngine.Mathf;

// Summoning crystals, the two robot suits that players ride, and the Guardians' arrivals.
// Every pose follows public/vault/summons.js. The server owns the hits. Web axes throughout.
public partial class Encounter
{
    sealed class Suit {
        public HdItems.Figure body,wave,skill,drop; public Material[] hot; public Material ray; public bool astral;
        public int torso,rotor,gate,ring,sparks,tube; public readonly int[] collar=new int[2],plate=new int[2],leg=new int[2],arm=new int[2],burst=new int[2];
    }
    readonly Suit[] suits=new Suit[2]; readonly HdItems.Figure[] altars=new HdItems.Figure[4],rituals=new HdItems.Figure[4],arrivals=new HdItems.Figure[2]; readonly Material[] arriveBeam=new Material[2];
    // Name plates that the HUD draws over crystals and summoned Guardians.
    readonly List<(Vector3 at,string text,Color tone)> plaques=new();
    static readonly int[] SummonTone={0x67ff91,0xd286ff,0x63defe,0xff872a};
    const float Tau=PI*2;
    bool suitsReady;

    static Color Plaque(int hex)=>new((hex>>16&255)/255f,(hex>>8&255)/255f,(hex&255)/255f,1);
    Suit Build(bool astral)
    {
        string id=astral?"suit1":"suit0";var s=new Suit{astral=astral,body=items.Take(id),wave=items.Take(id+"wave"),skill=items.Take(id+"skill"),drop=items.Take(id+"drop")};var b=s.body;
        s.torso=b["body"];s.rotor=b["rotor"];for(int i=0;i<2;i++){s.collar[i]=b["collar"+i];s.plate[i]=b["plate"+i];s.leg[i]=b["leg"+i];s.arm[i]=b["arm"+i];s.burst[i]=b["burst"+i];}
        s.gate=s.drop["gate"];s.ring=s.drop["ring"];s.sparks=s.drop["sparks"];s.tube=s.drop["tube"];
        // The hot trim flashes white as the suit locks shut.
        var glow=HdMap.Linear(astral?0x8cffff:0xffec73);var list=new List<Material>();
        foreach(var f in new[]{s.body,s.wave,s.skill,s.drop})foreach(var m in items.Own(f)){
            if(m.shader.name.EndsWith("Ray")){s.ray=m;continue;}
            if(!m.shader.name.EndsWith("Item")||m.GetFloat("_Kind")<6.5f)continue;var c=m.GetVector("_Tint");if(Abs(c.x-glow.x)+Abs(c.y-glow.y)+Abs(c.z-glow.z)<.004f)list.Add(m);
        }
        s.hot=list.ToArray();return s;
    }

    void Summons(JToken world,long now,float t)
    {
        plaques.Clear();
        if(world==null||world.Type!=JTokenType.Object||world["sites"] is not JArray sites)return;
        if(!suitsReady){suitsReady=true;items.Load("suits");}
        Vector3 eye=Web(view.transform.position);var guards=world["guards"] as JArray;
        foreach(var s in sites){
            int type=(int)Num(s,"type");if(type<0||type>3)continue;
            Altar(s,type,now,t,eye);
            if(type>=2){int slot=3-type;if(guards!=null&&guards.Count>slot)Arrive(guards[slot],slot,now);continue;}
            foreach(var p in snapshot["players"])if(Name(p,"robot")==(type==1?"astral":"verdant")&&!Yes(p,"departed")){DrawSuit(suits[type]??=Build(type==1),p,now,t);break;}
        }
    }

    void Altar(JToken s,int type,long now,float t,Vector3 eye)
    {
        float x=Num(s,"x"),z=Num(s,"z"),hp=Num(s,"hp"),since=now-Ms(s,"broken");string owner=Name(s,"owner");
        var by=owner==""?null:Seat(snapshot,owner);
        if(by!=null&&Num(by,"hp")>0&&since<3000&&new Vector2(Num(by,"x")-eye.x,Num(by,"z")-eye.z).sqrMagnitude<41*41){
            var r=rituals[type]??=items.Take("ritual"+type);float u=Clamp01(since/3000);
            bool quiet=VaultOptions.Gentle; // summons.js `quiet`: reduced motion
            r.root=HdItems.Join(new(Num(by,"x"),Num(by,"y")+.09f,Num(by,"z")),new(0,quiet?0:Tau*u,0),Vector3.one*(quiet?1:Min(1,Min(u*7,(1-u)*5))));items.Draw(r);
        }
        if(!(hp>0||(type<2?owner!="":since<1400))||new Vector2(x-eye.x,z-eye.z).sqrMagnitude>=41*41)return;
        var a=altars[type]??=items.Take("altar"+type);float f=hp>0?0:Clamp01(since/1400),floor=WebFloor(x,z);int core=a["core"],ghost=a["ghost"];
        a.root=Set(new(x,floor,z));a.show[core]=a.show[ghost]=hp>0;
        a.at[core]=new(0,1.78f+(VaultOptions.Gentle?0:.095f*Sin(t*3)),0);a.turn[core]=new(0,t*.63f,0);a.size[core]=Vector3.one*(.8f+.2f*hp/300+.12f*Clamp01(1-(now-Ms(s,"hit"))/250f));
        a.at[ghost]=new(0,3.47f,0);a.turn[ghost]=new(0,Atan2(eye.x-x,eye.z-z),0);
        for(int i=0;i<8;i++){
            int k=a["shard"+i];float n=i*Tau/8+t*.61f,d=1+f*2;
            a.at[k]=new(Sin(n)*d,1+.18f*Sin(t*3+i)+f*4,Cos(n)*d);a.size[k]=new(.14f*(1-f),.34f*(1-f),.14f*(1-f));
        }
        items.Draw(a);
        plaques.Add((new(x,floor+4.7f,-z),hp>0?(int)hp+" / 300 HP":type<2?"SUIT READY":"SUMMONING",Plaque(SummonTone[type])));
    }

    // A summoned Guardian lands in a column of light, with one ring for each player who called it.
    void Arrive(JToken g,int slot,long now)
    {
        if(g==null||g.Type!=JTokenType.Object||Name(g,"owner")==""||Num(g,"hp")<=0)return;
        float x=Num(g,"x"),z=Num(g,"z");int tier=(int)Num(g,"tier");var owner=Seat(snapshot,Name(g,"owner"));
        bool mine=localRunner!=null&&Num(localRunner,"side",-1)==Num(g,"side",-2);
        plaques.Add((new(x,4.7f+.5f*tier,-z),(owner==null?"Pilot":(string)owner["name"])+" · "+(int)Num(g,"hp")+" HP",Plaque(mine?0x63ffd9:0xff8791)));
        if(Name(g,"mode")!="rise")return;
        var f=arrivals[slot];if(f==null){f=arrivals[slot]=items.Take("arrive"+slot);foreach(var m in items.Own(f,"beam"))arriveBeam[slot]=m;}
        float k=Clamp01((now-Ms(g,"at"))/3000f);int beam=f["beam"],cracks=f["cracks"];bool quiet=VaultOptions.Gentle;float wide=(quiet?.34f:1+tier*.28f)*Sin(PI*k);
        f.root=Set(new(x,0,z));f.size[beam].x=f.size[beam].z=wide;arriveBeam[slot].SetFloat("_Power",.68f*(1-k));
        f.size[cracks]=Vector3.one*((.7f+.23f*tier)*Clamp01(k*3));
        for(int i=0;i<3;i++){int c=f["circle"+i];f.show[c]=i<tier;f.size[c]=Vector3.one*(1.1f+3.6f*k+.48f*i);f.at[c].y=quiet?.15f:.12f+Sin(k*PI)*(i+.35f);}
        items.Draw(f);
    }

    // The skill travels exactly as the server's does. Returns how hard the body leans into it.
    float Skill(Suit s,JToken p,long now)
    {
        if(p["tech"] is not JObject a)return 0;
        float age=(now-Ms(a,"at"))/1000f,front=age*(s.astral?40:18),range=Num(a,"range"),angle=Num(a,"angle"),dx=Sin(angle),dz=Cos(angle),x=Num(a,"x"),y=Num(a,"y"),z=Num(a,"z");
        if(s.astral){
            float d=Min(range,front),size=Clamp01(1-(front-d)/7);
            if(size>0){s.skill.root=HdItems.Join(new(x+dx*d,y+1.3f,z+dz*d),new(0,angle,age*8),Vector3.one*size);items.Draw(s.skill);}
        }else for(int i=0;i<10;i++){
            float d=.48f+1.23f*i,k=(front-d)/7.2f;if(d>range||k<0||k>=1)continue;
            float px=x+dx*d,pz=z+dz*d;s.skill.root=HdItems.Join(new(px,WebFloor(px,pz),pz),new(0,angle,0),new(1,Sin(Sqrt(k)*PI),1));items.Draw(s.skill);
        }
        return Sin(PI*Clamp01(age/.52f));
    }

    void DrawSuit(Suit s,JToken p,long now,float t)
    {
        float fire=Skill(s,p,now);var f=s.body;bool astral=s.astral,quiet=VaultOptions.Gentle; // summons.js `quiet`
        string id=(string)p["id"];Vector3 pos=actors.TryGetValue(id,out var actor)&&actor!=null&&poses.TryGetValue(id,out var rig)?Web(rig.place):new(Num(p,"x"),Num(p,"y"),Num(p,"z"));
        float yaw=Num(p,"angle"),age=Ms(p,"assembleUntil")>now?now-Ms(p,"boarded"):4000;
        float Lock(float at,float time)=>Rise((age-at)/time);
        float k=Lock(470,890),chest=Lock(1580,620),flare=Lock(2080,340)*(1-Lock(2420,590));
        if(age<3200){
            var d=s.drop;d.root=Set(pos);
            d.size[s.gate]=Vector3.one*(.001f+Lock(0,360)*(1-Lock(1800,620)));d.turn[s.gate].y=quiet?0:age*.002f;d.show[s.tube]=!quiet;d.show[s.sparks]=!quiet;d.at[s.gate].y=4.1f+Lock(400,700)*1.4f;
            s.ray.SetFloat("_Power",.17f*Lock(0,300)*(1-Lock(1780,600))+.29f*flare);
            d.size[s.ring]=Vector3.one*(.001f+Lock(0,430)*(1-Lock(2600,550))*(.86f+Lock(2110,670)*1.45f));
            d.size[s.sparks]=Vector3.one*(.001f+flare*(.7f+Lock(2040,850)));d.turn[s.sparks].y=t*1.6f;items.Draw(d,false);
        }
        // Come down from outside the frame, brake, then close round the pilot.
        for(int i=0;i<2;i++){
            int side=i*2-1,plate=s.plate[i],guard=s.collar[i];
            f.at[plate]=new(0,6*(1-Lock(1240,660)),side*(1-chest)*1.93f);f.turn[plate].x=side*(1-chest)*.58f;
            float close=Lock(1560+side*75,650);f.at[guard]=new(side*1.48f*(1-close),4*(1-Lock(1030,680)),-.68f*(1-close));f.turn[guard].y=side*.83f*(1-close);
        }
        f.at[s.rotor].y=1.98f+6*(1-Lock(1150,920));
        float pulse=Yes(p,"pulse")?Clamp01((now-Ms(p,"pulse"))/820f):1,wind=Rise(pulse/.13f)*(1-Rise((pulse-.15f)/.85f));
        // The fist is fully out on the server's 80 ms contact frame.
        float hitAge=now-Ms(p,"swing"),castAge=now-(p["tech"] is JObject tech?Ms(tech,"at"):0);bool punch=hitAge>=0&&hitAge<450;
        float reach=punch?Rise(hitAge/80)*(1-Rise((hitAge-110)/300)):0,cock=punch?Sin(PI*Clamp01(hitAge/68)):0;
        float drive=castAge>=0&&castAge<500?Rise(castAge/65)*(1-Rise((castAge-95)/405)):0,recoil=quiet?0:1-Rise((now-Ms(p,"hit"))/260f),power=quiet?.45f:1;
        f.root=HdItems.Join(pos,new(power*(.095f*reach+.11f*drive*(astral?-1:1)-.14f*recoil),yaw-power*.29f*reach,0),Vector3.one);
        ref var body=ref f.at[s.torso];body.z=-1.58f*(1-Lock(1100,1470));body.y=7*(1-k)+(quiet?0:(astral?.12f:.046f)*Sin(t*5)+(astral?.39f:-.38f)*wind);
        for(int i=0;i<2;i++){f.at[s.plate[i]].y+=body.y;f.at[s.collar[i]].y+=Min(.1f,body.y)*.26f;}
        var hot=HdMap.Linear(flare>.54f?0xffffff:astral?0x8cffff:0xffec73);foreach(var m in s.hot)m.SetVector("_Tint",hot);
        f.turn[s.torso].x=quiet?0:.21f*wind+(astral?-.13f:.37f)*fire;f.turn[s.rotor].z=quiet?0:t*.86f+pulse*Tau;
        float walk=Min(.49f,new Vector2(Num(p,"dx"),Num(p,"dz")).magnitude*.08f);
        for(int i=0;i<2;i++){
            int sign=i*2-1;float boot=Lock(140+sign*80,710),down=Lock(760+sign*115,805),grip=Lock(1490+sign*90,510);
            float stride=quiet?0:Sin(t*9)*walk*sign,strike=sign==1?reach:0,brace=sign==-1?reach:0,force=Max(strike,Max(drive,wind));
            f.at[s.leg[i]]=new(sign*(.47f+1.26f*(1-boot)),1.13f+6.8f*(1-boot),0);
            f.turn[s.leg[i]]=new(astral?-.32f*force:stride+.27f*sign*reach,0,sign*(1-boot)*.51f);
            f.at[s.arm[i]]=new(sign*(1.13f+(1-grip)*1.29f)-sign*.37f*strike,1.92f+6*(1-down)+body.y*.35f-.22f*strike-power*(astral?0:.48f*wind+.28f*drive),.25f*(1-grip)+power*(.72f*strike-.22f*brace+.24f*drive));
            f.turn[s.arm[i]]=new(-stride*.6f-1.21f*strike-.49f*brace+(sign==1?.55f*cock:0)-(astral?1.46f:.38f)*drive-(astral?1.32f:.12f)*wind-.38f*fire,
                sign*(-.42f*strike+(astral?-.38f:.22f)*drive),sign*(.14f+(1-grip)*.67f+wind*(astral?1.05f:.45f)+.35f*brace));
            f.show[s.burst[i]]=force>.05f;f.size[s.burst[i]]=Vector3.one*(.72f+.52f*force);f.turn[s.burst[i]].y=quiet?0:t*sign*12;
        }
        items.Draw(f);
        if(pulse<1){
            float px=Num(p,"pulseX"),pz=Num(p,"pulseZ"),radius=astral?10*(1-pulse):7*Sqrt(pulse);
            s.wave.root=HdItems.Join(new(px,WebFloor(px,pz)+.15f,pz),new(0,t*2,0),new(radius,Sin(pulse*PI)*1.5f,radius));items.Draw(s.wave,false);
        }
    }
}
