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
    internal static Task Run(Func<Task> work)=>work();
    internal static Task<T> Run<T>(Func<Task<T>> work)=>work();
    internal static async Task Delay(int ms,CancellationToken stop){
        double until=UnityEngine.Time.realtimeSinceStartupAsDouble+ms*.001;
        do {stop.ThrowIfCancellationRequested();await Task.Yield();}
        while(UnityEngine.Time.realtimeSinceStartupAsDouble<until);
    }
    internal static async Task<HttpResponseMessage> Request(Uri endpoint,string json,CancellationToken token){
        var host=new Uri(UnityEngine.Application.absoluteURL);
        if(!host.IsLoopback||!endpoint.IsLoopback||endpoint.AbsolutePath!="/api/vault")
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
            if(!uri.IsLoopback||!VaultServers.TestSocket(uri))throw new IOException("Local play socket required");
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
