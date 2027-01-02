using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using UnityEngine;
using static UnityEngine.Mathf;

// The room before a run, as the web game has it: the party standing in front of the vault with
// their names, the raid party panel, and a Players sheet for teams, bots and removing players.
public partial class Encounter
{
    readonly Dictionary<string,string> lobbyLooks=new();   // what each standing avatar was built from
    readonly List<LineRenderer> lobbyRings=new();
    readonly List<(Vector3 head,string name)> lobbyNames=new();
    bool rosterOpen,starting,inert;
    string removing,removingName,movingNote,rosterSign,toast;
    float toastAt=-9,startedAt=-9;
    bool easyBots;
    enum Ask { None, Remove, Leave }
    Ask asking;

    // The party, or the player's own avatar before they have a room, lined up four to a row.
    bool podiumReady;
    void LobbyStage(JArray roster){
        float dt=Min(.1f,Time.unscaledDeltaTime);
        if(!podiumReady&&Presentation!=null){podiumReady=true;HdStage.Prepare(Presentation);}
        var people=new List<(string id,string av,string acc,string name)>();
        if(roster==null)people.Add(("preview","fox","",""));
        else foreach(var q in roster)if(!Yes(q,"departed"))people.Add(((string)q["id"],Name(q,"av"),Name(q,"acc"),Name(q,"name")));

        // Anyone who left, or changed their look, steps off.
        var keep=new HashSet<string>(people.Select(p=>p.id));
        foreach(var id in actors.Keys.ToList())if(!keep.Contains(id))Retire(id);
        foreach(var p in people)if(lobbyLooks.TryGetValue(p.id,out var was)&&was!=p.av+"/"+p.acc)Retire(p.id);

        int n=people.Count;
        // The web's lobby lens: further back for a bigger party, aimed left so the panel has room.
        float aspect=Max(.5f,view.aspect),dist=(n>8?8.6f:n>2?7:6)*Max(1,1.92f/aspect),ax=-dist*.168f*aspect;
        // The web's lens at every party size (hd-play-007: Jeremy chose to match the web over a higher view).
        var eye=new Vector3(ax+Sin(Time.time*.16f)*.3f,n>4?4:n>2?2.7f:2.1f,-(dist+1.1f));
        view.orthographic=false;view.transform.position=eye;view.transform.LookAt(new Vector3(ax,1.25f,0));
        view.fieldOfView=n>2?55:42;view.nearClipPlane=.19f;

        lobbyNames.Clear();
        for(int i=0;i<n;i++){
            var p=people[i];
            if(!actors.TryGetValue(p.id,out var a)){
                a=actors[p.id]=new VaultModel(Equipment.Body(p.av,p.acc));a.Wear(p.acc);
                poses[p.id]=new Rig(a);strikes[p.id]=0;lobbyLooks[p.id]=p.av+"/"+p.acc;
                a.root.position=Slot(i,n);
            }
            a.root.gameObject.SetActive(true);
            var goal=Slot(i,n);var before=a.root.position;
            // A new arrival or a reshuffle walks to its place, as the web eases them.
            a.root.position=(goal-before).sqrMagnitude>25?goal:Vector3.Lerp(before,goal,1-Exp(-dt*14));
            var away=a.root.position-eye;away.y=0;
            if(away.sqrMagnitude>.01f)a.root.rotation=Quaternion.LookRotation(away.normalized);
            float pace=dt>0?(a.root.position-before).magnitude/dt:0;
            if(a.Dressed)a.Move(dt,Clamp01(pace/1.2f),false);
            if(p.name!="")lobbyNames.Add((a.root.position+Vector3.up*2.24f,p.name)); // the web's label anchor, which its bottom edge sits on

            // A glowing ring at the feet: the player's own in ice, the others in gold, as on the web.
            if(i==lobbyRings.Count)lobbyRings.Add(Instantiate(ring));
            var band=lobbyRings[i];band.enabled=true;band.loop=true;band.positionCount=48;band.widthMultiplier=.075f;band.alignment=LineAlignment.TransformZ;band.transform.rotation=Quaternion.Euler(90,0,0);
            const float reach=.6725f; // the middle of the web's ring, .635 to .71
            if(items==null&&Presentation!=null)LoadItems();
            band.startColor=band.endColor=Color.white;if(footLooks[3])band.sharedMaterial=footLooks[roster!=null&&p.id==link?.id?3:4];
            for(int k=0;k<48;k++)band.SetPosition(k,a.root.position+new Vector3(Cos(k*PI/24)*reach,.07f,Sin(k*PI/24)*reach));
        }
        for(int i=n;i<lobbyRings.Count;i++)lobbyRings[i].enabled=false;
    }
    // Web lobby places, turned into this scene's axes (its z runs the other way).
    static Vector3 Slot(int i,int n){
        int lane=i/4,inRow=Min(4,n-lane*4);
        return new Vector3((i%4-(inRow-1)/2f)*1.69f,.018f,-(1.2f-lane*1.72f));
    }
    void Retire(string id){
        if(actors.TryGetValue(id,out var a))a.Drop();
        actors.Remove(id);poses.Remove(id);strikes.Remove(id);lobbyLooks.Remove(id);
    }
    // The run takes the same avatars over. Only the lobby's rings go.
    void LeaveStage(){foreach(var r in lobbyRings)if(r.enabled)r.enabled=false;lobbyLooks.Clear();}

    void Toast(string message){toast=message;toastAt=Time.unscaledTime;}
    void Order(JObject order){if(link==null||link.failed)return;link.notice=null;shownNotice=null;link.orders.Enqueue(order);}

    // The raid party panel and everything over it.
    void Lobby(float mid){
        if(lobby==null||(string)lobby["phase"]!="lobby"){
            // Still knocking on the room's door, or finding it again after a dropped connection.
            paint.Sheet("panel",24,92,286,link.failed?140:84,24);
            string says=link.failed?link.status:lobby!=null?"Reconnecting…":string.IsNullOrEmpty(link.code)?"Opening a room…":"Joining "+link.code+"…";
            paint.Text(says,167,126,13,link.failed?Coral:Pale);
            if(link.failed&&Press("lob_invite","Back",37,160,260,44))Leave();
            return;
        }
        var roster=lobby["players"] as JArray;
        var people=roster==null?new List<JToken>():roster.Where(q=>!Yes(q,"departed")).ToList();
        bool host=link.id==(string)lobby["hostId"],team=Yes(lobby,"team"),even=people.Count%2==0;
        var me=people.FirstOrDefault(q=>(string)q["id"]==link.id);
        string sign=string.Join(",",people.Select(q=>(string)q["id"]+Num(q,"side")));
        if(sign!=rosterSign){rosterSign=sign;movingNote=null;}
        var server=Readiness();server.Seen(host);
        if(starting&&link.notice!=null)server.Recheck(); // a refused start looks at the server again, as on the web
        if(starting&&(link.notice!=null||Time.unscaledTime-startedAt>10))starting=false;
        if(link.notice!=null&&link.notice!=shownNotice){shownNotice=link.notice;Toast(link.notice);movingNote=null;}
        if(asking==Ask.Remove&&!people.Any(q=>(string)q["id"]==removing))asking=Ask.None;
        bool covered=rosterOpen||asking!=Ask.None;
        if(Input.GetKeyDown(KeyCode.Escape)&&!accountOpen){if(profileId!=null)profileId=null;else if(asking!=Ask.None)asking=Ask.None;else rosterOpen=false;covered=rosterOpen;}

        // Names over the party, behind the panel: each straight above its own player with the full name, as
        // the web's labels are. Far rows draw first so nearer plates sit on top. Hidden under an open sheet.
        // Sized as the web's: clamp(10px,1.6vw,14px) text, 1.4 line height, 7px padding, 12em at most (hd-play-008 L1).
        plates.Clear();
        float pixelsPerCss=paint.Pixel;
        float css=Clamp(Screen.width/pixelsPerCss*.016f,10,14),size=css*pixelsPerCss/paint.Scale,pad=7*pixelsPerCss/paint.Scale,high=size*1.4f+4*pixelsPerCss/paint.Scale;
        foreach(var (head,name) in lobbyNames){var v=view.WorldToScreenPoint(head);if(v.z>=.3f)plates.Add((ScreenUI(v),v.z,Fit(name,size*12,size,0),default,size));}
        plates.Sort((a,b)=>b.z.CompareTo(a.z));
        if(!covered)foreach(var t in plates){
            // The web's panel is narrower on a large window, so its labels never meet it. Here a plate that would
            // reach the panel slides right just enough to clear it, still over its player.
            float wide=paint.Width(t.name,size,0)+2*pad,cx=t.at.y-high<PanelBottom?Max(t.at.x,PanelRight+8+wide/2):t.at.x;
            paint.Shade(cx-wide/2,t.at.y-high,wide,high,high*.36f,new Color(.063f,.055f,.165f,.87f));paint.Text(t.name,cx,t.at.y-high/2,size,White,1,0);
        }

        inert=covered||MenuCovers;
        // The web's card, in web pixels (style.css 398-415, arcade.css 456-497).
        float c=paint.Css,sw0=paint.W/c,sh0=paint.H/c;bool brief=sh0<=391;
        float pad0=(brief?9:Clamp(.026f*sh0,10,20))+1,gap=(brief?6:Clamp(.02f*sh0,6,12))*c,row=Clamp(.105f*sh0,38,54)*c;
        float x=.03f*paint.W,w=Min(.34f*paint.W,390*c),inner=w-2*pad0*c,left=x+pad0*c,k=c*Clamp(.016f*sw0,12,15)/14;
        bool start=host||link.failed,says0=!(brief&&start);float last=host||link.failed?row:brief?34*c:row; // a guest's lone map button is slimmer
        float tall=2*pad0*c+26*c+2*(gap+row)+gap+last+(says0?gap+17.5f*c:0)+(start?gap+row:0);
        float y=Max(58*c,paint.H*.5f+25*c-tall/2);PanelRight=x+w;
        PartyCard(x,y,w,tall,c);PanelBottom=y+tall;
        float at=y+pad0*c;
        {float cap=Clamp(.019f*sw0,13,20)*c;paint.Spaced("RAID PARTY · "+Count(people.Count)+"/12",left,at+13*c,cap,cap*.035f,Hex(0xffdc89),2);}
        string state=link.failed?link.status:!link.ready?"Checking server":link.status=="Lobby"?server.Label:link.status;
        float sw=paint.Width(state,11*c)+32*c,nx=left+inner-sw;var good=state=="Server ready";
        paint.Shade(nx,at,sw,26*c,13*c,Hex(0x83ffe1,.29f));paint.Shade(nx+c,at+c,sw-2*c,24*c,12*c,Hex(0x0c3440,.95f));paint.Put("disc",nx+9*c,at+9.5f*c,7*c,7*c,good?Mint:link.failed?Coral:Amber);
        paint.Text(state,nx+21*c,at+13*c,11*c,good?Mint:link.failed?Coral:Amber,0);
        // The badge is the web's Retry server button while the server isn't ready.
        if(!link.failed&&!inert&&!accountOpen&&server.CanRetry&&Input.GetMouseButtonUp(0)&&new Rect(nx,at,sw,26*c).Contains(ScreenUI(Input.mousePosition))){server.Recheck();sound.Play("click");}
        at+=26*c+gap;

        // Room code and invite
        float half=(inner-gap)/2;
        bool copy=Press("lob_roomCode","",left,at,half,row,18);{string code=link.code??"····";float z=14*k,track=z*.12f,wide=paint.Width(code,z,2)+track*code.Length+22*k,from=left+half/2-wide/2;paint.Spaced(code,from,at+row/2,z,track,Hex(0xffdf89),2);paint.Put("ic_copy",from+wide-16*k,at+row/2-8*k,16*k,16*k);}
        if(copy){GUIUtility.systemCopyBuffer=link.code;Toast("Room code copied");}
        bool ask=Press("lob_invite","",left+half+gap,at,half,row,15);paint.Text("Invite",left+half+gap+half/2+12*k,at+row/2,14*k,Hex(0xbcfffc),1,1);paint.Put("ic_invite",left+half+gap+half/2-32*k,at+row/2-8*k,16*k,16*k);
        if(ask){GUIUtility.systemCopyBuffer=link.Site+"/vault.html?room="+link.code;Toast("Invite link copied");}
        at+=row+gap;

        // Players
        string what=team?host?"Assign teams":"View teams":host?"Manage":"View party";
        if(Press("lob_roomCode","",left,at,inner,row)){rosterOpen=true;asking=Ask.None;}
        paint.Put("ic_players",left+13*c,at+row/2-10.5f*c,21*c,21*c);paint.Text("Players",left+43*c,at+row/2,14*k,Hex(0xffde94),0);
        paint.Text(what,left+inner-32.5f*c,at+row/2,12*c,Hex(0xc8def6),2);paint.Text("›",left+inner-14*c,at+row/2-c,20*c,Hex(0xffde94),2);
        at+=row+gap;

        string desc;
        if(host){
            string mode=team?"Teams":people.Count==1?"Solo run":"Free-for-all";
            bool canSwitch=team||even;
            // Mode and map share a row, as on the web.
            float halfRow=(inner-gap)/2;
            if(canSwitch?Swap(mode,left,at,halfRow,row,13.5f*k):Press("note",mode,left,at,halfRow,row,13.5f*k,true))Order(new JObject{["action"]="teams",["team"]=!team});
            if(MapButton(left+halfRow+gap,at,halfRow,row,13.5f*k))return;
            at+=row+gap;
            desc=team?"Assign teams in Players.":even?"Tap to switch to teams.":"Teams require an even party.";
        }else{
            if(MapButton(left,at,inner,last,13*c))return;
            at+=last+gap;
            desc=team&&me!=null?"Your team · "+(Num(me,"side")==1?"Coral":"Jade"):"Waiting for the host to start the run.";
        }
        if(says0){paint.Text(desc,x+w/2,at+9*c,12*c,Hex(0xdbeefe),1,0);at+=17.5f*c+gap;}

        if(host&&!link.failed){
            string blocked=team&&people.Count(q=>Num(q,"side")==0)*2!=people.Count?people.Count%2==1?"Need an even party":"Balance teams in Players":null;
            bool ready=link.ready&&server.Ready;float big=Clamp(.025f*sw0,18,24);
            string word=blocked??(starting?"Starting…":ready?"Start run":"Waiting for server");
            if(Press("lob_start",word,left,at,inner,row,blocked!=null?15*c:big*c,blocked!=null||starting||!ready)){
                link.notice=null;shownNotice=null;link.teamMode=team;link.easyBots=easyBots;link.preferRender=server.PreferRender;link.launch=true;starting=true;startedAt=Time.unscaledTime;
            }
            else if(word=="Start run"){rocketArt=rocketArt?rocketArt:Resources.Load<Texture2D>("HUD/rocket");if(rocketArt)paint.Picture(rocketArt,new Rect(0,0,1,1),x+w/2-paint.Width(word,big*c,2)/2-34*c,at+row/2-14*c,28*c,28*c);}
        }
        if(link.failed){inert=false;if(Press("lob_invite","Back",left,at,inner,row))Leave();}

        // The web's menu button, top right; Leave room is in its menu (RoomMenu.cs).
        HeaderMenu();
        inert=MenuCovers;

        if(profileId!=null&&!people.Any(q=>(string)q["id"]==profileId))profileId=null;
        if(rosterOpen&&asking==Ask.None){inert=profileId!=null;Roster(people,host,team);inert=false;if(profileId!=null)Profile(people.First(q=>(string)q["id"]==profileId));}
        if(asking!=Ask.None)Confirm();
        if(Time.unscaledTime-toastAt<2.3f&&!string.IsNullOrEmpty(toast)){
            paint.Over();float tw=Min(paint.W-40,paint.Width(toast,13)+36);paint.Pill("note",mid-tw/2,paint.H-58,tw,38);paint.Text(toast,mid,paint.H-39,13,Pale);
        }
    }
    string shownNotice;
    Texture2D rocketArt;
    // The card's picture has a soft edge of 5.5 web pixels round it.
    void PartyCard(float x,float y,float w,float h,float c){paint.Shade(x+c,y+c,w-2*c,h-2*c,23*c,Hex(0x1c3852,.8f),Hex(0x10294a,.76f));paint.Sheet("panel",x-5.5f*c,y-5.5f*c,w+11*c,h+11*c,27*c);}
    float PanelRight=310,PanelBottom=392; // the raid party panel, set each frame
    readonly List<(Vector2 at,float z,string name,Rect box,float size)> plates=new();

    // The Players sheet: bots for the host, Jade and Coral columns in team mode.
    void Roster(List<JToken> people,bool host,bool team){
        paint.Over();drawn=200;var b=paint.Bleed;paint.Put("white",b.x,b.y,b.width,b.height,Hex(0x060c1d,.62f));
        float w=Min(640,paint.W-40),x=(paint.W-w)/2,top=14,h=paint.H-28,left=x+16,inner=w-32;
        paint.Sheet("panel",x,top,w,h,24);
        float at=top+16;
        paint.Text("Players · "+Count(people.Count)+"/12",left,at+14,19,Hex(0xffdf8c),0,2);
        if(Press("lob_roomCode","×",x+w-16-36,at,36,32,20)){rosterOpen=false;profileId=null;}
        at+=40;
        if(host){
            bool bots=people.Any(q=>Yes(q,"bot"));
            paint.Put("white",left,at,inner,52,Hex(0x0b1630,.5f));
            paint.Text("Beta testing",left+12,at+15,12,Hex(0xffde94),0);
            paint.Text(easyBots?"Easy bots move slower and attack less often.":"Normal bots chase rivals and use charged attacks.",left+12,at+37,10.5f,Hex(0xc8def6),0,0);
            float bx=left+inner-10;
            bx-=96;if(Press("lob_invite",easyBots?"Easy  ↔":"Normal  ↔",bx,at+7,96,30,12.5f))easyBots=!easyBots;
            bx-=8+66;if(Press("note","+ Bot",bx,at+7,66,30,12.5f,people.Count>=12))Order(new JObject{["action"]="bot"});
            bx-=8+34;if(Press("note","−",bx,at+7,34,30,16,!bots))Order(new JObject{["action"]="bot",["remove"]=true});
            at+=60;
        }
        if(team){
            string hint=movingNote??(people.Count%2==1?"Add or remove a player to make even teams.":host?"Use the arrows to move players. Both teams need the same number to start.":"The host can move players between teams.");
            paint.Text(hint,left,at+8,11.5f,Hex(0xc9dcf3),0,0);at+=20;
        }
        // Two columns: Jade and Coral in team mode, otherwise the party in reading order.
        float colGap=10,col=(inner-colGap)/2,room=top+h-14-at-(team?22:0);
        int rows=team?Max(1,Max(people.Count(q=>Num(q,"side")==0),people.Count(q=>Num(q,"side")==1))):Max(1,(people.Count+1)/2);
        float line=Clamp((room-(rows-1)*6)/rows,26,46),face=line-10;
        for(int c=0;c<2;c++){
            var list=team?people.Where(q=>(int)Num(q,"side")==c).ToList():people.Where((q,i)=>i%2==c).ToList();
            float cx=left+c*(col+colGap),cy=at;
            var tint=team?c==0?Jade:Coral:Hex(0xffdb8b);
            if(team){paint.Text((c==0?"Jade":"Coral")+" · "+Count(list.Count),cx+4,cy+8,13,tint,0);cy+=22;}
            foreach(var q in list){
                string id=(string)q["id"],name=Name(q,"name");bool own=id==link.id;
                paint.Put("white",cx,cy,col,line,team?new Color(tint.r,tint.g,tint.b,.1f):Hex(0xffffff,.05f));
                paint.Put("white",cx,cy,col,1,Hex(0xb5d3ff,.19f));
                paint.Face(Name(q,"av"),cx+5,cy+5,face);
                float tx=cx+face+12,controls=(host&&team?78:0)+(host&&!own?(team?36:74):0);
                string role=id==(string)lobby["hostId"]?"Host":Yes(q,"bot")?"Bot":"Player";
                float big=Min(13,line*.34f);
                paint.Text(Fit(name+(own?" (You)":""),col-face-20-controls,big),tx,cy+line*.36f,big,White,0);
                paint.Text(role,tx,cy+line*.7f,Min(10.5f,line*.27f),tint,0,0);
                float bx=cx+col-6,bh=Min(30,line-8),by=cy+(line-bh)/2;
                if(host&&!own){
                    float bw=team?32:68;bx-=bw;
                    if(Press("lob_start",team?"•••":"Remove",bx,by,bw,bh,team?12:12.5f,false,Hex(0xff8a96))){removing=id;removingName=name;removingBot=Yes(q,"bot");asking=Ask.Remove;}
                    bx-=4;
                }
                if(host&&team){
                    int side=1-(int)Num(q,"side");bx-=72;
                    if(Press(side==1?"lob_start":"lob_invite",side==1?"Coral →":"← Jade",bx,by,72,bh,12,movingNote!=null,side==1?Hex(0xff8a96):default)){
                        Order(new JObject{["action"]="assign",["target"]=id,["side"]=side});movingNote="Moving "+name+" to "+(side==1?"Coral":"Jade")+"…";
                    }
                }
                // The portrait and name open the player's card, as the web's do.
                if(Hit(cx,cy,tx-cx+paint.Width(name,big)+8,line))profileId=id;
                cy+=line+6;
            }
        }
    }
    bool removingBot;

    // A press over an area with nothing drawn, released over the same area, like Press.
    bool Hit(float x,float y,float w,float h){
        int me=drawn++;bool over=!inert&&!(accountOpen&&me<500)&&new Rect(x,y,w,h).Contains(ScreenUI(Input.mousePosition));
        if(over&&Input.GetMouseButtonDown(0))hot=me;
        if(!Input.GetMouseButtonUp(0)||!over||hot!=me)return false;
        hot=-1;sound.Play("click");return true;
    }
    string profileId;
    // The web's player card for what a room knows: portrait, avatar, border and accessory, and who they are.
    // Saved stats and friend requests come from the player's account, which this client can't sign in to yet.
    void Profile(JToken q){
        // Its own layer, so the Players sheet's text can't draw over it (hd-play-010).
        paint.Top();drawn=400;var b=paint.Bleed;paint.Put("white",b.x,b.y,b.width,b.height,Hex(0x060c1d,.5f));
        string id=(string)q["id"];bool own=id==link.id,bot=Yes(q,"bot");
        // Another player's card on your account seat also gets the web's Add Friend and their saved stats.
        bool social=!own&&!bot&&Account.SignedIn&&AccountRooms&&!Yes(lobby,"guestSeat");
        float w=Min(330,paint.W-40),h=Min(social?392:300,paint.H-28),x=(paint.W-w)/2,y=(paint.H-h)/2;
        paint.Solid(x,y,w,h,24,Hex(0x0c1730));paint.Sheet("panel",x,y,w,h,24); // solid, so the Players sheet can't show through (hd-play-012)
        paint.Text(Fit(Name(q,"name"),w-90,17),x+18,y+26,17,Hex(0xffdf8c),0,2);
        if(Press("lob_roomCode","×",x+w-16-34,y+12,34,30,19))profileId=null;
        float face=Min(104,h-150);paint.Face(Name(q,"av"),x+18,y+54,face);
        float dx=x+30+face,dy=y+62;
        foreach(var (label,key) in new[]{("Avatar",Name(q,"av")),("Border",Name(q,"bd")),("Accessory",Name(q,"acc"))}){
            paint.Text(label,dx,dy,10,Hex(0xa9bad4),0,0);paint.Text(ItemName(key),dx,dy+15,13,White,0);dy+=34;
        }
        if(social)CardFriend(q,x+16,y+h-58-96,w-32);
        string note=bot?"Practice bot · No saved stats":own?!Yes(lobby,"guestSeat")?"Your account · Your matches save to it.":AccountRooms?"Guest · Sign in or Use account to save your matches.":"Guest · Sign in on the web before joining to save your matches.":social?"Friend requests and stats come from their account.":Account.SignedIn?"Use your account in this room to add friends and see stats.":"Sign in to add friends and see their stats.";
        float ny=y+h-58;paint.Put("white",x+16,ny,w-32,42,Hex(0x0b1630,.55f));
        if(paint.Width(note,11,0)<=w-48)paint.Text(note,x+w/2,ny+21,11,Hex(0xc8def6),1,0);
        else{int cut=note.LastIndexOf(' ',note.Length/2+6);if(cut<0)cut=note.Length/2;paint.Text(note[..cut],x+w/2,ny+13,11,Hex(0xc8def6),1,0);paint.Text(note[(cut+1)..],x+w/2,ny+29,11,Hex(0xc8def6),1,0);}
    }
    // The web's names for items; anything else is shown capitalised, as the web does.
    static readonly Dictionary<string,string> ItemNames=new(){{"ember","Ember"},{"frost","Glacier"},{"jade","Jade"},{"firewing","Flame Wings"},{"icecrown","Frostspire"},{"laurel","Jade Laurel"},{"chronarch","Chronarch"},{"oni","Cinder Oni"},{"lotus","Lotus Queen"},{"sunfox","Sun Fox"},{"solar","Solar"},{"prism","Prism"},{"abyss","Abyss"},{"suncrest","Sun Crest"},{"aureole","Aureole"},{"tidehorns","Tide Horns"},{"astral","Celestial"},{"eclipse","Eclipse"},{"sovereign","Sovereign"},{"phoenix","Phoenix"},{"shadowphoenix","Shadow Phoenix"},{"moonwolf","Moon Wolf"},{"samurai","Samurai"},{"thundertiger","Thunder Tiger"},{"goldlion","Gold Lion"},{"reaper","Reaper"},{"princess","Rose Princess"},{"fairy","Butterfly Fairy"},{"witch","Star Witch"},{"popstar","Pop Star"},{"mermaid","Pearl Mermaid"},{"moongoddess","Moon Goddess"}};
    static string ItemName(string key)=>string.IsNullOrEmpty(key)?"None":ItemNames.TryGetValue(key,out var n)?n:char.ToUpperInvariant(key[0])+key[1..];
    void Confirm(){
        paint.Over();drawn=300;Veil(Hex(0x080828,.9f));
        bool leave=asking==Ask.Leave;
        int pick=AskBox(leave?"Leave Vault Rush?":"Remove "+removingName+"?",
            leave?"You can come back with the room code.":removingBot?"This bot will leave the party.":"They will lose their current seat. They can join again with the room code.",
            leave?"Stay":"Cancel",leave?"Leave":"Remove");
        if(pick==0)asking=Ask.None;
        if(pick!=1)return;
        if(leave){asking=Ask.None;Leave();return;}
        Order(new JObject{["action"]="kick",["target"]=removing});asking=Ask.None;rosterOpen=true;
    }
}
