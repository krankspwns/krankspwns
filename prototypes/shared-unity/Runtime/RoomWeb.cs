#if UNITY_5_3_OR_NEWER
using System;
using UnityEngine;
using UnityEngine.Networking;

// UnityWebRequest transport for RoomLink. Works on desktop and mobile players
// without the local Node helper. Completion callbacks run on the main thread.
public sealed class RoomWeb : IRoomTransport {
    public void Send(string method,string url,string body,string token,Action<int,string> done){
        var request=method=="GET"?UnityWebRequest.Get(url):new UnityWebRequest(url,"POST"){
            uploadHandler=new UploadHandlerRaw(System.Text.Encoding.UTF8.GetBytes(body??"{}")),
            downloadHandler=new DownloadHandlerBuffer()};
        // Never forward the room token through a redirect.
        request.redirectLimit=0;
        request.timeout=RoomLink.Timeout/1000;
        if(method!="GET")request.SetRequestHeader("Content-Type","application/json");
        if(token!=null)request.SetRequestHeader("x-tok",token);
        request.SendWebRequest().completed+=_=>{
            int status=request.result==UnityWebRequest.Result.ConnectionError?0:(int)request.responseCode;
            string text=request.downloadHandler?.text??"";
            request.Dispose();
            done(status,text);
        };
    }
    // Mobile accepts only the address baked into the player by the build owner.
    // Nothing is contacted unless one is set.
    internal static RoomLink Current {get;private set;}
    internal static string Game {get;private set;}
    public static string Address(){
#if UNITY_WEBGL && !UNITY_EDITOR
        // Keep LAN play on this page's own private test origin.
        if(Uri.TryCreate(Application.absoluteURL,UriKind.Absolute,out var page)){
            if(page.Scheme=="https"&&page.Port==9443&&page.UserInfo.Length==0&&
               page.Host.EndsWith(".ts.net",StringComparison.OrdinalIgnoreCase))
                return page.GetLeftPart(UriPartial.Authority);
            if(page.IsLoopback)return RoomService.Origin(page.GetLeftPart(UriPartial.Authority),true);
            if(page.Scheme=="http"&&page.Port==3193&&page.UserInfo.Length==0&&
               System.Net.IPAddress.TryParse(page.Host,out var ip)){
                byte[] b=ip.GetAddressBytes();
                if(b.Length==4&&(b[0]==10||b[0]==192&&b[1]==168||b[0]==172&&b[1]>=16&&b[1]<=31))
                    return page.GetLeftPart(UriPartial.Authority);
            }
        }
#endif
        if(!Application.isMobilePlatform){
            string url=Environment.GetEnvironmentVariable("PARTY_ROOMS_URL");
            if(string.IsNullOrEmpty(url))url=PlayerPrefs.GetString("party.rooms.url","");
            if(url.Length>0)return RoomService.Origin(url,true);
        }
        return RoomService.Origin(Resources.Load<TextAsset>("PartyRooms")?.text);
    }
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void Bind(){
        // Local multi-window games must never share a stored seat or save a
        // temporary room token over a player's normal rejoin credentials.
        bool temporary=Array.IndexOf(Environment.GetCommandLineArgs(),"-partyMultiSeat")>=0;
        if(!temporary){
            RoomLink.SavedName=()=>PlayerPrefs.GetString("party.rooms.name","Player");
            RoomLink.SaveName=name=>{PlayerPrefs.SetString("party.rooms.name",name);PlayerPrefs.Save();};
        }
        RoomLink.Open=game=>{
            string url=Address();
            Current=null; Game=null;
            if(url==null)return null;
            var link=new RoomLink(url,game,new RoomWeb(),()=>(long)(Time.realtimeSinceStartupAsDouble*1000));
            if(!temporary){
                string key=RoomService.SeatKey(url,game);
                link.remember=seat=>Save(key,seat);
                link.Resume(Load(key));
            }
            if(handedGame==game&&handed!=null){link.Resume(handed);link.remember?.Invoke(handed);}
            handed=null;handedGame=null;
            Current=link; Game=game;
            return link;
        };
    }
    // A seat that moved here with its room. The next table opened for this game takes it.
    static RoomLink.Seat handed;
    static string handedGame;
    internal static void Hand(string game,RoomLink.Seat seat){handedGame=game;handed=seat;}
    static RoomLink.Seat Load(string key){
        string raw=PlayerPrefs.GetString(key,"");
        var parts=raw.Split('\n');
        return parts.Length==3&&Array.TrueForAll(parts,x=>!string.IsNullOrWhiteSpace(x))?new RoomLink.Seat{code=parts[0],pid=parts[1],tok=parts[2]}:null;
    }
    static void Save(string key,RoomLink.Seat seat){
        if(seat==null)PlayerPrefs.DeleteKey(key);
        else PlayerPrefs.SetString(key,seat.code+"\n"+seat.pid+"\n"+seat.tok);
        PlayerPrefs.Save();
    }
}
#endif
