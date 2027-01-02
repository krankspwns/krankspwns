using System.Collections;
using System.IO;
using UnityEngine;
using UnityEngine.Rendering;

public partial class Encounter : MonoBehaviour
{
    readonly string[] names = { "Fox", "Panda", "Rabbit" };
    readonly VaultModel[] party = new VaultModel[3];
    readonly Vector3[] start = { new(1.75f,.15f,-1.7f), new(3,.15f,-1), new(-3.35f,.15f,-1.5f) };
    readonly Vector3 center = new(-.95f,.15f,.8f);
    VaultModel boss;
    Camera view;
    LineRenderer ring;
    int active, hp, armor;
    float clock, jump, height, dash, attack, flash, step, impact;
    Vector3 direction, push;
    const float Radius = 3.05f, Windup = 1.59f;
    bool Playing => hp > 0 && armor > 0;

    bool building;
#if UNITY_WEBGL && !UNITY_EDITOR
    [System.Runtime.InteropServices.DllImport("__Internal")] static extern void VaultBootStep(int stage);
#endif
    IEnumerator Start()
    {
        view = new GameObject("Camera").AddComponent<Camera>();
        view.tag = "MainCamera";
        view.clearFlags = CameraClearFlags.SolidColor;
        view.backgroundColor = new Color(.58f,.82f,1);
        view.fieldOfView = 27;
        var sun = new GameObject("Afternoon").AddComponent<Light>();
        sun.type = LightType.Directional;
        sun.shadows = LightShadows.Soft;
        sun.color = new Color(1,.94f,.82f);
        sun.intensity = 1.1f;
        sun.transform.rotation = Quaternion.LookRotation(new Vector3(6,-9,5));
        RenderSettings.sun = sun;
        VaultModel.enhanced=GraphicsSettings.currentRenderPipeline.name=="EnhancedPipeline";
        Debug.Log("Vault render profile: "+GraphicsSettings.currentRenderPipeline.name+" / enhanced="+VaultModel.enhanced);
        VaultModel.ResetTemplates();
        inRoom=!LabMode&&Refined&&(Arg("-room")||automation!=""||Application.isMobilePlatform);
        VaultModel.polish=Polished;
        Shader.SetGlobalFloat("_Refine",Refined?1:0);
        if(Polished){
            VaultModel.enhanced=true;
            Garden.Prepare();
            Configure(FullLook && (!Refined||preset!="balanced") && !System.Array.Exists(System.Environment.GetCommandLineArgs(),a=>a=="-balanced"));
            fx=new Feedback();
        }
#if UNITY_WEBGL && !UNITY_EDITOR
        int originalMask=view.cullingMask;
        if(Online&&Classic){
            building=true;
            view.enabled=false;
            VaultBootStep(1);
            yield return null;
            // Warm the render pipeline separately from the first player update.
            view.cullingMask=0;
            view.enabled=true;
            yield return null;
            classicMap=VaultModel.EmptyCourt();
            yield return classicMap.BuildCourt();
            VaultBootStep(2);
            yield return null;
        }
#endif
        if (Classic) LoadClassic();
        else
        {
            new VaultModel("court").root.position = Vector3.zero;
            new VaultModel("vault").root.position = new Vector3(0,2.15f,34.5f);
        }
#if UNITY_WEBGL && !UNITY_EDITOR
        if(building){
            yield return null; // sky
            view.transform.position=new Vector3(0,2,-7);
            view.transform.LookAt(new Vector3(0,1,0));
            view.cullingMask=originalMask;
            yield return null; // court and shadow passes
            view.enabled=false;
        }
#endif
        boss = new VaultModel("golden");
        for (int i=0; i<party.Length; i++){
            if(building)yield return null;
            party[i] = new VaultModel(names[i].ToLowerInvariant());
        }
        ring = new GameObject("Titan Smash").AddComponent<LineRenderer>();
        ring.loop = true;
        ring.positionCount = 100;
        ring.sharedMaterial = new Material(Resources.Load<Shader>("VaultTint"));
        ring.sharedMaterial.SetFloat("_Glow", 2);
        ring.shadowCastingMode = ShadowCastingMode.Off;
        if(Polished) BindMotion();
        if(Refined)ProbeCourt();
        ResetFight();
        if (LabMode) { yield return Lab(); yield break; }
        if(Online){
            InitializeRoom();
#if UNITY_WEBGL && !UNITY_EDITOR
            if(building){
                LoadScreen();
                yield return null;
                if(items==null&&Presentation!=null)
                    foreach(var step in ItemSteps())yield return null;
                if(link==null){
                    if(!podiumReady&&Presentation!=null){
                        HdStage.Prepare(Presentation);
                        podiumReady=true;
                        yield return null;
                    }
                    LobbyStage(null);
                    yield return null;
                }
                view.enabled=true;
                yield return null;
                building=false;
            }
            yield return new WaitForEndOfFrame();
            VaultBootStep(3);
            Debug.Log("Vault browser entry ready");
#endif
            yield break;
        }
        yield return new WaitForEndOfFrame();
#if UNITY_EDITOR
        Capture();
#endif
    }

    void Capture()
    {
        var folder = Path.GetFullPath(Path.Combine(Application.dataPath,"../../Comparison"));
        Directory.CreateDirectory(folder);
        ScreenCapture.CaptureScreenshot(Path.Combine(folder,"Unity.png"));
    }

    void ResetFight()
    {
        orbit=0; overview=false; view.fieldOfView=27;
        active = 0;
        hp = 100;
        armor = 150;
        clock = jump = height = dash = attack = flash = step = impact = 0;
        direction = Vector3.forward;
        push = Vector3.zero;
        ring.enabled = false;
        boss.root.SetPositionAndRotation(center, Quaternion.Euler(0,-32,0));
        for (int i=0; i<3; i++)
        {
            var spawn=start[i];
            if (Classic) spawn.y=ClassicFootY(spawn);
            party[i].root.SetPositionAndRotation(spawn,Quaternion.Euler(0,i==2?-48:50,0));
            Pose(party[i],0,0);
        }
        Arms(0);
        view.transform.position = new Vector3(0,4.6f,-13.4f);
        view.transform.LookAt(new Vector3(0,2.02f,0));
        if(Polished)ResetMotion();
    }

    static void Pose(VaultModel model, float stride, float punch)
    {
        model.Joint("Leg_L").localRotation = Quaternion.Euler(stride,0,0);
        model.Joint("Leg_R").localRotation = Quaternion.Euler(-stride,0,0);
        model.Joint("Arm_L").localRotation = Quaternion.Euler(-stride,0,0);
        model.Joint("Arm_R").localRotation = Quaternion.Euler(stride+98*punch,0,0);
        model.Joint("Torso").localRotation = Quaternion.Euler(-12*punch,25*punch,0);
    }

    void Arms(float lift)
    {
        var q = Quaternion.Euler(143*lift,0,0);
        boss.Joint("Upper arm -1").localRotation = q;
        boss.Joint("Upper arm 1").localRotation = q;
        boss.Joint("Chest").localRotation = Quaternion.Euler(12*lift-25*impact,0,0);
    }

    void Update()
    {
        if(building)return;
        if (LabMode) return;
        if(Online){RoomFrame();return;}
        if(Polished){walk=Input.GetKey(KeyCode.LeftControl);if(Input.GetKeyDown(KeyCode.F2))Configure(!high);}
        if (Input.GetKeyDown(KeyCode.P)) Capture();
        if (Input.GetKeyDown(KeyCode.R)) ResetFight();
        float x = (Input.GetKey(KeyCode.D)?1:0) - (Input.GetKey(KeyCode.A)?1:0);
        float z = (Input.GetKey(KeyCode.W)?1:0) - (Input.GetKey(KeyCode.S)?1:0);
        if (Input.GetKeyDown(KeyCode.M)) overview=!overview;
        orbit+=((Input.GetKey(KeyCode.E)?1:0)-(Input.GetKey(KeyCode.Q)?1:0))*110*Time.deltaTime;
        var input = Quaternion.Euler(0,overview?0:orbit,0)*new Vector3(x,0,z).normalized;
        int pick=-1;
        for (int i=0;i<3;i++) if(Input.GetKeyDown((KeyCode)((int)KeyCode.Alpha1+i)))pick=i;
        Advance(Time.deltaTime,input,pick,Input.GetKeyDown(KeyCode.LeftShift),Input.GetKeyDown(KeyCode.Space),Input.GetMouseButton(0)||Input.GetKey(KeyCode.F));
    }
    void Advance(float dt,Vector3 input,int pick,bool sprint,bool leap,bool hit)
    {
        if (!Playing) {
            if(Polished) {
                float decay=Mathf.Min(.12f,dt);
                sceneTime+=decay;
                flash=Mathf.Max(0,flash-decay);impact=Mathf.Max(0,impact-decay/.41f);
                Chase(party[active].root.position,decay);DrawPolish(decay,sceneTime,false);
            }
            return;
        }
        for (int i=0; i<3; i++)
        {
            if (pick!=i || i==active) continue;
            if(Polished) rigs[active].Stand();
            Pose(party[active],0,0);
            var other = party[i].root;
            var old = party[active].root;
            var pos = old.position;
            if(Polished)other.rotation=old.rotation;
            old.position = other.position;
            other.position = pos;
            active = i;
        }
        if(Polished){StepPolished(dt,input,sprint,leap,hit);return;}
        Transform player = party[active].root;
        if (input.sqrMagnitude>0 && dash<=.68f) direction = input.normalized;
        if (sprint && dash<=0) dash=.86f;
        if (leap && height<=0) jump=7;
        jump-=18*dt;
        height=Mathf.Max(0,height+jump*dt);
        if (height==0) jump=0;
        dash-=dt;
        attack-=dt;
        flash-=dt;
        impact=Mathf.Max(0,impact-3*dt);
        Vector3 delta = player.position-center;
        delta.y=0;
        delta += ((dash>.68f?direction*14:input*5)+push)*dt;
        push *= Mathf.Exp(-6*dt);
        if (delta.magnitude<1.65f) delta = (delta.sqrMagnitude<.001f?Vector3.back:delta.normalized)*1.65f;
        if (Classic)
        {
            Vector3 p=Constrain(player.position,center+delta);
            delta=p-center;
            delta.y=0;
            player.position=p+Vector3.up*(ClassicFootY(p)+height);
        }
        else
        {
            delta=Vector3.ClampMagnitude(delta,8);
            player.position=center+delta+Vector3.up*height;
        }
        if (hit && attack<=0)
        {
            attack=.42f;
            if (delta.magnitude<=3 && height<1.5f)
            {
                armor=Mathf.Max(0,armor-15);
                flash=.13f;
            }
        }
        if (attack>.12f || input.sqrMagnitude>0)
            player.rotation=Quaternion.RotateTowards(player.rotation,Quaternion.LookRotation(attack>.12f?delta:-direction),dt*920);
        step+=dt*13;
        Pose(party[active],Mathf.Sin(step)*input.magnitude*28,Mathf.Sin(Mathf.PI*Mathf.Clamp01(attack/.42f)));
        boss.root.rotation=Quaternion.RotateTowards(boss.root.rotation,Quaternion.LookRotation(-delta),dt*150);
        boss.root.position=center+Vector3.up*(flash>0?.07f:0);
        if (armor==0)
        {
            ring.enabled=false;
            boss.root.localRotation*=Quaternion.Euler(-45,0,0);
            return;
        }
        clock+=dt;
        float t=Mathf.Clamp01((clock-1.7f)/Windup);
        Arms(Mathf.SmoothStep(0,1,t*1.5f)*(1-Mathf.SmoothStep(0,1,(t-.86f)/.14f)));
        if (t>=1)
        {
            clock=0;
            impact=1;
            if (delta.magnitude<=Radius && height<.55f && dash<=.68f)
            {
                hp=Mathf.Max(0,hp-25);
                push=delta.normalized*15;
            }
        }
        ring.enabled=t>0 || impact>0;
        if (ring.enabled)
        {
            ring.startColor=ring.endColor=new Color(1,.34f*(1-t),.025f);
            ring.widthMultiplier=.045f+.1f*t;
            float radius=impact>0?Radius*(1-impact):Radius;
            for (int i=0;i<ring.positionCount;i++)
                ring.SetPosition(i,center+Vector3.up*.13f+Quaternion.Euler(0,i*3.6f,0)*Vector3.right*radius);
        }
        if (Classic) { FollowClassic(player.position,dt); return; }
        Vector3 target = new Vector3(0,2.02f,0)+(player.position-start[0])*.45f;
        target.y=2.02f;
        float distance = Mathf.Max(13.4f, (player.position-center).magnitude*2.3f);
        view.transform.position=Vector3.Lerp(view.transform.position,target+new Vector3(0,distance*.193f,-distance),1-Mathf.Exp(-6*dt));
        view.transform.LookAt(target);
    }

    void OnGUI()
    {
        if (LabMode) return;
        if(Online)return; // the match screen is drawn after the camera, in LateUpdate
        GUI.matrix=Matrix4x4.Scale(Vector3.one*(Screen.width/1100f));
        GUI.Box(new Rect(22,18,185,30),names[active]+"   •   "+hp+" / 100 HP");
        GUI.Box(new Rect(415,18,270,30),"GOLDEN GUARDIAN     "+armor+" / 150");
        GUI.Box(new Rect(888,18,190,30),clock>1.7f?"TITAN SMASH   •   Jump!":"1 Fox    2 Panda    3 Rabbit");
        if (!Playing) GUI.Box(new Rect(410,170,280,42),(armor==0?"Vault secured":"Knocked out")+"   •   R to replay");
    }

    // A phone's browser gets the web's full look, as the website gives it; the phone apps start with the Balanced one.
#if UNITY_WEBGL && !UNITY_EDITOR
    const bool FullLook=true;
#else
    static bool FullLook=>!Application.isMobilePlatform;
#endif
}
