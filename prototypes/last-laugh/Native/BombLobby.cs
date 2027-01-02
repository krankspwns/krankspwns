#if UNITY_5_3_OR_NEWER
using UnityEngine;

// Joker Bomb's first screen and its lobby: create a room, join one or practise, then
// seats to fill on the left and the match's settings on the right. What they show comes
// from BombSetup, and every button sends one of the view's options.
public sealed partial class PartyTable {
    const int SetupInk=0x2b0f45,SetupCard=0x26103d,SetupEdge=0x7a4bb0,SetupSoft=0xd8c8ee,SetupGold=0xffc857;
    const float SeatHigh=.93f;
    Texture2D bombSheen;
    string bombSetupKey;
    // Button colours: face, the lip under it, and the words.
    static readonly int[,] CandyTint={{0xffc93f,0xb06a12,0x3a1650},{0xff4f6d,0xa01d3c,0xffffff},{0x35c46f,0x17763f,0xffffff},{0x7c47dc,0x43208a,0xffffff},{0x46295f,0x1f0d30,0xf1e7ff}};
    // Lighter at the top, darker at the bottom, in any colour.
    void Gloss(Rect r,int rgb,float radius,float alpha=1){
        if(Event.current.type!=EventType.Repaint)return;
        if(!bombSheen){
            bombSheen=new Texture2D(1,32,TextureFormat.RGBA32,false){wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
            for(int y=0;y<32;y++){float v=Mathf.Lerp(.8f,1,y/31f);bombSheen.SetPixel(0,y,new Color(v,v,v,1));}
            bombSheen.Apply(false,true);
        }
        GUI.DrawTexture(r,bombSheen,ScaleMode.StretchToFill,true,0,Paint(rgb,alpha),0,radius);
    }
    static void Plate(Rect r,int color,int edge,float radius,float alpha=.94f){
        Fill(new Rect(r.x,r.y+4,r.width,r.height),0x090213,radius,.45f);
        Fill(r,edge,radius);
        Fill(new Rect(r.x+2,r.y+2,r.width-4,r.height-4),color,Mathf.Max(0,radius-2),alpha);
    }
    // A thick, rounded button that sinks when pressed.
    bool Candy(Rect r,string text,int kind,int size=24,bool on=true){
        float radius=Mathf.Min(18,r.height*.34f),lip=Mathf.Clamp(r.height*.1f,3,7);
        bool over=on&&r.Contains(Event.current.mousePosition),down=over&&Input.GetMouseButton(0);
        int face=on?CandyTint[kind,0]:0x4a3d5a,under=on?CandyTint[kind,1]:0x2a2036,ink=on?CandyTint[kind,2]:0xa79bb8;
        float sink=down?lip-1:0;
        var top=new Rect(r.x,r.y+sink,r.width,r.height-lip);
        Fill(new Rect(r.x,r.y+4,r.width,r.height),0x090213,radius,.4f);
        Fill(new Rect(r.x,r.y+sink,r.width,r.height-sink),under,radius);
        Gloss(top,face,radius);
        if(over&&!down)Fill(top,0xffffff,radius,.12f);
        if(on)Fill(new Rect(top.x+radius*.7f,top.y+3,top.width-radius*1.4f,Mathf.Max(2,r.height*.05f)),0xffffff,2,.38f);
        Words(new Rect(top.x+8,top.y,top.width-16,top.height),text,size,ink,TextAnchor.MiddleCenter,true);
        if(!GUI.Button(r,GUIContent.none,GUIStyle.none)||!on)return false;
        Tap();return true;
    }
    partial void GameButton(Rect rect,string text,bool accent,ref int press){
        if(state?.game!="joker-bomb")return;
        press=Candy(rect,text,accent?0:4,rect.height<50?18:24)?1:0;
    }
    bool SendChoice(string option){int k=FindChoice(option);if(k<0||waiting)return false;Send(k);return true;}

    // ---- The characters and what they stand on.
    // Five seats across the back and five in front.
    static Vector2 SeatSpot(int i)=>new Vector2(122+i%5*152,i<5?326:610);
    static readonly Vector2 HomeSpot=new Vector2(330,640);
    void PoseSetup(BombSetup setup){
        string key=setup.home?"home":"lobby"+setup.seats.Length;
        if(!bombPodium||bombPodiumKey!=key){ClearPodium();if(setup.home)BuildHome();else BuildSeats(setup.seats.Length);bombPodiumKey=key;}
        stage.Show(false);
        float t=reduce?0:Time.time;
        if(!reduce)bombRays.localRotation=Quaternion.Euler(0,0,t*3);
        TickBulbs();
        for(int i=0;i<seats.Length;i++){
            var a=seats[i];
            a.root.rotation=Quaternion.Euler(-8,0,0);
            float hop=.03f*Mathf.Abs(Mathf.Sin(t*2.2f+i*1.3f));
            if(setup.home){a.root.position=TablePoint(HomeSpot.x-70,HomeSpot.y-8,0)+Vector3.up*hop;a.root.localScale=Vector3.one*1.75f;}
            else{
                var at=SeatSpot(i);
                a.root.position=TablePoint(at.x,at.y-10,i<5?.8f:0)+Vector3.up*hop;a.root.localScale=Vector3.one*SeatHigh;
            }
            // You wave hello.
            bool hello=setup.home||i<setup.seats.Length&&setup.seats[i].me;
            var arm=a.Joint("Arm_L");
            arm.localRotation=hello?Quaternion.Euler(-15,0,Mathf.Sign(arm.position.x-a.root.position.x)*(112+Mathf.Sin(t*7)*13)):Quaternion.identity;
        }
        if(bombMascot!=null){
            bombMascot.root.localPosition=TablePoint(HomeSpot.x+160,300+(reduce?0:Mathf.Sin(t*1.7f)*9),-.5f);
            bombMascot.root.localRotation=Quaternion.Euler(0,reduce?-10:-10+Mathf.Sin(t*.9f)*12,reduce?6:Mathf.Sin(t*2.3f)*7);
            bombMascot.root.localScale=Vector3.one*1.85f;
            bombMascot.spark.localScale=Vector3.one*(.16f*(reduce?1:.8f+.4f*Mathf.PerlinNoise(t*14,0)));
        }
    }
    void BuildHome(){
        bombPodium=new GameObject("First screen").transform;
        BuildBigTop(HomeSpot.x);
        bombPedestal=BombGroup("Pedestal",bombPodium);
        bombPedestal.position=TablePoint(HomeSpot.x,HomeSpot.y,0);bombPedestal.localRotation=Quaternion.Euler(-12,0,0);
        var still=BombGroup("Stage",bombPedestal);
        BuildStage(still,2.35f);
        bombMascot=BuildJoker(bombPodium);
        for(int i=0;i<3;i++)bombMascot.faces[i].gameObject.SetActive(i==1);
    }
    void BuildSeats(int taken){
        bombPodium=new GameObject("Seats").transform;
        BuildBigTop(426);
        var still=BombGroup("Stands",bombPodium);
        var foot=Lathe(36,0,0,.62f,-.3f,.62f,-.24f,.57f,-.2f);
        var body=Lathe(96,16,.03f,.565f,-.21f,.545f,-.13f,.565f,-.05f);
        var lip=Lathe(36,0,0,.565f,-.06f,.64f,-.03f,.64f,.01f,.58f,.025f);
        var top=Lathe(36,0,0,.585f,.02f,0,.02f);
        for(int i=0;i<BombSetup.Max;i++){
            bool on=i<taken;
            var at=SeatSpot(i);
            var s=BombGroup("Stand",still);s.localPosition=TablePoint(at.x,at.y,i<5?.8f:0);s.localRotation=Quaternion.Euler(-12,0,0);
            var trim=Shine(on?Brass:new Color(.45f,.38f,.55f),on?.87f:.3f);
            BombPart(s,"Foot",foot,trim);BombPart(s,"Lip",lip,trim);
            BombPart(s,"Body",body,Shine(on?StageRed:new Color(.24f,.13f,.33f),.25f));
            BombPart(s,"Top",top,Shine(on?Marble:new Color(.33f,.22f,.43f),.25f));
        }
        BombMerge(still);
    }

    // ---- The screens.
    void DrawSetup(BombSetup setup){
        // The arcade's own way back, clear of the options beside it.
        if(state.arcade&&Button(new Rect(20,736,118,48),Caption(menu!=null&&menu.game!="arcade"?"Back":"Games"))&&!waiting){Send(-3);return;}
        if(setup.home){if(state.editor!=null)DrawEntry();else DrawHome(setup);}
        else DrawLobby(setup);
    }
    void DrawLogo(float x,float y,float wide){
        foreach(var (word,top,ink) in new[]{("JOKER",0f,0xffffff),("BOMB",82f,SetupGold)}){
            foreach(var off in new[]{new Vector2(-4,0),new Vector2(4,0),new Vector2(0,-4),new Vector2(0,9)})Words(new Rect(x+off.x,y+top+off.y,wide,104),word,98,0x3a0f5c,TextAnchor.MiddleCenter,true);
            Words(new Rect(x,y+top,wide,104),word,98,ink,TextAnchor.MiddleCenter,true);
        }
    }
    void DrawHome(BombSetup setup){
        const float x=730,w=470;
        DrawLogo(x,82,w);
        Words(new Rect(x,278,w,34),"Don't be holding it when it blows",23,SetupSoft);
        float y=330;
        if(!string.IsNullOrEmpty(setup.error)){Plate(new Rect(x,y,w,44),0x5c1630,0xff7a90,14);Words(new Rect(x+10,y,w-20,44),setup.error,20,0xffffff);y+=58;}
        if(setup.busy){
            Plate(new Rect(x,y,w,80),SetupCard,SetupEdge,20);Words(new Rect(x,y,w,80),"Connecting…",28,0xffffff,TextAnchor.MiddleCenter,true);
            if(FindChoice("Leave")>=0&&Candy(new Rect(x+w/2-90,y+100,180,56),"Leave",4))SendChoice("Leave");
            return;
        }
        if(FindChoice("Enter rejoin code")>=0){if(Candy(new Rect(x,y,w,60),"Enter rejoin code",2)){SendChoice("Enter rejoin code");return;}y+=72;}
        if(setup.rooms){
            if(Candy(new Rect(x,y,w,82),"Create room",0,36)){SendChoice("Create room");return;}
            if(Candy(new Rect(x,y+96,w,72),"Join room",3,30)){SendChoice("Join room");return;}
            if(Candy(new Rect(x,y+182,w,62),"Practice",4,26)){SendChoice("Practice");return;}
            y+=262;
            string name="Name: "+setup.name;
            Words(new Rect(x,y,112,50),"Playing as",20,SetupSoft,TextAnchor.MiddleLeft);
            Plate(new Rect(x+116,y,w-116-112,50),0x150722,SetupEdge,14);
            Words(new Rect(x+128,y,w-116-136,50),setup.name,24,0xffffff,TextAnchor.MiddleLeft,true);
            if(Candy(new Rect(x+w-102,y,102,50),"Change",4,20)){SendChoice(name);return;}
            y+=66;
        }else{
            if(Candy(new Rect(x,y,w,82),"Practice",0,36)){SendChoice("Practice");return;}
            Plate(new Rect(x,y+100,w,76),SetupCard,SetupEdge,16);
            Words(new Rect(x+14,y+106,w-28,32),"Rooms with friends are not set up here",21,0xffffff);
            Words(new Rect(x+14,y+138,w-28,30),"This copy has no room service address",18,SetupSoft);
            y+=196;
        }
        if(y<736&&FindChoice("Card game")>=0&&Candy(new Rect(x+w/2-110,y,220,50),"Card game",4,20))SendChoice("Card game");
    }
    // Name, room code or rejoin code.
    void DrawEntry(){
        string kind=state.editor.Substring(state.editor.LastIndexOf('-')+1);
        bool code=kind=="code";
        DrawLogo(730,82,470);
        Fill(new Rect(-1000,63,3280,900),0x0b0316,0,.72f);
        var card=new Rect(340,170,600,330);
        Plate(card,SetupCard,SetupGold,28,.98f);
        Words(new Rect(card.x+34,card.y+20,card.width-120,50),code?"Join a room":kind=="rejoin"?"Rejoin your seat":"Your name",34,0xffffff,TextAnchor.MiddleLeft,true);
        Words(new Rect(card.x+34,card.y+68,card.width-68,30),code?"Type the four letters your friend sent you":kind=="rejoin"?"Type the rejoin code you saved":"Friends see this over your character",20,SetupSoft,TextAnchor.MiddleLeft);
        if(Candy(new Rect(card.xMax-76,card.y+18,54,54),"X",1,26)){SendChoice("Cancel");return;}
        var e=Event.current;
        bool enter=e.type==EventType.KeyDown&&(e.keyCode==KeyCode.Return||e.keyCode==KeyCode.KeypadEnter);
        var field=new Rect(card.x+34,card.y+112,card.width-68,92);
        Plate(field,0x12051f,SetupGold,18,1);
        if(!displayFace)displayFace=Resources.Load<Font>("Legacy/Lilita");
        var style=new GUIStyle{font=displayFace,fontSize=code?60:40,alignment=TextAnchor.MiddleCenter,richText=false,clipping=TextClipping.Clip};
        // The letters may be ones the display face has not got.
        foreach(char c in state.draft??"")if(c>0x2fff){style.font=tableFont;break;}
        foreach(var look in new[]{style.normal,style.hover,style.focused,style.active})look.textColor=Tone(0xffe3a0);
        GUI.SetNextControlName("bomb-entry");
        string draft=GUI.TextField(new Rect(field.x+14,field.y+6,field.width-28,field.height-12),state.draft??"",state.draftLimit*2,style);
        if(code)draft=draft.ToUpperInvariant();
        state.draft=PartyText.Limit(draft,state.draftLimit,out int length);
        if(bombSetupKey!=state.editor){bombSetupKey=state.editor;if(!Application.isMobilePlatform)GUI.FocusControl("bomb-entry");}
        Words(new Rect(field.xMax-90,field.yMax+4,84,24),length+" / "+state.draftLimit,17,SetupSoft,TextAnchor.MiddleRight);
        int k=state.submitPlusOne-1;
        bool ready=(state.draft??"").Trim().Length>0&&(!code||length==state.draftLimit);
        if((Candy(new Rect(card.x+34,card.yMax-94,card.width-68,68),code?"Join":kind=="rejoin"?"Rejoin":"Save",0,32,ready)||enter&&ready)&&k>=0&&!waiting){bombSetupKey=null;releaseInput=true;Send(k);}
    }
    // One choice out of a few, side by side. Returns the one pressed, or -1.
    int Segments(Rect r,string[] names,int chosen,bool open){
        Plate(r,0x12051f,SetupEdge,18,1);
        float each=(r.width-8)/names.Length;int press=-1;
        for(int i=0;i<names.Length;i++){
            var cell=new Rect(r.x+4+i*each,r.y+4,each,r.height-8);
            bool over=open&&cell.Contains(Event.current.mousePosition);
            if(i==chosen){Gloss(cell,SetupGold,14);Fill(new Rect(cell.x+12,cell.y+3,cell.width-24,2),0xffffff,1,.5f);}
            else if(over)Fill(cell,0x52307a,14);
            Words(new Rect(cell.x+4,cell.y,cell.width-8,cell.height),names[i],25,i==chosen?0x3a1650:open?0xffffff:0x9485a8,TextAnchor.MiddleCenter,true);
            if(open&&i!=chosen&&GUI.Button(cell,GUIContent.none,GUIStyle.none)){Tap();press=i;}
        }
        return press;
    }
    void DrawLobby(BombSetup setup){
        int n=setup.seats.Length;
        bool open=setup.host&&!waiting,copied=Time.unscaledTime<copiedUntil;
        // The seats.
        for(int i=0;i<BombSetup.Max;i++){
            var at=SeatSpot(i);
            if(i<n){
                var s=setup.seats[i];
                var plate=new Rect(at.x-70,at.y+30,140,48);
                Plate(plate,s.me?0x1f5fa8:SetupCard,s.host?SetupGold:s.bot?0x6d5a86:0x8fb8ff,14);
                Words(new Rect(plate.x+6,plate.y+2,128,27),s.name.Replace(" [Bot]",""),20,0xffffff,TextAnchor.MiddleCenter,true);
                Words(new Rect(plate.x+6,plate.y+26,128,19),s.host?(s.me&&s.name!="You"?"You  ·  Host":"Host"):s.me?"You":s.bot?"Bot":"Player",15,SetupSoft);
                continue;
            }
            // An open seat invites a friend, or takes a bot in practice.
            bool add=!setup.online&&FindChoice("Add bot")>=0;
            if(Candy(new Rect(at.x-33,at.y-92,66,66),"+",setup.online?3:4,42,setup.online||add)){if(setup.online)InviteRoom();else SendChoice("Add bot");return;}
            Words(new Rect(at.x-70,at.y+42,140,28),setup.online?(copied?"Copied":"Invite"):"Add bot",19,SetupSoft,TextAnchor.MiddleCenter,true);
        }
        // The card on the right.
        const float x=836,w=424,inside=x+24,wide=w-48;
        Plate(new Rect(x,78,w,640),SetupCard,SetupEdge,26,.95f);
        float y=92;
        if(setup.online){
            Words(new Rect(inside,y,wide,26),"Room code",21,SetupSoft,TextAnchor.MiddleLeft,true);
            Words(new Rect(inside,y,wide,26),n+" of "+BombSetup.Max+" here",19,SetupSoft,TextAnchor.MiddleRight);
            string code=setup.code??"";
            for(int i=0;i<4;i++){
                var tile=new Rect(inside+i*58,y+34,52,64);
                Plate(tile,0x12051f,SetupGold,12,1);
                Words(tile,i<code.Length?code[i].ToString():"",42,0xffe3a0,TextAnchor.MiddleCenter,true);
            }
            if(Candy(new Rect(inside+242,y+34,wide-242,64),copied?"Copied":"Invite",2,27)){InviteRoom();return;}
            y+=130;
        }else{
            Words(new Rect(inside,y,wide,40),"Practice",32,0xffffff,TextAnchor.MiddleLeft,true);
            Words(new Rect(inside,y,wide,40),n+" players",21,SetupSoft,TextAnchor.MiddleRight);
            Words(new Rect(inside,y+42,wide,30),"You against the bots",20,SetupSoft,TextAnchor.MiddleLeft);
            y+=130;
        }
        Words(new Rect(inside,y,wide,28),"Rounds",22,0xffffff,TextAnchor.MiddleLeft,true);
        Words(new Rect(inside,y,wide,28),BombSetup.Goal(setup.rounds),18,SetupSoft,TextAnchor.MiddleRight);
        int pick=Segments(new Rect(inside,y+34,wide,60),System.Array.ConvertAll(BombRules.Lengths,k=>k.ToString()),System.Array.IndexOf(BombRules.Lengths,setup.rounds),open);
        if(pick>=0){SendChoice(BombSetup.Rounds(BombRules.Lengths[pick]));return;}
        y+=126;
        Words(new Rect(inside,y,wide,28),"Arena",22,0xffffff,TextAnchor.MiddleLeft,true);
        Words(new Rect(inside,y,wide,28),n>BombRules.SmallSeats?"Full size":"Small ring, up to "+BombRules.SmallSeats,18,SetupSoft,TextAnchor.MiddleRight);
        pick=Segments(new Rect(inside,y+34,wide,60),new[]{BombArena.Title("circus"),BombArena.Title("ring")},setup.arena=="ring"?1:0,open);
        if(pick>=0){SendChoice("Arena: "+BombArena.Title(setup.arena));return;}
        y+=126;
        if(setup.host){
            Words(new Rect(inside,y+4,150,56),"Bots",22,0xffffff,TextAnchor.MiddleLeft,true);
            if(Candy(new Rect(inside+wide-206,y+2,62,60),"–",3,36,FindChoice("Remove bot")>=0)){SendChoice("Remove bot");return;}
            Words(new Rect(inside+wide-140,y+2,74,58),setup.Bots.ToString(),34,0xffffff,TextAnchor.MiddleCenter,true);
            if(Candy(new Rect(inside+wide-62,y+2,62,60),"+",3,36,FindChoice("Add bot")>=0)){SendChoice("Add bot");return;}
        }
        int missing=setup.Missing;
        var start=new Rect(inside,614,wide,86);
        if(!setup.host){Plate(start,0x12051f,SetupEdge,20,1);Words(new Rect(start.x+8,start.y,start.width-16,start.height),"Waiting for the host to start",25,0xffffff,TextAnchor.MiddleCenter,true);}
        else if(Candy(start,missing>0?missing+" more to start":"Start",0,missing>0?28:42,missing==0)){SendChoice("Start");return;}
        // Below the card: the way out, and what to keep.
        string back=setup.online?"Leave room":"Back";
        if(Candy(new Rect(x+w-176,736,176,48),back,4,20)){SendChoice(back);return;}
        if(!setup.online&&FindChoice("Card game")>=0&&Candy(new Rect(x,736,176,48),"Card game",4,20)){SendChoice("Card game");return;}
        string note=!string.IsNullOrEmpty(setup.error)?setup.error:setup.online?"Your private rejoin code: "+setup.recovery:"";
        if(note.Length>0){
            float from=state.arcade?150:20;
            Plate(new Rect(from,736,x+w-190-from,48),string.IsNullOrEmpty(setup.error)?SetupCard:0x5c1630,string.IsNullOrEmpty(setup.error)?SetupEdge:0xff7a90,14);
            Words(new Rect(from+14,736,x+w-218-from,48),note,20,0xffffff);
        }
    }
}
#endif
