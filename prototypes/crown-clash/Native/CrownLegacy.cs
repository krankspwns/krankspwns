#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {

    void CrownLobby(){
        var link=RoomWeb.Current;

        int n=state.names.Length;
        var settings=link.state.Map("settings");
        int timer=settings==null?0:settings.Int("timer");
        Tile(new Rect(14,60,816,319),0x232838,0x343c51,14);
        Words(new Rect(32,70,270,22),"R O O M   C O D E",11,Cream,TextAnchor.MiddleLeft);
        GoldWords(new Rect(32,84,300,87),link?.seat?.code,70,6);
        if(Face("InviteBig",new Rect(33,180,129,45)))ShowSheet("Invite");
        if(Face("PlayersBig",new Rect(172,179,121,48)))ShowSheet("Players");
        Words(new Rect(32,228,280,20),n+" of 12 players have joined",13,Soft,TextAnchor.MiddleLeft);
        Tile(new Rect(32,258,90,27),0x303647,0x474b57,14);
        Words(new Rect(32,258,90,27),timer==0?"No timer":timer+"s",12);
        Tile(new Rect(128,258,99,27),0x303647,0x474b57,14);
        Words(new Rect(128,258,99,27),settings!=null&&settings.Flag("jokers")?"Jokers on":"Jokers off",12);
        if(Choice(new Rect(232,258,100,27),"Settings","Edit rules",0x303647,Ice,12))return;
        if(ActionFace("Add",new Rect(32,291,149,43),"Add bot"))return;
        if(ActionFace("Remove",new Rect(185,291,149,43),"Remove bot"))return;
        if(Choice(new Rect(32,338,302,36),"Start","Start game",0x345b91))return;
        for(int i=0;i<12;i++){
            float x=347+i%2*216,y=83+i/2*48;
            Tile(new Rect(x,y,210,44),i<n?0x303547:0x22283a,i==0?0xb39761:0x353e56,10);
            if(i<n){
                if(GUI.Button(new Rect(x,y,210,44),GUIContent.none,GUIStyle.none)){ShowSheet("Profile");viewedSeat=i;}
                Portrait(x+23,y+22,35,i);
                Words(new Rect(x+45,y,162,25),state.names[i]+(i==0?" (You)":""),14,Ice,TextAnchor.MiddleLeft);
                string type=i==0&&link.IsHost?"HOST":state.names[i].Contains("[Bot]")?"BOT":"JOINED";
                float tag=Wide(type,9)+14;
                Fill(new Rect(x+46,y+24,tag,14),0xc9a96a,7,.28f);
                Words(new Rect(x+46,y+24,tag,14),type,9,0xe8d3a2);
            }else{
                // An empty chair: a dashed ring around a plus.
                for(int q=0;q<12;q++){float a=q*Mathf.PI/6;Fill(new Rect(x+22+Mathf.Cos(a)*14-1.5f,y+22+Mathf.Sin(a)*14-1.5f,3,3),0xc9a96a,1.5f,.55f);}
                Words(new Rect(x+12,y+11,20,21),"+",17,0xa99668);
                Words(new Rect(x+47,y,150,44),"Waiting •••",12,0x98a0b4,TextAnchor.MiddleLeft);
            }
        }
    }
    partial void DrawCrownLegacy(ref bool used){
        DrawCrownScreen(ref used);
        if(used){Confetti();ThrownGifts();}
    }
    void DrawCrownScreen(ref bool used){
        if(!state.localRoom&&state.activity is CrownCallSheet done&&done.board?.latest.Length>0&&done.roomSeats==null){used=true;PracticeHall(done);return;}
        if(state.activity is CrownCalls calls&&calls.seats>=2){used=true;LegacyCalls(calls);return;}
        if(TableRow() is RevealPacket packet){
            used=true;tableFrame=Time.frameCount;
            if(packet.row==4&&playingGuest==null&&state.localRoom)WebPodium(packet);else WebFelt(packet);
            NextRowCard();WinCard();
            return;
        }
        var hand=state.activity as CrownArrange;
        bool locked=state.localRoom&&state.phase=="dealt"&&FindChoice("Unlock hand")>=0;
        bool lobby=state.localRoom&&state.phase=="lobby";
        if(hand==null&&!lobby&&!locked)return;
        used=true;
        CrownSurface("Room");
        if(Toolbar())return;
        if(lobby){CrownLobby();CrownRail();return;}
        Tile(new Rect(14,60,816,134),0x222738,0x35394a,15);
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
        if(link!=null)GoldWords(new Rect(27,63,100,43),code,21,3);else Words(new Rect(26,63,102,43),code,20,Cream,TextAnchor.MiddleLeft);
        Words(new Rect(118,67,92,35),players+"/12 Players",12,0xf4ead2,TextAnchor.MiddleLeft);
        Words(new Rect(198,67,10,35),"·",12,Soft);Words(new Rect(276,67,10,35),"·",12,Soft);
        Words(new Rect(211,67,80,35),lobby?"In lobby":ready+"/"+players+" Ready",12,0x8fe0ae,TextAnchor.MiddleLeft);
        Words(new Rect(289,67,90,35),lobby?"Waiting":link==null?"Practice":"Round "+Mathf.Max(1,link.state.Int("round")),12,0xf4ead2,TextAnchor.MiddleLeft);
        if(Face("Players",new Rect(412,67,89,36)))ShowSheet("Players");
        if(link!=null){
            if(Face("Invite",new Rect(509,67,95,36)))ShowSheet("Invite");
            if(link.IsHost&&Face("Round",new Rect(612,67,117,36)))ShowSheet("New Round");
            if(Face("Leave",new Rect(737,68,80,35)))ShowSheet("Leave");
        }else{
            if(Choice(new Rect(537,67,143,35),"Auto arrange",null,0x3d629b))return;
            if(Choice(new Rect(690,67,126,35),"Settings"))return;
        }
        Fill(new Rect(28,109,788,1),0x32394c);
        float pitch=Mathf.Min(78,784f/Mathf.Max(players,1));
        for(int i=0;i<players;i++){
            float x=422+(i-(players-1)*.5f)*pitch;
            if(GUI.Button(new Rect(x-pitch/2,114,pitch,76),GUIContent.none,GUIStyle.none)){ShowSheet("Profile");viewedSeat=i;}
            var person=link?.state.List("players")?.Find(p=>p.Text("id")==PersonId(i));
            bool set=person.Flag("ready");
            if(set){Fill(new Rect(x-23.5f,113.5f,47,47),0x6fcf97,23.5f,.3f);Fill(new Rect(x-21.5f,115.5f,43,43),0x6fcf97,21.5f);}
            Portrait(x,137,39,i);
            Words(new Rect(x-pitch/2,159,pitch,16),state.names[i],11,i==0?0xc9a96a:0xf4ead2);
            int wins=person.Int("wins");
            Pic("Trophy",new Rect(x-15,177,11,11),wins>0?1:.45f);
            Words(new Rect(x-2,174,26,17),"×"+wins,10,wins>0?0xe8d3a2:0x8e8166,TextAnchor.MiddleLeft);
        }
        if(locked)LockedCards();else WebArrange(hand);
        if(link!=null)CrownRail();
        RoundIntro();
    }
    static readonly string[] reactionKeys={"laugh","wow","cry","cool","fire","gg","gl","wp"};
    float reactionTime=-10;
    int lastReaction=-1;
    int seenReaction;
    string reactionRoom;
    void ReactionArt(int i,Rect rect){
        GUI.DrawTextureWithTexCoords(rect,Art("Controls/Faces"),new Rect(i/8f,0,.125f,1));
    }
    void CrownRail(){
        if(Face("Fold",new Rect(789,327,46,46)))railFolded=!railFolded;
        if(!railFolded){
            // The web's column, from the bottom up.
            float y=273;
            if(GUI.Button(new Rect(789,y,46,46),GUIContent.none,GUIStyle.none)){Tap();ShowSheet("Profile");}
            Fill(new Rect(789,y,46,46),0xc9a96a,23,.6f);Fill(new Rect(790,y+1,44,44),0x101a33,22);
            Pic("Profile",new Rect(793,y+4,38,38));
            if(CanSwitch()){
                y-=54;
                if(GUI.Button(new Rect(789,y,46,46),GUIContent.none,GUIStyle.none)){Tap();OpenSwitch();return;}
                Fill(new Rect(789,y,46,46),0xc9a96a,23,.45f);Fill(new Rect(790,y+1,44,44),0x1b2338,22);
                Words(new Rect(788,y+9,48,15),"Switch",10,Ice);Words(new Rect(788,y+21,48,15),"game",10,Ice);
            }
            y-=54;
            if(Face("React",new Rect(789,y,46,46)))ShowSheet("Reactions");
            y-=54;
            if(ActionFace("Chat",new Rect(789,y,46,46),"Table chat"))return;
#if PARTY_VOICE
            // The small microphone on the chat button opens voice.
            if(VoiceControls){
                if(session!=null)Fill(new Rect(783,y+27,13,13),0x2f9e5f,6.5f);
                if(GUI.Button(new Rect(774,y+22,26,26),GUIContent.none,GUIStyle.none)){Tap();ShowSheet("Sound");return;}
            }
#endif
            if(GiftCount()>0){
                y-=54;
                if(GUI.Button(new Rect(789,y,46,46),GUIContent.none,GUIStyle.none)){Tap();giftPick=null;ShowSheet("Consumables");return;}
                Fill(new Rect(789,y,46,46),0xc9a96a,23,.6f);Fill(new Rect(790,y+1,44,44),0x101a33,22);
                GiftArt("fab",new Rect(797,y+8,30,30));
                Fill(new Rect(821,y-2,16,16),0xe2442f,8);Words(new Rect(817,y-2,24,16),GiftCount().ToString(),9,0xffffff);
            }
        }
        var current=RoomWeb.Current?.state;
        if(current==null)return;
        if(reactionRoom!=current.Text("code")){
            reactionRoom=current.Text("code");seenReaction=current.Int("emoteN");lastReaction=-1;
        }
        var recent=current.List("emotes");
        if(recent!=null)foreach(var item in recent){
            if(item.Int("n")<=seenReaction)continue;
            seenReaction=item.Int("n");
            if(item.Text("id")==current.Text("meId"))continue;
            lastReaction=System.Array.IndexOf(reactionKeys,item.Text("e"));reactionTime=Time.unscaledTime;ReactionSound(item.Text("e"));
        }
        float age=Time.unscaledTime-reactionTime;
        if(lastReaction>=0&&age<1.6f)ReactionArt(lastReaction,new Rect(691,reduce?117:133-age*37,50,50));
    }
    partial void DrawGameSheet(string current){
        if(current=="Reactions"){
            for(int i=0;i<reactionKeys.Length;i++){
                var cell=new Rect(190+i%4*119,119+i/4*101,106,90);
                bool tap=WebButton(cell,"");
                ReactionArt(i,new Rect(cell.x+23,cell.y+15,60,60));
                if(tap&&Time.unscaledTime-reactionTime>1&&RoomWeb.Current?.Act("emote",new System.Collections.Generic.Dictionary<string,object>{{"e",reactionKeys[i]}})==true){
                    ReactionSound(reactionKeys[i]);lastReaction=i;reactionTime=Time.unscaledTime;sheet=null;return;
                }
            }
        }else if(current=="Consumables"){
            GiftTray();
        }else if(current.StartsWith("Row ")){
            string rule=current=="Row 1"?"Highest card wins.":current=="Row 2"?"Lowest card wins.":current=="Row 3"?"Get close to 10.5 with two cards.":"Make your strongest three-card pattern.";
            Words(new Rect(166,146,510,52),rule,19);
            if(WebButton(new Rect(326,242,192,42),"How to play")){sheet=null;if(CanGuide)OpenGuide();}
        }
    }
    void WebCard(Rect r,string code,bool gold=false){
        if(string.IsNullOrEmpty(code))return;
        var (rank,suit)=CardArt.Decode(code,false);
        Tile(r,gold?0xffecc1:0xfffcf7,gold?0xf4b441:0xd8dae1,5);
        if(!gold){deckStyle=DeckOf(0);DeckFace(r);deckStyle=null;}
        int color=suit=='D'||suit=='H'||suit=='J'?0xc82d43:0x161a27;
        float w=r.width;
        Words(new Rect(r.x+1,r.y+1,18,15),rank,12,color);
        var t=Mark(suit);
        GUI.color=Paint(color);
        void Pip(float x,float y,float size)=>GUI.DrawTexture(new Rect(x-size/2,y-size/2,size,size),t);
        Pip(r.x+10,r.y+19,8);Pip(r.center.x,r.center.y,w*.39f);
        Pip(r.xMax-10,r.yMax-19,8);GUI.color=Color.white;
        Turned(180,new Vector2(r.xMax-10,r.yMax-8),()=>Words(new Rect(r.xMax-19,r.yMax-15,18,15),rank,12,color));
    }
    void WebArrange(CrownArrange hand){
        int count=hand.pocket.Length;
        Rect Slot(int i)=>new Rect(31+i*54.3f+(i>=1?6:0)+(i>=2?6:0)+(i>=4?6:0),315-(state.selected==i?5:0),46,69);
        Rect InHand(int i){
            int row=i/4,n=Mathf.Min(4,count-row*4);
            return new Rect(639+(i%4-(n-1)*.5f)*58-25,249+row*74,50,65);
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
        Tile(new Rect(14,203,427,185),0x20263a,0x363e51);
        Portrait(47,230,38,0);
        Words(new Rect(72,218,190,24),state.names[0]+" (You)",15,Ice,TextAnchor.MiddleLeft);
        bool host=state.localRoom&&RoomWeb.Current?.IsHost==true;
        if(host){
            Tile(new Rect(29,251,51,20),0x403a30,0x98774d,10);
            Words(new Rect(29,251,51,20),"HOST",10,Cream);
        }
        var progress=new Rect(host?87:32,249,111,23);
        Tile(progress,0x233653,0x476c97);
        Words(progress,"Arranging "+(7-count)+"/7",12,0xbadfff);
        if(count>0){
            Tile(new Rect(275,226,150,36),0x29394e,0x476c97,8);
            Words(new Rect(275,226,150,36),"Cards Placed ("+(7-count)+"/7)",13,0xbadfff);
        }
        for(int i=0;i<7;i++){
            var r=Slot(i);
            bool sel=state.selected==i||hand.moving&&hand.target==i;
            if(i==0||i==1||i==2||i==4){
                int row=i<2?i+1:i==2?3:4;
                float left=row==3?179:row==4?321:r.x;
                if(GUI.Button(new Rect(left,281,44,32),GUIContent.none,GUIStyle.none)){Tap();ShowSheet("Row "+row);}
                Fill(new Rect(left,288,18,18),Cream,9);
                Words(new Rect(left,288,18,18),row.ToString(),12,Navy);
                Pic("Bulb",new Rect(left+21,283,22.6f,32));
            }
            if(state.cards[i]==null){
                Fill(r,sel?0x4a5970:0x232b3c,5);
                for(int j=0;j<10;j++){
                    float y=r.y+j*7;
                    Fill(new Rect(r.x,y,1,4),0x948463);Fill(new Rect(r.xMax,y,1,4),0x948463);
                    if(j<7){Fill(new Rect(r.x+j*7,r.y,4,1),0x948463);Fill(new Rect(r.x+j*7,r.yMax,4,1),0x948463);}
                }
            }else WebCard(r,state.cards[i],sel);
            if(hand.moving&&hand.source==i)Fill(r,0,4,.5f);
        }
        Tile(tray,hand.moving&&hand.target>=7?0x304461:0x20263a,0x394055);
        Words(new Rect(455,count==0?280:214,367,18),"Your hand",13);
        Words(new Rect(455,count==0?299:232,367,13),count==0?"All cards are placed":"Tap a card to place it in the next free slot, or drag it to a slot.",10,Soft);
        for(int i=0;i<count;i++){
            var r=InHand(i);WebCard(r,hand.pocket[i]);
            if(hand.moving&&hand.source==7+i)Fill(r,0,4,.55f);
        }
        if(count==0){
            if(CrownButton(hand.press,7,new Rect(336,230,86,34),state.localRoom?"I’m Ready":"Lock hand",true)){Send(7);return;}
        }
        if(!state.localRoom||RoomWeb.Current?.state?.Long("deadline")>0)
            Words(new Rect(198,264,221,16),state.detail,10,Soft);
        if(hand.moving)WebCard(new Rect(p.x-25,p.y-52,50,72),hand.source<7?state.cards[hand.source]:hand.pocket[hand.source-7],true);
    }
}
#endif
