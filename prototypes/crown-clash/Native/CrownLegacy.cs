#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    float codeCopied=-10;
    void CrownLobby(){
        var link=RoomWeb.Current;

        int n=state.names.Length;
        Tile(new Rect(14,60,816,319),0x191f31,0x343c51,14);
        Words(new Rect(32,70,270,22),"R O O M   C O D E",11,Cream,TextAnchor.MiddleLeft);
        Words(new Rect(29,82,298,90),link?.seat?.code,77,0xe2c480,TextAnchor.MiddleLeft);
        if(WebButton(new Rect(32,175,128,41),Time.unscaledTime-codeCopied<1.7f?"Copied":"Invite",0x343237,Cream,15,0x8f7446)){
            GUIUtility.systemCopyBuffer=link.seat.code;codeCopied=Time.unscaledTime;
        }
        if(WebButton(new Rect(169,175,126,41),"Players"))openTools=LegacyKey;
        Words(new Rect(32,223,280,20),n+" of 12 players have joined",14,Cream,TextAnchor.MiddleLeft);
        if(Choice(new Rect(33,251,123,34),"Settings","Edit rules"))return;
        if(Choice(new Rect(166,251,128,34),"Table chat"))return;
        if(Choice(new Rect(31,294,134,36),"Add bot","Add a bot",0x1b3034,Mint))return;
        if(Choice(new Rect(173,294,136,36),"Remove bot","Remove a bot",0x382335,0xffcada))return;
        if(Choice(new Rect(30,337,276,35),"Start","New round",0x345b91))return;
        for(int i=0;i<12;i++){
            float x=333+i%2*241,y=76+i/2*49;
            Tile(new Rect(x,y,231,44),i<n?0x2a3146:0x1c2437,i==0?0xb39761:0x353e56,10);
            if(i<n){
                Portrait(x+23,y+22,35,i);
                Words(new Rect(x+45,y,181,25),state.names[i]+(i==0?" (You)":""),14,Ice,TextAnchor.MiddleLeft);
                string type=i==0&&link.IsHost?"HOST":state.names[i].Contains("[Bot]")?"BOT":"PLAYER";
                Words(new Rect(x+46,y+23,125,17),type,10,Cream,TextAnchor.MiddleLeft);
            }else Words(new Rect(x+14,y,201,44),"+     Waiting ...",13,0x878ea4,TextAnchor.MiddleLeft);
        }
    }
    partial void DrawCrownLegacy(ref bool used){
        if(state.activity is CrownCalls calls&&calls.seats>=2){used=true;LegacyCalls(calls);return;}
        var hand=state.activity as CrownArrange;
        bool lobby=state.localRoom&&state.phase=="lobby";
        if(hand==null&&!lobby)return;
        used=true;
        Backdrop();
        if(Toolbar())return;
        if(lobby){CrownLobby();return;}
        Tile(new Rect(14,60,816,134),0x1b2132,0x35394a,15);
        var link=state.localRoom?RoomWeb.Current:null;
        string code=link?.seat?.code??"Practice";
        int players=state.names.Length;
        int ready=0;
        if(link!=null&&link.state.List("players")!=null){
            foreach(var person in link.state.List("players"))if(!person.Flag("departed")&&person.Flag("ready"))ready++;
        }else if(state.detail!=null){
            int k=state.detail.IndexOf("Ready ");
            if(k>=0)int.TryParse(state.detail.Substring(k+6).Split(' ')[0],out ready);
        }
        Words(new Rect(26,63,102,43),code,24,Cream,TextAnchor.MiddleLeft);
        Words(new Rect(130,67,103,35),players+"/12 Players",13,Ice,TextAnchor.MiddleLeft);
        Words(new Rect(233,67,104,35),lobby?"In lobby":ready+"/"+players+" Ready",13,Mint,TextAnchor.MiddleLeft);
        Words(new Rect(328,67,93,35),lobby?"Waiting":link==null?"Practice":"Round "+Mathf.Max(1,link.state.Int("round")),12,Soft);
        if(WebButton(new Rect(433,67,94,35),"Table",0x353d50)){openTools=LegacyKey;return;}
        if(link!=null){
#if PARTY_VOICE
            var old=GUI.matrix;
            GUI.matrix=old*Matrix4x4.TRS(new Vector3(531,61,0),Quaternion.identity,new Vector3(.65f,.65f,1));
            DrawVoice();GUI.matrix=old;
#endif
            if(FindChoice("Leave")>=0)Choice(new Rect(719,67,97,35),"Leave");
            else if(FindChoice("Table chat")>=0)Choice(new Rect(719,67,97,35),"Table chat");
        }else{
            if(Choice(new Rect(537,67,143,35),"Auto arrange",null,0x3d629b))return;
            if(Choice(new Rect(690,67,126,35),"Settings"))return;
        }
        Fill(new Rect(28,109,788,1),0x32394c);
        float pitch=Mathf.Min(84,784f/Mathf.Max(players,1));
        for(int i=0;i<players;i++){
            float x=422+(i-(players-1)*.5f)*pitch;
            Portrait(x,137,42,i);
            Words(new Rect(x-pitch/2,158,pitch,17),state.names[i],11,i==0?Cream:Ice);
            Words(new Rect(x-pitch/2,174,pitch,16),i==0?"You":""+(i+1),10,0xae9a73);
        }
        WebArrange(hand);
    }
    void WebCard(Rect r,string code,bool gold=false){
        if(string.IsNullOrEmpty(code))return;
        var (rank,suit)=CardArt.Decode(code,false);
        Tile(r,gold?0xffecc1:0xfffcf7,gold?0xf4b441:0xd8dae1,5);
        int color=suit=='D'||suit=='H'||suit=='J'?0xc82d43:0x161a27;
        float w=r.width;
        Words(new Rect(r.x+1,r.y+1,18,15),rank,12,color);
        var t=Mark(suit);
        GUI.color=Paint(color);
        void Pip(float x,float y,float size)=>GUI.DrawTexture(new Rect(x-size/2,y-size/2,size,size),t);
        Pip(r.x+10,r.y+19,8);Pip(r.center.x,r.center.y,w*.39f);
        Pip(r.xMax-10,r.yMax-19,8);GUI.color=Color.white;
        var before=GUI.matrix;GUIUtility.RotateAroundPivot(180,new Vector2(r.xMax-10,r.yMax-8));
        Words(new Rect(r.xMax-19,r.yMax-15,18,15),rank,12,color);GUI.matrix=before;
    }
    void WebArrange(CrownArrange hand){
        int count=hand.pocket.Length;
        Rect Slot(int i)=>new Rect(29+i*56.2f,273-(state.selected==i?5:0),50,72);
        Rect InHand(int i){
            int row=i/4,n=Mathf.Min(4,count-row*4);
            return new Rect(633+(i%4-(n-1)*.5f)*57-25,235+row*75,50,71);
        }
        var tray=new Rect(451,203,379,185);

        var e=Event.current;
        var p=e.mousePosition;
        int slot=CardAt(p);
        int CardAt(Vector2 p){
        int slot=-1;
        float best=24*24;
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
        return slot;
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
                if(submit){
                    int action=hand.ReleaseAction();
                    if(action==-1){hand.Cancel();return;}
                    Tap();Send(action);return;
                }
            }
        }
        Tile(new Rect(14,203,427,185),0x192033,0x363e51);
        Portrait(47,230,38,0);
        Words(new Rect(72,210,190,24),state.names[0]+" (You)",15,Ice,TextAnchor.MiddleLeft);
        Words(new Rect(72,233,189,15),state.localRoom&&RoomWeb.Current?.IsHost==true?"HOST   /   Arranging":"Arranging hand",11,Cream,TextAnchor.MiddleLeft);
        if(count>0){
        Tile(new Rect(275,217,150,29),0x233653,0x476c97,8);
        Words(new Rect(275,217,150,29),"Cards placed  "+(7-count)+"/7",13,0xbadfff);
        }
        for(int i=0;i<7;i++){
            var r=Slot(i);
            bool sel=state.selected==i||hand.moving&&hand.target==i;
            if(i==0||i==1||i==2||i==4){
                int row=i<2?i+1:i==2?3:4;
                Fill(new Rect(r.x,251,17,17),Cream,9);
                Words(new Rect(r.x,251,17,17),row.ToString(),11,Navy);
                Words(new Rect(r.x+18,250,i<2?35:90,19),i==0?"High":i==1?"Low":i==2?"Closest to 10.5":"Best pattern",10,0xe4c78e,TextAnchor.MiddleLeft);
            }
            if(state.cards[i]==null){
                Fill(r,sel?0x4a5970:0x242c40,5);
                for(int j=0;j<10;j++){
                    float y=r.y+j*7;
                    Fill(new Rect(r.x,y,1,4),0x948463);Fill(new Rect(r.xMax,y,1,4),0x948463);
                    if(j<7){Fill(new Rect(r.x+j*7,r.y,4,1),0x948463);Fill(new Rect(r.x+j*7,r.yMax,4,1),0x948463);}
                }
            }else WebCard(r,state.cards[i],sel);
            if(hand.moving&&hand.source==i)Fill(r,0,4,.5f);
        }
        Tile(tray,hand.moving&&hand.target>=7?0x304461:0x192033,0x394055);
        Words(new Rect(455,count==0?266:204,367,18),"Your hand",13);
        Words(new Rect(455,count==0?289:221,367,13),count==0?"All cards are placed":"Tap to use the next free slot or drag to a slot.",10,Soft);
        for(int i=0;i<count;i++){
            var r=InHand(i);WebCard(r,hand.pocket[i]);
            if(hand.moving&&hand.source==7+i)Fill(r,0,4,.55f);
        }
        if(count==0){
            if(CrownButton(hand.press,7,new Rect(316,214,108,40),state.localRoom?"I’m Ready":"Lock hand",true)){Send(7);return;}
        }
        Words(new Rect(22,350,408,29),state.detail,11,Soft);
        if(hand.moving)WebCard(new Rect(p.x-25,p.y-52,50,72),hand.source<7?state.cards[hand.source]:hand.pocket[hand.source-7],true);
    }
}
#endif
