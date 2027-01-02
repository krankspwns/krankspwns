using System;
using System.Linq;
using System.Collections;
using System.IO;
using UnityEngine;

public sealed partial class PartyTable {
    string checkDirectory;
    string checkFailure;
    partial void StartChecks(){
        var args=Environment.GetCommandLineArgs();
        int flag=Array.IndexOf(args,"-arcadeCheck");
        if(flag<0)return;
        if(flag+1>=args.Length||!Directory.Exists(args[flag+1])){
            Debug.LogError("Missing functional check directory");
            Application.Quit(1);return;
        }
        // The functional player must exercise animated samples even when motion is off locally.
        checkingOptions=true;
        checkDirectory=args[flag+1];
        int only=Array.IndexOf(args,"-arcadeOnly");
        onlyRoute=only>=0&&only+1<args.Length?args[only+1]:null;
        Application.logMessageReceived+=CheckLog;
        StartCoroutine(CheckPlayer());
    }
    void CheckLog(string message,string trace,LogType type){
        if(type==LogType.Error||type==LogType.Exception||type==LogType.Assert)checkFailure=message;
    }
    byte[] priorPreview;
    float takeoffHeight;
    View savedCrown;
    float strikeAge;
    bool savedMotion;
    partial void SampleCrownTime(ref float age){
        if(savedCrown!=null)age=strikeAge;
    }
    View savedTrain;
    int languageBefore;
    View savedBridge;
    OfflineRoom guestBeforeOutfit;
    void StagePose(string sample){
        // The staged samples measure the panel layout. These show the screens players really get.
        if(sample.StartsWith("screen-")){panelLayout=false;return;}
        if(sample.StartsWith("hunt-")){
            var scene=state.activity as HuntScene;
            Expect(HuntStage.Apply(scene,sample),"Museum Hide and Seek stage "+sample);
            huntYaw=Mathf.Atan2((float)scene.Me.fx,(float)scene.Me.fz)*Mathf.Rad2Deg;huntBack=5.4f;huntNews=null;
            if(hunt==scene&&guests!=null)for(int i=0;i<guests.Length;i++)guests[i].Face(scene.match.players[i].fx,scene.match.players[i].fz);
            return;
        }
        if(sample.StartsWith("bomb-")){
            Expect(BombStage.Apply(state.activity as BombScene,sample),"Joker Bomb stage "+sample);
            return;
        }
        if(sample.StartsWith("outfit-")){
            Expect(practicePiece==null&&offline.Accessory<0,"Guest already wearing an item");
            guestBeforeOutfit=offline;
            offline=OutfitFixture(state.actors[state.practiceSeat],0);
            if(sample=="outfit-bridge-shuffled"){
                savedBridge=state;
                state=BridgeMatch.ShuffledOutfit(offline.SelectedAvatar,3);
            }
            LayoutStage();
            return;
        }
        if(sample=="bridge-progress"||sample=="bridge-flight"||sample=="bridge-calm"){
            savedBridge=state;savedMotion=reduce;reduce=sample=="bridge-calm";
            state=BridgeMatch.CollectedTrick(state.actors[0],sample!="bridge-progress");
            state.poll=false;
            return;
        }
        if(sample=="train-quest"){
            savedTrain=state;state=TrainJourney.QuestFixture();
            privateOpen=true;openBook=state.notebook;bookPage=0;
            return;
        }
        if(sample=="train-notebook"||sample=="train-sketch"||sample=="train-reports"){
            savedTrain=state;state=NotebookFixture(state);
            openBook=state.notebook;bookSeat=11;bookPage=sample=="train-reports"?4:sample=="train-sketch"?3:1;privateOpen=true;
            return;
        }
        if(sample.StartsWith("roles-")){
            int code=sample=="roles-en"?0:sample=="roles-zh"?1:2;
            var list=(TrainManifest)state.activity;
            list.group=code;
            SetLanguage(code,false);
            return;
        }
        if(sample.StartsWith("leave-")){
            Send(-3);
            Expect(leave.Open&&!waiting&&pending==null,"Unconfirmed practice exit");
            return;
        }
        if(sample=="bridge-history"){
            ((BridgeReview)state.activity).auction=true;
            return;
        }
        if(sample=="crown-standings"){
            Expect(!privateOpen&&openCalls==null,"Call sheet remained open");
            return;
        }
        if(sample=="crown-session"){
            Expect(!privateOpen&&openCalls==null,"Call sheet remained open");
            privateOpen=true;
            return;
        }
        if(sample=="calls-first"||sample=="calls-final"){
            var sheet=(state.activity as CrownShowdown)?.sheet??state.activity as CrownCallSheet;
            Expect(sheet!=null&&!privateOpen,"Missing public calls");
            OpenCalls(sheet);
            return;
        }
        if(sample.StartsWith("language-")){
            Expect(HomeScreen,"Language control missing");
            SetLanguage(sample=="language-zh"?1:2,true);
            Expect(sample=="language-"+language.Code&&tableFont,"Missing Chinese system font");
            return;
        }
        if(sample.StartsWith("hint-")){
            Expect(!guide.Open&&turnHints&&CanGuide&&HeaderTitle==PracticeTip(state),"Guide did not return to hints");
            return;
        }
        if(sample.StartsWith("guide-")){
            int previous=guide.Answer;
            int code=sample.StartsWith("guide-zh-")?1:2;
            Expect(previous>=0&&guide.Active!=null&&guide.Solved==0,"Missing retry before language change");
            SetLanguage(code,true);
            Expect(language.index==code&&guide.Answer==previous&&guide.Index==0,"Language changed answer");
            return;
        }
        if(sample.StartsWith("example-")){
            if(language.index!=0)SetLanguage(0,false);
            bool retry=sample=="example-retry-"+state.game;
            if(retry){
                OpenGuide();
                guide.Go(0);
            }
            Expect(guide.Open&&guide.Active!=null&&!privateOpen,"Missing public guide");
            int answer=guide.Active.correct;
            guide.Choose(retry?(answer+1)%3:answer);
            return;
        }
        if(IsTrainSample(sample)){
            savedMotion=reduce;
            if(FlightTime(sample)>=0)reduce=sample=="train-calm";
            savedTrain=state;state=TrainSample(state,sample);
            return;
        }
        if(IsStrike(sample)){
            Expect(state.activity is CrownShowdown&&seats.Length==4,"Missing Crown table");
            savedCrown=state;savedMotion=reduce;
            state=StrikeFixture(state,sample);
            reduce=sample.EndsWith("-reduced");
            strikeAge=((CrownShowdown)state.activity).cascade+(sample switch {
                "swords-impact"=>1.87f,"hammer-charge"=>.78f,"hammer-rebound"=>1.68f,"hammer-crush"=>2.10f,
                "ice-draw"=>.94f,"ice-frozen"=>2.24f,"ice-shatter"=>2.46f,
                "cannon-fuse"=>.95f,"cannon-opening"=>1.27f,"cannon-final"=>1.71f,"cannon-impact"=>2.16f,
                "clash-dragon" or "clash-wolf" or "clash-katana" or "clash-ice"=>1.12f,
                "clash-impact"=>2.05f,"clash-hands"=>2.95f,"clash-settled"=>3.45f,
                "dragon-rise"=>.55f,"dragon-coil"=>.86f,"dragon-charge"=>1.32f,"dragon-launch"=>1.68f,
                "dragon-impact"=>1.94f,"dragon-climb"=>2.64f,
                "eagle-sky"=>.30f,"eagle-phoenix"=>.74f,"eagle-dive"=>.98f,"eagle-bank"=>1.27f,
                "eagle-talons"=>1.50f,"eagle-climb"=>1.67f,
                "thunder-cloud"=>.65f,"thunder-twins"=>2.56f,"thunder-overlap"=>1.29f,"thunder-pillar"=>2.84f,
                "thunder-release"=>3.13f,"thunder-arcs"=>4.05f,
                "kraken-rise"=>.18f,"kraken-abyss"=>.9f,"kraken-coral"=>.9f,"kraken-squeeze"=>1.105f,
                "kraken-impact"=>1.64f,"kraken-sink"=>2.0f,
                "cards-ace"=>.69f,"cards-crown"=>.69f,"cards-orbit"=>.75f,"cards-slam"=>.97f,
                "cards-impact"=>1.39f,"cards-fade"=>1.66f,
                "wolf-frost"=>.76f,"wolf-blood"=>.76f,"wolf-lunge"=>.99f,"wolf-bite"=>1.22f,"wolf-claws"=>1.41f,"wolf-fade"=>1.70f,
                "kitsune-leap"=>.38f,"kitsune-orbit"=>.66f,"kitsune-fire"=>1.075f,"kitsune-impact"=>1.36f,"kitsune-fade"=>1.83f,
                "katana-draw"=>.70f,"katana-split"=>1.47f,"katana-cross"=>1.85f,"katana-hold"=>2.185f,"katana-release"=>2.60f,
                "blackhole-open"=>.39f,"blackhole-pull"=>1.46f,"blackhole-collapse"=>1.76f,"blackhole-impact"=>2.31f,
                "ninja-cast"=>.835f,"ninja-lock"=>1.9f,"ninja-cross"=>2.86f,"ninja-slash"=>3.39f,
                "shark-fins"=>.58f,"shark-breach"=>2.48f,"shark-first"=>3.17f,"shark-second"=>3.84f,
                "shark-last"=>4.49f,"shark-dive"=>5.49f,
                "meteors-shower"=>.96f,"meteors-twins"=>1.76f,"meteors-first"=>1.92f,
                "meteors-second"=>2.04f,"meteors-impact"=>2.10f,
                "comet-approach"=>1.23f,"comet-first"=>1.9f,"comet-blast"=>2.14f,
                "saucer-scan"=>1.21f,"saucer-lift"=>2.39f,"saucer-impact"=>2.96f,_=>.61f
            });
            return;
        }
        if(sample.StartsWith("wear-")){
            bool jump=sample=="wear-cat-hat-takeoff"||sample=="wear-cat-hat-peak";
            string key=jump?"wear-cat-hat":sample;
            int index=Array.FindIndex(GearCatalog.Items,g=>key=="wear-"+state.actors[0]+"-"+g.id);
            Expect(index>=0&&state.fitting>0,"Invalid try-on");
            InspectGear(index,true);
            if(jump){
                wornMotion.Select(RosterMotion.Jump);
                wornMotion.age=sample.EndsWith("-peak")?.42f:.09f;
            }else if(sample=="wear-dragon-firewing")wornMotion.Select(1);
            else if(sample=="wear-witch-halo")wornMotion.Select(2);
            RotateGear(0);
            return;
        }
        if(sample.StartsWith("gear-")){
            int index=Array.FindIndex(GearCatalog.Items,g=>sample=="gear-"+g.id);
            Expect(index>=0&&state.fitting>0,"Invalid accessory preview");
            InspectGear(index);
            if(sample=="gear-hat")SetRotation(DragProfile(fittingDrag));
            else gearSpin=false;
            return;
        }
        Expect(!reduce&&state.fitting>0,"Need an animated preview");
        compareLooks=sample=="compare"||sample=="close";
        closeLook=sample=="close";
        previewClip=sample.StartsWith("jump-")?RosterMotion.Jump:sample.StartsWith("walk-")?1:sample=="celebrate"?2:0;
        previewAge=sample=="jump-b"?.43f:sample=="walk-a"?.10f:sample=="walk-b"?.47f:sample=="celebrate"?.37f:0;
        turnAngle=state.actors[0]=="cat"?0:30;
        if(sample=="profile")SetRotation(DragProfile(fittingDrag));
    }
    void CheckPreview(string key,Color32[] pixels){
        if(compareLooks){
            foreach(var photo in photos)
                Expect(photo&&photo.width==448&&photo.height==448,"Missing outfit image for "+key);
        }else{
            bool visible=false;
            foreach(var part in seats[0].root.GetComponentsInChildren<Renderer>()){
                if(!part.enabled||!part.isVisible)continue;
                visible=true;
                foreach(var mat in part.sharedMaterials)
                    Expect(mat&&mat.shader&&mat.shader.isSupported,"Missing material for "+key);
            }
            Expect(visible,"Missing rendered model for "+key);
            Debug.Log("ARCADE_POSE "+key+" "+previewLabels[previewClip]+" "+previewAge);
        }
        if(key.EndsWith("-profile")){
            Expect(!fittingDrag.Active&&Quaternion.Angle(seats[0].root.rotation,Quaternion.Euler(0,-90,0))<.1f,
                "Character profile rotation");
        }else if(!key.EndsWith("-idle")&&!compareLooks&&previewClip!=1&&previewClip!=RosterMotion.Jump)return;
        ComparePose(key,pixels);
    }
    void ComparePose(string key,Color32[] pixels){
        // Sample the preview only, excluding controls, title and sidebar.
        var d=Display();
        var rgb=new byte[200*96*3];
        int n=0;
        for(int y=146;y<530;y+=4)for(int x=52;x<852;x+=4){
            int row=Screen.height-1-(int)(d.y+y*d.scale);
            var pixel=pixels[row*Screen.width+(int)(d.x+x*d.scale)];
            rgb[n++]=pixel.r;rgb[n++]=pixel.g;rgb[n++]=pixel.b;
        }
        if(key.EndsWith("-idle")||key.EndsWith("-takeoff")||key.EndsWith("-walk-a")||key.EndsWith("-jump-a")||key.EndsWith("-compare"))priorPreview=rgb;
        else{
            Expect(ChangedPreview(priorPreview,rgb),"Unchanged preview for "+key);
            priorPreview=null;
        }
    }
    // Both Mac 001 failures covered over 0.8% of the image with shader
    // error magenta. Allow small costume highlights and save the PNG first.
    static int ShaderErrorPixels(Color32[] pixels){
        int count=0;
        foreach(var p in pixels)
            if(p.r>=235&&p.g<=20&&p.b>=235)count++;
        return count;
    }
    void CaptureTable(string key){
        Expect(cam&&seats?.Length==state.actors.Length,"Missing camera or actors");
        var frame=new Texture2D(Screen.width,Screen.height,TextureFormat.RGB24,false);
        try{
            frame.ReadPixels(new Rect(0,0,Screen.width,Screen.height),0,0);
            frame.Apply();
            var pixels=frame.GetPixels32();
            if(key.StartsWith("outfit-")){
                int wearer=key=="outfit-bridge-shuffled"?3:0;
                Expect(state.practiceSeat==wearer&&state.actors[wearer]==offline.SelectedAvatar,"Wrong practice seat");
                var actor=seats[wearer];
                var fit=FitFor(state.actors[wearer],0);
                Expect(practicePiece!=null&&practicePiece.root.parent.parent==actor.Joint(fit.socket)&&
                    practicePiece.root.GetComponentsInChildren<Renderer>().Any(r=>r.enabled&&r.gameObject.activeInHierarchy),
                    "Missing owned accessory on "+state.game);
                Expect(!fit.hide||!actor.Joint("Headpiece").gameObject.activeSelf,"Overlapping hats");
                Expect(offline.RoomHello==guestBeforeOutfit.RoomHello,"Outfit changed guest handshake");
                offline=guestBeforeOutfit;guestBeforeOutfit=null;
                if(key=="outfit-bridge-shuffled"){state=savedBridge;savedBridge=null;}
                LayoutStage();
                Expect(practicePiece==null,"Accessory remained after guest restoration");
            }
            if(key.StartsWith("bomb-")&&key!="bomb-setup"&&key!="bomb-result"){
                var scene=state.activity as BombScene;
                Expect(scene!=null&&bomb==scene&&bombCam&&bombCam.isActiveAndEnabled&&runners?.Length==scene.match.players.Length,"Missing Joker Bomb arena in "+key);
                Expect((key=="bomb-stands")!=scene.Me.alive&&(key!="bomb-holding"||scene.Holding)&&(key!="bomb-jump"||scene.Me.Airborne(scene.Now)),"Wrong Joker Bomb moment in "+key);
                foreach(string name in new[]{"BombGlow","BombCrowd","BombCurtain","BombConfetti"})Expect(Resources.Load<Shader>(name)?.isSupported==true,"Unsupported shader "+name);
            }
            if(IsHuntSample(key)){
                var scene=state.activity as HuntScene;
                Expect(scene!=null&&hunt==scene&&huntCam&&huntCam.isActiveAndEnabled&&guests?.Length==scene.match.players.Length,"Missing museum in "+key);
                foreach(string name in new[]{"HuntStone","HuntVisitor","HuntBeam"})Expect(Resources.Load<Shader>("Museum/"+name)?.isSupported==true,"Unsupported shader "+name);
                Expect((key!="hunt-hidden"||scene.Me.prop!=0)&&(key!="hunt-steal"||scene.Me.grab>0)&&(key!="hunt-torch"||!scene.Me.thief)&&
                    (key!="hunt-alarm"||scene.Me.frozenUntil>scene.Now),"Wrong Museum Hide and Seek moment in "+key);
                Expect(huntBack>1.5f,"Camera pressed against a wall in "+key);
            }
            if(key=="hunt-result")Expect(hunt==null&&!huntRoot,"Museum left behind after the match");
            if(key=="bomb-result")Expect(bomb==null&&!bombRoot&&cam.enabled&&state.standings?.Length==4,"Arena left behind after the match");
            if(key.StartsWith("leave-")){
                Expect(leave.Valid(state)&&key=="leave-"+state.game,"Missing leave confirmation");
                var area=Display();
                var button=frame.GetPixel((int)(area.x+340*area.scale),Screen.height-1-(int)(area.y+430*area.scale));
                if(QualitySettings.activeColorSpace==ColorSpace.Linear)button=button.linear;
                Expect(button.r>.8f&&button.g>.55f&&button.b<.6f,"Missing Stay button");
                leave.Cancel();
            }
            if(key=="bridge-call"){
                // The scripted 7NT is followed by three passes. Sample away from
                // the text, allowing a pixel of rounding at scaled resolutions.
                var area=Display();
                for(int seat=0;seat<4;seat++){
                    int gold=0;
                    for(int x=840+100*seat;x<862+100*seat;x++){
                        int px=(int)(area.x+x*area.scale);
                        for(int y=440;y<=443;y++){
                            int py=Screen.height-1-(int)(area.y+y*area.scale);
                            var pixel=pixels[py*Screen.width+px];
                            if(pixel.r>200&&pixel.g>140&&pixel.b<160){gold++;break;}
                        }
                    }
                    Expect((gold>12)==(seat==0),"Wrong winning bid underline");
                }
            }
            if(key=="bridge-flight"||key=="bridge-calm"){
                var live=(BridgeTable)state.activity;
                var flight=live.flights[0];
                float progress=flight.Progress(live.clock(),reduce);
                Expect(live.cards.Length==1&&(key=="bridge-calm"?progress==1:progress>.75f&&progress<.95f),"Wrong lead timing");
                var area=Display();
                float x=Mathf.Lerp(flight.x,883.5f,progress);
                float y=Mathf.Lerp(flight.y,467.5f,progress);
                // Sample the paper to the left of the rank.
                var paper=frame.GetPixel((int)(area.x+(x-22)*area.scale),Screen.height-1-(int)(area.y+(y-16)*area.scale));
                Expect(paper.r>.85f&&paper.g>.8f&&paper.b>.7f,"Missing played card");
                state=savedBridge;savedBridge=null;reduce=savedMotion;
            }
            if(key=="bridge-lead"||key=="bridge-progress"){
                var live=(BridgeTable)state.activity;
                var area=Display();
                int row=Screen.height-1-(int)(area.y+758*area.scale);
                bool Filled(int x){
                    var pixel=pixels[row*Screen.width+(int)(area.x+x*area.scale)];
                    return pixel.g>145;
                }
                Expect(Filled(74)==(live.declarerWon>0)&&Filled(774)==(live.defendersWon>0),"Wrong visible trick count");
                if(key=="bridge-progress"){
                    // In the stack hold, the outer slots are empty and the
                    // winner alone has a blue-backed trick in the score strip.
                    for(int seat=0;seat<4;seat++){
                        int py=Screen.height-1-(int)(area.y+BridgeCollection.PileY*area.scale);
                        int px=(int)(area.x+BridgeCollection.PileX(seat)*area.scale);
                        Color32 back=pixels[py*Screen.width+px];
                        if(QualitySettings.activeColorSpace==ColorSpace.Linear)back=((Color)back).linear;
                        Expect((back.g>45&&back.b>55)==(seat==live.winner),"Trick pile on wrong seat");
                    }
                    int paper=0;
                    for(int y=440;y<495;y+=3)for(int x=1000;x<1045;x+=3){
                        int py=Screen.height-1-(int)(area.y+y*area.scale);
                        var pixel=pixels[py*Screen.width+(int)(area.x+x*area.scale)];
                        if(pixel.r>205&&pixel.g>195&&pixel.b>175)paper++;
                    }
                    Expect(paper>90,"Missing collected stack");
                    Expect(savedBridge!=null&&live.remaining==12&&live.declarerWon+live.defendersWon==1,"Wrong collected trick");
                    state=savedBridge;savedBridge=null;reduce=savedMotion;
                }
            }
            if(key=="bridge-result"){
                var results=(BridgeResults)state.activity;
                var area=Display();
                for(int j=0;j<4;j++){
                    int row=Screen.height-1-(int)(area.y+(446+j*44)*area.scale);
                    var pixel=pixels[row*Screen.width+(int)(area.x+51*area.scale)];
                    bool marked=pixel.r>190&&pixel.g>140&&pixel.b<165;
                    Expect(marked==((results.order[j]==0)==results.deal.success),"Wrong solo winner at "+j);
                }
            }
            if(key=="bridge-review"||key=="bridge-history"){
                var book=(BridgeReview)state.activity;
                Expect(book.auction==(key=="bridge-history")&&book.Current.bids.Length==4,"Wrong deal review tab");
                var area=Display();
                int faces=0;
                for(int y=365;y<680;y+=3)for(int x=310;x<1210;x+=3){
                    int row=Screen.height-1-(int)(area.y+y*area.scale);
                    var pixel=pixels[row*Screen.width+(int)(area.x+x*area.scale)];
                    if(pixel.r>190&&pixel.g>190&&pixel.b>160)faces++;
                }
                Expect(book.auction?faces<2500:faces>11000,"Unexpected review card coverage");
            }
            if(key=="crown-pocket"){
                var area=Display();
                for(int i=0;i<7;i++){
                    int faces=0;
                    for(int y=570;y<665;y+=4)for(int dx=-42;dx<43;dx+=4){
                        int row=Screen.height-1-(int)(area.y+y*area.scale);
                        var pixel=pixels[row*Screen.width+(int)(area.x+(262+i*126+dx)*area.scale)];
                        if(pixel.r>185&&pixel.g>185&&pixel.b>170)faces++;
                    }
                    Expect(faces>145,"Missing unplaced card "+i);
                }
            }
            if(key=="crown-clash"){
                Expect(state.activity is CrownArrange readyHand&&readyHand.source<0,"Unexpected drag after auto arrange");
                var area=Display();
                for(int i=0;i<7;i++){
                    int facePixels=0;
                    for(int y=399;y<501;y+=4)for(int dx=-47;dx<48;dx+=4){
                        int row=Screen.height-1-(int)(area.y+y*area.scale);
                        var pixel=pixels[row*Screen.width+(int)(area.x+(CardArt.CrownCenter(i)+dx)*area.scale)];
                        if(pixel.r>185&&pixel.g>185&&pixel.b>170)facePixels++;
                    }
                    Expect(facePixels>200,"Missing arrangement card "+i);
                }
            }
            if(key=="crown-grid"){
                var board=(CrownCalls)state.activity;
                var area=Display();
                for(int r=0;r<4;r++)for(int col=0;col<board.seats;col++){
                    int x=265+col*980/board.seats;
                    int y=429+r*71;
                    int row=Screen.height-1-(int)(area.y+y*area.scale);
                    var pixel=pixels[row*Screen.width+(int)(area.x+x*area.scale)];
                    bool marked=pixel.r>190&&pixel.g>145&&pixel.b<170;
                    bool selected=r==2&&col==board.seats-1||r==3&&col==1;
                    Expect(marked==selected,"Wrong call highlight at "+r+"/"+col);
                }
            }
            if(key=="crown-standings"){
                var results=((CrownCallSheet)state.activity).board.latest;
                Expect(!privateOpen&&openCalls==null&&results.Length==4,"Deal standings obscured");
                var area=Display();
                for(int i=0;i<results.Length;i++){
                    int row=Screen.height-1-(int)(area.y+(416+i*48)*area.scale);
                    var pixel=pixels[row*Screen.width+(int)(area.x+57*area.scale)];
                    bool marked=pixel.r>190&&pixel.g>140&&pixel.b<165;
                    Expect(marked==(results[i].rank==1),"Wrong deal winner stripe at row "+i);
                }
            }
            if(key=="crown-session"){
                Expect(privateOpen&&openCalls==null&&state.activity is CrownCallSheet sheet&&sheet.board!=null,
                    "Expected session scoreboard");
                var area=Display();
                int goldPixels=0;
                for(int y=259;y<281;y++)for(int x=120;x<158;x++){
                    int row=Screen.height-1-(int)(area.y+y*area.scale);
                    var pixel=pixels[row*Screen.width+(int)(area.x+x*area.scale)];
                    if(pixel.r>190&&pixel.g>140&&pixel.b<165)goldPixels++;
                }
                Expect(goldPixels>400,"Missing Crown first place medal");
                privateOpen=false;
            }
            if(key=="calls-first"||key=="calls-final"){
                Expect(privateOpen&&openCalls!=null&&openCalls.Count==state.names.Length&&
                    openCalls.rows==(key=="calls-first"?1:4),"Wrong public call sheet");
                Expect(openCalls.Target(0,0)==1&&openCalls.Target(0,3)==-1,"Wrong call history");
                privateOpen=false;openCalls=null;
            }
            if(key.StartsWith("language-")){
                Expect(key=="language-"+language.Code,"Unexpected menu language");
                foreach(string option in state.options){
                    string text=Caption(option);
                    Expect(text!=option,"Missing menu translation for "+option);
                    foreach(char ch in text)Expect(tableFont.HasCharacter(ch),"Missing menu glyph "+ch);
                }
                Expect(PlayerPrefs.GetInt(LanguageKey,-1)==languageBefore,"Language check modified settings");
                SetLanguage(0,false);
            }
            if(key.StartsWith("hint-")){
                Expect(HeaderTitle!=null&&HeaderTitle==turnHint&&HeaderTitle!=state.title,"No active turn hint");
                var display=Display();
                int ink=0;
                for(int y=9;y<63;y++)for(int x=396;x<760;x++){
                    int row=Screen.height-1-(int)(display.y+y*display.scale);
                    var p=pixels[row*Screen.width+(int)(display.x+x*display.scale)];
                    if(p.g>190&&p.g>p.r+35&&p.b>140)ink++;
                }
                Expect(ink>30,"Missing turn hint text for "+key);
                turnHints=false;
                Expect(HeaderTitle==state.title,"Title did not return");
            }
            if(key.StartsWith("guide-")){
                Expect(guide.Open&&!privateOpen&&guide.Answer>=0&&guide.Solved==0,"Lost guide state");
                Expect(key=="guide-"+language.Code+"-"+state.game,"Wrong guide language");
                string text=language.Guide(guide.Active.prompt);
                Expect(text!=guide.Active.prompt&&tableFont,"Untranslated guide");
                foreach(char ch in text)if(ch>127)Expect(tableFont.HasCharacter(ch),"Missing example glyph "+ch);
                Expect(PlayerPrefs.GetInt(LanguageKey,-1)==languageBefore,"Check saved guide language");
            }
            if(key.StartsWith("example-")){
                bool retry=key=="example-retry-"+state.game;
                Expect(!privateOpen&&guide.Open&&guide.Solved==(retry?0:1),"Guide feedback mismatch");
                int gold=0;
                var d=Display();
                int left=80+guide.Answer*380;
                for(int y=335;y<400;y+=3)for(int x=left+10;x<left+350;x+=4){
                    int row=Screen.height-1-(int)(d.y+y*d.scale);
                    var px=pixels[row*Screen.width+(int)(d.x+x*d.scale)];
                    if(px.r>200&&px.g>135&&px.b<175)gold++;
                }
                Expect(gold>850,"Missing highlighted guide answer");
                if(!retry){turnHints=true;guide.Close();}
            }
            if(key=="last-train")Expect(stage.PatrolClosed()&&Mathf.Abs(seats[0].root.position.y-.42f)<.01f,"Patrol did not release the table");
            if(key=="train-sketch"){
                Expect(privateOpen&&bookPage==3&&bookPaper&&openBook==state.notebook,"Missing sketch page");
                // The page moved to the web layout, so read the drawing itself rather than fixed screen points.
                var ink=state.notebook.Sketch;
                Expect(ink.At(200,120)==4&&ink.At(370,195)==2&&ink.At(300,120)==0,"Wrong ink or eraser gap");
                privateOpen=false;CloseBook();state=savedTrain;savedTrain=null;
                Expect(bookPaper==null&&openBook==null,"Private paper retained");
            }
            if(key=="train-quest"){
                Expect(privateOpen&&bookPage==0&&openBook==state.notebook&&openBook!=savedTrain.notebook&&
                    state.secret.Contains("Saboteur Hunter")&&state.secret.Contains("Scored at journey end"),"Missing quest");
                privateOpen=false;CloseBook();state=savedTrain;savedTrain=null;
            }
            if(key=="train-reports"){
                Expect(privateOpen&&bookPage==4&&openBook==state.notebook&&openBook.Reports.Count==3,"Missing report page");
                privateOpen=false;CloseBook();state=savedTrain;savedTrain=null;
                Expect(openBook==null&&state.notebook.Reports.Count==0,"Report sample retained");
            }
            if(key=="train-notebook"){
                Expect(privateOpen&&openBook==state.notebook&&bookSeat==11&&bookPage==1,"Missing people page");
                var marked=openBook.Person(11);
                Expect(marked.mark==TrainNotebook.Mark.Suspect&&marked.path&&!marked.clash&&marked.text=="Seen by the doors","Wrong person, trust or tag selection");
                privateOpen=false;CloseBook();state=savedTrain;savedTrain=null;
            }
            if(key.StartsWith("roles-")){
                var list=(TrainManifest)state.activity;
                Expect(!privateOpen&&state.secret==null&&language.index==list.group,"Unexpected boarding disclosure");
                if(language.index>0){
                    foreach(var role in list.groups.SelectMany(g=>g)){
                        var info=TrainManifest.Describe(role.key,language.index);
                        foreach(char ch in info.name+info.rule)if(ch>127)Expect(tableFont&&tableFont.HasCharacter(ch),"Missing role glyph");
                    }
                }
                var area=Display();
                var active=frame.GetPixel((int)(area.x+(85+394*list.group)*area.scale),
                    Screen.height-1-(int)(area.y+255*area.scale));
                if(QualitySettings.activeColorSpace==ColorSpace.Linear)active=active.linear;
                Expect(active.r>.8f&&active.g>.55f&&active.b<.6f,"Missing selected role highlight");
                SetLanguage(0,false);
            }
            // The web's 3D rooms replaced the old stage scenery. The Last Train player's own checks cover them,
            // so the old stage is only measured where it is still on screen.
            string room=key.StartsWith("train-")&&state.train?TrainScenes.For(state.trainPhase):null;
            bool journeyPage=room!=null&&!trainWorldFailed&&trainWorld!=null&&trainWorld.Has(room);
            if(!journeyPage&&(key=="train-aisle"||key=="train-cabin")){
                string patrolProblem=stage.PatrolProblem(state.activity as TrainPatrol,seats[0]);
                Expect(patrolProblem==null,"Missing 3D patrol or leaked figures for "+key+": "+patrolProblem);
                var display=Display();
                int teal=0,linen=0,exposed=0;
                for(int y=390;y<490;y+=2)for(int x=62;x<750;x+=2){
                    int row=Screen.height-1-(int)(display.y+y*display.scale);
                    var pixel=pixels[row*Screen.width+(int)(display.x+x*display.scale)];
                    if(pixel.g>pixel.r+35&&pixel.b>pixel.r+35)teal++;
                    if(pixel.r>220&&pixel.g>220&&pixel.b>220){
                        linen++;
                        // Only the sheet left of the blanket and below the pillow is fully visible.
                        if(x>=334&&x<436&&y>=470&&y<486)exposed++;
                    }
                }
                Expect(key=="train-aisle"?teal>2500&&linen<500:exposed>=390&&teal>1500,"Missing patrol scenery for "+key);
            }
            if(IsTrainSample(key)){
                if(!journeyPage){
                    var display=Display();
                    int bright=0;
                    if(key=="train-quests"){
                        for(int i=0;i<12;i++){
                            int row=Screen.height-1-(int)(display.y+(380+i/2*60)*display.scale);
                            var pixel=pixels[row*Screen.width+(int)(display.x+(47+i%2*602)*display.scale)];
                            bool complete=pixel.r>190&&pixel.g>145&&pixel.b<170;
                            Expect(complete==(i<6),"Wrong side quest completion stripe "+i);
                        }
                    }
                    bool choosing=state.activity is TrainVote;
                    int top=choosing?676:411,bottom=choosing?723:545;
                    for(int y=top;y<bottom;y++)for(int x=65;x<750;x+=2){
                        int row=Screen.height-1-(int)(display.y+y*display.scale);
                        var pixel=pixels[row*Screen.width+(int)(display.x+x*display.scale)];
                        if(pixel.r>180&&pixel.g>150)bright++;
                    }
                    Expect(bright>(choosing?1200:130),"Missing train ballot content for "+key);
                    int flight=FlightTime(key);
                    if(flight>=0){
                        Expect(stage.DepartureVisible(flight,reduce),"Incorrect departure scene for "+key);
                        Expect(seats[1].root.position.z<0,"Traveller stayed on the platform");
                    }
                }
                state=savedTrain;savedTrain=null;reduce=savedMotion;
            }
            if(key.StartsWith("wear-")){
                var actor=seats[0];
                var fit=fits.Find(state.actors[0],GearCatalog.Items[gearIndex].id);
                var hat=actor.Joint("Headpiece");
                Expect(tryingOn&&gearMount.parent==actor.Joint(fit.socket)&&gear.root.parent==gearMount&&
                    actor.root.gameObject.activeSelf,"Wrong accessory socket");
                Expect(!fit.hide||(hat&&!hat.gameObject.activeSelf),"Conflicting headpiece");
                var visible=gear.root.GetComponentsInChildren<Renderer>();
                Expect(visible.Length>0&&visible.All(r=>r.isVisible&&r.sharedMaterial.shader.isSupported),"Missing worn item");
                if(key=="wear-cat-hat-takeoff"||key=="wear-cat-hat-peak"){
                    Expect(wornMotion.clip==RosterMotion.Jump&&Mathf.Abs(actor.root.localScale.x-fit.jumpSize)<.0001f,
                        "Wrong jump framing");
                    if(key.EndsWith("-takeoff"))takeoffHeight=gear.root.position.y;
                    else Expect(gear.root.position.y>takeoffHeight+.05f,"Hat did not rise with the head");
                    ComparePose(key,pixels);
                }
                CloseGear();
                Expect(!tryingOn&&gear==null&&(!fit.hide||hat.gameObject.activeSelf),"Failed to restore headpiece");
            }
            if(key.StartsWith("gear-")){
                Expect(gear!=null&&key=="gear-"+GearCatalog.Items[gearIndex].id&&!seats[0].root.gameObject.activeSelf,
                    "Accessory replaced the wrong model");
                if(key=="gear-hat")Expect(!gearSpin&&!fittingDrag.Active&&Mathf.Abs(gearYaw+Mathf.PI/2)<.0001f,
                    "Accessory drag did not stop rotation");
                var parts=gear.root.GetComponentsInChildren<Renderer>();
                Expect(parts.Length>0&&parts.All(r=>r.isVisible&&r.sharedMaterial.shader.isSupported),"Invisible accessory "+key);
                CloseGear();
                Expect(gear==null&&seats[0].root.gameObject.activeSelf,"Character failed to return");
            }
            if(key.StartsWith("fitting-"))CheckPreview(key,pixels);
            if(savedCrown!=null){
                int expected=key=="swords-fan"?9:key=="swords-impact"?1:0;
                Expect(stage.VisibleFan()==expected,"Unexpected visible blade count for "+key);
                bool hammer=key.StartsWith("hammer-");
                Expect(stage.VisibleHammer()==(hammer&&!reduce),"Unexpected hammer for "+key);
                Expect(stage.ActiveFractures()==(key=="hammer-crush"?12:0),"Unexpected fracture count for "+key);
                int crystals=key switch {"ice-draw"=>6,"ice-frozen"=>10,"ice-shatter"=>26,_=>0};
                Expect(stage.ActiveCrystals()==crystals,"Unexpected ice geometry for "+key);
                int barrels=key.StartsWith("cannon-")&&!reduce?2:0;
                int shots=key=="cannon-opening"||key=="cannon-final"?2:0;
                Expect(stage.VisibleArtillery()==(barrels,shots),"Unexpected cannon or shell count for "+key);
                var rocks=key switch {
                    "meteors-shower"=>(4,0,0,0),"meteors-twins"=>(0,2,0,0),
                    "meteors-first"=>(0,1,1,0),"meteors-second"=>(0,0,2,2),
                    "meteors-impact"=>(0,0,1,3),_=>(0,0,0,0)
                };
                Expect(meteorSample==rocks,"Unexpected meteor draws for "+key+" "+meteorSample);
                var stars=key switch {"comet-approach"=>(1,0,0),"comet-first"=>(0,1,0),"comet-blast"=>(0,1,1),_=>(0,0,0)};
                Expect(stage.VisibleComets()==stars,"Unexpected comet or explosion count for "+key);
                int fleetSize=key.StartsWith("saucer-")&&!reduce?3:0;
                Expect(stage.VisibleFleet()==(fleetSize,key=="saucer-impact"?3:0),"Unexpected fleet or beams for "+key);
                var bites=key switch {
                    "shark-fins"=>(3,0,0),"shark-breach"=>(0,1,0),"shark-first"=>(0,1,1),
                    "shark-second"=>(0,1,2),"shark-last"=>(0,1,3),"shark-dive"=>(0,1,3),
                    "shark-reduced"=>(0,0,3),_=>(0,0,0)
                };
                Expect(sharkSample==bites,"Unexpected shark pose for "+key+" "+sharkSample);
                var blades=key switch {
                    "ninja-cast"=>(1,11,0,0),"ninja-lock"=>(0,22,0,0),
                    "ninja-cross"=>(0,22,2,0),"ninja-slash"=>(0,22,0,7),_=>(0,0,0,0)
                };
                Expect(ninjaSample==blades,"Unexpected ninja draws for "+key+" "+ninjaSample);
                var wells=key switch {
                    "blackhole-open"=>(1,0,0,0),"blackhole-pull"=>(1,1,0,0),
                    "blackhole-collapse"=>(1,0,0,0),"blackhole-impact"=>(0,0,2,94),_=>(0,0,0,0)
                };
                Expect(holeSample==wells,"Unexpected black hole draws for "+key+" "+holeSample);
                var strokes=key switch {
                    "katana-draw"=>(1,0,0,0),"katana-split"=>(0,1,1,0),
                    "katana-cross"=>(0,1,3,0),"katana-hold"=>(0,0,2,0),
                    "katana-release"=>(0,0,0,1),_=>(0,0,0,0)
                };
                Expect(bladeSample==strokes,"Unexpected katana draws for "+key+" "+bladeSample);
                var shrine=key switch {
                    "kitsune-leap"=>(1,1,8,0),"kitsune-orbit"=>(1,1,8,0),"kitsune-fire"=>(1,1,5,0),
                    "kitsune-impact"=>(1,1,0,1),"kitsune-fade"=>(1,1,0,1),_=>(0,0,0,0)
                };
                Expect(foxSample==shrine,"Unexpected Kitsune draws for "+key+" "+foxSample);
                var pack=key switch {
                    "wolf-frost"=>(1,1,0,0),"wolf-blood"=>(1,1,0,0),"wolf-lunge"=>(1,1,0,0),
                    "wolf-bite"=>(1,1,2,1),"wolf-claws"=>(1,1,5,1),"wolf-fade"=>(1,1,5,1),_=>(0,0,0,0)
                };
                Expect(wolfSample==pack,"Unexpected wolf draws for "+key+" "+wolfSample);
                var tarot=key switch {
                    "cards-ace"=>(6,1,1,0),"cards-crown"=>(8,1,1,0),"cards-orbit"=>(10,1,1,0),
                    "cards-slam"=>(10,1,1,0),"cards-impact"=>(10,1,1,6),"cards-fade"=>(0,0,0,6),_=>(0,0,0,0)
                };
                Expect(tarotSample==tarot,"Unexpected tarot draws for "+key+" "+tarotSample);
                var kraken=key switch {
                    "kraken-rise"=>(1,0,1,0),"kraken-abyss"=>(1,4,1,0),"kraken-coral"=>(1,6,1,0),
                    "kraken-squeeze"=>(1,8,1,0),"kraken-impact"=>(1,8,1,1),"kraken-sink"=>(0,0,0,1),_=>(0,0,0,0)
                };
                Expect(krakenSample==kraken,"Unexpected Kraken draws for "+key+" "+krakenSample);
                var storm=key switch {
                    "thunder-cloud"=>(3,0,0,0),"thunder-twins"=>(3,3,0,0),"thunder-overlap"=>(3,2,0,0),
                    "thunder-pillar"=>(3,4,1,0),"thunder-release"=>(3,3,1,2),"thunder-arcs"=>(0,0,0,2),_=>(0,0,0,0)
                };
                Expect(thunderSample==storm,"Unexpected storm draws for "+key+" "+thunderSample);
                var duel=key switch {
                    "clash-dragon" or "clash-wolf" or "clash-katana" or "clash-ice"=>(2,0,0,0),
                    "clash-impact"=>(0,1,1,0),"clash-hands"=>(0,0,0,1),_=>(0,0,0,0)
                };
                Expect(clashSample==duel,"Unexpected tie draws for "+key+" "+clashSample);
                if(key.StartsWith("clash-")&&!reduce)
                    Expect(clashSheet&&clashSheet.width==2048&&clashSheet.height==2048,"Missing clash sheet");
                var dragon=key switch {
                    "dragon-rise" or "dragon-coil" or "dragon-climb"=>(1,0,0,0),
                    "dragon-charge" or "dragon-launch"=>(1,1,0,0),
                    "dragon-impact"=>(1,0,33,2),_=>(0,0,0,0)
                };
                Expect(dragonSample==dragon,"Unexpected Dragon draws for "+key+" "+dragonSample);
                if(key.StartsWith("dragon-")&&!reduce){
                    var sheet=dragonSheets[((CrownShowdown)state.activity).tier-1];
                    Expect(sheet&&sheet.width==2048&&sheet.height==2048,"Missing Dragon sheet");
                }
                var bird=key switch {
                    "eagle-sky"=>(1,1,0,1),"eagle-phoenix"=>(1,1,0,0),"eagle-dive"=>(1,1,0,0),
                    "eagle-bank"=>(1,1,3,0),"eagle-talons"=>(1,1,7,0),"eagle-climb"=>(1,1,7,2),_=>(0,0,0,0)
                };
                Expect(eagleSample==bird,"Unexpected Eagle draws for "+key+" "+eagleSample);
                if(key.StartsWith("eagle-")&&!reduce){
                    var sheet=eagleSheets[((CrownShowdown)state.activity).tier-1];
                    Expect(sheet&&sheet.width==2048&&sheet.height==2048,"Missing Eagle sheet");
                }
                if(key.StartsWith("thunder-")&&!reduce)
                    Expect(thunderSheet&&thunderSheet.width==2048&&thunderSheet.height==2048,"Missing storm sheet");
                if(key.StartsWith("kraken-")&&!reduce)
                    Expect(krakenSheet&&krakenSheet.width==2048&&krakenSheet.height==2048,"Missing Kraken sheet");
                if(key.StartsWith("cards-")&&!reduce)
                    Expect(tarotSheet&&tarotSheet.width==2048&&tarotSheet.height==2048,"Missing tarot sheet");
                if(key.StartsWith("wolf-")&&!reduce){
                    var sheet=wolfSheets[((CrownShowdown)state.activity).tier-1];
                    Expect(sheet&&sheet.width==2048&&sheet.height==2048,"Missing wolf sheet");
                }
                if(key.StartsWith("kitsune-")&&!reduce)
                    Expect(foxSheets[2]&&foxSheets[2].width==2048&&foxSheets[2].height==2048,"Missing Kitsune sheet");
                Expect(splitHands==(key=="katana-split"||key=="katana-cross"||key=="katana-hold"?1:0),"Incorrect hand split for "+key);
                if(key.StartsWith("katana-")&&!reduce)
                    Expect(katanaSheets[2]&&katanaSheets[2].width==2048&&katanaSheets[2].height==2048,"Missing katana sheet");
                if(key.StartsWith("blackhole-")&&!reduce)
                    Expect(holeSheet&&holeSheet.width==2048&&holeSheet.height==2048,"Missing black hole sheet");
                if(key.StartsWith("ninja-")&&!reduce)
                    Expect(ninjaSheet&&ninjaSheet.width==2048&&ninjaSheet.height==2048,"Missing ninja sheet");
                Expect(crownMark==((CrownShowdown)state.activity).mark,"Incorrect mark for "+key);
                if(key.StartsWith("shark-"))
                    Expect(crownMark=="bitten"&&sharkAtlas&&sharkAtlas.width==2048&&sharkAtlas.height==2048,"Missing shark sheet");
                else if(key.StartsWith("clash-"))Expect(!crownDamage&&!crownGlow&&state.hits.Length==0,"Damage on tie");
                else Expect(crownDamage&&crownGlow,"Missing impact art for "+key);
                state=savedCrown;savedCrown=null;reduce=savedMotion;
            }
            int light=0,dark=0;
            for(int i=0;i<pixels.Length;i+=43){
                int sum=pixels[i].r+pixels[i].g+pixels[i].b;
                if(sum>480)light++;
                if(sum<300)dark++;
            }
            Expect(light>10&&dark>10,"Flat frame in "+key);
            using(var stream=new FileStream(Path.Combine(checkDirectory,key+".png"),FileMode.CreateNew)){
                var png=frame.EncodeToPNG();
                stream.Write(png,0,png.Length);
            }
            if(key.StartsWith("screen-")){
                Expect(Time.frameCount-webFrame<=1,"Old panel shown for "+key);
                panelLayout=true;
            }
            if(key=="crown-clash"||key=="last-train"||key.StartsWith("screen-")){
                int count=ShaderErrorPixels(pixels);
                Debug.Log("ARCADE_MAGENTA "+key+" "+count+"/"+pixels.Length);
                Expect(count*400L<pixels.Length,"Possible shader failure in "+key+" (inspect saved bases)");
            }
            Debug.Log("ARCADE_FRAME "+key);
        }finally{Destroy(frame);}
    }
    void CheckOptions(){
        languageBefore=PlayerPrefs.GetInt(LanguageKey,-1);
        int before=PlayerPrefs.GetInt(PreferencesKey,-1);
        Expect(tapSource&&tapClip&&tapSource.clip==tapClip&&tapClip.samples==1200&&
            tapClip.frequency==TablePreferences.Rate,"Missing table tap");
        Expect(paperSource&&paperSource!=tapSource&&dealClip&&slideClip&&dealClip.samples==2880&&slideClip.samples==2000&&
            dealClip.frequency==TablePreferences.Rate&&slideClip.frequency==TablePreferences.Rate,"Missing paper effects");
        Expect(UnityEngine.Object.FindAnyObjectByType<AudioListener>(),"Missing shared listener");
        muted=reduce=true;
        SaveOptions();
        Expect(AudioListener.volume==0,"Effects toggle did not silence the player");
        muted=reduce=false;
        SaveOptions();
        Expect(AudioListener.volume==originalVolume,"Effects level did not recover");
        privacy.Cover();
        ApplySound();
        Expect(AudioListener.volume==0,"Covered table is audible");
        privacy.Reveal();
        ApplySound();
        Expect(!privacy.Hidden&&AudioListener.volume==originalVolume,"Revealed table stayed muted");
        Expect(PlayerPrefs.GetInt(PreferencesKey,-1)==before,"Check modified player preferences");
    }
    IEnumerator CheckPlayer(){
        string savedPortrait=PlayerPrefs.GetString(PortraitKey,"");
        bool optionsChecked=false;
        var steps=Scenario(()=>state,CaptureTable,StagePose).GetEnumerator();
        float start=Time.realtimeSinceStartup;
        bool passed=false;
        while(true){
            yield return new WaitForEndOfFrame();
            try{
                Expect(error==null&&checkFailure==null,error??checkFailure);
                Expect(!privacy.Hidden,"Functional check interrupted by a hidden table");
                if(!optionsChecked){panelLayout=true;CheckOptions();optionsChecked=true;}
                Expect(Time.realtimeSinceStartup-start<180,"Functional check timeout");
                if(waiting||pending!=null||state==null||Time.time-changed<.9f)continue;
                if(!steps.MoveNext()){
                    Expect(!portrait.enabled&&PlayerPrefs.GetString(PortraitKey,"")==savedPortrait,
                        "Functional check changed the guest character");
                    passed=true;break;
                }
                if(steps.Current!=FrameOnly){
                    Send(steps.Current);
                    if(steps.Current==-3&&leave.Open)ConfirmLeave();
                }
            }catch(Exception e){Debug.LogException(e);break;}
        }
        steps.Dispose();
        Application.logMessageReceived-=CheckLog;
        if(passed)Debug.Log("ARCADE_CHECK_PASS");
        Application.Quit(passed?0:1);
    }
}

public sealed partial class PartyStage {
    internal bool PatrolClosed()=>lastDoor<0&&(!hallCamera||!hallCamera.isActiveAndEnabled);
    internal bool PatrolVisible(TrainPatrol patrol,AvatarRig traveller)=>PatrolProblem(patrol,traveller)==null;
    // Mac check 003 stopped here without saying which condition failed. Name it.
    internal string PatrolProblem(TrainPatrol patrol,AvatarRig traveller){
        if(patrol==null)return "no patrol activity";
        if(!hallCamera)return "no hall camera";
        if(!hallCamera.isActiveAndEnabled)return "hall camera inactive";
        if(lastDoor!=patrol.door)return "hall camera at door "+lastDoor+", patrol at "+patrol.door;
        int count=0;
        if(!footsteps||!footsteps.isActiveAndEnabled)return "footsteps inactive";
        var sources=footsteps.GetComponents<AudioSource>();
        if(sources.Length!=2)return sources.Length+" footstep sources";
        if(!UnityEngine.Object.FindAnyObjectByType<AudioListener>())return "no audio listener";
        foreach(var source in sources){
            if(!source.clip)return "footstep source without a clip";
            if(source.clip.frequency!=TrainFootfalls.Rate||source.clip.samples!=2160)return "footstep clip "+source.clip.frequency+" Hz, "+source.clip.samples+" samples";
            if(patrol.inside&&source.isPlaying)return "footsteps playing inside a cabin";
        }
        foreach(var shadow in shadows)if(shadow.gameObject.activeInHierarchy)count++;
        int expected=patrol.inside?0:patrol.figures.Length;
        if(count!=expected)return count+" figure shadows, expected "+expected;
        var point=hallCamera.WorldToViewportPoint(traveller.root.position+Vector3.up);
        if(point.z<=0||point.x<0||point.x>1||point.y<0||point.y>1)return "traveller outside the hall view at "+point;
        var scenery=patrol.inside?compartment:walls[3];
        foreach(var panel in scenery.GetComponentsInChildren<Renderer>())if(panel.isVisible)return null;
        return (patrol.inside?"cabin":"corridor wall")+" scenery not visible";
    }
    internal bool DepartureVisible(int ms,bool calm){
        bool beyond=ms>=5750;
        return previousExit==1&&stars&&stars.gameObject.activeSelf==beyond&&
            trainDoor.gameObject.activeSelf!=beyond&&launcher.gameObject.activeSelf==(ms>=2250&&!beyond&&!calm)&&
            (!beyond||moon.GetComponent<Renderer>().isVisible);
    }
    internal (int cores,int blasts,int echoes) VisibleComets(){
        int cores=0,blasts=0,echoes=0;
        foreach(var r in comets){
            if(r==null||!r.root||!r.root.gameObject.activeInHierarchy)continue;
            if(r.shell.gameObject.activeInHierarchy&&r.shell.isVisible)cores++;
            if(r.blast.gameObject.activeInHierarchy&&r.blast.GetChild(0).GetComponent<Renderer>().isVisible)blasts++;
            if(r.echo.gameObject.activeInHierarchy&&r.echo.GetChild(0).GetComponent<Renderer>().isVisible)echoes++;
        }
        return (cores,blasts,echoes);
    }
    internal (int ships,int beams) VisibleFleet(){
        int count=0,beams=0;
        foreach(var ship in ships)
            if(ship!=null&&ship.hull.gameObject.activeInHierarchy&&ship.dome.isVisible)count++;
        foreach(var ray in lances)
            if(ray&&ray.gameObject.activeInHierarchy&&ray.GetComponent<Renderer>().isVisible)beams++;
        return (count,beams);
    }
    internal (int barrels,int shots) VisibleArtillery(){
        int barrels=0,shots=0;
        foreach(var gun in guns){
            if(gun==null)continue;
            if(gun.casing.gameObject.activeInHierarchy&&gun.casing.isVisible)barrels++;
            if(gun.ball.gameObject.activeInHierarchy&&gun.ball.isVisible)shots++;
        }
        return (barrels,shots);
    }
    internal int ActiveCrystals(){
        int count=0;
        bool visible=false;
        foreach(var face in iceFaces){
            if(!face||!face.gameObject.activeInHierarchy)continue;
            count++;
            if(face.enabled&&face.isVisible&&face.sharedMaterial&&face.sharedMaterial.shader.isSupported)visible=true;
        }
        return count>0&&!visible?-1:count;
    }
    internal bool VisibleHammer(){
        if(!grip||!grip.gameObject.activeInHierarchy)return false;
        foreach(var renderer in grip.GetComponentsInChildren<Renderer>())
            if(renderer.enabled&&renderer.isVisible)return true;
        return false;
    }
    internal int ActiveFractures(){
        int count=0;
        foreach(var ray in cracks)if(ray&&ray.gameObject.activeInHierarchy)count++;
        return count;
    }
    internal int VisibleFan(){
        if(!volleyRoot||!volleyRoot.gameObject.activeInHierarchy)return 0;
        int count=0;
        foreach(var part in fan){
            if(part==null||!part.sword.gameObject.activeInHierarchy)continue;
            foreach(var renderer in part.sword.GetComponentsInChildren<Renderer>()){
                if(renderer.enabled&&renderer.isVisible){count++;break;}
            }
        }
        return count;
    }
}
