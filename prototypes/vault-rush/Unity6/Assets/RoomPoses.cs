using Newtonsoft.Json.Linq;
using UnityEngine;
using static UnityEngine.Mathf;

// Full-body moves and the cameras of an online match, with the web game's timing.
// Web turns about x and y change sign here because Unity's z runs the other way.
public partial class Encounter
{
    static float Wrap(float a)=>Atan2(Sin(a),Cos(a));
    static Quaternion WebTurn(float x,float y,float z)=>Quaternion.Euler(-x*Rad2Deg,-y*Rad2Deg,z*Rad2Deg);
    static void Add(Transform joint,float x,float y=0,float z=0){if(joint)joint.localRotation*=WebTurn(x,y,z);}
    static readonly System.Collections.Generic.HashSet<string> Tossed=new(){"bomb","banana","mine","medkit"};

    void PoseRunner(JToken p,Rig rig,Transform root,float aim,float height,long now,float dt)
    {
        float dx=Num(p,"dx"),dz=Num(p,"dz"),speed=new Vector2(dx,dz).magnitude;bool airborne=height>.055f;
        // Weight on landing, then a little spring.
        if(!airborne&&rig.airborne&&rig.peak>.23f){rig.landedAt=now;rig.weight=Clamp01(.36f+rig.peak*.28f);}
        rig.peak=airborne?Max(height,rig.peak):0;rig.airborne=airborne;
        float f=rig.landedAt>0?Clamp01((now-rig.landedAt)/310f):1;rig.squash=Gentle?0:(f<.28f?Rise(f/.28f):1-Rise((f-.28f)/.72f))*rig.weight; // motion.js:15-21, none with reduced motion
        float ease=1-Exp(-dt*19);rig.pace+=((airborne?0:Clamp01(speed/4.8f))-rig.pace)*ease;rig.flight+=((airborne?1:0)-rig.flight)*ease;
        rig.drive=Gentle?0:rig.flight*Clamp(Num(p,"vy")/6,-1,1);

        long ko=Ms(p,"ko"),swing=Ms(p,"swing");bool flat=Lies(p,now),surf=Ms(p,"rocketUntil")>now,heavy=swing>0&&Ms(p,"heavy")==swing;
        string held=surf?"":InHand(p,now),item=Name(p,"item");bool hammer=held=="hammer",spear=held=="spear",braced=hammer||spear;
        float ms=now-swing;bool blow=swing>0&&!flat&&ms>=0&&ms<520;float w=heavy?1:0,side=Num(p,"hand")==-1?-1:1;
        float hips=blow?Rise(0,46,ms)*(1-Rise(150+55*w,370+110*w,ms)):0,chestTurn=blow?Rise(9,64,ms)*(1-Rise(125+55*w,345+120*w,ms)):0,load=blow?Rise(0,20,ms)*(1-Rise(20,58,ms)):0,cover=blow?Rise(0,60,ms)*(1-Rise(210,430,ms)):0;
        float jab=blow?Max(Rise(22,80,ms)*(1-Rise(105+35*w,310+130*w,ms)),ms<40?.001f:0):0,slide=flat?0:Sliding(p,now),use=flat?0:Using(p,now),block=Guarding(p,now),upper=Yes(p,"upper")&&Ms(p,"upper")==swing?jab:0;
        float hit=Yes(p,"hit")?Max(0,1-(now-Ms(p,"hit"))/420f):0;float? cast=flat?null:Cast(p,now);
        bool moving=speed>.1f;float dir=jab>0&&p["swingAngle"]!=null&&p["swingAngle"].Type!=JTokenType.Null?Num(p,"swingAngle"):moving&&use==0&&cast==null?Atan2(dx,dz):aim;
        if(float.IsNaN(rig.face))rig.face=aim;
        rig.face+=Wrap(dir-rig.face)*(1-Exp(-dt*(jab>0?42:19)));
        rig.turn=Gentle?0:Clamp((dx*Cos(rig.face)-dz*Sin(rig.face))/5,-1,1);
        float sweep=swing>0&&!flat?After(ms,heavy):0;
        float wind=Yes(p,"rushAt")?1:!flat&&Yes(p,"charge")?Rise(0,ChargeTime(p),now-Ms(p,"charge")):!flat&&item=="hammer"&&heavy?1-Rise(0,80,ms):0;
        bool swung=blow&&hammer;
        float pelvis=!blow?0:swung?.6f*hips:side*(spear?.16f:.2f)*hips,chest=!blow?0:swung?.52f*chestTurn:side*(.3f*chestTurn-.2f*load);
        float X=.22f*jab-.67f*hit-.38f*upper,Y=rig.face+(blow?pelvis:hammer?sweep*1.05f:spear?jab*.32f:side*.28f*jab),Z=.38f*hit+(Yes(p,"wall")?.42f*Num(p,"wallSide"):0),drop=0;

        rig.twist=blow?pelvis+chest:hammer?sweep*1.05f:spear?jab*.32f:side*.28f*jab;rig.wind=wind;rig.grip=Num(p,"hand")==1?jab:0;rig.sweep=sweep;
        if(Yes(p,"returnTrip")){X=.59f;Y=aim;Z=0;}
        if(surf){Y=aim;X=.19f;}
        float slip=Yes(p,"slip")?Max(0,1-(now-Ms(p,"slip"))/780f):0;if(slip>0)X=-1.35f*Sin(slip*PI);
        // Knocked out: flat on the back, then up again.
        if(flat){float age=now-ko;X=-1.45f*Min(1,Min(age/260,(Lying-age)/340));Y=rig.face;Z=0;}
        if(slide>0){X=-.94f*slide;Z+=slide*.23f;}else if(!flat&&jab==0)X+=.13f*Min(1,Num(p,"run")/1000);
        if(!flat){X+=.22f*rig.squash-.12f*rig.drive-.11f*wind;Z-=.14f*rig.turn*(1-slide);}
        if(p["dive"] is JObject dive){Y=aim;X=Yes(dive,"land")?.87f:Name(dive,"kind")=="spear"?.2f*wind:-.29f*wind;}
        if(Yes(p,"rushAt")){X=.57f;Y=Num(p,"rushAngle");}
        Y-=wind*(braced?.14f:.52f);if(hammer)Z-=.14f*wind;

        // The avatar's own idle, walk and run come first. Everything below bends that pose.
        rig.model.Move(dt,flat||Yes(p,"robot")?0:rig.pace*(1-slide)*(1-.65f*jab),false);
        float bend=0,up=0,draw=0,raise=0,reach=0,plant=0,lean=0,look=0,finish=0;
        if(cast is float a){
            float reset=1-Rise(75,480,a),snap=Rise(-184,0,a);up=Rise(-790,-490,a);bend=Rise(-1000,-765,a)*reset;draw=Rise(-550,-245,a)*(1-snap);raise=up*(1-Rise(-58,215,a));up*=reset;
            reach=snap*reset;plant=Rise(-930,-565,a)*reset;lean=Rise(-285,32,a)*(1-Rise(80,460,a));look=Rise(-840,-310,a)*(1-Rise(-245,-42,a));finish=Rise(0,160,a)*reset;
            Y+=.14f*wind-.39f*look+.27f*reach;X+=.09f*reach;Z+=.14f*draw-.13f*finish;
        }
        // A closing spring shell shoves the body out, lifts it and tips it away (world.js:767-768, 1041-1044).
        Vector4 thrust=default;bool pushed=!Gentle&&SpringRecoil(p,root.position,now,out thrust);
        if(pushed)root.position=new Vector3(thrust.x,root.position.y,-thrust.y);
        var place=root.position;
        Transform right=rig.right,left=rig.left,rightLeg=rig.leg[1],leftLeg=rig.leg[0],head=rig.head,torso=rig.torso;
        if(!flat&&!Yes(p,"robot")){
            float cheer=1-Rise(0,740,now-System.Math.Max(Ms(p,"koed"),System.Math.Max(Ms(p,"banked"),Ms(p,"opened")))),recoil=hit*hit,falling=Max(0,-rig.drive),rising=Max(0,rig.drive);
            if(Ms(p,"koed")==0&&Ms(p,"banked")==0&&Ms(p,"opened")==0)cheer=0;
            float flight=surf?0:rig.flight*(1-slide),apex=flight*(1-Min(1,Abs(rig.drive))),planted=!airborne&&slide==0&&!surf?1-Min(1,rig.pace*2.5f):0;
            float since=now-Ms(p,"used");bool toss=Yes(p,"used")&&Tossed.Contains(Name(p,"usedKind"))&&since<520&&cast==null;
            float step=0;
            if(blow){
                Add(torso,swung?.1f*chestTurn:.03f*chestTurn-.07f*load,chest);
                // Step into it when standing still. Running legs keep their stride.
                step=planted*hips;var lead=side>0?leftLeg:rightLeg;var rear=side>0?rightLeg:leftLeg;
                lead.localPosition+=Vector3.back*.075f*step;Add(lead,-.32f*step);rear.localPosition+=Vector3.forward*.05f*step;Add(rear,.26f*step);drop=.035f*step;
                if(!braced&&held==""){Add(side>0?left:right,-1.15f*cover);Add(side>0?right:left,.42f*load);}
            }else if(hammer&&wind>0)Add(torso,-.13f*wind,-.34f*wind);
            if(toss){
                float back=Rise(0,42,since)*(1-Rise(42,96,since)),turn=Rise(28,104,since)*(1-Rise(215,470,since)),send=Rise(44,128,since)*(1-Rise(190,430,since)),flick=Rise(100,150,since)*(1-Rise(165,330,since));
                Add(torso,.17f*turn-.08f*back,.3f*turn-.26f*back);Add(head,0,.2f*back-.22f*turn);Add(right,.75f*back-.5f*send+.3f*flick);Add(left,-.6f*back+.55f*turn);leftLeg.localPosition+=Vector3.back*.05f*planted*turn;Add(leftLeg,-.22f*planted*turn);
            }
            if(surf){Add(right,0,0,-1.08f);Add(left,0,0,1.08f);Add(rightLeg,-.32f);Add(leftLeg,.32f);Add(head,-.16f);}
            Add(head,.46f*slide-.28f*recoil+.22f*rig.squash-.15f*cheer+.14f*wind);Add(head,0,0,-.25f*recoil-.13f*cheer+.08f*rig.turn);Add(head,0,blow?-.3f*pelvis-.85f*chest:0);
            // Legs trail on the way up, tuck at the top and reach for the floor on the way down.
            Add(rightLeg,.34f*flight*rising-.86f*apex-.5f*flight*falling+.38f*rig.squash-1.04f*slide);
            Add(leftLeg,.5f*flight*rising+.3f*apex-.28f*flight*falling-.36f*rig.squash-.26f*slide);
            if(jab==0&&use==0&&block==0){
                Add(right,0,0,-.47f*recoil-(held!=""?.24f:.46f)*falling-(held!=""?0:.5f)*rising-(braced?.64f:.28f)*wind);Add(left,0,0,.57f*recoil+.46f*falling+.5f*rising+1.38f*cheer);
                Add(right,(hammer?-.16f:spear?-.22f:.89f)*wind+.46f*rig.drive);Add(left,-.73f*wind-.38f*rig.drive-.62f*cheer);
            }
            float grip=Num(p,"hand")==1?jab:0,lift=Lifts(p)?use:0;
            Add(right,(held!=""?-.48f:0)+.55f*slide-1.7f*grip-1.28f*use-1.96f*block-.74f*upper);
            if(hammer)Add(right,0,0,-.34f*(1-grip));if(held=="medkit")Add(right,-.48f*(1-use));
            Add(left,-.38f*slide-1.7f*(jab-grip)-.85f*lift-1.96f*block-.74f*upper);
            float bounced=now-Ms(p,"bounce");
            if(Yes(p,"bounce")&&bounced<2050&&airborne&&jab==0&&use==0){float k=Rise(40,220,bounced)*(1-Rise(1350,2050,bounced));Add(right,0,0,-.83f*k);Add(left,0,0,.83f*k);Add(rightLeg,-.62f*k);Add(leftLeg,.34f*k);}
            if(cast!=null){
                bool stood=slide==0&&!airborne&&!moving;Add(torso,.51f*lean-.2f*draw);Add(head,-.28f*lean);
                // These avatars have no elbow, so the arm follows the middle of the web pose's two halves.
                var above=new Vector3(-1.04f+.67f*reach+.52f*finish,-1+1.42f*up-.34f*reach-.88f*finish,-.36f-.44f*draw+1.52f*reach).normalized;var fore=new Vector3(-.28f+.26f*reach,.28f+1.25f*raise-.44f*reach-.95f*finish,1-1.78f*draw+.56f*reach).normalized;
                above.z=-above.z;fore.z=-fore.z;
                if(rig.elbow){
                    // The elbow leads the hand, then the forearm straightens through the release.
                    right.localRotation=Quaternion.Slerp(right.localRotation,Quaternion.FromToRotation(rig.palm,above),bend);
                    rig.elbow.localRotation=Quaternion.Slerp(Quaternion.identity,Quaternion.Inverse(right.localRotation)*Quaternion.FromToRotation(rig.palm,fore),bend);
                }else right.localRotation=Quaternion.Slerp(right.localRotation,Quaternion.FromToRotation(rig.palm,above+fore*.9f),bend);
                Add(head,-.1f*reach,.37f*look-.22f*reach);Add(left,-1.42f*look+.88f*reach);
                if(stood){leftLeg.localPosition+=Vector3.back*.1f*plant;rightLeg.localPosition+=Vector3.forward*.085f*plant;Add(leftLeg,-.46f*plant+.27f*reach);Add(rightLeg,.38f*plant+.24f*reach);drop+=.05f*plant;}
            }
            root.position+=new Vector3(Sin(rig.face),0,-Cos(rig.face))*((swung?.12f:.07f)*step);
        }
        if(Yes(p,"robot")){
            // The suit supplies the strikes and the walk. Its pilot rises into the chest and stays put.
            float fit=Ms(p,"assembleUntil")>now?Rise((now-Ms(p,"boarded")-240)/1060f):1;root.position=place+Vector3.up*.97f*fit;
            root.rotation=WebTurn(0,Num(p,"angle"),0);root.localScale=Vector3.one*(1+.04f*fit);return;
        }
        root.position+=Vector3.down*drop;
        if(pushed&&p["springPush"] is JObject shove){
            float sx=Num(shove,"x"),sz=Num(shove,"z");root.position+=Vector3.up*thrust.z;
            X+=thrust.w*(sx*Sin(rig.face)+sz*Cos(rig.face));Z-=thrust.w*(sx*Cos(rig.face)-sz*Sin(rig.face));
        }
        root.rotation=WebTurn(X,Y,Z);
        float squeeze=.13f*rig.squash+.11f*slide;root.localScale=new Vector3(1+squeeze*.43f,1-squeeze,1+squeeze*.43f);
    }

    // Reduced motion: the Settings sheet's "Camera shake, tilt and strong flashes" unticked (the web's view.gentle).
    static bool Gentle=>VaultOptions.Gentle;
    // treasure.js chestKick: one jolt as your own chest's lid slams open.
    static float ChestKick(float age)=>age<160?0:.48f*(1-Rise(0,135,age-160));
    // healing.js springRecoil: where a closing spring shell puts a runner it touches. `at` is the body's Unity position.
    // Gives web x and z, then the lift and the lean.
    bool SpringRecoil(JToken p,Vector3 at,long now,out Vector4 r)
    {
        r=default;
        if(p["springPush"] is not JObject hit||Yes(p,"out")||Num(p,"hp")<=0||springSpots==null)return false;
        long start=Ms(hit,"start"),touch=Ms(hit,"at");int i=(int)Num(hit,"i");
        if(now<touch||now-touch>460+490||i<0||i>=springSpots.Length)return false;
        const float Radius=1.85f/.8f,Clearance=.24f;
        float d=Num(hit,"d"),x=Num(hit,"x"),z=Num(hit,"z"),size=Radius*Rise(0,460,now-start),entry=Clamp01((d-Clearance)/Radius);
        float contact=Max(touch-start,460*(.5f-Sin(Asin(1-2*entry)/3))),age=(now-start)-contact;if(age>490)return false; // whole milliseconds first: a float cannot hold the clock
        float u=Max(0,age/490),kick=Sin(PI*Sqrt(u))*(1-u),radial=Max(d,size+Clearance);var o=springSpots[i];float px=at.x,pz=-at.z;
        // Never pin a runner who is already walking clear of the growing shell.
        float blend=Max(Rise(0,210,now-start-460),Rise(0,.45f,new Vector2(px-o.x,pz-o.y).magnitude-Radius-Clearance));
        r=new Vector4(Lerp(o.x+x*radial,px,blend)+x*kick*.62f,Lerp(o.y+z*radial,pz,blend)+z*kick*.62f,kick*.36f,kick*.52f);
        return true;
    }

    float crouch,sway,fovNow=59;
    void PlaceCamera(JToken p,Vector3 feet,long now,float dt)
    {
        // Out of the match: the overview lens over the court (world.js:703, 1397-1401).
        if(Yes(p,"out")){
            int people=0;if(snapshot["players"] is JArray all)foreach(var q in all)if(!Yes(q,"departed"))people++;
            float aspect=Max(.5f,view.aspect),far=(people>8?8.6f:people>2?7:6)*Max(1,1.92f/aspect),ax=-far*.168f*aspect;
            view.transform.position=new Vector3(ax+Sin(sceneTime*.16f)*.3f,people>4?4:people>2?2.7f:2.1f,-(far+1.1f));view.transform.LookAt(new Vector3(ax,1.25f,0));
            fovNow=view.fieldOfView=people>2?55:42;view.nearClipPlane=.19f;Shader.SetGlobalVector("_SightTarget",Vector4.zero);return;
        }
        bool strong=!Gentle; // world.js:1163: shake and tilt only with full effects on
        float yaw=orbit*Deg2Rad+(lookBack?PI:0),dx=Sin(yaw),dz=Cos(yaw),floor=ClassicFootY(feet)-.018f,height=feet.y-.018f,speed=new Vector2(Num(p,"dx"),Num(p,"dz")).magnitude;
        bool out0=Lies(p,now),first=Hands&&!Yes(p,"returnTrip")&&!Yes(p,"robot"),grounded=Abs(height-floor)<.05f;float slide=Sliding(p,now),hurt=Yes(p,"hit")?Max(0,1-(now-Ms(p,"hit"))/480f):0;
        if(grounded&&slide==0&&speed>.6f&&Ms(p,"stun")<=now)gait+=dt*speed*1.42f;
        // Your own slam or spear landing punches the lens and dips the view.
        float pulse=0,slamDip=0;
        if(strong&&p["slam"] is JObject slam&&now-Ms(slam,"at") is >=0 and <620){long since=now-Ms(slam,"at");pulse=1-Rise(0,245,since);slamDip=1-Rise(70,380,since);}
        if(strong&&snapshot["world"]?["plunges"] is JArray hits)foreach(var d in hits)if(Name(d,"by")==link.id&&now>=Ms(d,"land"))pulse=Max(pulse,1-Rise(0,220,now-Ms(d,"land")));
        float jolt=pulse*.8f;
        if(snapshot["world"]?["guards"] is JArray guards)foreach(var g in guards){float far=Away(p,g);if(Yes(g,"slam"))jolt=Max(jolt,Max(0,1-(now-Ms(g,"slam"))/520f)*Max(0,1-far/16));if(Name(g,"mode")=="hunt")jolt=Max(jolt,Pow(Abs(Cos(Num(g,"steps")*2.1f)),14)*Max(0,1-far/11)*.3f);}
        jolt=Max(jolt,Max(hurt*.55f,Yes(p,"landed")&&now-Ms(p,"landed")<140?.35f:0));
        if(Yes(p,"opened"))jolt=Max(jolt,ChestKick(now-Ms(p,"opened"))); // world.js:1186
        if(!strong)jolt=0;
        Vector3 eye,aim;float t=sceneTime,roll=0;
        if(first){
            float bob=grounded?(1-slide)*Min(1,speed/4.65f)*(strong?1:.25f):0;crouch+=(slide*.72f-crouch)*Min(1,dt*15);
            eye=new Vector3(feet.x,1.48f-crouch+height-poses[link.id].squash*.13f*(strong?1:.4f)+Abs(Sin(gait))*.04f*bob,feet.z);
            float pitch=lookPitch;
            if(slamDip>0&&!lookBack&&!out0){pitch+=Min(0,-.72f-pitch)*slamDip;eye.y-=.19f*pulse;}
            if(p["dive"] is JObject dive&&!lookBack){eye.y=height+1.48f;if(Yes(dive,"land")){float tilt=Atan2(Num(dive,"y")-eye.y,Max(1.5f,Away(dive,p)));pitch+=(tilt-pitch)*Rise(0,100,now-Ms(dive,"release"));}}
            aim=eye+new Vector3(dx,Tan(pitch),dz);
            float strafe=(Num(p,"dx")*Cos(yaw)+Num(p,"dz")*Sin(yaw))/4.65f;
            sway+=((strong?-strafe*.022f+.1f*hurt+.13f*crouch+(Yes(p,"wall")?.19f*Num(p,"wallSide"):0):0)-sway)*Min(1,dt*9);roll=sway; // world.js:1206
            if(out0){
                // Drop to the ground, look up at the sky, then get back up.
                float age=now-Ms(p,"ko"),e=Rise(Min(1,Min(age/330,(Lying-age)/420)));eye.y+=(floor+.42f-eye.y)*e;aim=new Vector3(feet.x+dx,eye.y+Tan(lookPitch)*(1-e)+.42f*e,feet.z+dz);roll=(strong?.95f:.25f)*e; // world.js:1389
            }
        }else{
            // Follow the full arc and pull back to keep the landing zone visible.
            bool robot=Yes(p,"robot"),rocket=Ms(p,"rocketUntil")>now;float rise=height-floor,high=Rise(1.5f,6,rise),top=(robot?2.16f:1.36f)+floor+rise*(.63f+.33f*high);
            float pitch=Max(-1.24f,Min(robot?-.49f:-.07f,lookPitch-(robot?.39f:.17f))-.32f*high),distance=robot?8.4f:rocket?6:4.6f+2.6f*high;
            aim=new Vector3(feet.x,top,feet.z);var away=new Vector3(-dx*Cos(pitch),-Sin(pitch),-dz*Cos(pitch));
            // HD scenery opens up in front of the runner, so only the older map needs to pull the camera in.
            if(hd==null&&Physics.SphereCast(aim,.21f,away,out var wall,distance,1<<8,QueryTriggerInteraction.Ignore))distance=Max(.34f,wall.distance-.18f);
            cameraRange=Lerp(cameraRange,distance,1-Exp(-9*dt));eye=aim+away*cameraRange;eye.y=Max(eye.y,ClassicFootY(eye)+.48f);
            JToken target=p["dive"] is JObject?p["dive"]:null;
            if(target==null&&snapshot["world"]?["plunges"] is JArray list)foreach(var d in list)if(Name(d,"by")==link.id&&now<Ms(d,"land")+280){target=d;break;}
            if(target!=null){
                // Frame the landing circle beside the avatar, including the spear's flight.
                var spot=new Vector3(Num(target,"x"),Num(target,"y"),-Num(target,"z"));float depth=new Vector2(spot.x-feet.x,spot.z-feet.z).magnitude,tilt=Atan2(height+1.3f-spot.y,depth+1);
                float blend=Rise(0,220,now-Ms(target,"release")+1000)*(Yes(target,"land")?1-Rise(0,280,now-Ms(target,"land")):1),back=6+depth*.16f;
                eye=Vector3.Lerp(eye,new(feet.x-dx*back+dz*3.6f,height+4+Sin(tilt)*4,feet.z-dz*back-dx*3.6f),blend);aim=Vector3.Lerp(aim,(new Vector3(feet.x,height+1,feet.z)+spot)*.5f,blend);
            }
            if(robot){var beside=new Vector3(dz,0,-dx);eye+=beside*1.85f;aim+=beside*.65f;}
        }
        eye+=new Vector3(Sin(t*71)*.055f,Sin(t*83)*.06f,0)*jolt;aim.y+=Sin(t*67)*.02f*jolt;
        // Only the summoner gets the orbit. It returns along an arc so the lens never passes through the suit (world.js:1404-1416).
        if(strong&&Ms(p,"assembleUntil")>now){
            float age=now-Ms(p,"boarded"),back=Rise(2480,3400,age),zoom=Rise(450,2250,age),floorY=ClassicFootY(feet);
            float orbitAt=Num(p,"angle")-.66f+zoom*1.1f,ex=eye.x-feet.x,ez=-eye.z+feet.z,delta=Atan2(ex,ez)-orbitAt,az=orbitAt+back*Atan2(Sin(delta),Cos(delta));
            float range=(6.85f-2.03f*zoom)*(1-back)+back*new Vector2(ex,ez).magnitude,lift=1.92f+.06f*Rise(350,1750,age);
            aim=Vector3.Lerp(aim,new Vector3(feet.x,floorY+lift,feet.z),1-back);
            eye=new Vector3(feet.x+Sin(az)*range,eye.y*back+(1-back)*(floorY+1.02f+1.57f*zoom),feet.z-Cos(az)*range);roll=0;
        }
        view.transform.position=eye;view.transform.LookAt(aim);if(roll!=0)view.transform.Rotate(0,0,roll*Rad2Deg,Space.Self);
        // world.js:1394-1396: the FOV kicks go with reduced motion.
        float wide=first?72+(strong?(Ms(p,"dash")>now-240||Ms(p,"slide")>now-300?9:5*Min(1,Num(p,"run")/1000))+(Ms(p,"boost")>now?6:0)+(Yes(p,"hook")||Ms(p,"launch")>now-500?9:0):0):59;
        if(strong&&Yes(p,"bounce")&&Ms(p,"bounce")>now-650)wide+=7*(1-Rise(100,650,now-Ms(p,"bounce")));
        fovNow+=(wide+pulse*8-fovNow)*Min(1,dt*10);view.fieldOfView=fovNow;view.nearClipPlane=first?.08f:.19f;
        Shader.SetGlobalVector("_SightTarget",first?Vector4.zero:new Vector4(feet.x,feet.y+.82f,feet.z,1));
    }
    // Both room maps provide hand materials.
    bool Hands=>firstPerson&&Presentation!=null;
}
