#if UNITY_WEBGL && !UNITY_EDITOR
using System;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using System.Runtime.InteropServices;
using UnityEngine.Networking;

// WebAssembly has no managed thread pool or native sockets. Keep continuations
// on the Unity player loop, including reconnection and input sampling.
internal static class VaultBrowser {
    internal static readonly System.Collections.Generic.Dictionary<string,byte[]> Files=new();
    static readonly System.Collections.Generic.HashSet<string> roster=new(
        UnityEngine.Resources.Load<UnityEngine.TextAsset>("WebRoster").text.Split(new[]{'\r','\n'},StringSplitOptions.RemoveEmptyEntries));
    static readonly System.Collections.Generic.HashSet<string> loading=new();
    internal static bool Ready(Newtonsoft.Json.Linq.JObject room){
        if(!(room?["players"] is Newtonsoft.Json.Linq.JArray players))return true;
        bool ready=true;
        foreach(var p in players){
            string id=(string)p["av"];
            if(!roster.Contains(id)||Files.ContainsKey("Roster/"+id))continue;
            ready=false;
            if(loading.Add(id))_ = Fetch(id);
        }
        return ready;
    }
    static async Task Fetch(string id){
        try{
            using var req=UnityWebRequest.Get(UnityEngine.Application.streamingAssetsPath+"/"+id+".bytes");
            req.timeout=15;
            var op=req.SendWebRequest();
            while(!op.isDone)await Task.Yield();
            if(req.result==UnityWebRequest.Result.Success)Files["Roster/"+id]=req.downloadHandler.data;
            else await Delay(2000,CancellationToken.None);
        }finally{loading.Remove(id);}
    }
    internal static Task Run(Func<Task> work)=>work();
    internal static Task<T> Run<T>(Func<Task<T>> work)=>work();
    internal static async Task Delay(int ms,CancellationToken stop){
        double until=UnityEngine.Time.realtimeSinceStartupAsDouble+ms*.001;
        do {stop.ThrowIfCancellationRequested();await Task.Yield();}
        while(UnityEngine.Time.realtimeSinceStartupAsDouble<until);
    }
    static bool Tailnet(Uri host)=>host.Scheme=="https"&&host.Port==9443&&host.UserInfo.Length==0&&
        host.Host.EndsWith(".ts.net",StringComparison.OrdinalIgnoreCase);
    internal static async Task<HttpResponseMessage> Request(Uri endpoint,string json,CancellationToken token){
        var host=new Uri(UnityEngine.Application.absoluteURL);
        bool lab=host.Port==3193&&VaultServers.PrivateHost(host.Host)&&host.Host==VaultServers.TestHost;
        if((!host.IsLoopback&&!lab&&!Tailnet(host))||endpoint.Host!=VaultServers.TestHost||endpoint.AbsolutePath!="/api/vault")
            throw new HttpRequestException("Web comparison requires the local Vault API.");
        var sameOrigin=new Uri(host,endpoint.PathAndQuery);
        using var req=UnityWebRequest.Get(sameOrigin);
        if(json!=null){
            req.method="POST";
            req.uploadHandler=new UploadHandlerRaw(System.Text.Encoding.UTF8.GetBytes(json));
            req.SetRequestHeader("Content-Type","application/json");
        }
        req.timeout=8;
        req.redirectLimit=0;
        var op=req.SendWebRequest();
        while(!op.isDone){
            if(token.IsCancellationRequested){req.Abort();token.ThrowIfCancellationRequested();}
            await Task.Yield();
        }
        if(req.responseCode==0)throw new HttpRequestException(req.error);
        return new HttpResponseMessage((HttpStatusCode)req.responseCode){
            Content=new ByteArrayContent(req.downloadHandler.data??Array.Empty<byte>())
        };
    }
    internal sealed class Socket : IDisposable {
        [DllImport("__Internal")] static extern int VaultOpen(string url);
        [DllImport("__Internal")] static extern int VaultState(int id);
        [DllImport("__Internal")] static extern string VaultRead(int id);
        [DllImport("__Internal")] static extern int VaultWrite(int id,string text);
        [DllImport("__Internal")] static extern void VaultClose(int id);
        readonly int id;
        public Socket(Uri uri){
            var page=new Uri(UnityEngine.Application.absoluteURL);
            if(!VaultServers.TestSocket(uri))throw new IOException("Local play socket required");
            // The isolated gateway grants its loopback socket. On Tailscale the
            // browser connects only to /play on the same secure origin.
            if(Tailnet(page)&&uri.IsLoopback)
                uri=new UriBuilder("wss",page.Host,page.Port,"/play").Uri;
            else if(uri.Host!=page.Host)throw new IOException("Unexpected play host");
            id=VaultOpen(uri.AbsoluteUri);
        }
        public async Task Connect(CancellationToken token){
            var end=UnityEngine.Time.realtimeSinceStartupAsDouble+4;
            while(VaultState(id)==0){
                token.ThrowIfCancellationRequested();
                if(UnityEngine.Time.realtimeSinceStartupAsDouble>end)throw new IOException();
                await Task.Yield();
            }
            if(VaultState(id)!=1)throw new IOException();
        }
        public Task Send(string data){
            if(VaultWrite(id,data)==0)throw new IOException();
            return Task.CompletedTask;
        }
        public async Task<Newtonsoft.Json.Linq.JObject> Read(CancellationToken token){
            var end=UnityEngine.Time.realtimeSinceStartupAsDouble+4;
            while(true){
                token.ThrowIfCancellationRequested();
                string next=VaultRead(id);
                if(!string.IsNullOrEmpty(next))return Newtonsoft.Json.Linq.JObject.Parse(next);
                if(VaultState(id)!=1||UnityEngine.Time.realtimeSinceStartupAsDouble>end)throw new IOException();
                await Task.Yield();
            }
        }
        public void Dispose()=>VaultClose(id);
    }
}
#endif
