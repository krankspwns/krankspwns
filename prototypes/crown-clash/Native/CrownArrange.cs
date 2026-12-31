#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// One hand owns its pointer through clock refreshes. A release requests one
// atomic action, so expiry cannot split a swap into two unrelated taps.
public sealed class CrownArrange {
    public int source {get;private set;}=-1;
    public int target {get;private set;}=-1;
    public bool moving {get;private set;}
    public bool submitted {get;private set;}
    float x,y,start;
    int? owner;
    public bool Begin(int slot,float px,float py,float seconds,int? finger){
        if(slot<0||slot>=7||source>=0||submitted)return false;
        source=slot;x=px;y=py;start=seconds;owner=finger;return true;
    }
    public void Cancel(){
        source=target=-1;moving=submitted=false;owner=null;
    }
    public bool Track(int? finger,bool interrupted){
        if(source<0||submitted)return false;
        if(!interrupted&&owner==finger)return true;
        Cancel();return false;
    }
    public bool Point(int slot,float px,float py,float seconds,int? finger,bool release){
        if(!Track(finger,false))return false;
        float d=(px-x)*(px-x)+(py-y)*(py-y);
        if(owner.HasValue&&seconds-start<.05f){
            if(d>64){Cancel();return false;}
        }else if(d>=36)moving=true;
        target=slot>=0&&slot<7?slot:-1;
        if(!release)return false;
        if(target<0||(source==target)==moving){Cancel();return false;}
        submitted=true;return true;
    }
}

#if UNITY_5_3_OR_NEWER
partial class PartyTable {
    CrownArrange heldCrown;
    int crownControl;
    void CheckCrownCapture(){
        if(heldCrown==null)return;
        if(state.activity==heldCrown&&!privateOpen&&!leave.Open&&!guide.Open&&!privacy.Hidden&&Application.isFocused)return;
        heldCrown.Cancel();heldCrown=null;releaseInput=true;
    }
    void DrawArrangement(CrownArrange hand){
        Rect Slot(int i)=>new Rect(CardArt.CrownCenter(i)-57,390-(state.selected==i?12:0),114,121);
        var e=Event.current;
        var p=e.mousePosition;
        int slot=-1;
        float best=50*50;
        for(int i=0;i<7;i++){
            var r=Slot(i);
            if(r.Contains(p)){slot=i;break;}
            float d=(r.center-p).sqrMagnitude;
            if(hand.source>=0&&d<best){best=d;slot=i;}
        }
        int? finger=null;
        bool interrupted=waiting||Input.touchCount>1||e.rawType==EventType.Ignore;
        if(Input.touchCount==1){
            var touch=Input.GetTouch(0);
            finger=touch.fingerId;
            interrupted|=touch.phase==TouchPhase.Canceled;
        }
        int control=GUIUtility.GetControlID(FocusType.Passive);
        if(e.type==EventType.MouseDown&&e.button==0&&GUIUtility.hotControl==0&&!interrupted&&
           hand.Begin(slot,p.x,p.y,Time.unscaledTime,finger)){
            heldCrown=hand;
            GUIUtility.hotControl=crownControl=control;
            e.Use();
        }else if(heldCrown==hand){
            bool up=e.rawType==EventType.MouseUp&&e.button==0;
            bool lost=!finger.HasValue&&!Input.GetMouseButton(0)&&!Input.GetMouseButtonUp(0)&&!up;
            bool submit=false;
            if(hand.Track(finger,interrupted||lost||GUIUtility.hotControl!=crownControl)&&
               (up||e.type==EventType.MouseDrag&&e.button==0)){
                submit=hand.Point(slot,p.x,p.y,Time.unscaledTime,finger,up);
                e.Use();
            }
            if(hand.source<0||up){
                if(GUIUtility.hotControl==crownControl)GUIUtility.hotControl=0;
                heldCrown=null;
                if(submit){Tap();Send(-2);return;}
            }
        }
        for(int i=0;i<7;i++){
            var r=Slot(i);
            bool selected=state.selected==i||hand.moving&&hand.target==i;
            DrawFace(r,state.cards[i],selected?Gold:Ink,selected?Color.Lerp(Color.white,Gold,.28f):Color.white);
            if(hand.moving&&hand.source==i)Box(r,new Color(0,0,0,.55f));
        }
        Label(new Rect(40,515,1200,46),state.detail,18,Color.white);
        for(int i=0;i<3;i++){
            var r=new Rect(60+i*390,583,378,76);
            if(Button(r,state.options[i+7],i==0)&&!waiting){Send(i+7);return;}
        }
        Label(new Rect(40,684,1200,42),CallText("Drag a card onto another or tap two cards to swap",
            "拖动一张牌到另一张牌上，或点选两张牌来交换","拖動一張牌到另一張牌上，或點選兩張牌來交換"),20,Gold);
        if(hand.moving)DrawFace(new Rect(p.x-57,p.y-86,114,121),state.cards[hand.source],Gold,Color.white);
    }
}
#endif
