using UnityEngine;
using Newtonsoft.Json.Linq;
using Newtonsoft.Json;
using System.Collections.Generic;
using static UnityEngine.Mathf;

public partial class Encounter {
    VaultLink link;
    JObject lobby,snapshot;
    JToken localRunner;
    readonly List<JObject> history=new();
    readonly List<(long time,Vector2 stick)> steering=new();
    readonly JArray pendingActions=new();
    long sequence,roundStart,previousTick,receivedAt,playhead,sentAt;
    float variance,correction;
    readonly List<float> corrections=new();
    int snaps,lockedResets;
    Vector3 residual,lastPrediction;
    bool initialized;
    static Vector3 World(JToken p)=>new(p.Value<float>("x"),p.Value<float>("y")+.018f,-p.Value<float>("z"));
    static JToken Seat(JToken frame,string id){
        if(frame?["players"] is JArray players)foreach(var p in players)if((string)p["id"]==id)return p;
        return null;
    }
    void Accept(JObject data){
        if(data["phase"]!=null)lobby=data;
        if(data["tick"]==null||data["players"]==null)return;
        long start=data.Value<long>("start"),tick=data.Value<long>("tick");
        if(start!=roundStart){
            orbit=0;lookPitch=StartPitch;lookBack=false;
            initialized=false;history.Clear();steering.Clear();pendingActions.Clear();
            sequence=previousTick=playhead=receivedAt=0;roundStart=start;residual=Vector3.zero;
        }
        if(tick<previousTick||(tick==previousTick&&data["phase"]==null))return;
        var own=Seat(data,link.id);
        if(own==null)return;
        long now=link.Clock;
        if(receivedAt!=0&&tick>previousTick)
            variance=Lerp(variance,Abs((now-receivedAt)-(tick-previousTick)),.15f);
        if(tick-previousTick>250)history.Clear();
        receivedAt=now;previousTick=tick;snapshot=data;localRunner=own;
        history.Add(data);if(history.Count>16)history.RemoveAt(0);
        long ack=own.Value<long>("seq");
        sequence=System.Math.Max(ack,sequence);
        while(pendingActions.Count>0&&pendingActions[0].Value<long>("seq")<=ack)pendingActions.RemoveAt(0);
    }
    void Edge(string op){
        if(localRunner==null||pendingActions.Count>=16||link.Clock<roundStart)return;
        pendingActions.Add(new JObject{["op"]=op,["seq"]=++sequence,["at"]=link.Clock,["face"]=Heading,["pitch"]=lookPitch});
    }
    float Heading=>Atan2(Sin(orbit*Deg2Rad),-Cos(orbit*Deg2Rad));
    void Submit(long now,Vector2 stick){
        if(steering.Count==0||steering[steering.Count-1].stick!=stick)steering.Add((now,stick));
        while(steering.Count>1&&(steering[1].time<now-350||steering.Count>48))steering.RemoveAt(0);
        if(now-sentAt<20)return;
        sentAt=now;
        link.input=new JObject{["seq"]=sequence,["op"]="",["actions"]=pendingActions,
            ["x"]=stick.x,["z"]=stick.y,["face"]=Heading,["pitch"]=lookPitch}.ToString(Formatting.None);
    }
    Vector3 SamplePeer(JToken p){
        string id=(string)p["id"];
        if(history.Count<2)return World(p);
        var a=Seat(history[0],id);var b=Seat(history[1],id);
        if(a==null||b==null||a.Value<long>("up")!=b.Value<long>("up")||(World(a)-World(b)).sqrMagnitude>16)return World(p);
        long t=history[0].Value<long>("tick"),u=history[1].Value<long>("tick");
        return Vector3.Lerp(World(a),World(b),(playhead-t)/(float)System.Math.Max(1,u-t));
    }
    Vector3 Predict(long now,bool fresh,float dt){
        var me=localRunner;
        var p=new RunnerPhysics(me);
        long t=previousTick,end=System.Math.Min(now,t+180);
        int hz=snapshot["world"]?.Value<int>("hz")==60?60:50;
        long index=(long)System.Math.Round((t-roundStart)*hz/1000d);
        int edge=0,turn=0;
        bool locked=me.Value<long>("pinUntil")>now||me.Value<long>("assembleUntil")>now||
            me.Value<int>("hp")<=0||me["returnTrip"]!=null||me["dive"]!=null||me.Value<long>("rocketUntil")>now||
            me["hook"] is JObject||me.Value<long>("rushDue")>now||me.Value<long>("rushAt")>0;
        while(!locked&&t<end){
            long next=roundStart+(long)System.Math.Round(++index*1000d/hz);
            if(next>end)break;
            while(edge<pendingActions.Count&&pendingActions[edge].Value<long>("at")<=next){
                var action=pendingActions[edge++];
                p.face=action.Value<float>("face");p.Press((string)action["op"],next);
            }
            while(turn+1<steering.Count&&steering[turn+1].time<=(t+next)/2)turn++;
            var axis=steering.Count>0?steering[turn].stick:Vector2.zero;
            var before=new Vector3((float)p.x,0,-(float)p.z);
            p.Tick(next,(next-t)/1000d,axis.x,axis.y);
            foreach(var q in snapshot["players"])if((string)q["id"]!=link.id)p.Separate(q,false);
            if(snapshot["world"]?["guards"] is JArray guards)foreach(var q in guards)p.Separate(q,true);
            height=(float)(p.y-RunnerPhysics.FloorAt(p.x,p.z));
            var after=Constrain(before,new Vector3((float)p.x,0,-(float)p.z));
            p.x=after.x;p.z=-after.z;t=next;
        }
        var pos=new Vector3((float)p.x,(float)p.y+.018f,-(float)p.z);
        if(initialized&&fresh){
            var old=lastPrediction+residual;
            residual=old+new Vector3((float)p.dx,(float)p.vy,-(float)p.dz)*dt-pos;
            correction=residual.magnitude;
            if(automation!=""&&now>=roundStart){
                corrections.Add(correction);
                if(correction>2.5f)snaps++;
                if(locked)lockedResets++;
            }
            if(correction>2.5f||locked)residual=Vector3.zero;
        }
        residual*=Exp(-dt*(16+Min(22,20*correction)));
        lastPrediction=pos;initialized=true;
        return pos+residual;
    }
    Vector3 DriveRoom(Vector2 stick,float dt,bool fresh){
        long now=link.Clock;
        Submit(now,stick);
        long target=previousTick+System.Math.Min(24,now-receivedAt)-17-(long)Min(65,1.8f*variance);
        playhead=System.Math.Max(playhead,target);
        while(history.Count>1&&history[1].Value<long>("tick")<=playhead)history.RemoveAt(0);
        return Predict(now,fresh,dt);
    }
}
