#if UNITY_5_3_OR_NEWER
using UnityEngine;
using System.Linq;
// The night walking stick and the "Use power" sheet, as on the web.
public sealed partial class PartyTable {
    const string PowerSheet="Use Power";
    static readonly int stickHint="Train night stick".GetHashCode();
    bool stickHeld;
    Vector2 stickMouse,nightPush;
    Texture2D stickArt;
    // A mouse can hold the stick. Thumbs are read in WalkCabin and AnimateTrain.
    void NightStick(Vector2 at,float radius,Vector2 push){
        int id=GUIUtility.GetControlID(stickHint,FocusType.Passive);
        var e=Event.current;
        void Aim()=>stickMouse=Vector2.ClampMagnitude((e.mousePosition-at)/(radius*.7f),1);
        switch(e.GetTypeForControl(id)){
            case EventType.MouseDown:
                if(e.button==0&&Input.touchCount==0&&GUIUtility.hotControl==0&&sheet==null&&Vector2.Distance(e.mousePosition,at)<radius){GUIUtility.hotControl=id;stickHeld=true;Aim();e.Use();}
                break;
            case EventType.MouseDrag:if(stickHeld){Aim();e.Use();}break;
            case EventType.MouseUp:if(stickHeld){GUIUtility.hotControl=0;stickHeld=false;stickMouse=Vector2.zero;e.Use();}break;
            case EventType.Repaint:
                if(stickHeld&&!Input.GetMouseButton(0)){if(GUIUtility.hotControl==id)GUIUtility.hotControl=0;stickHeld=false;stickMouse=Vector2.zero;}
                if(!stickArt){
                    const int n=220;stickArt=new Texture2D(n,n,TextureFormat.RGBA32,false,GuiTone.Plain){wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
                    var px=new Color[n*n];
                    for(int i=0;i<px.Length;i++){
                        float d=Vector2.Distance(new Vector2(i%n+.5f,i/n+.5f),new Vector2(n/2f,n/2f)),ring=Mathf.Clamp01(2.6f-Mathf.Abs(d-107)),disc=Mathf.Clamp01(108-d)*.34f;
                        var c=Color.Lerp(new Color(.03f,.07f,.11f,disc),new Color(.93f,.87f,.72f,.3f),ring);px[i]=c;
                    }
                    stickArt.SetPixels(px);stickArt.Apply();
                }
                GUI.DrawTexture(new Rect(at.x-radius,at.y-radius,radius*2,radius*2),stickArt);
                float knob=radius*.42f;var k=at+Vector2.ClampMagnitude(push,1)*(radius-knob);
                Fill(new Rect(k.x-knob,k.y-knob,knob*2,knob*2),0xe9d3a2,knob,.72f);
                break;
        }
    }
    // What your role can do from its own cabin. Everything else has its own button.
    static bool PowerChoice(string a)=>a is "Pass night action" or "Skip medicine"||a.Split(' ')[0] is "check" or "guard" or "post" or "cover" or "manifest" or "pill" or
        "block" or "disguise" or "frame" or "gag" or "watch" or "glimpse" or "lock" or "signal" or "Heal" or "Poison";
    // Things to do while waiting: listening at the door, and the climb, guess and whisper of someone who is out.
    static readonly (string action,string label,int icon)[] Pastimes={("Listen at door","Listen",SCOPE),("Ghost climb","Climb",HOME),("Resume climb","Climb",HOME),("Reveal role","Reveal",LENS),("Ghost guess","Guess",MASK),("Ghost whisper","Whisper",MAIL)};
    bool NightExtras(){
        float x=45;
        if(state.options.Any(PowerChoice)){if(Signal(x,150,58,BOLT,"Use power")){ShowSheet(PowerSheet);return true;}x+=96;}
        var s=Room;
        if(s!=null&&s.Int("nightPhase")==2&&s.Map("me").Flag("alive")&&s.Map("me").Text("group")=="saboteur"){if(Signal(x,150,58,MASK,"Story",false)){ShowSheet(StorySheet);return true;}x+=84;}
        foreach(var (action,label,icon) in Pastimes)if(FindChoice(action)>=0){if(SignalChoice(action,x,150,58,icon,label,false))return true;x+=84;}
        return false;
    }
    static string PowerName(string a){
        int cut=a.IndexOf(' ');string verb=cut<0?a:a.Substring(0,cut),who=cut<0?"":a.Substring(cut);
        return a is "Pass night action" or "Skip medicine"?"Do nothing tonight":(verb switch{
            "check"=>"Check","guard"=>"Guard","post"=>"Watch","cover"=>"Protect","manifest"=>"Follow","pill"=>"Sleeping pill for",
            "block"=>"Block","disguise"=>"Disguise as","frame"=>"Frame","gag"=>"Silence","watch"=>"Watch the attack","glimpse"=>"Glimpse two faces",
            "lock"=>"Lock my door","signal"=>"Send a signal",_=>verb})+who;
    }
    static int PowerIcon(string a)=>a.Split(' ')[0] switch{"Heal" or "pill"=>KIT,"Poison"=>15,"check" or "manifest"=>LENS,"post" or "watch" or "glimpse"=>SCOPE,"guard" or "cover" or "lock"=>SHIELD,"Pass" or "Skip"=>HOME,_=>BOLT};
    void DrawPowers(){
        var s=RoomWeb.Current?.state;
        var picks=state.options.Where(PowerChoice).ToArray();
        int rows=(picks.Length+2)/3;float tall=Mathf.Min(44,(250f-rows*6)/Mathf.Max(1,rows)),high=78+rows*(tall+6)+14;
        var box=new Rect(132,195-high/2,580,high);
        Fill(new Rect(0,0,844,390),0x030711,0,.7f);
        Tile(box,0x1c2d42,0x6d6a52,24);
        string role=RoleTitle(s.Map("me").Text("role"));
        Bold(new Rect(box.x+28,box.y+14,440,40),role.Length>0?role:PowerSheet,24,0xfbe3bd,TextAnchor.MiddleLeft);
        var close=new Rect(box.xMax-54,box.y+14,38,38);Glass(close,2);Icon(new Rect(close.x+8,close.y+8,22,22),CROSS);
        if(Press(close)||Event.current.type==EventType.KeyDown&&Event.current.keyCode==KeyCode.Escape||picks.Length==0){sheet=null;return;}
        for(int i=0;i<picks.Length;i++){
            var r=new Rect(box.x+24+i%3*179,box.y+66+i/3*(tall+6),174,tall);
            bool hit=WebButton(r,"",picks[i].StartsWith("Poison")?0x4a2338:picks[i]=="Heal"?0x1f5a4c:0x29344a,Ice,13);
            Icon(new Rect(r.x+8,r.center.y-13,26,26),PowerIcon(picks[i]));
            Bold(new Rect(r.x+38,r.y,r.width-44,r.height),Short(PowerName(picks[i]),22),13,0xffffff,TextAnchor.MiddleLeft);
            if(hit&&!waiting){sheet=null;Send(FindChoice(picks[i]));return;}
        }
    }
    // The web's listening card: flip for a place at the door, or rub the coin for another try.
    Vector2 earAt;
    void DrawListen(System.Collections.Generic.Dictionary<string,object> s){
        var coin=s.Map("me").Map("listen");
        DrawListen(coin.List("flips")?.Count??0,coin.Int("bonus"),coin.Flag("heads"),coin.Flag("sharp"));
    }
    void DrawListen(int thrown,int bonus,bool heads,bool sharp){
        int left=2+bonus-thrown;
        int rub=System.Array.FindIndex(state.options,o=>o.StartsWith("Rub "));bool rubbing=rub>=0;
        string head=sharp?"Sharp ears tonight.":heads?"Heads! You’re listening tonight.":rubbing?bonus>0?"Rub harder for one last flip.":"Rub the coin for luck.":left<=0?"Tails again. You dozed off.":thrown>0?"Tails. Try once more?":"Flip a coin to stay awake.";
        string note=sharp?"Footsteps will narrow to the nearest cabins, and you’ll hear which side a lock clicks.":heads?"Hold to lean in, let go to ease off. Stay in the green.":
            rubbing?"Tap the coin to earn "+(bonus>0?"a fourth":"a third")+" flip.":left<=0?"You won’t hear anything tonight.":"Heads: you listen for footsteps tonight."+(bonus>0?" One lucky flip left.":thrown>0?"":" You get two tries.");
        Fill(new Rect(0,0,844,390),0x030711,0,.55f);
        var box=new Rect(162,112,520,176);
        Tile(box,heads?0x1f2f3a:0x252a44,heads?0x7fe0b3:0x8a7748,20);
        var close=new Rect(box.xMax-50,box.y+12,36,36);Glass(close,2);Icon(new Rect(close.x+8,close.y+8,20,20),CROSS);
        if((Press(close)||Event.current.type==EventType.KeyDown&&Event.current.keyCode==KeyCode.Escape)&&!waiting){Send(FindChoice("Back"));return;}
        var c=new Vector2(box.x+74,box.center.y);
        float d=rubbing&&!reduce?88+2*Mathf.Sin(Time.unscaledTime*5):88;
        Fill(new Rect(c.x-d/2,c.y-d/2,d,d),0x7a4c14,d/2);Fill(new Rect(c.x-d/2+3,c.y-d/2+3,d-6,d-6),0xe9b84a,d/2-3);
        Fill(new Rect(c.x-d*.37f,c.y-d*.37f,d*.74f,d*.74f),0xfff0b4,d*.37f);Fill(new Rect(c.x-d*.35f,c.y-d*.35f,d*.7f,d*.7f),0xdba63a,d*.35f);
        Icon(new Rect(c.x-22,c.y-22,44,44),heads||thrown==0?SCOPE:HOME);
        float x=box.x+144;
        Bold(new Rect(x,box.y+18,300,16),"LISTEN AT YOUR DOOR",11,0xf0c878,TextAnchor.MiddleLeft);
        Bold(new Rect(x,box.y+36,310,28),head,19,0xfff3d6,TextAnchor.MiddleLeft);
        Words(new Rect(x,box.y+64,356,40),note,13,0xc9cfe0,TextAnchor.UpperLeft);
        if(state.balance!=null){
            bool lean=GUI.RepeatButton(new Rect(x,box.y+128,210,36),GUIContent.none,GUIStyle.none)||Input.GetKey(KeyCode.Space);
            if(Event.current.type==EventType.Repaint){
                var (needle,done)=state.balance(Time.unscaledDeltaTime,lean);earAt=new Vector2(needle,done);
                if(done>=1&&!waiting&&state.localRoom)Send(-4);
            }
            bool quiet=earAt.x>=.38f&&earAt.x<=.62f;
            Fill(new Rect(x,box.y+100,350,12),0x10162a,6);Fill(new Rect(x+350*.38f,box.y+100,350*.24f,12),0x2f9e66,3,quiet?1:.6f);
            Fill(new Rect(x+350*earAt.x-3,box.y+96,6,20),0xffe3a0,3);
            Fill(new Rect(x,box.y+118,350,4),0x10162a,2);if(earAt.y>.01f)Fill(new Rect(x,box.y+118,350*earAt.y,4),0x7fe0b3,2);
            Fill(new Rect(x,box.y+128,210,36),lean?0xc9922f:0xe3b04b,11);Bold(new Rect(x,box.y+128,210,36),"Hold to lean in",15,Navy);
        }else if(rubbing){
            var parts=state.options[rub].Split(' ');float done=float.Parse(parts[1]),need=float.Parse(parts[3]);
            Fill(new Rect(x,box.y+122,300,22),0x10162a,11);if(done>0)Fill(new Rect(x,box.y+122,Mathf.Max(22,300*done/need),22),0xe9b84a,11);
            Bold(new Rect(x,box.y+122,300,22),parts[1]+" / "+parts[3],12,0xffffff);
            if(Press(new Rect(c.x-44,c.y-44,88,88))&&!waiting){Buzz(8);Send(rub);return;}
        }else if(FindChoice("Flip")>=0&&WebButton(new Rect(x,box.y+114,210,42),bonus>0&&thrown>=2?"Flip your lucky coin":thrown>0?"Flip again (1 left)":"Flip the coin",0xe3b04b,Navy,15)&&!waiting){TrainPlay("coin");Send(FindChoice("Flip"));}
    }
    partial void SoundFace(Rect r,ref bool drawn,ref bool hit){
        if(!state.train)return;
        drawn=true;hit=WebButton(r,"");
        Icon(new Rect(r.center.x-15,r.center.y-15,30,30),muted?23:21);
    }
}
#endif
