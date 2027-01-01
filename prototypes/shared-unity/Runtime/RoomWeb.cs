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
    // The room service address comes from the launcher or a saved preference.
    // Nothing is contacted unless one is set.
    internal static RoomLink Current {get;private set;}
    internal static string Game {get;private set;}
    public static string Address(){
        string url=Environment.GetEnvironmentVariable("PARTY_ROOMS_URL");
        if(string.IsNullOrEmpty(url))url=PlayerPrefs.GetString("party.rooms.url","");
        return Uri.TryCreate(url,UriKind.Absolute,out var u)&&(u.Scheme=="https"||u.IsLoopback&&u.Scheme=="http")?url:null;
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
            if(url==null)return null;
            var link=new RoomLink(url,game,new RoomWeb(),()=>(long)(Time.realtimeSinceStartupAsDouble*1000));
            if(!temporary){
                link.remember=seat=>Save(game,seat);
                link.Resume(Load(game));
            }
            Current=link; Game=game;
            return link;
        };
    }
    public static RoomLink.Seat Load(string game){
        string raw=PlayerPrefs.GetString("party.rooms.seat."+game,"");
        var parts=raw.Split('\n');
        return parts.Length==3?new RoomLink.Seat{code=parts[0],pid=parts[1],tok=parts[2]}:null;
    }
    public static void Save(string game,RoomLink.Seat seat){
        string key="party.rooms.seat."+game;
        if(seat==null)PlayerPrefs.DeleteKey(key);
        else PlayerPrefs.SetString(key,seat.code+"\n"+seat.pid+"\n"+seat.tok);
        PlayerPrefs.Save();
    }
}
#endif
