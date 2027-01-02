using UnityEngine;
using static UnityEngine.Mathf;

public partial class Encounter
{
    Vector3 velocity;
    float landing,stagger,pace,fistTime;
    bool pendingHit,walk;
    static float Ease(float a,float b,float x)=>SmoothStep(0,1,InverseLerp(a,b,x));
    static readonly Color Dust=new(.97f,.71f,.4f,.63f);
    static readonly Color Spark=new(1.9f,.68f,.055f,1);
    sealed class Rig
    {
        public readonly VaultModel model; public readonly Transform elbow; public readonly Vector3 palm;
        public readonly Transform eyeL,eyeR,mouth;
        public readonly Transform hips,torso,head,left,right;
        public readonly Transform[] leg;
        public readonly Vector3 hipRest;
        public readonly Vector3[] rest;
        public Rig(VaultModel m){
            model=m;
            eyeL=m.Joint("eyeL");eyeR=m.Joint("eyeR");mouth=m.Joint("MouthOpen");
            hips=m.Joint("Hips");torso=m.Joint("Torso");head=m.Joint("Head");
            left=m.Joint("Arm_L");right=m.Joint("Arm_R");
            leg=new[]{m.Joint("Leg_L"),m.Joint("Leg_R")};
            elbow=m.Joint("Elbow_R");palm=elbow?elbow.localPosition.normalized:new Vector3(-.3f,-1,0);
            hipRest=hips.localPosition;
            rest=new[]{leg[0].localPosition,leg[1].localPosition};
        }
        public float stridePhase,walkWeight;
        // Weight and momentum of an online runner.
        public float twist,wind,grip,sweep; public bool blowing;
        public float face=float.NaN,squash,drive,turn,flight,peak,weight,pace; public bool airborne,online; public long landedAt; public Vector3 place;
        public void Face(float time,float strain){
            float blink=1-.9f*Max(0,1-Abs(Repeat(time,3.71f)-2.9f)*14);
            if(eyeL)eyeL.localScale=new Vector3(1,blink,1);
            if(eyeR)eyeR.localScale=new Vector3(1,blink,1);
            if(mouth)mouth.localScale=new Vector3(1,.15f+.92f*strain,1);
        }
        public void Stand(){
            if(Refined)Face(0,0);
            hips.localPosition=hipRest;
            hips.localRotation=torso.localRotation=head.localRotation=left.localRotation=right.localRotation=Quaternion.identity;
            for(int i=0;i<2;i++){leg[i].localPosition=rest[i];leg[i].localRotation=Quaternion.identity;}
        }
    }
    Rig[] rigs;
    Transform chest,helmet;
    Transform[] upper,elbow;
    Vector3 chestRest;
    void BindMotion(){
        rigs=System.Array.ConvertAll(party,m=>new Rig(m));
        chest=boss.Joint("Chest");helmet=boss.Joint("Helmet");
        upper=new[]{boss.Joint("Upper arm -1"),boss.Joint("Upper arm 1")};
        elbow=new[]{boss.Joint("Gauntlet -1"),boss.Joint("Gauntlet 1")};
        chestRest=chest.localPosition;
    }

    void ResetMotion(){
        velocity=Vector3.zero;landing=stagger=pace=sceneTime=cameraLift=cameraRange=shoulderAngle=0;
        fistTime=1;pendingHit=false;returning=true;
        foreach(var rig in rigs)rig.Stand();
        fx.Clear();
        Titan(0);
        Chase(party[0].root.position,.02f);
        DrawPolish(0,0,false);
    }

    // Keep the root on the continuous ramp but sample individual tread tops for feet.
    static float Tread(Vector3 at){
        float y=Ground(at);
        if(Abs(at.x)>22 && Abs(at.z)>22){
            if(y<=0 || Abs(y-.96f)<.001f || y>=1.599f)return y;
            return (Floor(y/.16f)+.5f)*.16f;
        }
        if(at.z>17.4f && y>0 && y<2.799f && Abs(y-1.4f)>.001f)
            return (Floor(y/.175f)+.5f)*.175f;
        return y;
    }

    // The rig has single-piece legs. During stance move the sole backward by
    // precisely the distance travelled, then swing it forward on the recovery arc.
    void Gait(Transform runner,float meters,float dt)
    {
        AnimateRunner(rigs[active],runner,meters,dt,height,fistTime,landing,stagger,ref step,ref pace);
    }

    void AnimateRunner(Rig rig,Transform runner,float meters,float dt,float height,float fistTime,
                       float landing,float stagger,ref float step,ref float pace)
    {
        float speed=meters/Max(dt,.00001f);
        float run=Ease(1.8f,5,speed),air=Ease(0,.23f,height);
        float leap=rig.online?0:air; // PoseRunner has its own jump
        float duty=Refined?.42f:Lerp(.6f,.30f,run);
        float cycle=rig.hipRest.y*1.30f/duty;
        float previous=step;
        step+=meters/cycle*(1-air);
        pace=Lerp(pace,Clamp01(speed/2),1-Exp(-20*dt));
        float weight=pace*(1-air);
        float beat=Sin(2*PI*step);
        float squeeze=Sin(PI*landing);
        float bob=weight*(.032f*beat*beat-.011f)-.069f*squeeze;
        float lunge=Ease(.008f,.08f,fistTime)*(1-Ease(.11f,.32f,fistTime));
        float load=Ease(0,.024f,fistTime)*(1-Ease(.024f,.064f,fistTime));
        rig.hips.localPosition=rig.hipRest+new Vector3(.025f*beat*weight,bob,-.12f*lunge);
        rig.hips.localRotation=Quaternion.Euler(0,beat*weight*7,0);
        for(int i=0;i<2;i++){
            float u=Repeat(step+i*.5f,1);
            float swing=Clamp01((u-duty)/(1-duty));
            float travel=u<duty?u/duty:1-SmoothStep(0,1,swing);
            float angle=Asin((.5f-travel)*1.30f)*weight;
            angle+=leap*(i==0?.91f:-.46f);
            float raise=.12f*Sin(PI*swing)*weight+leap*.035f;
            var foot=rig.leg[i];
            foot.localRotation=Quaternion.Euler(angle*Rad2Deg,0,0);
            float ground=0;
            if(height<=0 && (Refined||Ground(runner.position)>0)){
                var at=runner.TransformPoint(rig.rest[i]+Vector3.back*Sin(angle)*rig.hipRest.y);
                ground=Clamp(Tread(at)-Ground(runner.position),-.09f,.12f);
            }
            foot.localPosition=rig.rest[i]+new Vector3(0,raise+ground-bob+
                (Cos(angle)-1)*rig.hipRest.y*(1-air),.12f*lunge);
        }
        if(Refined)rig.Face(sceneTime,Max(lunge,stagger));
        float arm=beat*weight*Lerp(23,55,run);
        rig.left.localRotation=Quaternion.Euler(arm+22*leap+38*lunge,0,13*leap);
        rig.right.localRotation=Quaternion.Euler(-arm*(1-lunge)-26*load+103*lunge,0,-16*leap);
        rig.torso.localRotation=Quaternion.Euler(-weight*(4+9*run)-10*squeeze-13*lunge+20*stagger,
            -9*beat*weight+29*lunge-17*load,4*beat*weight);
        rig.head.localRotation=Quaternion.Euler(5*weight+5*leap,-12*lunge,-2*beat*weight);
        if(height==0 && FloorToInt(previous*2)!=FloorToInt(step*2))
            fx.Burst(runner.position,2,.58f,Dust);
    }

    void Titan(float t)
    {
        float gather=Ease(.05f,.72f,t)*(1-Ease(.82f,1,t));
        float slam=Max(Ease(.82f,1,t),Ease(0,.82f,impact));
        float recoil=Clamp01(flash/.13f);
        if(Refined){
            gather+=.13f*Sin(PI*Ease(.53f,.87f,t));
            recoil*=1.32f;
            slam+=.18f*Sin(PI*impact*3)*impact;
        }
        chest.localRotation=Quaternion.Euler(17*gather-32*slam+12*recoil,-6*recoil,0);
        // Chest pivot is at the origin in the exported bind pose. Rotate around the waist.
        Vector3 pivot=Vector3.up*1.48f;
        chest.localPosition=chestRest+pivot-chest.localRotation*pivot+Vector3.up*(.14f*gather-.4f*slam);
        helmet.localRotation=Quaternion.Euler(-17*gather+22*slam,0,0);
        for(int i=0;i<2;i++){
            float side=i==0?-1:1;
            upper[i].localRotation=Quaternion.Euler(137*gather+16*slam,0,side*(18*gather-17*slam));
            elbow[i].localRotation=Quaternion.Euler(16*gather-37*slam,0,0);
        }
    }

    void Simulate(float dt,Vector3 input,bool sprint,bool leap,bool hit)
    {
        var player=party[active].root;
        sceneTime+=dt;
        flash=Max(0,flash-dt);landing=Max(0,landing-dt/.31f);
        impact=Max(0,impact-dt/(Refined?.68f:.41f));stagger=Max(0,stagger-dt/.32f);
        dash-=dt;attack-=dt;
        if(input.sqrMagnitude>.001f && dash<=.68f)direction=input.normalized;
        if(sprint && dash<=0)dash=.86f;
        if(leap && height<=0)jump=7;
        float before=height;
        jump-=18*dt;height=Max(0,height+jump*dt);
        if(height==0){
            if(before>0 && jump< -2){landing=1;fx.Burst(player.position,12,1.8f,Dust);}
            jump=0;
        }
        velocity=Vector3.MoveTowards(velocity,input*(walk?2:5),dt*(input.sqrMagnitude>0?43:54));
        Vector3 old=player.position;
        Vector3 move=(dash>.68f?direction*14:velocity)+push;
        push*=Exp(-6*dt);
        Vector3 delta=old+move*dt-center;delta.y=0;
        if(delta.magnitude<1.65f)delta=(delta.sqrMagnitude<.001f?Vector3.back:delta.normalized)*1.65f;
        Vector3 p=Constrain(old,center+delta);
        delta=p-center;delta.y=0;
        player.position=p+Vector3.up*(ClassicFootY(p)+height);
        if(hit && attack<=0){attack=.5f;fistTime=0;pendingHit=true;}
        fistTime+=dt;
        if(fistTime<.27f || velocity.sqrMagnitude>.01f){
            Vector3 face=fistTime<.27f?delta:-velocity;
            player.rotation=Quaternion.RotateTowards(player.rotation,Quaternion.LookRotation(face),dt*(fistTime<.27f?1750:780));
        }
        if(pendingHit && fistTime>=.08f){
            pendingHit=false;
            if(delta.magnitude<=2.3f && height<1.5f && Vector3.Dot(player.forward,delta.normalized)>.3f){
                armor=Max(0,armor-15);flash=.13f;
                fx.Burst(player.position+Vector3.up*.64f-delta.normalized*.69f,16,3.6f,Spark,Refined?-delta.normalized:Vector3.zero);
            }
        }
        Gait(player,new Vector2(old.x-p.x,old.z-p.z).magnitude,dt);
        boss.root.rotation=Quaternion.RotateTowards(boss.root.rotation,Quaternion.LookRotation(-delta),dt*150);
        boss.root.position=new Vector3(center.x,.022f,center.z);
        clock+=dt;
        float t=Clamp01((clock-1.7f)/Windup);
        if(t>=1 && armor>0){
            clock=0;impact=1;
            var at=new Vector3(center.x,.1f,center.z);
            fx.Burst(at,45,6.1f,Dust);
            fx.Burst(at,28,6.8f,Spark);
            if(delta.magnitude<=Radius && height<.55f && dash<=.68f){
                hp=Max(0,hp-25);stagger=1;push=delta.normalized*15;
            }
        }
        Titan(t);
        ring.enabled=t>0 && impact==0 && armor>0;
        if(ring.enabled){
            ring.startColor=ring.endColor=new Color(1,.46f*(1-t),.035f);
            ring.widthMultiplier=.045f+.08f*t+.024f*Sin(t*32);
            for(int i=0;i<100;i++)ring.SetPosition(i,boss.root.position+Vector3.up*.069f+Quaternion.Euler(0,i*3.6f,0)*Vector3.right*Radius);
        }
        if(armor==0)boss.root.localRotation*=Quaternion.Euler(-45,0,0);
    }

    void StepPolished(float dt,Vector3 input,bool sprint,bool leap,bool hit)
    {
        // Bound collision travel to 14/90 units even on a delayed frame.
        dt=Min(dt,.12f);
        int count=Max(1,CeilToInt(dt*90));
        for(int k=0;k<count && Playing;k++)
            Simulate(dt/count,input,sprint&&k==0,leap&&k==0,hit);
        Chase(party[active].root.position,dt);
        DrawPolish(dt,sceneTime,false);
    }
}
