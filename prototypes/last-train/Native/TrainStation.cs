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
    void LateUpdate(){
        if(state==null||state.game!="last-train"||state.arcade||seats==null||seats.Length==0||privacy.Hidden||
            (!(privateOpen&&bookPage==0&&state.notebook!=null)&&state.phase!="lobby"&&state.phase!="boarding"&&state.phase!="Departing"&&state.briefing==null)||openTools==LegacyKey||guide.Open||leave.Open)return;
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
            int width=seats.Length<=6?232:152;
            travellerStrip=new RenderTexture(width*seats.Length,Mathf.RoundToInt(width*2.26f/1.95f),24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Linear);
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
        if(liveStation)return;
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
        Fill(new Rect(0,0,844,390),0x08101d);
        var live=TrainLive();
        liveStation=live!=null;
        GUI.DrawTexture(new Rect(0,0,844,380),live?live:Art(name),ScaleMode.ScaleAndCrop);
        TrainSnow();
    }
    bool liveStation;
    partial void DrawTrainLegacy(ref bool used){
        liveStation=false;
        trainLegacyFrame=Time.frameCount;
        if((state.phase=="boarding"||state.phase=="Departing")&&state.names?.Length>0){
            used=true;StationView("Board");
            Fill(new Rect(0,0,844,70),0x060c1d,0,.83f);
            if(WebButton(new Rect(10,10,48,45),"",Navy,Cream,12))openTools=LegacyKey;
            Badge(new Rect(15,15,38,35),8);
            Words(new Rect(182,18,380,20),"ALL ABOARD",13,Cream,TextAnchor.MiddleLeft);
            Words(new Rect(182,33,390,31),"Next stop: the unknown.",23,Ice,TextAnchor.MiddleLeft,true);
            if(WebButton(new Rect(118,19,55,39),"Hide")){CoverTable();return;}
            Portrait(93,36,45,0);
            int count=state.names.Length;
            float step=821f/count;
            for(int i=0;i<count;i++){
                float x=12+i*step;
                // Follow the local traveller while the other seats board.
                float elapsed=Time.time-changed;
                float u=reduce?1:Mathf.SmoothStep(0,1,Mathf.Clamp01((elapsed-i*.12f)/2.5f));
                if(i!=0&&u<1)Traveller(i,Mathf.Lerp(x+step*.5f,i<count/2?142:710,u),319-u*67,Mathf.Min(164,step*1.15f)*(1-u*.88f));
                Tile(new Rect(x,336,step-4,36),Navy,i==0?Cream:0x606478,7);
                Words(new Rect(x+2,336,step-8,36),(i+1).ToString("00")+"  "+state.names[i],13,i==0?Cream:Ice);
            }
            Traveller(0,422,335,215);
            if(FindChoice("Continue")>=0)Choice(new Rect(576,14,165,39),"Continue");
            else{
                Tile(new Rect(764,17,69,46),0x301625,0x963949);
                Words(new Rect(764,18,69,26),(state.journal?.seconds??0).ToString("00"),19,0xff8185);
                Words(new Rect(764,41,69,19),"SECONDS",10,0xff9698);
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
            used=true;Backdrop("platform");Fill(new Rect(0,0,844,390),0x020c21,0,.58f);
            if(Toolbar())return;
            Tile(new Rect(12,65,820,311),0x0c1a32,0x26677f,18,.93f);
            Words(new Rect(26,78,183,36),"LAST TRAIN",27,Cream,TextAnchor.MiddleLeft,true);
            Words(new Rect(27,112,220,19),"Choose your role",14,Mint,TextAnchor.MiddleLeft);
            if(Choice(new Rect(441,85,174,43),"Shared night","Shared night",0x2d5f9d))return;
            if(FindChoice("Online room")>=0)Choice(new Rect(629,85,176,43),"Online room","Online room",Ice,Navy);
            else Words(new Rect(629,85,176,43),"Offline practice",14,Soft);
            var choices=state.options.Where(s=>s!="Shared night"&&s!="Online room").ToArray();
            for(int i=0;i<choices.Length;i++){
                string name=choices[i];
                float x=28+(i%7)*113,y=145+(i/7)*110;
                Tile(new Rect(x,y,105,102),0x162742,0x584c40,10);
                PaintRole(name.ToLowerInvariant(),new Rect(x+14,y+2,77,76));
                Words(new Rect(x+1,y+77,103,23),name,13,Cream);
                if(GUI.Button(new Rect(x,y,105,102),GUIContent.none,GUIStyle.none)){Tap();Send(FindChoice(name));return;}
            }
        }
    }
    void StationLobby(){
        var live=TrainLive();
        liveStation=live!=null;
        if(live)GUI.DrawTexture(new Rect(0,0,844,390),live,ScaleMode.ScaleAndCrop);
        else Backdrop(state.names.Length>=5?"Six":"Lobby");
        TrainSnow();
        var link=RoomWeb.Current;int n=state.names.Length;
        string code=link?.seat?.code??"";
        Tile(new Rect(151,10,284,64),0x0c1629,0xdaa74d,9);
        StationIcon(new Rect(159,17,45,48),6);
        Words(new Rect(202,13,224,21),"PLATFORM  07   ·   LAST DEPARTURE",12,Cream);
        for(int i=0;i<code.Length&&i<4;i++){
            Tile(new Rect(204+i*27,37,25,28),0x23314b,0x43506a,4);
            Words(new Rect(204+i*27,37,25,28),code[i].ToString(),22);
        }
        Words(new Rect(313,36,119,30),n+"/12 IN ROOM",13,Mint);
        Portrait(465,34,46,0);
        if(WebButton(new Rect(491,11,56,60),"",Navy,Cream,12)){openTools=LegacyKey;return;}
        StationIcon(new Rect(500,12,38,38),7);
        Words(new Rect(491,48,56,21),"Players",12);
        if(WebButton(new Rect(12,14,42,41),"",Navy,Cream,12)){openTools=LegacyKey;return;}
        Badge(new Rect(19,20,28,28),2);
        if(WebButton(new Rect(60,14,52,41),"Hide",Navy,Ice,12)){CoverTable();return;}
        int slots=Mathf.Max(5,n);
        float pitch=(n>=5?584f:644f)/slots;
        for(int i=0;i<slots;i++){
            float x=20+(i+.5f)*pitch;
            if(i<n){
                Traveller(i,x,304,Mathf.Min(193,pitch*1.79f));
                Tile(new Rect(x-pitch*.46f,309,pitch*.92f,23),0x080f22,i==0?Cream:0x4a5162,13);
                Words(new Rect(x-pitch*.46f,309,pitch*.92f,23),state.names[i],14,i==0?Cream:Ice);
            }else{
                if(WebButton(new Rect(x-21,254,42,42),"+",Navy,Cream,25,0xd6ac58)){GUIUtility.systemCopyBuffer=code;copiedAt=Time.unscaledTime;}
                Words(new Rect(x-45,298,90,22),Time.unscaledTime-copiedAt<1.5f?"Copied":"Invite",14,Cream);
            }
        }
        int add=FindChoice("Add bot");
        if(add>=0){
            float bx=n<5?20+pitch*4.5f:644;
            PortraitRobot(bx,176);
            if(n>=5)Choice(new Rect(608,107,69,41),"Remove bot","Remove",Navy,Cream,12);
            if(WebButton(new Rect(bx-47,213,94,29),"Add a bot",Navy,Cream,13)){Send(add);return;}
        }
        Tile(new Rect(693,10,140,371),0x101929,0x495267,15,.96f);
        if(WebButton(new Rect(700,18,126,57),"",0x172338,Cream,14,0x947047))openTools=LegacyKey;
        StationIcon(new Rect(706,26,40,40),6);
        Words(new Rect(747,19,76,54),FindChoice("Quick play on")>=0?"Quick trip":"Full Journey",13,Cream);
        string[] controls={"Events ","Open lounge ","Footsteps ","Auto shuffle ","Use standard roles","Shuffle roles"};
        string[] labels={"Carriage","Lounge","Footsteps","Auto shuffle","Role set","Shuffle roles"};
        for(int i=0;i<6;i++){
            int k=System.Array.FindIndex(state.options,s=>s.StartsWith(controls[i]));
            if(k<0&&i==4)k=FindChoice("Use custom roles");
            if(k<0)continue;
            float x=698+65*(i%2),y=91+94*(i/2);
            var r=new Rect(x,y,64,80);
            if(r.Contains(Event.current.mousePosition))Fill(r,0x2e425a,10);
            Fill(new Rect(x+9,y+2,46,46),i<4?0x124254:0x353442,23);
            StationIcon(new Rect(x+12,y+5,40,40),i);
            Words(new Rect(x,y+48,64,20),labels[i],11);
            if(i<4)Fill(new Rect(x+41,y+30,12,12),state.options[k].EndsWith(" on")?0x4df6ba:0x787e88,6);
            if(GUI.Button(r,GUIContent.none,GUIStyle.none)){Tap();Send(k);return;}
        }
        Tile(new Rect(13,339,288,40),0x101c31,0x36465b);
        Words(new Rect(14,339,286,40),n<5?(5-n)+" more needed to start.":n+" travellers   ·   Ready to board",14,Cream);
        if(FindChoice("Start")>=0&&n>=5)Choice(new Rect(312,337,304,44),"Start","Start Journey",0x192236,Cream,20);
        else{Tile(new Rect(312,337,304,44),0x242734,0x736755);Words(new Rect(312,337,304,44),"Start Journey",18,0xa6a7b0);}
        if(WebButton(new Rect(624,337,59,44),"More",Navy,Cream,12))openTools=LegacyKey;
    }
    void StationIcon(Rect r,int i){
        GUI.DrawTextureWithTexCoords(r,Art("LobbyIcons"),new Rect(i%3/3f,1-(i/3+1)/3f,1f/3,1f/3));
    }
    float copiedAt=-5;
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
        StationView("Station");
        Fill(new Rect(0,0,844,258),0x050d20,0,.89f);
        if(WebButton(new Rect(13,16,46,45),"",0x172738,Cream,15,0xcaa159)){openTools=LegacyKey;return;}
        Badge(new Rect(16,19,40,39),8);
        Portrait(93,37,44,0);
        if(WebButton(new Rect(124,18,74,37),"Hide",Navy,Cream,13)){CoverTable();return;}
        Words(new Rect(246,12,207,54),"Meet the two teams.",24,0xffefc7,TextAnchor.MiddleCenter,true);
        if(state.notebook!=null&&WebButton(new Rect(465,17,53,40),"Card",Navy,Cream,12)){privateOpen=true;privateScroll=Vector2.zero;return;}
        int seconds=state.journal?.seconds??0;
        Tile(new Rect(526,13,47,47),0x16263c,Cream,24);
        Words(new Rect(526,13,47,47),seconds>0?seconds+"s":state.names.Length.ToString(),17,Cream);
        if(state.localRoom){
            if(FindChoice("Ready")<0)Words(new Rect(584,17,248,41),"Waiting for travellers",14,Cream);
            else if(Choice(new Rect(584,17,248,41),"Ready","I'm Ready · Board The Train",0x16233a,Cream,14))return;
        }else if(Choice(new Rect(584,17,248,41),"Depart","Board The Train",0x16233a,Cream,16))return;
        // The web board presents a card for every slot, including repeated roles.
        var groups=state.briefing.OrderBy(k=>Bad(k)?1:0).ThenBy(k=>System.Array.IndexOf(rolesArt,k)).ToArray();
        bool Bad(string role)=>role is "saboteur" or "blocker" or "forger" or "framer" or "silencer" or "smuggler";
        int good=groups.Count(g=>!Bad(g));
        float boundary=Mathf.Clamp(12+810f*good/groups.Length,385,628);
        for(int j=0;j<2;j++){
            bool bad=j==1;float x=bad?boundary+9:11,w=bad?824-boundary:boundary-11;
            Tile(new Rect(x,78,w,174),bad?0x291528:0x07232b,bad?0x955165:0x37716b,13,.99f);
            Badge(new Rect(x+10,88,27,27),bad?7:11,!bad);
            Words(new Rect(x+42,83,w-51,20),bad?"BAD TEAM":"GOOD TEAM",14,bad?0xff8aa5:Mint,TextAnchor.MiddleLeft);
            Words(new Rect(x+42,102,w-50,18),bad?"Get all Passengers or all Crew out.":"Find every Saboteur. Keep both good groups alive.",11,Ice,TextAnchor.MiddleLeft);
            var list=groups.Where(g=>Bad(g)==bad).ToArray();
            if(list.Length==0)continue;
            float pitch=(w-12)/list.Length;
            for(int i=0;i<list.Length;i++){
                var g=list[i];float left=x+6+i*pitch;
                string role=g;
                int k=System.Array.IndexOf(rolesArt,role);
                string type=bad?"Saboteurs":k<5?"Passengers":"Crew";
                if(i==0||(!bad&&k>=5&&System.Array.IndexOf(rolesArt,list[i-1])<5))Words(new Rect(left,122,pitch,17),type,10,Cream,TextAnchor.MiddleLeft);
                Tile(new Rect(left,140,pitch-5,104),0x101326,0xf5c86c,9);
                float size=Mathf.Min(pitch-10,98);
                PaintRole(role,new Rect(left+(pitch-5-size)*.5f,143,size,size));
                Fill(new Rect(left+2,218,pitch-9,23),0x070917,6,.91f);
                string title=char.ToUpperInvariant(role[0])+role.Substring(1);
                if(role=="careful"||role=="brave"){
                    Words(new Rect(left+1,202,pitch-7,20),title,15,Ice,TextAnchor.MiddleCenter,true);
                    title="Passenger";
                }
                Words(new Rect(left+1,217,pitch-7,25),title,16,Ice,TextAnchor.MiddleCenter,true);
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
    }
}
#endif
