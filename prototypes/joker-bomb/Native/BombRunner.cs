#if UNITY_5_3_OR_NEWER
using UnityEngine;
using Array=System.Array;

// One runner: a roster character that runs, jumps, cheers and sits in the stands.
sealed class BombRunner {
    readonly AvatarRig rig;
    readonly Transform root,shade;
    readonly float leg;
    Vector3 last;
    // pace is the smoothed speed in m/s, stride the place in the run cycle in radians.
    float face,clock,pace,stride,bank,ground,slide;
    int clip=-1;
    bool placed;
    // Seconds since this runner was blown up, or -1.
    float fly=-1;
    Vector3 flyFrom;
    const float Hold=.22f,Flight=1.1f,Size=1.42f/1.6f;
    public bool Flying=>fly>=0;
    public void Launch(Vector3 from){fly=0;flyFrom=from;roll=-1;}
    // Seconds into a dodge, or -1. They roll for as long as Pass cannot catch them.
    float roll=-1,trip;
    const float Roll=.45f,Middle=.62f;
    public void Dodge()=>roll=0;
    public Vector3 Position=>root.localPosition;
    // A throw from the stands: Wind seconds to pull the arm back, then it whips over.
    public const float Wind=.24f,Toss=.8f;
    readonly Transform arm;
    readonly Vector3 palm;
    float toss=-1,waited,aim;
    bool sure;
    // Wound up, until the room says the throw counts.
    public bool Waiting=>toss>=0&&!sure;
    // Stands ready with something in hand, instead of cheering.
    public bool Armed;
    // On ice: they glide with slow strides, sway, and turn late.
    public bool Skate;
    readonly float beat=Random.value*6;
    // What they face from the stands, if not the middle of the ring.
    public Vector3? Look;
    // Where the throwing hand is, and where it let go last time.
    public Vector3 Hand=>arm?root.parent.InverseTransformPoint(arm.TransformPoint(palm)):Position+Vector3.up;
    public Vector3 Release {get;private set;}
    public Quaternion Facing=>root.localRotation;
    public void Throw(Vector3 at,float age,bool sure){
        var way=at-Position;aim=Mathf.Atan2(way.x,way.z)*Mathf.Rad2Deg;
        toss=age;waited=0;this.sure=sure;
        if(age>=Wind)Release=Hand;
    }
    public BombRunner(string id,Transform parent,Transform shade){
        root=new GameObject("Runner "+id).transform;
        root.SetParent(parent,false);
        this.shade=shade;
        rig=new AvatarRig(id);
        rig.PreparePreview(id);
        rig.root.SetParent(root,false);
        // The roster faces the fitting room's camera. Turn it to look where it runs.
        rig.root.localPosition=Vector3.zero;rig.root.localRotation=Quaternion.Euler(0,180,0);
        rig.root.localScale=Vector3.one*Size;
        leg=Mathf.Clamp(rig.LegLength,.2f,.45f)*Size;
        arm=rig.Joint("Arm_R");palm=rig.Palm(arm);
    }
    // 0 as usual, 1 not at all, 2 as a ghost. The shadow always stays.
    int shown;
    Renderer[] skins;
    Material[] plain;
    public void Show(int how,Material ghost){
        if(how==shown)return;
        if(shown==0){skins=rig.root.GetComponentsInChildren<Renderer>();plain=Array.ConvertAll(skins,s=>s.sharedMaterial);}
        shown=how;
        for(int i=0;i<skins.Length;i++)if(skins[i]){skins[i].enabled=how!=1;skins[i].sharedMaterial=how==2?ghost:plain[i];}
    }
    void Pose(int next,float dt,bool calm,float speed=1){
        if(next!=clip){clip=next;clock=0;}
        clock+=calm?0:Mathf.Clamp(dt,0,.1f)*speed;
        rig.ArenaPose(clip,calm?0:clock);
    }
    // at is on the arena floor plus any jump. floor is what the runner stands
    // on there: the carousel's deck and the trampolines are a little higher.
    public void Run(Vector3 at,float floor,float dt,bool air,bool cheer,bool calm,bool pied,bool slip,bool stumble=false){
        root.gameObject.SetActive(true);toss=-1;
        if(fly>=0){fly=-1;placed=false;}
        if(!placed){last=at;ground=floor;pace=bank=slide=trip=0;roll=-1;placed=true;}
        var step=at-last;step.y=0;last=at;
        // A new round puts everyone back at their start: that is not running.
        bool moved=step.magnitude<2;
        if(dt>0&&moved)pace=Mathf.Lerp(pace,step.magnitude/dt,1-Mathf.Exp(-dt*16));
        float turn=0;
        if(moved&&pace>.4f&&step.sqrMagnitude>1e-8f){
            float was=face;
            face=Mathf.LerpAngle(face,Mathf.Atan2(step.x,step.z)*Mathf.Rad2Deg,1-Mathf.Exp(-dt*(roll>=0?45:Skate?6:14)));
            if(dt>0)turn=Mathf.DeltaAngle(was,face)/dt;
        }
        ground=Mathf.Lerp(ground,floor,1-Mathf.Exp(-dt*20));
        slide=Mathf.MoveTowards(slide,slip?1:0,dt*7);
        trip=Mathf.MoveTowards(trip,stumble?1:0,dt*7);
        // Lean into the corner.
        bank=Mathf.Lerp(bank,calm||air||slip?0:Mathf.Clamp(-turn*.03f,-11,11),1-Mathf.Exp(-dt*9));
        float sway=Skate&&!calm&&!air?Mathf.Clamp01(pace/4)*Mathf.Sin(Time.time*3.4f+beat):0;
        root.localPosition=at+Vector3.up*ground;
        root.localRotation=Quaternion.Euler(0,face+14*sway,0)*Quaternion.Euler(-24*slide+30*trip-9*Mathf.Abs(sway),0,bank+13*sway+(calm?0:9*trip*Mathf.Sin(Time.time*21)));
        root.localScale=Vector3.one*(pied&&!calm?.92f:1);
        Shade(at,floor);
        if(roll>=0){
            roll+=dt;
            if(roll>=Roll||calm||air)roll=-1;
            else{
                // Head over heels round the middle of the body, just off the floor.
                float u=roll/Roll;
                root.localRotation=Quaternion.Euler(0,face,0)*Quaternion.Euler(360*Mathf.SmoothStep(0,1,u),0,0);
                root.localPosition=at+Vector3.up*(ground+Middle+.3f*Mathf.Sin(u*Mathf.PI))-root.localRotation*Vector3.up*Middle;
                Pose(RosterMotion.Jump,dt,false);return;
            }
        }
        if(cheer)Pose(2,dt,calm);
        else if(air)Pose(RosterMotion.Jump,dt,calm);
        else{
            clip=-1;clock+=calm?0:Mathf.Clamp(dt,0,.1f);
            float run=Mathf.SmoothStep(0,1,Mathf.InverseLerp(.25f,1.5f,pace))*(1-slide);
            // Longer strides at speed, and steps timed so the foot on the ground stays put.
            float reach=Mathf.Lerp(24,54,Mathf.InverseLerp(.8f,4.6f,pace));
            stride+=dt*Mathf.Clamp(pace/(leg*reach*Mathf.Deg2Rad),0,22)*(Skate?.3f:1);
            rig.ArenaRun(clock,stride,run,reach,calm?4:Mathf.Lerp(3,13,Mathf.InverseLerp(1,5,pace)),calm?0:1);
        }
    }
    // Held still where they are, in the pose they had.
    public void Stop(Vector3 at,float floor){
        root.gameObject.SetActive(true);toss=roll=-1;pace=0;last=at;ground=floor;placed=true;
        root.localPosition=at+Vector3.up*floor;Shade(at,floor);
    }
    // A soft shadow keeps feet on the floor and shows where a jump will land.
    void Shade(Vector3 at,float floor){
        float high=Mathf.Clamp01(at.y/2.6f);
        shade.gameObject.SetActive(true);
        shade.localPosition=new Vector3(at.x,floor+.025f,at.z);
        shade.localScale=Vector3.one*Mathf.Lerp(.56f,.3f,high);
    }
    public void Sit(Vector3 at,float dt,bool calm){
        root.gameObject.SetActive(true);shade.gameObject.SetActive(false);
        pace=bank=slide=0;
        if(calm)fly=-1;
        if(fly>=0){
            // A beat of swelling at the blast, then head over heels into the stands.
            fly+=dt;float u=(fly-Hold)/Flight;
            if(u<1){
                Pose(RosterMotion.Jump,dt,false);
                if(u<0)root.localScale=Vector3.one*(1+.35f*fly/Hold);
                else{
                    root.localScale=Vector3.one;
                    root.localPosition=Vector3.Lerp(flyFrom,at,u)+Vector3.up*Mathf.Sin(u*Mathf.PI)*7;
                    root.localRotation=Quaternion.Euler(0,face+u*200,0)*Quaternion.Euler(-720*u,0,0);
                }
                last=root.localPosition;return;
            }
            fly=-1;root.localScale=Vector3.one;
        }
        root.localPosition=at;last=at;
        var ahead=(Look??Vector3.zero)-at;
        float home=Mathf.Atan2(ahead.x,ahead.z)*Mathf.Rad2Deg;
        root.localRotation=Quaternion.Euler(0,home,0);
        int rest=Armed?0:2;
        if(toss<0){Pose(rest,dt,calm,Armed?1:.5f);return;}
        bool held=toss<Wind;
        toss+=dt;
        if(!sure&&toss>=Wind){toss=Wind-.001f;if((waited+=dt)>1.5f)toss=-1;}
        if(toss<0||toss>=Toss||calm){
            Pose(rest,dt,calm,.5f);
            if(calm&&held)Release=Hand;
            if(toss>=Toss)toss=-1;
            return;
        }
        float turn=Mathf.SmoothStep(0,1,toss/.12f)*Mathf.SmoothStep(0,1,(Toss-toss)/.25f);
        root.localRotation=Quaternion.Euler(0,Mathf.LerpAngle(home,aim,turn),0);
        // Up on the toes, and a small hop as the arm comes over.
        root.localPosition=at+Vector3.up*(.28f*Mathf.Sin(Mathf.Clamp01((toss-.1f)/.4f)*Mathf.PI));
        if(clip<0)clip=rest;
        clock+=Mathf.Clamp(dt,0,.1f)*.5f;
        rig.ArenaThrow(clip,clock,toss,Wind,Toss);
        if(held&&toss>=Wind)Release=Hand;
    }
    public void Dispose(){rig.Dispose();if(root)Object.Destroy(root.gameObject);}
}

public partial class AvatarRig {
    // The joints a run exaggerates, and how far the walk clip swings a leg.
    int arenaHips=-1,arenaTorso=-1,arenaHead=-1,arenaLeg=-1;
    float arenaSwing;
    internal float LegLength{get{var hip=Joint("Leg_L");return hip?root.InverseTransformPoint(hip.position).y:.35f;}}

    // The middle of the paw at the end of an arm, in the arm's own space.
    internal Vector3 Palm(Transform arm){
        if(!arm)return Vector3.zero;
        var skin=arm.GetComponentInChildren<MeshRenderer>();
        if(!skin)return new Vector3(Mathf.Sign(root.InverseTransformPoint(arm.position).x)*.1f,-.26f,0);
        var mid=arm.InverseTransformPoint(skin.bounds.center);
        return mid*1.9f;
    }
    Vector3[] tossAt;Quaternion[] tossTurn;
    // An overarm throw. Whatever they were doing settles first, then the arm goes up and back, the
    // body winds against it, then everything whips forward and settles.
    internal void ArenaThrow(int from,float clock,float t,float wind,float end){
        if(motion==null)return;
        if(arenaSwing==0)FindRun();
        float hold=Mathf.SmoothStep(0,1,t/.09f)*Mathf.SmoothStep(0,1,(end-t)/.24f);
        ArenaPose(from,clock);
        if(from!=0){
            tossAt??=new Vector3[pivots.Length];tossTurn??=new Quaternion[pivots.Length];
            for(int i=0;i<pivots.Length;i++)if(pivots[i]!=null){tossAt[i]=pivots[i].localPosition;tossTurn[i]=pivots[i].localRotation;}
            ArenaPose(0,clock);
            for(int i=0;i<pivots.Length;i++)if(pivots[i]!=null){
                pivots[i].localPosition=Vector3.Lerp(tossAt[i],pivots[i].localPosition,hold);
                pivots[i].localRotation=Quaternion.Slerp(tossTurn[i],pivots[i].localRotation,hold);
            }
        }
        float back=Mathf.SmoothStep(0,1,t/(wind*.85f)),whip=Mathf.SmoothStep(0,1,(t-wind*.9f)/.15f);
        int right=Array.FindIndex(bones,b=>b.name=="Arm_R"),left=Array.FindIndex(bones,b=>b.name=="Arm_L");
        float side=right<0?1:Mathf.Sign(root.InverseTransformPoint(bones[right].position).x);
        void Turn(int i,Quaternion q){if(i>=0&&pivots[i]!=null)pivots[i].localRotation=Quaternion.Slerp(pivots[i].localRotation,q*axes[i],hold);}
        float twist=side*(-34*back+62*whip);
        Turn(arenaTorso,Quaternion.Euler(14*back-38*whip,0,0)*Quaternion.Euler(0,twist,0));
        Turn(arenaHead,Quaternion.Euler(-8*back+20*whip,0,0)*Quaternion.Euler(0,-twist*.8f,0));
        Turn(right,Quaternion.Euler(Mathf.Lerp(215*back,40,whip),0,0));
        Turn(left,Quaternion.Euler(Mathf.Lerp(85*back,-35,whip),0,0));
        lastClip=-1;
    }
    void RestAll(){
        for(int i=0;i<pivots.Length;i++)if(pivots[i]!=null){
            pivots[i].localPosition=rest[i];pivots[i].localRotation=axes[i];pivots[i].localScale=Vector3.one;
        }
        lastClip=-1;
    }
    static void Sample(RosterMotion.Track track,float t,out Vector3 p,out Quaternion q,out Vector3 s){
        var (a,b,u)=track.Window(t);var v=track.keys;
        p=Vector3.Lerp(Position(v,a+1),Position(v,b+1),u);
        q=Quaternion.Slerp(Rotation(v,a+4),Rotation(v,b+4),u);
        s=Vector3.Lerp(Position(v,a+8),Position(v,b+8),u);
    }
    // The roster's Idle, Walk, Celebrate and Jump clips, posed in place: the
    // arena moves and sizes the runner itself.
    internal void ArenaPose(int clip,float seconds){
        if(motion==null)return;
        clip=Mathf.Clamp(clip,0,motion.clips.Length-1);
        if(lastClip!=clip)RestAll();
        lastClip=clip;
        float t=Mathf.Repeat(Mathf.Max(0,seconds),motion.duration[clip]);
        if(clip==RosterMotion.Jump)t=Mathf.Min(Mathf.Max(0,seconds),motion.duration[clip]-.001f);
        foreach(var track in motion.clips[clip]){
            var pivot=pivots[track.node];
            Sample(track,t,out var p,out var q,out var s);
            pivot.localPosition=p;pivot.localRotation=q;pivot.localScale=s;
        }
    }
    // Degrees a joint is swung forward or back from its rest.
    float Swing(Quaternion q,int node){
        var d=q*Quaternion.Inverse(axes[node]);
        return Mathf.DeltaAngle(0,2*Mathf.Atan2(d.x,d.w)*Mathf.Rad2Deg);
    }
    void FindRun(){
        foreach(var track in motion.clips[1])switch(bones[track.node].name){
            case "Hips":arenaHips=track.node;break;
            case "Torso":arenaTorso=track.node;break;
            case "Head":arenaHead=track.node;break;
            case "Leg_L":
                arenaLeg=track.node;
                for(int k=0;k<24;k++){Sample(track,motion.duration[1]*k/24,out _,out var q,out _);arenaSwing=Mathf.Max(arenaSwing,Mathf.Abs(Swing(q,track.node)));}
                break;
        }
        arenaSwing=Mathf.Max(arenaSwing,12);
    }
    // A run made from the character's own walk: the legs reach "reach" degrees,
    // arms pump harder, the body leans in, twists against the hips and leaves
    // the ground between steps. run blends from standing still (0) to running (1).
    internal void ArenaRun(float idle,float stride,float run,float reach,float lean,float bounce){
        if(motion==null)return;
        if(arenaSwing==0)FindRun();
        ArenaPose(0,idle);
        if(run<=0)return;
        float t=Mathf.Repeat(stride/(2*Mathf.PI),1)*motion.duration[1],gain=Mathf.Clamp(reach/arenaSwing,.5f,2.1f),swing=0;
        foreach(var track in motion.clips[1])if(track.node==arenaLeg){
            Sample(track,t,out _,out var q,out _);swing=Mathf.Clamp(Swing(q,track.node)/arenaSwing,-1,1);break;
        }
        foreach(var track in motion.clips[1]){
            int i=track.node;var pivot=pivots[i];
            Sample(track,t,out var p,out var q,out var s);
            if(i==arenaHips)p=rest[i]+Vector3.up*(.085f*swing*swing*gain/2*bounce);
            else if(i==arenaTorso)q=Quaternion.Euler(-lean,0,0)*Quaternion.Euler(0,11*swing*bounce,0)*q;
            else if(i==arenaHead)q=Quaternion.Euler(lean*.75f,0,0)*Quaternion.Euler(0,-11*swing*bounce,0)*q;
            else{
                // Legs and arms swing further, and feet lift higher.
                p=rest[i]+(p-rest[i])*gain;
                q=Quaternion.SlerpUnclamped(axes[i],q,gain);
            }
            pivot.localPosition=Vector3.Lerp(pivot.localPosition,p,run);
            pivot.localRotation=Quaternion.Slerp(pivot.localRotation,q,run);
            pivot.localScale=Vector3.Lerp(pivot.localScale,s,run);
        }
        // The next pose starts from rest: two clips have moved these joints.
        lastClip=-1;
    }
}
#endif
