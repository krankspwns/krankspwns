using System;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Only the seat and journey clock are needed. Alignment arrives separately with the ballot.
sealed class TrainDeparture {
    public const float Fire=4.7f,Space=5.75f;
    public readonly int seat;
    readonly Func<long> clock;
    readonly long start;
    public TrainDeparture(int seat,Func<long> clock,long start){
        this.seat=seat;this.clock=clock;this.start=start;
    }
    public float Age=>Math.Max(0,clock()-start)*.001f;
    static float Ease(float t,float a,float b){
        float u=Math.Clamp((t-a)/(b-a),0,1);
        return u*u*(3-2*u);
    }
    public static float Walk(float t)=>Ease(t,.5f,2.25f);
    public static float Hop(float t)=>Math.Clamp((t-2.35f)/.75f,0,1);
    public static float Rise(float t)=>t<=Fire?0:4.4f*(1-(float)Math.Exp(-2.3*(t-Fire)));
    public static float Drift(float t)=>Ease(t,Space,7.3f);
    public static float Recoil(float t)=>t<Fire?0:(float)Math.Exp(-5*(t-Fire));
}
#if UNITY_5_3_OR_NEWER
public sealed partial class PartyTable {
    readonly TrainWalk hallWalk=new TrainWalk();
    int patrolFinger=-1;
    bool mutePatrol;
    Vector2 patrolStart;
    partial void AnimateTrain(){
        if(state.game!="last-train"){
            TrainQuiet();
            hallWalk.Clear();
            if(trainWorld!=null){DisposeTrainWorld();stage?.ShowScenery(true);}
            return;
        }
        var patrol=privacy.Hidden||privateOpen||guide.Open?null:state.activity as TrainPatrol;
        var d=Display();
        var area=new Rect(d.x,Screen.height-d.y-260*d.scale,1280*d.scale,197*d.scale);
        float turn=0;
        if(patrol==null||patrol.inside){hallWalk.Clear();patrolFinger=-1;}
        bool confirmed=patrol!=null&&!patrol.inside&&hallWalk.Sync(patrol.size,patrol.door);
        if(patrol!=null&&!patrol.inside){
            if(!waiting&&hallWalk.Request!=0)hallWalk.Reject();
            int move=(Input.GetKey(KeyCode.D)?1:0)-(Input.GetKey(KeyCode.A)?1:0);
            int away=(Input.GetKey(KeyCode.S)?1:0)-(Input.GetKey(KeyCode.W)?1:0);
            var stick=new Vector2(move,away);
            turn=((Input.GetKey(KeyCode.E)?1:0)-(Input.GetKey(KeyCode.Q)?1:0))*Time.unscaledDeltaTime*115;
            if(stickHeld&&sheet==null)stick=stickMouse;
            if(Input.touchCount==0)patrolFinger=-1;
            // The full-screen corridor takes a thumb anywhere on its left half, where the stick is drawn.
            var reach=Time.frameCount-trainLegacyFrame<=2?new Rect(0,0,Screen.width,Screen.height):area;
            for(int i=0;i<Input.touchCount;i++){
                var t=Input.GetTouch(i);
                if(t.phase==TouchPhase.Ended||t.phase==TouchPhase.Canceled){
                    if(t.fingerId==patrolFinger)patrolFinger=-1;
                    continue;
                }
                if(t.phase==TouchPhase.Began&&patrolFinger<0&&reach.Contains(t.position)&&t.position.x<reach.center.x){
                    patrolFinger=t.fingerId;patrolStart=t.position;
                }
                if(t.fingerId==patrolFinger){
                    var drag=(t.position-patrolStart)/(70*d.scale);
                    stick=drag.magnitude<.12f?Vector2.zero:Vector2.ClampMagnitude(new Vector2(drag.x,-drag.y),1);
                }else if(reach.Contains(t.position)&&t.position.x>=reach.center.x)turn-=t.deltaPosition.x*.2f/d.scale;
            }
            nightPush=stick;
            float yaw=stage.PatrolYaw;
            if(!reduce&&turn==0&&stick.y<-.3f&&Mathf.Abs(stick.x)<.3f)
                turn=(float)TrainWalk.Straighten(yaw*Mathf.Deg2Rad,Time.unscaledDeltaTime)*Mathf.Rad2Deg-yaw;
            var axes=TrainWalk.Steering(stick.x,stick.y,Mathf.Clamp(yaw+turn,-110,110)*Mathf.Deg2Rad);
            int crossing=waiting?0:hallWalk.Move(Time.unscaledDeltaTime,axes.along,axes.away,patrol.hidden);
            if(crossing!=0){
                string label=state.roomActivity=="patrol"?(crossing<0?"Left":"Right"):(crossing<0?"Step left":"Step right");
                int step=Array.IndexOf(state.options,label);
                if(step>=0)Send(step);
                else hallWalk.Reject();
            }
            if(!waiting&&state.poll&&Input.touchCount>0&&Time.realtimeSinceStartup-lastPoll>.1f)refreshSoon=true;
        }
        stage.Patrol(patrol,seats,SeatScale,reduce,area,cam.depth,turn,hallWalk,confirmed,mutePatrol);
        stage.Departure(state.activity as TrainBallot,seats,SeatScale,reduce);
        WalkCabin(Time.unscaledDeltaTime);
        TrainSounds(Time.unscaledDeltaTime);
        UpdateTrainWorld();
    }
}

public sealed partial class PartyStage {
    Transform trainDoor,launcher,barrel,stars,moon,flare,ember;
    readonly Transform[] vapor=new Transform[12];
    int previousExit=-1;
    Transform TrainGroup(string name){
        var root=new GameObject(name).transform;
        root.SetParent(set,false);
        return root;
    }
    Transform Prop(Transform parent,PrimitiveType shape,float x,float y,float z,float w,float h,float d,Color color){
        var item=Part(shape,new Vector3(x,y,z),new Vector3(w,h,d),color);
        item.SetParent(parent,false);
        return item;
    }
    void BuildDeparture(){
        trainDoor=TrainGroup("Carriage exit");
        launcher=TrainGroup("Cannon");
        stars=TrainGroup("Space");
        var oxblood=new Color(.4f,.055f,.065f);
        var navy=new Color(.022f,.018f,.08f);
        var pearl=new Color(.98f,.91f,.72f);
        const PrimitiveType box=PrimitiveType.Cube,ball=PrimitiveType.Sphere,drum=PrimitiveType.Cylinder;
        Prop(trainDoor,box,-1.95f,1.19f,1.8f,1.83f,2.12f,.18f,wood);
        Prop(trainDoor,box,-1.95f,1.19f,1.65f,1.52f,2f,.11f,oxblood);
        foreach(int side in new[]{-1,1}){
            Prop(trainDoor,box,-1.95f+side*.8f,1.2f,1.51f,.07f,2.05f,.08f,brass);
            Prop(trainDoor,box,-1.95f+side*.38f,.63f,1.54f,.65f,.51f,.08f,wood);
        }
        Prop(trainDoor,drum,-1.95f,1.55f,1.52f,.89f,.07f,.89f,brass).localRotation=Quaternion.Euler(90,0,0);
        Prop(trainDoor,drum,-1.95f,1.55f,1.44f,.74f,.07f,.74f,glass).localRotation=Quaternion.Euler(90,0,0);
        Prop(trainDoor,box,-1.95f,1.03f,1.32f,1.45f,.065f,.09f,brass);
        barrel=TrainGroup("Banded barrel");barrel.SetParent(launcher,false);
        barrel.localRotation=Quaternion.Euler(0,0,-71);
        Prop(barrel,drum,0,.04f,0,.58f,.78f,.58f,oxblood);
        Prop(barrel,ball,0,-.68f,0,.58f,.58f,.58f,brass);
        foreach(float y in new[]{-.63f,-.38f,.43f,.8f})
            Prop(barrel,drum,0,y,0,.67f,.059f,.67f,brass);
        Prop(barrel,drum,0,.865f,0,.49f,.01f,.49f,dark);
        Prop(launcher,box,-1.86f,.52f,-3.45f,1.52f,.26f,.5f,wood);
        foreach(float x in new[]{-2.34f,-1.47f}){
            Prop(launcher,drum,x,.58f,-3.78f,.51f,.065f,.51f,brass).localRotation=Quaternion.Euler(90,0,0);
            Prop(launcher,drum,x,.58f,-3.87f,.39f,.045f,.39f,dark).localRotation=Quaternion.Euler(90,0,0);
            Prop(launcher,ball,x,.58f,-3.92f,.16f,.16f,.1f,brass);
        }
        flare=Prop(launcher,ball,-.91f,1.15f,-3.65f,1,1,1,pearl);
        ember=Prop(launcher,ball,-2.63f,.91f,-3.71f,.12f,.12f,.12f,new Color(1,.28f,.06f));
        for(int i=0;i<vapor.Length;i++)vapor[i]=Prop(launcher,ball,0,0,0,1,1,1,i%2==0?pearl:glass);
        Prop(stars,box,0,1.1f,-1.45f,20,6,.1f,navy);
        var rng=new System.Random(506);
        for(int i=0;i<76;i++){
            float radius=i%7==0?.05f:.023f;
            Prop(stars,ball,(float)rng.NextDouble()*11-5.5f,.2f+(float)rng.NextDouble()*2,-1.7f,radius,radius,radius,pearl);
        }
        moon=Prop(stars,ball,2.2f,.91f,-2.6f,2.1f,2.1f,2.1f,pearl);
        Prop(stars,ball,1.9f,.72f,-3.6f,.36f,.19f,.12f,glass);
        Prop(stars,ball,2.56f,1.34f,-3.52f,.24f,.16f,.11f,glass);
    }
    static void RestoreTraveller(AvatarRig[] seats,int seat,float scale){
        var a=seats[seat];
        a.root.position=new Vector3((seat-(seats.Length-1)*.5f)*1.95f*scale,.42f,0);
        a.root.localRotation=Quaternion.identity;
        a.Joint("Leg_L").localRotation=a.Joint("Leg_R").localRotation=Quaternion.identity;
    }
    internal void Departure(TrainBallot ballot,AvatarRig[] seats,float scale,bool calm){
        var exit=ballot?.departure;
        if(exit==null&&previousExit<0)return;
        if(previousExit>=0&&previousExit!=(exit?.seat??-1)){
            RestoreTraveller(seats,previousExit,scale);
            previousExit=-1;
        }
        if(exit==null){
            trainDoor.gameObject.SetActive(false);
            launcher.gameObject.SetActive(false);
            stars.gameObject.SetActive(false);
            return;
        }
        if(!trainDoor)BuildDeparture();
        previousExit=exit.seat;
        float t=exit.Age;
        bool space=t>=TrainDeparture.Space;
        trainDoor.gameObject.SetActive(!space);
        launcher.gameObject.SetActive(!space&&t>=2.25f&&!calm);
        stars.gameObject.SetActive(space);
        var actor=seats[exit.seat];
        var root=actor.root;
        float home=(exit.seat-(seats.Length-1)*.5f)*1.95f*scale;
        float walk=TrainDeparture.Walk(t),hop=TrainDeparture.Hop(t);
        var pos=new Vector3(home,.42f,0);
        float lean=0,stride=0,size=scale;
        if(space){
            float drift=calm?1:TrainDeparture.Drift(t);
            pos=new Vector3(Mathf.Lerp(.1f,-1.7f,drift),.38f+(calm?0:.05f*Mathf.Sin(t*2)),-4.6f);
            size=.8f;
            lean=calm?0:Mathf.Lerp(100,0,drift);
            moon.GetComponent<Renderer>().sharedMaterial=finishes[ballot.alignment==null?new Color(.98f,.91f,.72f):
                ballot.alignment=="Saboteur"?new Color(.4f,.055f,.065f):glass];
        }else if(!calm){
            stride=walk>0&&walk<1?Mathf.Sin(t*17)*30:0;
            pos.x=Mathf.Lerp(home,-1.95f,walk);
            pos.y+=Mathf.Abs(stride)*.002f;
            pos.z=-2.5f*Mathf.Clamp01(walk*8);
            float rise=TrainDeparture.Rise(t);
            pos.x+=.57f*hop+rise;
            pos.y+=.36f*hop+.42f*Mathf.Sin(hop*Mathf.PI)+rise*.12f;
            size=Mathf.Lerp(scale,.51f,hop);
            lean=-32*hop-80*rise;
            barrel.localPosition=new Vector3(-1.84f-.18f*TrainDeparture.Recoil(t),.85f,-3.22f);
            ember.gameObject.SetActive(t>3.5f&&t<TrainDeparture.Fire);
            ember.localScale=Vector3.one*(.12f+.035f*Mathf.Sin(42*t));
            float age=t-TrainDeparture.Fire;
            flare.localScale=Vector3.one*(age>=0?.82f*Mathf.Exp(-age*10):0);
            for(int i=0;i<vapor.Length;i++){
                float u=Mathf.Clamp01((age-.013f*i)/.82f);
                vapor[i].localScale=Vector3.one*(.35f*Mathf.Sin(u*Mathf.PI));
                vapor[i].localPosition=new Vector3(-1.06f+u*(.3f+i*.095f),1.13f+u*(.3f+.68f*Mathf.Sin(i*4)),-3.59f);
            }
        }
        var pivot=Vector3.up*(size*.77f);
        root.localScale=Vector3.one*size;
        root.localRotation=Quaternion.Euler(0,0,lean);
        root.position=pos+pivot-root.localRotation*pivot;
        actor.Joint("Leg_L").localRotation=Quaternion.Euler(stride,0,0);
        actor.Joint("Leg_R").localRotation=Quaternion.Euler(-stride,0,0);
        float lift=calm?0:space?65:hop*52;
        actor.Joint("Arm_L").localRotation=Quaternion.Euler(-stride,0,-lift);
        actor.Joint("Arm_R").localRotation=Quaternion.Euler(stride,0,lift);
    }
}
#endif
