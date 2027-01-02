#if UNITY_5_3_OR_NEWER
using UnityEngine;
using System.Collections.Generic;

// Joker Bomb's 3D arena: the camera, the runners, the
// Joker, the stands and the pies. BombCasino.cs builds the place itself. Included in the Joker Bomb and arcade players.
public sealed partial class PartyTable {
    BombScene bomb;
    Transform bombRoot,bombCarousel,bombClosing,bombPads;
    Camera bombCam;
    readonly Dictionary<Color,Material> bombPaint=new();
    BombRunner[] runners;
    readonly List<JokerHead> bombJokers=new();
    readonly List<Transform> bombPeels=new(),bombPies=new(),bombSplats=new();
    readonly List<(Transform t,float born,float life,Vector3 v,float size)> bombBits=new();
    float bombYaw,bombPitch=22,bombShake,bombTickAt,bombLaughAt;
    Vector2 bombStick;
    readonly BombTouch bombTouch=new();
    float bombLooked,bombPassAsk,bombPassHit=-9,bombSwap=-9;
    bool bombHeld;
    int bombSeen;
    string bombToss="pie";
    AudioSource bombAudio;
    AudioClip bombTick,bombLaugh,bombBoom,bombPass,bombSplat,bombSlide,bombBoing,bombWhoosh,bombThump,bombBeep,bombGo;
    static readonly Color Tent1=new Color(.72f,.08f,.14f),Tent2=new Color(.96f,.92f,.82f),
        JokerPurple=new Color(.45f,.16f,.62f),JokerGreen=new Color(.32f,.82f,.32f);

    Material BombPaint(Color tint){
        if(!bombPaint.TryGetValue(tint,out var paint)){
            paint=new Material(Resources.Load<Shader>("StageMetal")){color=tint};bombPaint.Add(tint,paint);
        }
        return paint;
    }
    Transform BombShape(Transform parent,Vector3 at,Vector3 size,Color tint,PrimitiveType type=PrimitiveType.Cube){
        var o=GameObject.CreatePrimitive(type);
        Destroy(o.GetComponent<Collider>());
        o.transform.SetParent(parent,false);o.transform.localPosition=at;o.transform.localScale=size;
        o.GetComponent<Renderer>().sharedMaterial=BombPaint(tint);
        return o.transform;
    }
    static Vector3 ArenaPoint(double x,double z,float y=0)=>new Vector3((float)x,y,(float)z);
    AudioClip BombClip(string name,float[] s){var c=AudioClip.Create(name,s.Length,1,BombSounds.Rate,false);c.SetData(s,0);return c;}
    void BombSound(AudioClip clip,float volume){if(bombAudio&&clip&&!muted&&!privacy.Hidden)bombAudio.PlayOneShot(clip,volume);}

    void BuildBomb(){
        var a=bomb.match.arena;
        bombRoot=new GameObject("Joker Bomb arena").transform;
        bombRoot.position=new Vector3(0,2000,0);
        bombCam=new GameObject("Arena camera").AddComponent<Camera>();
        bombCam.transform.SetParent(bombRoot,false);
        bombCam.clearFlags=CameraClearFlags.SolidColor;bombCam.depth=cam.depth+1;
        bombCam.fieldOfView=60;bombCam.nearClipPlane=.1f;bombCam.farClipPlane=160;
        bombCam.backgroundColor=NightSky;
        float ring=(float)a.ring;
        // Everything that never moves, joined by colour once it is all in place.
        var set=BombGroup("Scenery",bombRoot);
        BuildCasino(set);
        BombMerge(set);BombMerge(bombPads);
        BuildCrowd(ring,bomb.match.players.Length);BuildCards();
        // The arena covers the whole screen, so the table behind it need not be drawn.
        cam.enabled=false;
        runners=new BombRunner[bomb.match.players.Length];
        for(int i=0;i<runners.Length;i++)runners[i]=new BombRunner(bomb.match.players[i].actor,bombRoot,BombShade());
        BuildPowers();BuildHand();
        bombYaw=0;bombSeen=bomb.match.events.Count>0?bomb.match.events[bomb.match.events.Count-1].seq:0;
        var me=bomb.Place(bomb.me);
        // Face the middle of the ring at the start.
        bombYaw=Mathf.Atan2(-(float)me.x,-(float)me.z)*Mathf.Rad2Deg;
        if(!bombAudio){
            bombAudio=gameObject.AddComponent<AudioSource>();bombAudio.playOnAwake=false;bombAudio.spatialBlend=0;
            // Ticks and laughs come from the Joker's side.
            bombTickAudio=gameObject.AddComponent<AudioSource>();bombTickAudio.playOnAwake=false;bombTickAudio.spatialBlend=0;
            bombArrow=ArrowTexture();bombStickRing=StickTexture(false);bombStickKnob=StickTexture(true);
            bombTick=BombClip("Joker tick",BombSounds.Tick());bombLaugh=BombClip("Joker laugh",BombSounds.Laugh());
            bombBoom=BombClip("Joker blast",BombSounds.Boom());bombPass=BombClip("Joker pass",BombSounds.Pass());
            bombSplat=BombClip("Pie",BombSounds.Splat());bombSlide=BombClip("Peel",BombSounds.Slide());bombBoing=BombClip("Trampoline",BombSounds.Boing());
            bombWhoosh=BombClip("Dodge",BombSounds.Whoosh());bombThump=BombClip("Missed",BombSounds.Thump());
            bombBeep=BombClip("Count",BombSounds.Beep(660,.16));bombGo=BombClip("Go",BombSounds.Beep(1320,.4));
            bombChime=BombClip("Shield",BombSounds.Chime());bombPoof=BombClip("Vanish",BombSounds.Poof());bombSpring=BombClip("Long arm",BombSounds.Spring());
            bombCold=BombClip("Freeze",BombSounds.Cold());bombShatter=BombClip("Ice breaks",BombSounds.Shatter());bombPing=BombClip("Return",BombSounds.Ping());bombFlick=BombClip("Card",BombSounds.Flick());
        }
    }
    void ClearBomb(){
        if(runners!=null)foreach(var r in runners)r.Dispose();
        runners=null;
        if(bombRoot){bombRoot.gameObject.SetActive(false);Destroy(bombRoot.gameObject);}
        foreach(var paint in bombPaint.Values)Destroy(paint);
        bombPaint.Clear();bombJokers.Clear();bombPeels.Clear();bombPies.Clear();bombSplats.Clear();bombBits.Clear();bombFlashes.Clear();
        foreach(var mesh in bombMeshes)Destroy(mesh);
        bombMeshes.Clear();
        Destroy(bombGlowBall);Destroy(bombGlowFlat);Destroy(bombShade);Destroy(bombAimPaint);bombShade=bombAimPaint=null;bombShadeMesh=null;
        ClearCrowd();if(cam)cam.enabled=true;
        ClearTwist();ClearPowers();bombSay=null;bombClosing=bombAimRing=bombCarousel=bombMyPie=bombMyPeel=null;bombOut=99;bombShake=0;
    }
    // Fingers or the mouse, in table units. Cancelled touches are left out, so they let go without a tap.
    void ReadBombPointers(bool alive){
        var d=Display();
        void Read(int id,Vector2 p,bool began,bool ended)=>bombTouch.Pointer(id,(p.x-d.x)/d.scale,(Screen.height-p.y-d.y)/d.scale,began,ended,alive);
        if(Input.touchCount>0){
            for(int i=0;i<Input.touchCount;i++){
                var finger=Input.GetTouch(i);
                if(finger.phase!=TouchPhase.Canceled)Read(finger.fingerId,finger.position,finger.phase==TouchPhase.Began,finger.phase==TouchPhase.Ended);
            }
        }else if(Input.GetMouseButton(0)||Input.GetMouseButtonUp(0))
            Read(-1,Input.mousePosition,Input.GetMouseButtonDown(0),Input.GetMouseButtonUp(0));
    }
    // Aiming from the stands. The Throw pad is a small map of the ring as you see it:
    // sideways is the direction, and up is further and higher. Letting go throws.
    Vector3 bombAim;
    Vector2? bombKeys;
    bool bombAiming;
    void AimBomb(float dt){
        var aim=new Vector2((float)bombTouch.aimX,(float)bombTouch.aimY);
        bool go=bombTouch.thrown;
        bombAiming=bombTouch.aiming;
        // At a desk: hold Space, steer with the same keys, and let go.
        if(Input.GetKeyDown(KeyCode.Space))bombKeys=new Vector2(0,-.5f);
        if(bombKeys!=null&&!bombTouch.running){
            bombKeys=aim=Vector2.ClampMagnitude(bombKeys.Value+bombStick*(dt*1.2f),1);
            bombAiming=Input.GetKey(KeyCode.Space);
            if(!bombAiming){bombKeys=null;go=true;}
        }
        if(bombAiming||go)bombAim=Quaternion.Euler(0,bombYaw,0)*new Vector3(aim.x,0,aim.y)*(float)(bomb.match.edge-BombRules.Body);
        if(go)bombPassAsk=Time.unscaledTime+.3f;
    }
    void BombThrow(double x,double z){
        if(!bomb.Throw(bombToss,x,z))return;
        // Wind up at once. Online, the arm waits for the room before it lets go.
        Tap();BuzzBy(1);bombThrown=bombToss;runners[bomb.me].Throw(ArenaPoint(x,z),0,false);
    }
    partial void UpdateArena(object activity,bool interactive){
        var next=activity as BombScene;
        if(next!=bomb||next!=null&&runners!=null&&runners.Length!=next.match.players.Length){
            ClearBomb();bomb=next;
            if(bomb!=null)BuildBomb();
        }
        if(bomb==null)return;
        float dt=Mathf.Min(.1f,Time.unscaledDeltaTime);
        var me=bomb.Me;DealHand();
        bombStick=Vector2.zero;bool dodge=false;
        // While the hand is open, touches are for the cards.
        if(!interactive||bombHand)bombTouch.Clear();
        else{
            // Keep the joystick by the real edge of a wide screen, clear of any notch.
            {var d=Display();bombTouch.left=(Screen.safeArea.x-d.x)/d.scale;bombTouch.right=(Screen.safeArea.xMax-d.x)/d.scale;}
            bombTouch.canPass=me.alive&&bomb.match.phase=="live";bombTouch.canPower=me.alive&&(bombTouch.canPass||bomb.match.phase=="ready");
            bombTouch.BeginFrame();
            ReadBombPointers(me.alive);
            bombTouch.EndFrame();
            bombYaw+=(float)bombTouch.turn*.18f;
            if(me.alive)bombPitch=Mathf.Clamp(bombPitch+(float)bombTouch.tilt*.1f,8,60);
            if(bombTouch.picked>0){bombToss=bombTouch.picked==1?"pie":"peel";Tap();}
            if(bombTouch.played||bombTouch.canPower&&Input.GetKeyDown(KeyCode.F))PlayCard();
            // A press meant for the button that was there a moment ago does nothing.
            if(bombHeld!=bomb.Holding){bombHeld=bomb.Holding;bombSwap=Time.unscaledTime;}
            bool press=(bombTouch.passed||bombTouch.canPass&&Input.GetKeyDown(KeyCode.Space))&&Time.unscaledTime-bombSwap>.35f;
            if(press)bombPassHit=Time.unscaledTime;
            if(press&&bombHeld)bombPassAsk=Time.unscaledTime+.3f;
            dodge=press&&!bombHeld;
            // Keys still work at a desk, but the game is played with the joystick.
            if(Input.GetKey(KeyCode.Q)){bombYaw-=dt*115;bombLooked=Time.unscaledTime;}
            if(Input.GetKey(KeyCode.E)){bombYaw+=dt*115;bombLooked=Time.unscaledTime;}
            if(Input.GetKey(KeyCode.W)||Input.GetKey(KeyCode.UpArrow))bombStick.y++;
            if(Input.GetKey(KeyCode.S)||Input.GetKey(KeyCode.DownArrow))bombStick.y--;
            if(Input.GetKey(KeyCode.D)||Input.GetKey(KeyCode.RightArrow))bombStick.x++;
            if(Input.GetKey(KeyCode.A)||Input.GetKey(KeyCode.LeftArrow))bombStick.x--;
            bombStick+=new Vector2((float)bombTouch.x,(float)bombTouch.y);
            if(!me.alive&&Input.GetKeyDown(KeyCode.Alpha1))bombToss="pie";
            if(!me.alive&&Input.GetKeyDown(KeyCode.Alpha2))bombToss="peel";
        }
        // The camera swings round after you, so one thumb is enough to play.
        // It waits while the other thumb is looking around.
        if(bombTouch.looking)bombLooked=Time.unscaledTime;
        if(me.alive&&Time.unscaledTime-bombLooked>.5f)bombYaw+=Mathf.Clamp(bombStick.x,-1,1)*dt*80;
        var stick=Vector3.ClampMagnitude(new Vector3(bombStick.x,0,bombStick.y),1);
        var motion=Quaternion.Euler(0,bombYaw,0)*stick;
        if(dodge){
            // With the stick at rest, roll away from the Joker.
            if(motion.magnitude<.2f)motion=NearestThreat(out double from,out _)?Quaternion.Euler(0,bombYaw+(float)from+180,0)*Vector3.forward:runners[bomb.me].Facing*Vector3.forward;
            if(bomb.Dodge(motion.x,motion.z)){Tap();BuzzBy(1);BombRoll(bomb.me);}
            motion=Quaternion.Euler(0,bombYaw,0)*stick;
        }
        bomb.Frame(motion.x,motion.z);
        if(!me.alive&&interactive&&bomb.match.phase=="live")AimBomb(dt);
        else{bombAiming=false;bombKeys=null;}
        // A press a moment too early still counts when they come within reach, and so does letting go just before the arm is ready.
        if(!me.alive){if(Time.unscaledTime<bombPassAsk&&bomb.ThrowCooldown==0){bombPassAsk=0;BombThrow(bombAim.x,bombAim.z);}}
        else if(!bomb.Holding)bombPassAsk=0;
        else if(bombPassAsk>0){
            if(Time.unscaledTime>=bombPassAsk){bombPassAsk=0;bomb.Miss();}
            else if(bomb.Pass()){bombPassAsk=0;Tap();}
        }
        DrawBombWorld(dt);
    }
    void DrawBombWorld(float dt){
        var m=bomb.match;long now=bomb.Now;
        float t=reduce?0:Time.time;
        if(bombCarousel&&!reduce)bombCarousel.localRotation=Quaternion.Euler(0,-Time.time*.6f*Mathf.Rad2Deg,0);
        // Events since the last frame: blasts, passes, splats and jumps.
        int buzz=0;
        foreach(var e in m.events){
            if(e.seq<=bombSeen)continue;
            bombSeen=e.seq;
            if(now-e.t<1000)buzz=Mathf.Max(buzz,BombLook.Buzz(e,bomb.me));
            switch(e.kind){
                case "round":ClearScorch();if(m.twist!=""){BombSound(bombLaugh,.9f);Cheer(.9f);}break;
                case "boom":BombBlast(e.a);Cheer(1.1f);break;
                case "pass":if(e.x>.5&&now-e.t<1000)bombArms.Add((e.a,e.b,Time.time-Mathf.Max(0,(now-e.t)/1000f)));Cheer(.35f);BombSound(bombPass,e.a==bomb.me||e.b==bomb.me?1:.5f);break;
                case "pie":case "peel":{float age=(now-e.t)/1000f;if(age<BombRunner.Toss&&!m.players[e.a].alive)runners[e.a].Throw(ArenaPoint(e.x,e.z),Mathf.Max(0,age),true);break;}
                case "splat":
                    // In a downpour each pie is smaller news, and quieter the further off it lands.
                    if(e.a<0){
                        float far=(ArenaPoint(e.x,e.z)-runners[bomb.me].Position).magnitude;
                        BombSound(bombSplat,Mathf.Lerp(.6f,.08f,far/12));
                        if(far<14)BombBurst(ArenaPoint(e.x,e.z,.2f),4,BombCream);
                        // A puddle of cream that soaks away.
                        var cream=new Color(1,.97f,.9f,.95f);
                        BombGrow(BombGlow("Cream",BombDisc,ArenaPoint(e.x,e.z,BombFloor(e.x,e.z)+.03f),cream),cream,1.9f,.7f,1.35f);
                    }else{BombSound(bombSplat,.8f);BombBurst(ArenaPoint(e.x,e.z,.2f),10,BombCream);}
                    break;
                case "pied":if(e.b<0&&e.a==bomb.me){BombSound(bombThump,.8f);BombSay("Splat!",TwistTint("rain"),true);}break;
                case "power":if(e.a!=bomb.me&&now-e.t<1500)ShowPower(e.a,e.b);break;
                case "chill":if(now-e.t<1500)BombFroze(e);break;
                case "bounce":if(now-e.t<1500)BombReturned(e,now);break;
                case "dodge":if(e.a!=bomb.me&&now-e.t<500)BombRoll(e.a);break;
                case "miss":BombMissed(e);break;
                case "assist":BombAssist(e);break;
                case "duel":Cheer(1);BombSound(bombLaugh,.9f);BombSay("Final two!   The ring is closing in",Gold,true);break;
                case "slip":BombSound(bombSlide,.8f);break;
                case "jump":Cheer(.45f);BombSound(bombBoing,.9f);break;
                case "win":Cheer(1.5f);if(e.a==bomb.me)BombBurst(runners[e.a].Position+Vector3.up*2,30,new[]{Gold,Color.white,JokerGreen});break;
            }
        }
        BuzzBy(buzz);
        for(int i=0;i<runners.Length;i++){
            var p=m.players[i];var r=runners[i];
            if(p.alive){
                var (x,z)=bomb.Place(i);
                float h=(float)bomb.Lift(i);
                r.Skate=m.twist=="ice";
                // Frozen stiff: the pose they were caught in.
                if(m.phase=="live"&&now<p.frozenUntil&&h<.01f){r.Stop(new Vector3((float)x,0,(float)z),BombFloor(x,z));continue;}
                // Trampolines aim across the middle: swing round the wheel's post.
                var around=p.hop==null?Vector3.zero:new Vector3((float)(p.hop.tz-p.hop.fz),0,(float)(p.hop.fx-p.hop.tx)).normalized*(h*.5f);
                r.Run(new Vector3((float)x,h,(float)z)+around,BombFloor(x,z),dt,h>.01f,m.phase=="roundEnd"&&m.winner==i,reduce,now<p.piedUntil,now<p.slipUntil,now<p.missUntil);
            }else{
                // Out players stand in the front row, each in a place of their own.
                float ang=OutSeat(i,runners.Length);
                float rr=(float)m.arena.ring+1.6f;
                r.Sit(new Vector3(Mathf.Cos(ang)*rr,.85f,Mathf.Sin(ang)*rr),dt,reduce);
            }
        }
        BombDrawPowers();
        // The Joker above each holder's head, wilder as the fuse burns.
        while(bombJokers.Count<m.jokers.Count)bombJokers.Add(BuildJoker());
        int wildest=0;
        for(int k=0;k<bombJokers.Count;k++){
            bool on=k<m.jokers.Count;
            if(!on){bombJokers[k].root.gameObject.SetActive(false);continue;}
            var j=m.jokers[k];
            int mood=BombLook.Mood(j.Heat(now));wildest=Mathf.Max(wildest,mood);
            // It hops across to whoever just got it.
            var over=runners[j.holder].Position;
            float leap=j.from<0||reduce?1:Mathf.Clamp01((now-j.passedAt)/240f);
            if(leap<1)over=Vector3.Lerp(runners[j.from].Position,over,leap)+Vector3.up*(.7f*Mathf.Sin(leap*Mathf.PI));
            over=Returning(j.holder)??over;
            bombJokers[k].root.gameObject.SetActive(!InDark(over)&&!Unseen(j.holder));
            PoseJoker(bombJokers[k],over+Vector3.up*(2.05f+(reduce?0:.08f*Mathf.Sin(t*5))),mood,t,BombFloor(over.x,over.z),j.holder==bomb.me);
        }
        // Tick faster and laugh louder as the fuse burns, from the side the danger is on.
        if(m.phase=="live"&&m.jokers.Count>0){
            float close=.45f,side=0;
            if(bomb.Holding)close=1;
            else if(NearestThreat(out double bearing,out double near)){close=.25f+.75f*(float)near;side=.85f*Mathf.Sin((float)bearing*Mathf.Deg2Rad);}
            void Joke(AudioClip clip,float volume){if(bombTickAudio&&clip&&!muted&&!privacy.Hidden){bombTickAudio.panStereo=side;bombTickAudio.PlayOneShot(clip,volume);}}
            if(Time.time>=bombTickAt){Joke(bombTick,close);bombTickAt=Time.time+BombSounds.TickGap(wildest);
                // About to blow, it throbs on every second tick, and so does the phone in your hand.
                bool beat=wildest<2||(bombOffBeat=!bombOffBeat);if(beat)bombBeatAt=Time.time;
                if(bomb.Holding&&beat&&Time.time>=bombPulseAt){BuzzBy(BombLook.Pulse(BombLook.Mood(m.jokers[m.JokerOf(bomb.me)].Heat(now))));bombPulseAt=Time.time+BombLook.PulseGap;}}
            if(wildest>0&&Time.time>=bombLaughAt){Joke(bombLaugh,close*(wildest==1?.6f:1));bombLaughAt=Time.time+(wildest==1?1.9f:1.15f);}
        }
        // Peels, pies in the air and splats.
        BombSync(bombPeels,m.peels.Count,BombPeel);
        for(int k=0;k<m.peels.Count;k++)BombToss(bombPeels[k],m.peels[k].by,ArenaPoint(m.peels[k].x,m.peels[k].z,BombFloor(m.peels[k].x,m.peels[k].z)+.02f),m.peels[k].land,now);
        BombSync(bombPies,m.pies.Count,BombPie);
        for(int k=0;k<m.pies.Count;k++)BombToss(bombPies[k],m.pies[k].by,ArenaPoint(m.pies[k].x,m.pies[k].z,.1f),m.pies[k].land,now);
        HoldThrow();DrawAim();CloseRing();DrawTwist(dt);CountDown();
        TickBombFx(dt);
        // Camera: behind your runner, or high over the ring from the stands.
        var view=bombCam.transform;
        Vector3 focus;
        if(bomb.Me.alive){
            focus=runners[bomb.me].Position+Vector3.up*1.1f;
            view.localRotation=Quaternion.Euler(bombPitch,bombYaw,0);
            // Keep the camera inside the ring wall: near the rim, pull it in
            // along its own line of sight instead of letting it sink into the stands.
            var back=view.localRotation*Vector3.back;
            float boom=6.8f,edge=(float)m.arena.ring-.6f;
            for(int k=0;k<24;k++){
                var at=focus+back*boom;
                if(at.x*at.x+at.z*at.z<=edge*edge||boom<=1.6f)break;
                boom-=.25f;
            }
            view.localPosition=bombEye=focus+back*boom;bombLook=view.localRotation;
        }else{
            BombStandsView(view);
        }
        MoveCards(dt);MoveCrowd(dt,wildest);
        if(bombShake>0){
            bombShake=Mathf.Max(0,bombShake-dt);
            view.localPosition+=Random.insideUnitSphere*bombShake*.35f;
        }
    }
    // Whether a post or card stands between the camera and a point, seen from above.
    bool Hidden(Vector3 from,Vector3 to){
        float dx=to.x-from.x,dz=to.z-from.z,len=dx*dx+dz*dz;
        if(len<1e-4f)return false;
        foreach(var card in bombCards)if(CardBetween(card,from,to))return true;
        foreach(var o in bomb.match.arena.posts){
            float ox=(float)o.x-from.x,oz=(float)o.z-from.z;
            float u=Mathf.Clamp01((ox*dx+oz*dz)/len);
            float cx=from.x+dx*u-(float)o.x,cz=from.z+dz*u-(float)o.z;
            if(u>.02f&&u<.98f&&cx*cx+cz*cz<(float)(o.r*o.r)&&Mathf.Lerp(from.y,to.y,u)<2.6f)return true;
        }
        return false;
    }
    void BombSync(List<Transform> pool,int count,System.Func<Transform> make){
        while(pool.Count<count)pool.Add(make());
        for(int i=0;i<pool.Count;i++)pool[i].gameObject.SetActive(i<count);
    }
    void BombBurst(Vector3 at,int count,Color[] colors){
        if(reduce)count/=3;
        for(int i=0;i<count;i++){
            var bit=BombShape(bombRoot,at,Vector3.one*.22f,colors[i%colors.Length]);
            bombBits.Add((bit,Time.time,.9f,Random.insideUnitSphere*6+Vector3.up*5,.22f));
        }
    }
    int bombPart;float bombPartAt;
    string Called(int seat)=>bomb.match.players[seat].name.Replace(" [Bot]","");
    partial void DrawArena(ref bool playing){
        if(bomb==null||runners==null)return;
        playing=true;
        var m=bomb.match;long now=bomb.Now;
        // Name tags just over heads (over the Joker for a holder). Nearest first;
        // a tag hidden behind a post or card, or that would cover another
        // tag or the score list, is left out.
        var d=Display();
        var camLocal=bombRoot.InverseTransformPoint(bombCam.transform.position);
        float L=(Screen.safeArea.x-d.x)/d.scale,R=(Screen.safeArea.xMax-d.x)/d.scale;
        var drawn=new List<Rect>{new Rect(R-262,76,262,142),new Rect(430,78,420,60)};
        if(BombSaying)drawn.Add(BombSayBox);
        var order=new List<int>();
        for(int i=0;i<runners.Length;i++)order.Add(i);
        order.Sort((a,b)=>(runners[a].Position-camLocal).sqrMagnitude.CompareTo((runners[b].Position-camLocal).sqrMagnitude));
        order.Remove(bomb.me);order.Insert(0,bomb.me);
        foreach(int i in order){
            var p=m.players[i];
            // The camera follows you, so your own tag would only cover the Joker.
            if(i==bomb.me&&p.alive||runners[i].Flying||Unseen(i))continue;
            bool holder=m.JokerOf(i)>=0;
            var head=runners[i].Position+Vector3.up*(holder?3.15f:i==bomb.me?2.15f:1.75f);
            if(p.alive&&i!=bomb.me&&(Hidden(camLocal,head)||Unlit(i)))continue;
            var sp=bombCam.WorldToScreenPoint(bombRoot.TransformPoint(head));
            if(sp.z<0)continue;
            var g=new Vector2((sp.x-d.x)/d.scale,(Screen.height-sp.y-d.y)/d.scale);
            if(g.x<0||g.x>1280||g.y<80||g.y>800)continue;
            string tag=i==bomb.me?Caption("You"):Called(i);
            float wide=Mathf.Max(64,tag.Length*14+26);
            var box=new Rect(g.x-wide/2,g.y-18,wide,36);
            bool clash=false;
            foreach(var r in drawn)if(r.Overlaps(box)){clash=true;break;}
            if(clash)continue;
            drawn.Add(box);
            Fill(box,0x160a24,13,.72f);
            Words(box,tag,24,holder?0xbfff73:i==bomb.me?0xffc857:0xffffff,TextAnchor.MiddleCenter);
        }
        float from=L+12;
        if(state.arcade){if(Button(new Rect(from,12,112,52),Caption(menu!=null&&menu.game!="arcade"?"Back":"Games"))&&!waiting){Send(-3);return;}from+=122;}
        if(state.leavePlusOne>0&&Button(new Rect(from,12,154,52),state.options[state.leavePlusOne-1])){Send(state.leavePlusOne-1);return;}
        float pill=Mathf.Max(288,from+166);
        Fill(new Rect(pill,12,1280-2*pill,52),0x160a24,20,.82f);
        Words(new Rect(pill+14,12,1252-2*pill,52),ClubWords.Banner(bomb.Banner(),language),27,bomb.Holding?0xbfff73:0xffc857,TextAnchor.MiddleCenter);
        if(Button(new Rect(R-124,12,112,52),Caption("Hide"))){CoverTable();return;}
        // How to play your part, for the first seconds of it.
        int part=m.phase!="live"?0:!bomb.Me.alive?3:bomb.Holding?2:1;
        if(part!=bombPart){bombPart=part;bombPartAt=Time.time;}
        if(part>0&&Time.time-bombPartAt<5){
            Fill(new Rect(360,724,560,48),0x160a24,18,.78f);
            Words(new Rect(372,724,536,48),ClubWords.Say(part==1?"Run with the stick. Dodge a pass.":part==2?"Get close, then press Pass.":"Drag Throw to aim, then let go.",language),25,0xffffff,TextAnchor.MiddleCenter);
        }
        // Scores: round wins so far, in the top right under Hide.
        var top=m.Standings();int rows=Mathf.Min(4,top.Length);
        Fill(new Rect(R-252,78,240,rows*32+10),0x160a24,14,.72f);
        for(int k=0;k<rows;k++){
            int s=top[k],ink=s==bomb.me?0xffc857:0xffffff;
            Words(new Rect(R-240,83+k*32,150,32),s==bomb.me?Caption("You"):Called(s),23,ink,TextAnchor.MiddleLeft);
            Words(new Rect(R-100,83+k*32,76,32),m.players[s].wins+" / "+m.WinAt,23,ink,TextAnchor.MiddleRight);
        }
        if(bomb.Holding)DrawBombMood(m.jokers[m.JokerOf(bomb.me)],now);
        else DrawBombDanger();
        if(bomb.Me.alive){if(!bombHand)DrawBombStick();if(m.phase=="live"){if(bomb.Holding)DrawBombPass();else DrawBombDodge();}DrawBombPower();}
        else if(m.phase=="live")DrawBombThrow();
        DrawBombSay();DrawTwistCard();DrawCount();DrawPowerHand();
    }
}
#endif
