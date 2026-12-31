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
    float toastAt=-9,startedAt=-9,movingAt=-9;
    bool easyBots;
    enum Ask { None, Remove, Leave }
    Ask asking;

    // The party, or the player's own avatar before they have a room, lined up four to a row.
    bool podiumReady;
    void LobbyStage(JArray roster){
        float dt=Min(.1f,Time.unscaledDeltaTime);
        if(!podiumReady&&hd!=null){podiumReady=true;HdStage.Prepare(hd);}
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
        // With two or three rows the lens rises and looks further down than the web's, so the rows and their
        // name plates don't hide each other (hd-play-005 L1). Up to four players it is the web's lens.
        bool rows3=n>8,rows2=n>4&&!rows3;
        var eye=new Vector3(ax+Sin(Time.time*.16f)*.3f,rows3?10:rows2?8.5f:n>2?2.7f:2.1f,-(dist+1.1f));
        view.orthographic=false;view.transform.position=eye;view.transform.LookAt(new Vector3(ax,rows3||rows2?0:1.25f,rows3?2:rows2?1.5f:0));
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
            if(p.name!="")lobbyNames.Add((a.root.position+Vector3.up*1.95f,p.name));

            // A glowing ring at the feet: the player's own in ice, the others in gold, as on the web.
            if(i==lobbyRings.Count)lobbyRings.Add(Instantiate(ring));
            var band=lobbyRings[i];band.enabled=true;band.loop=true;band.positionCount=48;band.widthMultiplier=n>4?.06f:.075f;
            float reach=n>4?.6f:.71f; // a big party's rings would touch at the web's size
            band.startColor=band.endColor=p.id==link?.id||roster==null?Hex(0x62ffef):Hex(0xffcc69);
            for(int k=0;k<48;k++)band.SetPosition(k,a.root.position+new Vector3(Cos(k*PI/24)*reach,.07f,Sin(k*PI/24)*reach));
        }
        for(int i=n;i<lobbyRings.Count;i++)lobbyRings[i].enabled=false;
    }
    // Web lobby places, turned into this scene's axes (its z runs the other way). With more than four players
    // the rows sit deeper than the web's, and wider past eight, so the back rows stay in sight.
    static Vector3 Slot(int i,int n){
        int lane=i/4,inRow=Min(4,n-lane*4);float across=n>8?1.9f:n>4?1.8f:1.69f,deep=n>8?2.6f:n>4?2.5f:1.72f;
        // The second row sits half a place over, so its faces show between the heads in front.
        float shift=n>4&&lane==1?across/2:0;
        return new Vector3((i%4-(inRow-1)/2f)*across+shift,.018f,-(1.2f-lane*deep));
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
        if(starting&&(link.notice!=null||Time.unscaledTime-startedAt>10))starting=false;
        if(link.notice!=null&&link.notice!=shownNotice){shownNotice=link.notice;Toast(link.notice);movingNote=null;}
        if(asking==Ask.Remove&&!people.Any(q=>(string)q["id"]==removing))asking=Ask.None;
        bool covered=rosterOpen||asking!=Ask.None;
        if(Input.GetKeyDown(KeyCode.Escape)){if(asking!=Ask.None)asking=Ask.None;else rosterOpen=false;covered=rosterOpen;}

        // Names over the party, behind the panel. Back rows get smaller plates, long names are cut, and a
        // plate that would cover one in front steps up a row (hd-play-004 L1, twelve seats).
        plates.Clear();placed.Clear();
        float nearest=float.MaxValue,focal=paint.H/(2*Tan(view.fieldOfView*Deg2Rad/2));
        // In a big party faces count as taken, so a plate moves off the head behind it, never its own.
        faces.Clear();
        foreach(var (head,_) in lobbyNames){var v=view.WorldToScreenPoint(head-Vector3.up*.65f);float r=v.z<.3f?0:.42f*focal/v.z;var c=ScreenUI(v);faces.Add(new Rect(c.x-r,c.y-r,2*r,2*r));}
        bool avoid=lobbyNames.Count>4;
        for(int k=0;k<lobbyNames.Count;k++){var v=view.WorldToScreenPoint(lobbyNames[k].head);if(v.z>=.3f){plates.Add((ScreenUI(v),v.z,lobbyNames[k].name,new Rect(k,0,0,0),0));nearest=Min(nearest,v.z);}}
        plates.Sort((a,b)=>a.z.CompareTo(b.z));
        for(int i=0;i<plates.Count;i++){
            var t=plates[i];int own=(int)t.box.x;bool crowd=plates.Count>8;float size=Clamp((crowd?10.5f:12)*nearest/t.z,9,12),high=size*2.15f;
            // In a big party bots go by their first name; the Players sheet still says Bot.
            string shown=Fit(crowd&&t.name.EndsWith(" • Bot")?t.name[..^6]:t.name,size*(crowd?6:7.2f),size);float wide=paint.Width(shown,size)+size*1.6f;
            var box=new Rect(t.at.x-wide/2,t.at.y-high/2,wide,high);
            bool Taken(Rect b){if(placed.Exists(o=>o.Overlaps(b)))return true;if(avoid)for(int f=0;f<faces.Count;f++)if(f!=own&&faces[f].width>0&&faces[f].Overlaps(b))return true;return false;}
            // At most about one plate up, so a name never leaves its own player (hd-play-006: up to 123 px).
            for(int tries=0;tries<2&&Taken(box);tries++)box.y-=high*.55f;
            placed.Add(box);plates[i]=(t.at,t.z,shown,box,size);
        }
        // Not under an open sheet, where they showed through the dimming.
        if(!covered)for(int i=plates.Count-1;i>=0;i--){var t=plates[i];paint.Pill("note",t.box.x,t.box.y,t.box.width,t.box.height,.92f);paint.Text(t.name,t.box.center.x,t.box.center.y,t.size,White);}

        inert=covered;
        float x=24,y=92,w=286,inner=w-26,left=x+13,row=36,gap=8;
        float tall=14+20+gap+row+gap+row+gap+row-2+gap+18+gap+44+14;
        paint.Sheet("panel",x,y,w,tall,24);
        float at=y+14;
        paint.Text("RAID PARTY · "+Count(people.Count)+"/12",left,at+8,12.5f,Hex(0xffdf8c),0);
        string state=link.failed?link.status:!link.ready?"Checking server":link.status=="Lobby"?"Server ready":link.status;
        float sw=paint.Width(state,10.5f)+30;var good=state=="Server ready";
        paint.Pill("note",x+w-13-sw,at-3,sw,22);paint.Put("disc",x+w-13-sw+9,at+4.5f,7,7,good?Mint:link.failed?Coral:Amber);
        paint.Text(state,x+w-13-sw+20,at+8,10.5f,good?Mint:link.failed?Coral:Amber,0);
        at+=20+gap;

        // Room code and invite
        float half=(inner-gap)/2;
        if(Press("lob_roomCode",link.code??"····",left,at,half,row,18)){GUIUtility.systemCopyBuffer=link.code;Toast("Room code copied");}
        if(Press("lob_invite","+ Invite",left+half+gap,at,half,row,15)){GUIUtility.systemCopyBuffer=link.Site+"/vault.html?room="+link.code;Toast("Invite link copied");}
        at+=row+gap;

        // Players
        string what=team?host?"Assign teams":"View teams":host?"Manage":"View party";
        if(Press("note","",left,at,inner,row)){rosterOpen=true;asking=Ask.None;}
        paint.Text("Players",left+14,at+row/2,14,Hex(0xffde94),0);
        paint.Text(what+"  ›",left+inner-14,at+row/2,12,Hex(0xc8def6),2,0);
        at+=row+gap;

        string desc;
        if(host){
            string mode=team?"Teams":people.Count==1?"Solo run":"Free-for-all";
            bool canSwitch=team||even;
            // Mode and map share a row, as on the web.
            float halfRow=(inner-gap)/2;
            if(Press(canSwitch?"lob_invite":"note",mode+(canSwitch?"  ↔":""),left,at,halfRow,row-2,13,!canSwitch))Order(new JObject{["action"]="teams",["team"]=!team});
            if(MapButton(left+halfRow+gap,at,halfRow,row-2))return;
            at+=row-2+gap;
            desc=team?"Assign teams in Players.":even?"Tap to switch to teams.":"Teams require an even party.";
        }else{
            if(MapButton(left,at,inner,row-2))return;
            at+=row-2+gap;
            desc=team&&me!=null?"Your team · "+(Num(me,"side")==1?"Coral":"Jade"):"Waiting for the host to start the run.";
        }
        paint.Text(desc,x+w/2,at+8,11.5f,Hex(0xc0d3e7),1,0);
        at+=18+gap;

        if(host&&!link.failed){
            string blocked=team&&people.Count(q=>Num(q,"side")==0)*2!=people.Count?people.Count%2==1?"Need an even party":"Balance teams in Players":null;
            string word=blocked??(starting?"Starting…":link.ready?"Start run":"Waiting for server");
            if(Press("lob_start",word,left,at,inner,44,blocked!=null?15:20,blocked!=null||starting||!link.ready)){
                link.notice=null;shownNotice=null;link.teamMode=team;link.easyBots=easyBots;link.launch=true;starting=true;startedAt=Time.unscaledTime;
            }
        }else if(!link.failed)paint.Text("The host starts the run",x+w/2,at+22,12,Hex(0xacc2e0));
        if(link.failed){inert=false;if(Press("lob_invite","Back",left,at,inner,44))Leave();}

        // Leave, top right, as the web's menu has it.
        if(!link.failed&&Press("lob_invite","Leave",paint.W-86,12,72,30,12))asking=Ask.Leave;
        inert=false;

        if(rosterOpen&&asking==Ask.None)Roster(people,host,team);
        if(asking!=Ask.None)Confirm();
        if(Time.unscaledTime-toastAt<2.3f&&!string.IsNullOrEmpty(toast)){
            paint.Over();float tw=Min(paint.W-40,paint.Width(toast,13)+36);paint.Pill("note",mid-tw/2,paint.H-58,tw,38);paint.Text(toast,mid,paint.H-39,13,Pale);
        }
    }
    string shownNotice;
    readonly List<(Vector2 at,float z,string name,Rect box,float size)> plates=new();
    readonly List<Rect> placed=new(),faces=new();

    // The Players sheet: bots for the host, Jade and Coral columns in team mode.
    void Roster(List<JToken> people,bool host,bool team){
        paint.Over();drawn=200;var b=paint.Bleed;paint.Put("white",b.x,b.y,b.width,b.height,Hex(0x060c1d,.62f));
        float w=Min(640,paint.W-40),x=(paint.W-w)/2,top=14,h=paint.H-28,left=x+16,inner=w-32;
        paint.Sheet("panel",x,top,w,h,24);
        float at=top+16;
        paint.Text("Players · "+Count(people.Count)+"/12",left,at+14,19,Hex(0xffdf8c),0,2);
        if(Press("lob_roomCode","×",x+w-16-36,at,36,32,20))rosterOpen=false;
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
                cy+=line+6;
            }
        }
    }
    bool removingBot;

    void Confirm(){
        paint.Over();drawn=300;var b=paint.Bleed;paint.Put("white",b.x,b.y,b.width,b.height,Hex(0x060c1d,.62f));
        float w=Min(340,paint.W-40),h=150,x=(paint.W-w)/2,y=(paint.H-h)/2;
        paint.Sheet("panel",x,y,w,h,24);
        bool leave=asking==Ask.Leave;
        string title=leave?"Leave Vault Rush?":"Remove "+removingName+"?";
        string body=leave?"You can come back with the room code.":removingBot?"This bot will leave the party.":"They will lose their current seat. They can join again with the room code.";
        paint.Text(Fit(title,w-32,17),x+w/2,y+26,17,Hex(0xffdf8c),1,2);
        if(paint.Width(body,11.5f,0)<=w-32)paint.Text(body,x+w/2,y+60,11.5f,Hex(0xc8def6),1,0);
        else{
            // Two lines, broken at a space near the middle.
            int cut=body.LastIndexOf(' ',body.Length/2+6);if(cut<0)cut=body.Length/2;
            paint.Text(body[..cut],x+w/2,y+53,11.5f,Hex(0xc8def6),1,0);paint.Text(body[(cut+1)..],x+w/2,y+69,11.5f,Hex(0xc8def6),1,0);
        }
        float half=(w-42)/2;
        if(Press("note",leave?"Stay":"Cancel",x+16,y+h-56,half,40,14))asking=Ask.None;
        if(Press("lob_start",leave?"Leave":"Remove",x+26+half,y+h-56,half,40,15,false,leave?default:Hex(0xff8a96))){
            if(leave){asking=Ask.None;Leave();return;}
            Order(new JObject{["action"]="kick",["target"]=removing});asking=Ask.None;rosterOpen=true;
        }
    }
}
