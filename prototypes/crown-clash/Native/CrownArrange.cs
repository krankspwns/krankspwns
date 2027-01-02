#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Each board owns its button press. A release cannot carry over to the next
// view, even when a new control occupies the same place.
sealed class CrownPress {
    int active=-1;
    int? owner;
    float x,y;
    public bool Held(int id)=>id>=0&&active==id;
    public void Begin(int id,int? finger,float px,float py){
        active=id;owner=finger;x=px;y=py;
    }
    public void Track(int? finger,bool interrupted,float px,float py,bool pointer){
        if(interrupted||owner!=finger||pointer&&((px-x)*(px-x)+(py-y)*(py-y)>=64))
            active=-1;
    }
    public bool Release(int id){
        bool valid=Held(id);
        active=-1;
        return valid;
    }
}

// One hand owns its pointer through clock refreshes. A release requests one
// atomic action, so expiry cannot split a swap into two unrelated taps.
public sealed class CrownArrange {
    internal readonly CrownPress press=new CrownPress();
    public int source {get;private set;}=-1;
    public int target {get;private set;}=-1;
    public bool moving {get;private set;}
    public bool submitted {get;private set;}
    public readonly string[] pocket;
    readonly string[] board;
    public CrownArrange(string[] cards,string[] pocket){
        board=(string[])cards.Clone();this.pocket=pocket;
    }
    internal int[] roomMoves;
    internal int ReleaseAction(){
        if(roomMoves==null)return -2;
        int column=target;
        if(!moving)column=source<7?7:System.Array.IndexOf(board,null);
        else if(column>=7)column=7;
        return submitted&&column>=0?roomMoves[source*8+column]-1:-1;
    }
    float x,y,start;
    int? owner;
    public bool Begin(int slot,float px,float py,float seconds,int? finger){
        if(slot<0||slot>=7+pocket.Length||slot<7&&board[slot]==null||source>=0||submitted)return false;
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
        target=slot>=0&&slot<=14?slot:-1;
        if(!release)return false;
        // A finger slides a little as it lifts. Ending on the same card close to where it began is a tap.
        if(moving&&d<400&&(target==source||source>=7&&target>=7)){moving=false;target=source;}
        if(target<0||moving&&source>=7&&target>=7||(source==target)==moving){Cancel();return false;}
        submitted=true;return true;
    }
}

#if UNITY_5_3_OR_NEWER
partial class PartyTable {
    bool CrownButton(CrownPress press,int id,Rect rect,string label,bool selected=false){
        var e=Event.current;
        var p=e.mousePosition;
        bool down=e.type==EventType.MouseDown&&e.button==0&&GUIUtility.hotControl==0&&rect.Contains(p);
        if(down||press.Held(id)){
            int? finger=null;
            bool interrupted=waiting||Input.touchCount>1||e.rawType==EventType.Ignore||!Application.isFocused;
            if(Input.touchCount==1){
                var touch=Input.GetTouch(0);
#if !UNITY_WEBGL || UNITY_EDITOR
                finger=touch.fingerId;
#endif
                interrupted|=touch.phase==TouchPhase.Canceled;
            }
            if(down)press.Begin(id,finger,p.x,p.y);
            press.Track(finger,interrupted,p.x,p.y,e.isMouse);
        }
        bool up=e.type==EventType.MouseUp&&e.button==0&&press.Held(id);
        bool clicked=label=="I’m Ready"?Face("Ready",rect,label):
            state.activity is CrownCalls&&rect.height<=58&&rect.y<350?
            WebButton(rect,label,selected?0x5d513c:label=="Skip"?0x282932:0x393b49,Ice,12,selected?Cream:0x50515e):
            Button(rect,label,selected);
        return up&&press.Release(id)&&clicked;
    }
    CrownArrange heldCrown;
    int crownControl;
    void CheckCrownCapture(){
        if(heldCrown==null)return;
        if(state.activity==heldCrown&&!privateOpen&&!leave.Open&&!guide.Open&&!privacy.Hidden&&Application.isFocused)return;
        heldCrown.Cancel();heldCrown=null;releaseInput=true;
    }
    void DrawArrangement(CrownArrange hand){
        Rect Slot(int i)=>new Rect(CardArt.CrownCenter(i)-57,390-(state.selected==i?12:0),114,121);
        Rect InHand(int i)=>new Rect(640+(i-(hand.pocket.Length-1)*.5f)*141-59,559,118,118);
        var tray=new Rect(110,555,1060,125);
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
        if(tray.Contains(p)){
            slot=14;
            for(int i=0;i<hand.pocket.Length;i++)if(InHand(i).Contains(p))slot=7+i;
        }
        int? finger=null;
        bool interrupted=waiting||Input.touchCount>1||e.rawType==EventType.Ignore;
        if(Input.touchCount==1){
            var touch=Input.GetTouch(0);
#if !UNITY_WEBGL || UNITY_EDITOR
            finger=touch.fingerId;
#endif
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
                if(submit){
                    int action=hand.ReleaseAction();
                    if(action==-1){hand.Cancel();return;}
                    Tap();Send(action);return;
                }
            }
        }
        // Group the two singletons, pair and triple just like the web hand.
        for(int row=0;row<4;row++){
            int first=row<3?row:4, last=row<2?row:row==2?3:6;
            var left=Slot(first);var right=Slot(last);
            Box(new Rect(left.x,372,right.xMax-left.x,5),row<2?Gold:new Color(.42f,.84f,.78f));
        }
        for(int i=0;i<7;i++){
            var r=Slot(i);
            bool selected=state.selected==i||hand.moving&&hand.target==i;
            if(state.cards[i]==null){
                Box(r,selected?Gold:new Color(.54f,.69f,.79f));
                Box(new Rect(r.x+3,r.y+3,r.width-6,r.height-6),selected?Gold:crownFelt);
                Label(r,""+(i+1),34,selected?Ink:Gold);
            }else DrawFace(r,state.cards[i],selected?Gold:Ink,selected?Color.Lerp(Color.white,Gold,.28f):Color.white);
            if(hand.moving&&hand.source==i)Box(r,new Color(0,0,0,.55f));
        }
        Label(new Rect(40,511,1200,42),state.detail,22,Color.white);
        Box(tray,hand.moving&&hand.target>=7&&hand.source<7?crownFelt:Ink);
        for(int i=0;i<hand.pocket.Length;i++){
            var r=InHand(i);
            DrawFace(r,hand.pocket[i],Ink,Color.white);
            if(hand.moving&&hand.source==7+i)Box(r,new Color(0,0,0,.55f));
        }
        if(hand.pocket.Length==0)
            Label(tray,CallText("Tap a card to return it here or drag to swap","点牌收回，拖动交换","點牌收回，拖動交換"),20,Gold);
        if(hand.roomMoves!=null){
            if(hand.pocket.Length>0)
                Label(new Rect(60,693,560,66),CallText("Tap to place or return","点牌放置或收回","點牌放置或收回")+"   "+(7-hand.pocket.Length)+" / 7",20,Gold);
            for(int i=7;i<state.options.Length;i++){
                int column=i-7+(hand.pocket.Length>0?1:0);
                if(CrownButton(hand.press,i,new Rect(60+column*580,693,560,66),state.options[i],column==0)){
                    Send(i);return;
                }
            }
        }else for(int i=0;i<3;i++){
            var r=new Rect(60+i*390,693,378,66);
            if(i==0&&hand.pocket.Length>0){
                Label(r,CallText("Tap to place","点牌放置","點牌放置")+"   "+(7-hand.pocket.Length)+" / 7",25,Gold);
            }else if(CrownButton(hand.press,i+7,r,state.options[i+7],i==0)){Send(i+7);return;}
        }
        if(hand.moving)DrawFace(new Rect(p.x-57,p.y-86,114,121),
            hand.source<7?state.cards[hand.source]:hand.pocket[hand.source-7],Gold,Color.white);
    }
}
#endif
