using System;
using System.Collections.Concurrent;
using System.Linq;
using System.Net.Http;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;

// The web's friends, against the same endpoint and with the same bodies platform.js sends: friend codes,
// requests, invites to a Vault Rush lobby, recent players, and the add-friend button on a player's card,
// which also brings back that player's saved stats. Room-seat requests carry the seat's pid and tok, as the
// web's do, and never an account id.
public sealed partial class VaultAccount
{
    public const string FriendGame = "vault";
    public JObject friends;            // { code, people:[…], recent:[…] } as the web's list gets it
    public volatile string friendNote; // the web's status line after an action, such as "Request sent"
    public (string game,string room,string friend,long expires)? opened; // an invite this player chose to open

    Task<JObject> FriendCall(JObject body){
        if(session==null)throw new InvalidOperationException("Please sign in.");
        body["requestId"]=RequestId();body["action"]="friends";
        return Send(Make(HttpMethod.Post,body));
    }
    static string Tag(string code)=>(code??"").Replace(" ","").Replace("-","").ToUpperInvariant();

    // One call to the friends service, as the web's run(op,…): list, request, accept, remove, invite, open, dismiss.
    Task Friends(string op,string friend=null,string room=null,long? expires=null)=>Run(async()=>{
        friendNote=op=="list"?"Loading friends…":null;
        var body=new JObject{["op"]=op};
        if(friend!=null){if(op.StartsWith("recent"))body["ref"]=friend;else body["friend"]=Tag(friend);}
        body["game"]=FriendGame;
        if(room!=null)body["room"]=room;
        if(expires!=null)body["expires"]=expires.Value;
        var j=await FriendCall(body);
        if(op=="open"){
            long e=expires??0;opened=((string)j["game"],(string)j["room"],Tag(friend),e);friendNote=null;return;
        }
        if(j["people"] is JArray){friends=j;friendCount=Waiting;} // the list sets the count too, as the web's draw does
        if(op is not ("list" or "open" or "dismiss"))seats.Clear(); // a friend change makes every card's state old
        friendNote=op switch{"recentRequest"=>"Request sent","recentAccept"=>"Friend added","request"=>"Request sent",
            "invite"=>"Invite sent · Valid for 10 minutes","accept"=>"Friend added",_=>null};
    });
    public Task LoadFriends()=>Friends("list");
    public Task AddFriend(string code)=>Friends("request",code);
    public Task AcceptFriend(string code)=>Friends("accept",code);
    public Task RemoveFriend(string code)=>Friends("remove",code);       // also rejects a request or cancels a sent one
    public Task InviteFriend(string code,string room)=>Friends("invite",code,room);
    public Task OpenInvite(string code,long expires)=>Friends("open",code,null,expires);
    public Task DismissInvite(string code,long expires)=>Friends("dismiss",code,null,expires);
    public Task AddRecent(string reference)=>Friends("recentRequest",reference);
    public Task AcceptRecent(string reference)=>Friends("recentAccept",reference);

    public string FriendCode{get{var c=(string)friends?["code"];return c!=null&&c.Length==10?c[..5]+"-"+c[5..]:"…";}}
    public JObject[] People(string state)=>(friends?["people"] as JArray)?.OfType<JObject>().Where(p=>(string)p["state"]==state).ToArray()??new JObject[0];
    public JObject[] Invites=>(friends?["people"] as JArray)?.OfType<JObject>().Where(p=>p["invite"] is JObject).ToArray()??new JObject[0];
    public JObject[] Recent=>(friends?["recent"] as JArray)?.OfType<JObject>().ToArray()??new JObject[0];
    public int Waiting=>People("incoming").Length+Invites.Length; // the web's count on the Requests tab

    // A player's card in this room: their friend state and, for an account, their saved stats. Its own lane,
    // so opening a card never waits on the friends sheet, and one answer per player.
    public readonly ConcurrentDictionary<string,(string state,JObject profile,string error)> seats=new();
    public Task Seat(string room,string pid,string tok,string target,string op="trainStatus")=>Task.Run(async()=>{
        if(session==null){seats[target]=(null,null,"Sign in before joining to add friends");return;}
        seats[target]=(seats.TryGetValue(target,out var old)?old.state:null,old.profile,"…");
        try{
            var j=await FriendCall(new JObject{["op"]=op,["game"]=FriendGame,["room"]=room,["pid"]=pid,["tok"]=tok,["target"]=target});
            seats[target]=((string)j["state"],j["profile"] as JObject??old.profile,null);
        }catch(Exception e){seats[target]=(old.state,old.profile,e is InvalidOperationException?e.Message:"Try again");}
    });

    // The web pings every 40 seconds while signed in, with the room seat when in one, so friends see you online,
    // and at once when the room changes: another seat, lobby or match, or a player more or fewer (platform.js:73-81).
    DateTime lastPresence;
    public void Presence(string room,string pid,string tok,bool now=false){
        if(session==null||(!now&&(DateTime.UtcNow-lastPresence).TotalSeconds<40))return;
        lastPresence=DateTime.UtcNow;
        var body=new JObject{["op"]="presence"};
        if(room!=null&&pid!=null&&tok!=null){body["room"]=room;body["pid"]=pid;body["tok"]=tok;body["game"]=FriendGame;}
        _=Task.Run(async()=>{try{await FriendCall(body);}catch{}});
    }

    // The web's checkFriends (platform.js:668-684): every 30 s while signed in, outside a match, the number of
    // requests and invites waiting. When it rises past what was shown, friendNews asks the HUD for the web's note
    // "New friend request or room invite · Open Friends". A new account starts from 0 and checks at once.
    public volatile int friendCount;
    public volatile bool friendNews;
    DateTime lastCount=DateTime.MinValue;volatile bool counting;string countOwner;
    public void CountFriends(int pending=0){
        string owner=(string)account?["id"];
        if(session==null||owner==null||counting)return;
        if(owner!=countOwner){countOwner=owner;friendCount=0;friendNews=false;lastCount=DateTime.MinValue;}
        if((DateTime.UtcNow-lastCount).TotalSeconds<30)return;
        lastCount=DateTime.UtcNow;counting=true;
        _=Task.Run(async()=>{
            try{
                var j=await FriendCall(new JObject{["op"]="count"});
                if((string)account?["id"]!=owner||!(j["count"] is JValue{Type:JTokenType.Integer} c))return;
                int n=(int)c;
                if(n>friendCount+pending)friendNews=true;
                friendCount=n;
            }catch(Exception){} // opening Friends retries and shows any connection error
            finally{counting=false;}
        });
    }
    // Back in the foreground: count and ping again now, as the web does on visibilitychange.
    public void Foregrounded(){lastCount=DateTime.MinValue;lastPresence=DateTime.MinValue;}
}
