#if UNITY_5_3_OR_NEWER
using UnityEngine;
using System.Linq;
using System.Collections.Generic;
public sealed partial class PartyTable {
    // The station art is a clean background pass of the original Three.js
    // station. Render the actual equipped, animated seat rigs as a single strip.
    Camera platformCamera;
    RenderTexture travellerStrip;
    readonly List<Transform> layerNodes=new();
    readonly List<int> savedLayers=new();
    AvatarRig[] cachedSeats;
    partial void TrainFrame(){
        if(state?.game=="last-train"){ReadLook();inkScheme=scheme;}
        if(state?.game=="last-train"&&!privacy.Hidden)ShowTraveller();
        if(state==null||state.game!="last-train"||state.arcade&&!WebScreens||seats==null||seats.Length==0||privacy.Hidden||
            (!(privateOpen&&bookPage==0&&state.notebook!=null)&&state.phase!="lobby"&&state.phase!="boarding"&&state.phase!="Departing"&&state.briefing==null&&Time.frameCount-seatedFrame>2)||openTools==LegacyKey||guide.Open||leave.Open)return;
        if(!platformCamera){
            platformCamera=new GameObject("Station travellers").AddComponent<Camera>();
            platformCamera.transform.SetParent(transform,false);platformCamera.enabled=false;
            platformCamera.clearFlags=CameraClearFlags.SolidColor;platformCamera.backgroundColor=Color.clear;
            platformCamera.orthographic=true;platformCamera.allowHDR=false;platformCamera.cullingMask=1<<29;
        }
        if(cachedSeats!=seats){
            cachedSeats=seats;
            layerNodes.Clear();savedLayers.Clear();
            foreach(var seat in seats)foreach(var part in seat.root.GetComponentsInChildren<Transform>(true)){
                layerNodes.Add(part);savedLayers.Add(part.gameObject.layer);
            }
            if(travellerStrip){travellerStrip.Release();Destroy(travellerStrip);}
            int width=seats.Length<=6?440:300;
            travellerStrip=new RenderTexture(width*seats.Length,Mathf.RoundToInt(width*2.26f/1.95f),24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Linear){antiAliasing=4};
            platformCamera.targetTexture=travellerStrip;
            platformCamera.orthographicSize=1.13f*SeatScale;
            platformCamera.transform.position=new Vector3(0,.42f+SeatScale,-6);
        }
        if(reduce&&travellerStrip.IsCreated())return;
        for(int i=0;i<layerNodes.Count;i++)if(layerNodes[i])layerNodes[i].gameObject.layer=29;
        float previous=Shader.GetGlobalFloat("_TrainStationPortrait");
        Shader.SetGlobalFloat("_TrainStationPortrait",1);
        try{platformCamera.Render();}
        finally{Shader.SetGlobalFloat("_TrainStationPortrait",previous);for(int i=0;i<layerNodes.Count;i++)if(layerNodes[i])layerNodes[i].gameObject.layer=savedLayers[i];}
    }
    partial void ReleaseStation(){
        if(travellerStrip){travellerStrip.Release();Destroy(travellerStrip);}
    }
    void Traveller(int i,float x,float foot,float size){
        // The live station already has everyone standing on the platform.
        if(liveStation&&!privateOpen)return;
        if(!travellerStrip||cachedSeats!=seats)return;
        float n=seats.Length;
        Fill(new Rect(x-size*.32f,foot-size*.07f,size*.64f,size*.105f),0x090617,size*.06f,.55f);
        GUI.DrawTextureWithTexCoords(new Rect(x-size*.43f,foot-.94f*size,size*.86f,size),travellerStrip,new Rect(i/n,0,1/n,1));
    }
    void TrainSnow(){
        if(liveStation)return;
        float t=reduce?0:Time.time;
        for(int i=0;i<52;i++){
            float x=(i*347)%844+Mathf.Sin(t*.45f+i)*9;
            float y=(i*187+t*(12+i%13))%390;
            Fill(new Rect(x,y,2+i%3,2+i%3),0xfffaff,3,.16f+i%4*.08f);
        }
    }
    void StationView(string name){
        wholePage=Spill>0||Wing>0;
        Fill(FullView,0x08101d);
        var live=TrainLive(FullView);
        liveStation=live!=null;
        GUI.DrawTexture(FullView,live?live:Art(name),ScaleMode.ScaleAndCrop);
        if(!live)TrainSnow();
    }
    bool liveStation;
    partial void DrawTrainLegacy(ref bool used){
        liveStation=false;
        TrainScreen(ref used);
        if(!used&&state.phase!="Choose your role")used=TrainPanel();
        var s=Room;if(used&&s!=null){ShowSocial(s);WatchResults(s);Notes(s);}
    }
    void TrainScreen(ref bool used){
        if(openTools==LegacyKey){used=TrainPanel();return;}
        if(PausedPage()){used=true;return;}
        if(JourneyOverlay()){used=true;return;}
        if(PracticePage()){used=true;return;}
        if(state.phase=="lobby"&&state.localRoom||state.phase=="boarding"||state.phase=="Departing"||state.briefing!=null)trainLegacyFrame=Time.frameCount;
        if((state.phase=="boarding"||state.phase=="Departing")&&state.names?.Length>0){
            used=true;StationView("Board");
            for(int i=0;i<14;i++)Fill(new Rect(0,0,844,78-i*4),0x060c1d,0,.09f);
            for(int i=0;i<12;i++)Fill(new Rect(0,270+i*10,844,120-i*10),0x060c1d,0,.13f);
            if(RailMenu(new Rect(12,17,46,46)))ShowSheet(state.localRoom?MenuSheet:"Settings");
            Portrait(95,33,44,0);PlayersButton(149,29);
            Bold(new Rect(183,20,380,18),"ALL ABOARD",11,Cream,TextAnchor.MiddleLeft);
            Bold(new Rect(183,35,390,32),"Next stop: the unknown.",21,0xfff3d6,TextAnchor.MiddleLeft,true);
            int count=state.names.Length,cols=count<=4?count:count<=8?4:6,lines=(count+cols-1)/cols;
            float step=(count<=8?712f:824f)/cols,left=422-step*cols/2;
            float elapsed=Time.time-changed;
            for(int i=0;i<count;i++){
                int position=state.platformOrder?.Length==count?state.platformOrder[i]-1:i;
                if(position<0||position>=count)position=i;
                float x=left+position%cols*step,y=371-(lines-position/cols)*38+5;
                float u=reduce?1:Mathf.SmoothStep(0,1,Mathf.Clamp01((elapsed-i*.12f)/2.5f));
                if(!liveStation)Traveller(i,Mathf.Lerp(x+step*.5f,i<count/2?142:710,u),290-u*67,110*(1-u*.7f));
                // A ticket turns gold as its traveller steps in.
                bool gold=liveStation?trainWorld!=null&&!trainWorld.Foot(i,out _,out _):u>=1;
                Tile(new Rect(x+3,y,step-7,33),gold?0xf3c163:0x0f1a30,gold?0xffe2a0:i==0?0xcfa75c:0x3d4659,7);
                Bold(new Rect(x+8,y,38,33),(position+1).ToString("00"),15,gold?0x241a10:0xffffff);
                for(int k=0;k<6;k++)Fill(new Rect(x+47,y+3+k*5,1,3),gold?0x8d6a2c:0x56617a);
                Bold(new Rect(x+53,y,step-64,33),state.names[i],12,gold?0x241a10:0xffffff,TextAnchor.MiddleLeft);
            }
            if(FindChoice("Continue")>=0)Choice(new Rect(576,14,165,39),"Continue");
            else{
                Tile(new Rect(766,18,68,45),0x301625,0x963949);
                Bold(new Rect(766,19,68,26),(state.journal?.seconds??0).ToString("00"),18,0xff8185);
                Bold(new Rect(766,42,68,17),"SECONDS",8,0xff9698);
            }
            return;
        }
        if(state.phase=="lobby"&&state.localRoom){
            used=true;StationLobby();return;
        }
        if(state.briefing!=null&&state.briefing.Length>0&&state.briefing.Length<=12&&state.briefing.All(k=>System.Array.IndexOf(rolesArt,k)>=0)){
            used=true;StationBrief();return;
        }
        if(state.phase=="Choose your role"&&!state.localRoom){
            used=true;float wing=Wing;
            if(wing>0){wholePage=true;GUI.DrawTexture(FullView,Art("platform"),ScaleMode.ScaleAndCrop);}
            else Backdrop("platform");
            Fill(FullView,0x020c21,0,.58f);
            if(Toolbar())return;
            Tile(new Rect(12-wing,65,820+2*wing,311),0x0c1a32,0x26677f,18,.93f);
            Words(new Rect(26-wing,78,183,36),"LAST TRAIN",27,Cream,TextAnchor.MiddleLeft,true);
            Words(new Rect(27-wing,112,220,19),language.Pick("Choose your role","选择角色","選擇角色"),14,Mint,TextAnchor.MiddleLeft);
            if(Choice(new Rect(441+wing,85,174,43),"Shared night",language.Pick("Shared night","多人之夜","多人之夜"),0x2d5f9d))return;
            if(FindChoice("Online room")>=0)Choice(new Rect(629+wing,85,176,43),"Online room",language.Pick("Online room","在线房间","線上房間"),Ice,Navy);
            else Words(new Rect(629+wing,85,176,43),"Offline practice",14,Soft);
            var choices=state.options.Where(s=>s!="Shared night"&&s!="Online room").ToArray();
            for(int i=0;i<choices.Length;i++){
                string name=choices[i];
                float x=28-wing+(i%7)*(113+wing/3),y=145+(i/7)*110;
                Tile(new Rect(x,y,105,102),0x162742,0x584c40,10);
                PaintRole(name.ToLowerInvariant(),new Rect(x+14,y+2,77,76));
                Words(new Rect(x+1,y+77,103,23),name,13,Cream);
                if(GUI.Button(new Rect(x,y,105,102),GUIContent.none,GUIStyle.none)){Tap();Send(FindChoice(name));return;}
            }
        }
    }
    void StationLobby(){
        var live=TrainLive(FullView);
        liveStation=live!=null;
        if(live){wholePage=Spill>0||Wing>0;GUI.DrawTexture(FullView,live,ScaleMode.ScaleAndCrop);}
        else Backdrop(state.names.Length>=5?"Six":"Lobby");
        if(!live)TrainSnow();
        var link=RoomWeb.Current;int n=state.names.Length;
        string code=link?.seat?.code??"";
        Edge(-1);
        Tile(new Rect(151,10,284,64),0x0c1629,0xdaa74d,9);
        if(RailMenu(new Rect(158,18,48,48))){ShowSheet(MenuSheet);return;}
        Bold(new Rect(214,17,218,20),"PLATFORM 07 · LAST DEPARTURE",11,Cream,TextAnchor.MiddleLeft);
        for(int i=0;i<code.Length&&i<4;i++){
            Tile(new Rect(218+i*29,38,26,27),0x23314b,0x43506a,4);
            Bold(new Rect(218+i*29,38,26,27),code[i].ToString(),19);
        }
        Bold(new Rect(338,38,92,27),n+"/12 IN ROOM",12,Mint);
        if(Press(new Rect(444,11,46,46)))ShowSheet("Profile");
        Portrait(467,35,44,0);
        CrownChip(new Rect(443,59,48,16),Purse);if(Press(new Rect(438,58,58,22))){OpenTrainShop("frame");return;}
        if(PlayersButton(520,31)){ShowSheet("Players");return;}
        Edge(0);
        // The names follow the travellers: the front row's below their feet, the back row's over their heads.
        int perRow=(n+1)/2;float last=0;
        for(int i=0;i<n;i++){
            bool back=n>7&&i%2==1;
            if(!StandingAt(i,out var feet,out float tall)){
                float pitch=584f/Mathf.Max(5,n);feet=new Vector2(20+(i+.5f)*pitch,304);tall=120;back=false;
                Traveller(i,feet.x,304,Mathf.Min(193,pitch*1.79f));
            }
            if(!back)last=Mathf.Max(last,feet.x);
            if(Press(new Rect(feet.x-tall*.33f,feet.y-tall,tall*.66f,tall))){ShowSheet("Profile");viewedSeat=i;}
        }
        for(int i=0;i<n;i++){
            if(!StandingAt(i,out var feet,out float tall))feet=new Vector2(20+(i+.5f)*584f/Mathf.Max(5,n),304);
            bool back=n>7&&i%2==1&&tall>0,mine=i==0,online=!state.names[i].EndsWith(" OUT");
            string id=state.trainIds!=null&&i<state.trainIds.Length?state.trainIds[i]:null;
            bool crown=id!=null&&id==link?.state.Text("hostId");
            float w=Mathf.Min(122,BoldWidth(state.names[i],13)+28),y=back?feet.y-tall*1.12f-30:311+Spill;
            var r=new Rect(feet.x-w/2,y,w,24);
            Fill(new Rect(r.x-1,r.y-1,r.width+2,r.height+2),mine?0xf4c976:0x3a4a60,13,mine?1:.6f);Fill(r,0x0a1322,12,.94f);
            if(crown)Icon(new Rect(r.x+4,r.y+4,15,15),38);
            else if(online)Fill(new Rect(r.x+10,r.y+9,6,6),0x5df0b4,3);
            Bold(new Rect(r.x+21,r.y,r.width-28,r.height),state.names[i],13);
        }
        Edge(1);
        float tool=Mathf.Min(646,last+(n>=5?120:0));
        if(n<5){
            for(int i=n;i<5;i++){
                float x=last+(i-n+1)*(n>0?Mathf.Min(133,(640-last)/(5-n)):133);
                if(x>650)break;
                InvitePlace(x,273);
            }
            tool=640;
        }else if(n<12)InvitePlace(tool,273);
        if(FindChoice("Add bot")>=0&&RobotButton(tool,n<5?170:207,"Add a bot",0xe9b04a,"+")&&!waiting){Send(FindChoice("Add bot"));return;}
        if(n>=5&&FindChoice("Remove bot")>=0&&RobotButton(tool,140,"Remove",0xcd4464,"−")&&!waiting){Send(FindChoice("Remove bot"));return;}
        bool console=link.IsHost?!consoleHidden:consoleHidden; // a guest starts without the host's panel
        if(console){
            Edge(0);Tile(new Rect(693,10-Spill,140,371+2*Spill),0x101929,0x495267,15,.96f);Edge(-1);
            int quick=System.Array.FindIndex(state.options,s=>s.StartsWith("Quick play "));
            bool fast=quick>=0&&state.options[quick].EndsWith(" on");
            if(WebButton(new Rect(700,18,126,57),"",0x172338,Cream,14,0x947047)&&quick>=0)ShowSheet("Journey");
            Icon(new Rect(704,28,36,36),30);
            Bold(new Rect(747,25,58,21),fast?"Quick":"Full",13,0xfff3d6,TextAnchor.MiddleLeft);
            Bold(new Rect(747,41,58,21),fast?"Trip":"Journey",13,0xfff3d6,TextAnchor.MiddleLeft);
            Chevron(new Vector2(815,46),false);
            Edge(0);
            string[] controls={"Events ","Observers ","Footsteps ","Auto shuffle "};
            string[] labels={"Carriage","Allow","Footsteps","Auto"};
            string[] second={"Events","Observers","& Map","Shuffle"};
            for(int i=0;i<4;i++){
                int k=System.Array.FindIndex(state.options,s=>s.StartsWith(controls[i]));
                if(k<0)continue;
                float x=698+65*(i%2),y=91+94*(i/2);
                var r=new Rect(x,y,64,84);
                if(r.Contains(Event.current.mousePosition))Fill(r,0x2e425a,10);
                bool on=state.options[k].EndsWith(" on");
                Fill(new Rect(x+9,y+2,46,46),on?0x124254:0x353442,23);
                Icon(new Rect(x+15,y+8,34,34),new[]{24,12,1,27}[i]);
                Bold(new Rect(x,y+49,64,15),labels[i],11);
                Bold(new Rect(x,y+62,64,15),second[i],11);
                Fill(new Rect(x+39,y+31,17,17),0x0b1322,9);Fill(new Rect(x+40,y+32,15,15),on?0x2f9e78:0x5a606c,8);
                Bold(new Rect(x+40,y+32,15,15),on?"✓":"–",10);
                if(GUI.Button(r,GUIContent.none,GUIStyle.none)&&!waiting){Tap();Send(k);return;}
            }
            if(link.IsHost){
                Edge(1);
                if(RoleTile(new Rect(702,293,61,80),2,"Choose")&&n>=5)OpenRoles();
                if(RoleTile(new Rect(766,293,61,80),27,"Shuffle")&&n>=5&&!waiting&&FindChoice("Shuffle roles")>=0){Send(FindChoice("Shuffle roles"));return;}
            }
        }
        Edge(1);
        if(WebButton(new Rect(10,338,311,40),"",0x101c31,Ice,14,0x36465b)&&n>=5&&link.IsHost)OpenRoles();
        if(n<5)Words(new Rect(10,338,311,40),(5-n)+" more needed to start.",14,Cream);
        else{
            int[] counts=new int[3];
            foreach(var m in link.state.List("mix")??new List<object>()){
                var role=m.Text("role");
                int team=role=="saboteur"||roleGroups[2].Contains(role)?2:roleGroups[0].Contains(role)?1:0;
                counts[team]+=m.Int("count");
            }
            for(int i=0;i<3;i++){
                int x=i==0?14:i==1?100:180;
                Bold(new Rect(x,339,i==0?100:94,19),counts[i].ToString(),14,i==2?0xff938e:i==1?0x86c8ff:Mint);
                Bold(new Rect(x,356,i==0?100:94,18),new[]{"Passengers","Crew","Saboteurs"}[i],12);
            }
            Chevron(new Vector2(295,358),true);
        }
        if(!link.IsHost){
            Fill(new Rect(327,338,311,40),0x36465b,11);Fill(new Rect(328,339,309,38),0x101c31,10);
            Words(new Rect(327,338,311,40),"The host will start your journey.",14,0xffe7ad);
        }else{
            if(Face("Start",new Rect(327,338,311,40),"Start Journey",n>=5&&FindChoice("Start")>=0&&!waiting)){Send(FindChoice("Start"));return;}
            Icon(new Rect(400,342,32,32),18);
        }
        if(WebButton(new Rect(643,336,40,44),"",0x3a2c1c,Cream,12,0xc79a55))consoleHidden=!consoleHidden;
        for(int i=0;i<3;i++){Fill(new Rect(653,349+i*8,20,2),0xffd98f,1);Fill(new Rect(i==1?665:656,346.5f+i*8,7,7),0xffd98f,3.5f);}
    }
    // The brass menu button: a rail line in a ring.
    bool RailMenu(Rect r){
        float s=r.width/46;
        Fill(r,0xe0b467,r.width/2);Fill(new Rect(r.x+2*s,r.y+2*s,r.width-4*s,r.height-4*s),0x3c3121,r.width/2);
        Fill(new Rect(r.x+5*s,r.y+5*s,r.width-10*s,r.height-10*s),0x8f7443,r.width/2);Fill(new Rect(r.x+6.5f*s,r.y+6.5f*s,r.width-13*s,r.height-13*s),0x2a241d,r.width/2);
        for(int i=0;i<3;i++)Fill(new Rect(r.x+11*s,r.y+(13.5f+i*7.5f)*s,24*s,4*s),0xf2cf86,2*s);
        foreach(int x in new[]{15,28})Fill(new Rect(r.x+x*s,r.y+11*s,3*s,24*s),0xf2cf86,1.5f*s);
        return Press(r);
    }
    bool PlayersButton(float x,float y){
        var old=GUI.matrix;
        foreach(int side in new[]{1,-1}){
            int seat=Mathf.Min(state.names.Length-1,side>0?2:1);
            GUI.matrix=old*Matrix4x4.TRS(new Vector3(x+side*9,y-side*3,0),Quaternion.Euler(0,0,side*12),Vector3.one);
            Fill(new Rect(-13,-15,26,30),0xffffff,6);
            var face=Art("People/"+(state.actors!=null&&seat<state.actors.Length?state.actors[seat]:"cat"))??Art("People/cat");
            Fill(new Rect(-11.5f,-13.5f,23,27),side>0?0x5b8fe0:0xe0664f,5);
            if(face)GUI.DrawTexture(new Rect(-11.5f,-11.5f,23,23),face,ScaleMode.ScaleToFit);
        }
        GUI.matrix=old;
        Bold(new Rect(x-34,y+21,68,17),"Players",12,0xffffff,TextAnchor.MiddleCenter,true);
        return Press(new Rect(x-30,y-22,60,60));
    }
    void InvitePlace(float x,float y){
        for(int i=0;i<16;i++){float a=i*Mathf.PI/8;Fill(new Rect(x+Mathf.Cos(a)*20-2,y+Mathf.Sin(a)*20-2,4,4),0xf2d08a,2);}
        Fill(new Rect(x-18,y-18,36,36),0x0c1524,18,.72f);
        Fill(new Rect(x-7,y-1.3f,14,2.6f),0xfff3d6);Fill(new Rect(x-1.3f,y-7,2.6f,14),0xfff3d6);
        Bold(new Rect(x-40,y+25,80,18),"Invite",12,0xffedc8,TextAnchor.MiddleCenter,true);
        if(Press(new Rect(x-24,y-24,48,66)))ShowSheet("Invite");
    }
    bool RobotButton(float x,float y,string label,int ink,string mark){
        Fill(new Rect(x-23,y-23,46,46),0xe7edf7,23);Fill(new Rect(x-21,y-21,42,42),0x16243d,21);
        GUI.DrawTexture(new Rect(x-19,y-19,38,38),Art("People/robot"),ScaleMode.ScaleToFit,true,0,Color.white,0,19);
        Fill(new Rect(x+7,y+6,15,15),ink,8);Bold(new Rect(x+7,y+6,15,14),mark,12);
        Bold(new Rect(x-45,y+22,90,18),label,12,0xffffff,TextAnchor.MiddleCenter,true);
        return Press(new Rect(x-26,y-24,52,62));
    }
    bool RoleTile(Rect r,int icon,string first){
        Tile(r,r.Contains(Event.current.mousePosition)?0x21324c:0x162235,0x56503f,11);
        Icon(new Rect(r.center.x-15,r.y+8,30,30),icon);
        Bold(new Rect(r.x,r.y+40,r.width,15),first,11,0xfff3d6);Bold(new Rect(r.x,r.y+53,r.width,15),"Roles",11,0xfff3d6);
        return Press(r);
    }
    void Chevron(Vector2 at,bool right){
        var old=GUI.matrix;
        for(int i=-1;i<2;i+=2){
            GUI.matrix=old*Matrix4x4.TRS(at,Quaternion.Euler(0,0,(right?0:90)+i*45),Vector3.one);
            Fill(new Rect(-6,-1,6,2),0xfff3d6,1);
        }
        GUI.matrix=old;
    }
    void StationIcon(Rect r,int i){
        GUI.DrawTextureWithTexCoords(r,Art("LobbyIcons"),new Rect(i%3/3f,1-(i/3+1)/3f,1f/3,1f/3));
    }
    void PortraitRobot(float x,float y){
        Tile(new Rect(x-27,y-27,54,54),Navy,Cream,27);
        GUI.DrawTexture(new Rect(x-24,y-24,48,48),Art("People/robot"),ScaleMode.ScaleToFit,true,0,Color.white,0,24);
    }
    void PaintRole(string key,Rect r){
        int k=System.Array.IndexOf(rolesArt,key);
        if(k<0)return;
        mainRoles??=Resources.Load<Texture2D>("TrainArt/roles");
        extraRoles??=Resources.Load<Texture2D>("TrainArt/roles-additional");
        int rows=k<12?3:2;
        GUI.DrawTextureWithTexCoords(r,k<12?mainRoles:extraRoles,new Rect((k%4)*.25f,1-(k%12/4+1f)/rows,.25f,1f/rows));
    }
    void StationBrief(){
        StationView("Station");Edge(-1);
        Fill(new Rect(0,0,844,258),0x050d20,0,.89f);
        if(RailMenu(new Rect(12,17,46,46))){ShowSheet("Settings");return;}
        Portrait(113,33,44,0);
        if(PlayersButton(167,29)){ShowSheet("Players");return;}
        Bold(new Rect(219,12,232,54),"Meet the two teams.",20,0xfff3d6,TextAnchor.MiddleLeft,true);
        if(FindChoice("Pause")>=0){
            if(Choice(new Rect(459,22,38,38),"Pause","",Navy,Cream,14))return;
            Fill(new Rect(471,32,5,18),0xffd98f,2);Fill(new Rect(480,32,5,18),0xffd98f,2);
        }
        int seconds=state.journal?.seconds??0;
        Tile(new Rect(526,13,47,47),0x16263c,Cream,24);
        Words(new Rect(526,13,47,47),seconds>0?seconds+"s":state.names.Length.ToString(),17,Cream);
        if(state.localRoom){
            if(FindChoice("Ready")<0)Words(new Rect(584,17,248,41),"Waiting for travellers",14,Cream);
            else if(ActionFace("Board",new Rect(589,21,245,40),"Ready"))return;
        }else if(Choice(new Rect(584,17,248,41),"Depart","Board The Train",0x16233a,Cream,16))return;
        // The web board presents a card for every slot, including repeated roles.
        var groups=state.briefing.OrderBy(k=>Bad(k)?1:0).ThenBy(k=>System.Array.IndexOf(rolesArt,k)).ToArray();
        bool Bad(string role)=>role is "saboteur" or "blocker" or "forger" or "framer" or "silencer" or "smuggler";
        var kinds=groups.Distinct().ToArray();
        int good=kinds.Count(g=>!Bad(g));
        float boundary=Mathf.Clamp(12+824f*good/Mathf.Max(1,kinds.Length),385,580);
        for(int j=0;j<2;j++){
            bool bad=j==1;float x=bad?boundary+10:10,w=bad?824-boundary:boundary-10;
            Tile(new Rect(x,78,w,176),bad?0x3a1830:0x0a2c30,bad?0x9a5468:0x3b7f76,13,.97f);
            var badge=Resources.Load<Texture2D>("TrainArt/verdict-"+(bad?"bad":"good"));if(badge)GUI.DrawTexture(new Rect(x+6,85,40,34),badge,ScaleMode.ScaleToFit);
            Bold(new Rect(x+52,bad?82:86,w-60,20),bad?"BAD TEAM":"GOOD TEAM",14,bad?0xff8aa5:0x6ff0bd,TextAnchor.MiddleLeft);
            if(bad){
                Bold(new Rect(x+52,99,w-58,15),"Get all Passengers OR all Crew",11,Ice,TextAnchor.MiddleLeft);
                Bold(new Rect(x+52,111,w-58,15),"out. Your team knows each other.",11,Ice,TextAnchor.MiddleLeft);
            }else Bold(new Rect(x+52,103,w-60,17),"Find every Saboteur. Keep both good groups alive.",11,Ice,TextAnchor.MiddleLeft);
            var list=kinds.Where(g=>Bad(g)==bad).ToArray();
            if(list.Length==0)continue;
            // Each group keeps its own share of the board, with its cards centred in it.
            int riders=bad?0:list.Count(g=>System.Array.IndexOf(rolesArt,g)<5);
            float share=(w-12)/list.Length,pitch=Mathf.Min(share,126);
            for(int i=0;i<list.Length;i++){
                string role=list[i];
                int k=System.Array.IndexOf(rolesArt,role),many=groups.Count(g=>g==role);
                bool crew=!bad&&k>=5;int first=crew?riders:0,size0=bad?list.Length:crew?list.Length-riders:riders;
                float start=x+6+first*share,left=start+size0*share/2-size0*pitch/2+(i-first)*pitch+2;
                string type=bad?"Saboteurs":crew?"Crew":"Passengers";
                if(i==first)Bold(new Rect(start+2,124,90,15),type,10,bad?0xffb0bd:crew?0x9fd4ff:0xffe3a0,TextAnchor.MiddleLeft);
                var card=new Rect(left,141,pitch-5,106);
                Tile(card,0x101326,bad?0xff9fae:0xf5c86c,9);
                float size=Mathf.Min(pitch-9,102);
                GUI.BeginGroup(new Rect(card.x+2,card.y+2,card.width-4,card.height-4));
                PaintRole(role,new Rect((card.width-4-size)*.5f,0,size,size));
                for(int g=0;g<8;g++)Fill(new Rect(0,62+g*5,card.width,44),0x070917,0,.17f);
                GUI.EndGroup();
                string title=char.ToUpperInvariant(role[0])+role.Substring(1);
                if(role=="careful"||role=="brave"){
                    Bold(new Rect(left+1,209,pitch-7,18),title,14,0xffffff,TextAnchor.MiddleCenter,true);
                    title="Passenger";
                }
                Bold(new Rect(left+1,225,pitch-7,19),title,14,0xffffff,TextAnchor.MiddleCenter,true);
                if(many>1){Fill(new Rect(card.xMax-32,card.y+5,28,19),bad?0xff9fae:0x8ff0c8,9);Bold(new Rect(card.xMax-32,card.y+5,28,19),"×"+many,13,0x191321);}
            }
        }
        int n=state.names.Length;
        float dx=Mathf.Min(94,795f/n);
        if(state.localRoom)Traveller(0,422,371,125);
        else for(int i=0;i<n;i++)Traveller(i,422+dx*(i-(n-1)*.5f),346,Mathf.Min(dx*1.18f,94));
        if(!state.localRoom){
            string[] keys={"Walk every visit","Quick journey","Timed journey","Roles This Journey"};
            for(int i=0;i<4;i++)if(Choice(new Rect(92+i*167,352,160,32),keys[i]))return;
        }
        ShuffleIntro();
    }
    // A new journey opens with the roles being shuffled. The cards fan out, flip, swap places twice,
    // flip back and gather, then the curtain lifts. It never takes a tap.
    void ShuffleIntro(){
        float t=state.trainPhaseStart>0?(System.DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()-state.trainPhaseStart)*.001f:Time.time-changed;
        if(reduce||t>3.8f||t<0||Event.current.type!=EventType.Repaint)return;
        float veil=Mathf.Clamp01(t/.25f)*(1-Mathf.Clamp01((t-3.3f)/.5f));
        Fill(new Rect(-800,-800,2444,1990),0x0d0b26,0,.985f*veil);
        for(int i=8;i>0;i--)Fill(new Rect(422-i*48,195-i*27,i*96,i*54),0x38256e,i*27,.07f*veil);
        var old=GUI.color;GUI.color=new Color(1,1,1,veil);
        Bold(new Rect(122,58,600,20),"TONIGHT’S ROLES",12,Cream);
        Bold(new Rect(122,78,600,56),"Shuffling The Roles",36,0xfff3d6,TextAnchor.MiddleCenter,true);
        var cards=state.briefing;int n=cards.Length;
        Vector3 Home(int i,int step){
            float a=(i-(n-1)*.5f)*Mathf.Min(14,120f/n),r=a*Mathf.Deg2Rad;
            if(step==1)return new Vector3(Mathf.Sin(r)*260,70-Mathf.Cos(r)*30,a);
            if(step==2||step==3)return new Vector3((Spin(i*7+step)-.5f)*520,(Spin(i*13+step)-.5f)*130+30,(Spin(i*3+step)-.5f)*40);
            return new Vector3(i*.6f,30-i*.6f,0);
        }
        float[] at={.38f,1.65f,2.15f,2.95f};
        var all=GUI.matrix;
        for(int i=0;i<n;i++){
            var q=Home(i,0);
            for(int k=0;k<4;k++)q=Vector3.Lerp(q,Home(i,k==3?0:k+1),Mathf.SmoothStep(0,1,(t-at[k])/.45f));
            float up=Mathf.Clamp01((t-.95f-i*.045f)/.3f)-Mathf.Clamp01((t-2.65f)/.3f);
            string role=cards[i];
            bool bad=role is "saboteur" or "blocker" or "forger" or "framer" or "silencer" or "smuggler",face=up>.5f;
            GUI.matrix=all*Matrix4x4.TRS(new Vector3(422+q.x,215+q.y,0),Quaternion.Euler(0,0,q.z),new Vector3(Mathf.Max(.04f,Mathf.Abs(1-2*up)),1,1));
            Fill(new Rect(-36,-54,72,108),face?bad?0xff8793:0x8fd6ff:0xe0b467,9);
            Fill(new Rect(-34.5f,-52.5f,69,105),face?bad?0x5a1f2c:0x1c3c5e:0x2c2450,8);
            Icon(face?new Rect(-20,-40,40,40):new Rect(-22,-22,44,44),face?bad?28:role is "medic" or "inspector" or "guard" or "porter" or "conductor" or "signalman" or "steward" or "witness"?16:18:35);
            if(!face)continue;
            string title=char.ToUpperInvariant(role[0])+role.Substring(1);
            if(role is "careful" or "brave"){Bold(new Rect(-33,8,66,14),title,10);title="Passenger";}
            Bold(new Rect(-33,20,66,15),title,10);
        }
        GUI.matrix=all;GUI.color=old;
    }
    static float Spin(int k){float q=Mathf.Sin(k*12.9898f+4.1f)*43758.55f;return q-Mathf.Floor(q);}
}
#endif
