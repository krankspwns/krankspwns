using System.Linq;
using Newtonsoft.Json.Linq;
using UnityEngine;
using UnityEngine.UI;
using static UnityEngine.Mathf;

// The web's Friends sheet, opened from your account card: Friends, Requests and Recent Players tabs, your friend
// code, Add Friend by code, Invite in a lobby, and opening a friend's invite to their Vault Rush lobby. A player's
// card in the room gets the web's Add Friend button and that player's saved stats.
public partial class Encounter
{
    bool friendsOpen; int friendTab=-1,friendPage; InputField friendBox; string friendSure,cardAsked;
    static string inviteRoom;                                     // a friend's room to join after the reload a leave does
    static (string friend,long expires,string room)? inviteDismiss; // dismissed once the join is admitted, as the web does

    void OpenFriends(){friendsOpen=true;friendTab=-1;friendPage=0;friendSure=null;Account.error=null;Account.friendNote=null;_=Account.LoadFriends();}

    // The lobby you would invite friends to, as the web's destination: only while waiting in it, on your account seat.
    string InviteTo=>link!=null&&lobby!=null&&(string)lobby["phase"]=="lobby"&&AccountRooms&&!Yes(lobby,"guestSeat")?link.code:null;

    string presenceKey; float friendNewsAt=-9;
    // Every frame while in Vault Rush: the saved seat and the network (RoomServers.cs), presence for friends, the
    // request and invite count, and closing an invite that has been used.
    void FriendFrame(){
        SeatFrame();NetworkFrame();
        if(profileId==null)cardAsked=null; // a closed card asks again when it opens
        var a=account;if(a==null||!a.SignedIn||automation!=""){presenceKey=null;return;}
        bool seat=link!=null&&lobby!=null&&AccountRooms&&!Yes(lobby,"guestSeat");
        // The web's trackRoom key, seat/waiting or playing/players: a change pings at once (platform.js:73-77).
        string phase=(string)lobby?["phase"];
        string key=!seat?"":phase=="recover"?presenceKey??"":link.id+"/"+(phase=="lobby"?"waiting":"playing")+"/"+((lobby["players"] as JArray)?.Count??0);
        bool moved=key!=presenceKey;presenceKey=key;
        a.Presence(seat?link.code:null,seat?link.id:null,seat?link.Token:null,moved);
        // Requests and invites, checked outside a match as the web's checkFriends is. With Friends open the list
        // refreshes instead of the note.
        if(link==null||lobby==null||phase=="lobby")a.CountFriends(inviteDismiss!=null?1:0);
        if(a.friendNews){
            a.friendNews=false;
            if(friendsOpen&&accountOpen){if(!a.busy)_=a.LoadFriends();}
            else friendNewsAt=Time.unscaledTime;
        }
        if(inviteDismiss is {} used&&seat&&link.code==used.room&&!a.busy){inviteDismiss=null;_=a.DismissInvite(used.friend,used.expires);}
        if(a.opened is {} chosen&&!a.busy){
            a.opened=null;var (game,openRoom,openFriend,openExpires)=chosen;
            if(game!=VaultAccount.FriendGame){a.friendNote="Open this game in your browser.";return;}
            if(link!=null&&link.code==openRoom){a.friendNote="You're already in this room.";return;}
            inviteDismiss=(openFriend,openExpires,openRoom);
            friendsOpen=false;accountOpen=false;
            if(link!=null){inviteRoom=openRoom;carriedGuest=guest;Leave();return;}
            joinCode=openRoom;if(codeBox)codeBox.text=openRoom;ConnectRoom();
        }
    }

    void FriendsSheet(){
        var a=Account;
        if(!a.SignedIn&&!a.busy){friendsOpen=false;return;}
        paint.Top();drawn=500;var b=paint.Bleed;paint.Put("white",b.x,b.y,b.width,b.height,Hex(0x060c1d,.62f));
        float w=Min(400,paint.W-40),h=Min(460,paint.H-28),x=(paint.W-w)/2,y=(paint.H-h)/2;
        paint.Solid(x,y,w,h,24,Hex(0x0c1730));paint.Sheet("panel",x,y,w,h,24);
        string to=InviteTo;
        paint.Text(to!=null?"Invite friends · "+to:"Friends",x+18,y+26,18,Hex(0xffdf8c),0,2);
        bool back=Press("lob_roomCode","×",x+w-16-34,y+12,34,30,19)||Input.GetKeyDown(KeyCode.Escape);
        if(Press("note",a.busy?"…":"Refresh",x+w-16-34-8-74,y+12,74,30,12,a.busy))_=a.LoadFriends();
        int waiting=a.Waiting;
        if(friendTab<0&&a.friends!=null)friendTab=waiting>0?1:0;
        int tab=Max(0,friendTab);
        float tw=(w-32-16)/3;
        string[] tabs={"Friends","Requests"+(waiting>0?" · "+waiting:""),"Recent"};
        for(int i=0;i<3;i++)if(Press(i==tab?"lob_start":"note",tabs[i],x+16+i*(tw+8),y+50,tw,34,12.5f)){friendTab=i;friendPage=0;friendSure=null;a.friendNote=null;}
        float top=y+94;
        if(tab==0){
            // Your code and Add Friend, as the web's Add Friend sheet has them.
            paint.Text("My friend code",x+18,top+10,10,Hex(0xa9bad4),0,0);
            paint.Text(a.FriendCode,x+18,top+28,15,White,0);
            if(Press("note","Copy",x+150,top+6,64,30,12,a.friends==null)){GUIUtility.systemCopyBuffer=a.FriendCode;Toast("Friend code copied");}
            if(!friendBox){friendBox=paint.Entry(16);friendBox.contentType=InputField.ContentType.Alphanumeric;}
            if(!friendBox.gameObject.activeSelf){friendBox.gameObject.SetActive(true);friendBox.text="";}
            paint.Pill("lob_roomCode",x+16,top+44,w-32-92,38,1,.5f,true);paint.Move(friendBox,x+24,top+45,w-48-92,36);
            if(friendBox.text=="")paint.Text("Friend code",x+30,top+63,11,Hex(0xacc2e0),0,0);
            string typed=friendBox.text.Replace("-","").Replace(" ","");
            if(Press("lob_invite","Add",x+w-16-84,top+44,84,38,14,a.busy||typed.Length!=10)){_=a.AddFriend(typed);friendBox.text="";friendTab=1;}
            top+=92;
        }else if(friendBox)friendBox.gameObject.SetActive(false);
        // The rows of the open tab, as the web groups them.
        var rows=new System.Collections.Generic.List<(JObject p,string kind)>();
        if(tab==0)rows.AddRange(a.People("friend").OrderByDescending(p=>Yes(p,"online")).Select(p=>(p,"friend")));
        if(tab==1){rows.AddRange(a.Invites.Select(p=>(p,"invite")));rows.AddRange(a.People("incoming").Select(p=>(p,"incoming")));rows.AddRange(a.People("outgoing").Select(p=>(p,"outgoing")));}
        if(tab==2)rows.AddRange(a.Recent.Select(p=>(p,"recent")));
        float rh=52,bottom=y+h-46;int fit=Max(1,FloorToInt((bottom-top)/rh)),pages=Max(1,CeilToInt(rows.Count/(float)fit));
        friendPage=Clamp(friendPage,0,pages-1);
        if(a.friends==null)paint.Text(a.busy?"Loading friends…":"",x+w/2,top+30,12,Hex(0xc8def6),1,0);
        else if(rows.Count==0){
            string empty=new[]{"Share your code or enter a friend's code.","No pending requests or invitations.","Signed-in players you played with in the last 7 days."}[tab];
            paint.Text(Fit(empty,w-40,11.5f,0),x+w/2,top+30,11.5f,Hex(0xc8def6),1,0);
        }
        float ry=top;
        foreach(var (p,kind) in rows.Skip(friendPage*fit).Take(fit)){
            paint.Put("white",x+16,ry,w-32,rh-6,Hex(0x0b1630,.55f));
            paint.Face(Name(p,"av"),x+22,ry+6,rh-18);
            string code=(string)p["code"],reference=(string)p["ref"];
            string sub=kind switch{
                "friend"=>Yes(p,"online")?"● Online"+((string)p["game"]=="vault"?" · Vault Rush":(string)p["game"]!=null?" · another game":""):"Offline",
                "invite"=>((string)p["invite"]?["game"]=="vault"?"Vault Rush":"Another game")+" · "+(string)p["invite"]?["room"],
                "incoming"=>"Wants to be friends","outgoing"=>"Request sent",
                _=>(string)p["state"]=="outgoing"?"Request sent":"Played together"};
            float bw=kind is "invite" or "incoming"?132:kind=="friend"&&to!=null?136:68,nx=x+22+rh-12;
            paint.Text(Fit(Name(p,"name"),w-32-(nx-x)-bw-8,13),nx,ry+16,13,White,0);
            paint.Text(Fit(sub,w-32-(nx-x)-bw-8,10,0),nx,ry+33,10,kind=="friend"&&Yes(p,"online")?Hex(0x9be8b4):Hex(0xa9bad4),0,0);
            float bx=x+w-16-6-bw,by=ry+8,bh=rh-22;
            if(kind=="friend"){
                if(to!=null&&Press("lob_invite","Invite",bx,by,64,bh,12,a.busy))_=a.InviteFriend(code,to);
                float rx=to!=null?bx+72:bx;bool sure=friendSure==code;
                if(Press("note",sure?"Sure?":"Remove",rx,by,64,bh,11.5f,a.busy,sure?Hex(0xff8a96):default)){if(sure){friendSure=null;_=a.RemoveFriend(code);}else friendSure=code;}
            }else if(kind=="invite"){
                long expires=(long?)p["invite"]?["expires"]??0;
                if(Press("lob_start","Join",bx,by,62,bh,13,a.busy))_=a.OpenInvite(code,expires);
                if(Press("note","Dismiss",bx+70,by,62,bh,11.5f,a.busy))_=a.DismissInvite(code,expires);
            }else if(kind=="incoming"){
                if(Press("lob_start","Accept",bx,by,62,bh,12.5f,a.busy)){_=a.AcceptFriend(code);friendTab=0;}
                if(Press("note","Reject",bx+70,by,62,bh,11.5f,a.busy,Hex(0xff8a96)))_=a.RemoveFriend(code);
            }else if(kind=="outgoing"){
                if(Press("note","Cancel",bx,by,64,bh,12,a.busy))_=a.RemoveFriend(code);
            }else{
                string state=(string)p["state"];
                if(state=="incoming"){if(Press("lob_start","Accept",bx,by,64,bh,12.5f,a.busy))_=a.AcceptRecent(reference);}
                else if(state!="outgoing"&&Press("lob_invite","Add",bx,by,64,bh,13,a.busy))_=a.AddRecent(reference);
            }
            ry+=rh;
        }
        if(pages>1){
            if(Press("note","‹",x+16,y+h-42,40,30,15,friendPage==0))friendPage--;
            paint.Text((friendPage+1)+" / "+pages,x+76,y+h-26,11,Hex(0xacc2e0),1,0);
            if(Press("note","›",x+96,y+h-42,40,30,15,friendPage>=pages-1))friendPage++;
        }
        string status=a.error??a.friendNote;
        if(status!=null)paint.Text(Fit(status,w-(pages>1?180:40),11,0),x+(pages>1?w/2+60:w/2),y+h-26,11,a.error!=null?Coral:Hex(0x9be8b4),1,0);
        if(back){friendsOpen=false;if(friendBox)friendBox.gameObject.SetActive(false);}
    }

    // On another player's card: their friend state and saved stats, from the room seat, as the web's card asks.
    // Returns the height it used.
    float CardFriend(JToken q,float x,float y,float w){
        string id=(string)q["id"];var a=Account;
        if(!a.SignedIn||!AccountRooms||Yes(lobby,"guestSeat")||link?.Token==null)return 0;
        if(cardAsked!=id){cardAsked=id;_=a.Seat(link.code,link.id,link.Token,id);}
        a.seats.TryGetValue(id,out var s);
        if(s.profile is JObject prof){
            int played=0,wins=0;if(prof["stats"] is JObject stats)foreach(var g in stats.Properties()){played+=(int?)g.Value["played"]??0;wins+=(int?)g.Value["wins"]??0;}
            var vr=prof["stats"]?["vault"];int vp=(int?)vr?["played"]??0,vw=(int?)vr?["wins"]??0;
            paint.Text("Joined "+Month((string)prof["joined"])+" · "+Count(played,"match","matches")+" · "+Count(wins,"win","wins"),x+w/2,y+10,11,White,1,0);
            paint.Text("Vault Rush · "+(vp>0?vw+" / "+vp+" won":"No matches yet"),x+w/2,y+28,10.5f,Hex(0xc8def6),1,0);
        }else if(s.state=="guest")paint.Text("Guests have no saved record.",x+w/2,y+18,11,Hex(0xc8def6),1,0);
        string label=s.error=="…"?"…":s.error!=null?Fit(s.error,w-40,12,0):s.state switch{
            "none"=>"Add Friend","outgoing"=>"Request sent","incoming"=>"Accept request","friend"=>"Already friends","guest"=>"Guest player",_=>"…"};
        string op=s.error!=null&&s.error!="…"?"trainStatus":s.state=="none"?"trainRequest":s.state=="incoming"?"trainAccept":null;
        if(Press(s.state=="none"?"lob_invite":s.state=="incoming"?"lob_start":"note",label,x,y+44,w,38,13,op==null))_=a.Seat(link.code,link.id,link.Token,id,op);
        return 92;
    }
    static string Count(int n,string one,string many)=>n+" "+(n==1?one:many);

    // On the account chip (RoomAccount.cs AccountChip): the web's count on the Friends button, and its note when a
    // new request or invite comes in, shown for 4.2 s at the top as the web's toast (platform.js:658-684).
    void FriendBadge(float x,float w){
        var a=account;if(a==null||!a.SignedIn)return;
        int n=a.friendCount;
        if(n>0){
            string t=n.ToString();float bw=Max(18,paint.Width(t,11)+10);
            paint.Put("disc",x+w-bw+4,6,bw,18,Hex(0xed466d));paint.Text(t,x+w-bw/2+4,15,11,White);
        }
        if(Time.unscaledTime-friendNewsAt<4.2f){
            const string note="New friend request or room invite · Open Friends";
            float tw=Min(Min(paint.W*.92f,420),paint.Width(note,14,0)+28),tx=(paint.W-tw)/2;
            paint.Over();
            paint.Solid(tx,10,tw,40,14,new Color(17/255f,19/255f,38/255f,.96f));
            paint.Text(Fit(note,tw-28,14,0),paint.W/2,30,14,White,1,0);
            paint.Base();
        }
    }
}
