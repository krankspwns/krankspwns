using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Text;
using System.Threading;

// Starts web-rooms.cjs on loopback for headless C# room checks and supplies an
// HttpClient transport with optional reply loss. No Unity APIs are involved.
public sealed class RoomHost : IDisposable {
    readonly Process process;
    public readonly string url;
    public RoomHost(string root,bool testClock=false){
        var info=new ProcessStartInfo(Environment.GetEnvironmentVariable("NODE")??"node",
            Path.Combine(root,"prototypes/shared-unity/web-rooms.cjs")+" --owner-fixture"+(testClock?" --test-clock":"")){
            RedirectStandardOutput=true,UseShellExecute=false};
        // Keep the room service isolated from any storage or account settings.
        info.Environment.Clear();
        info.Environment["PATH"]=Environment.GetEnvironmentVariable("PATH")??"";
        info.Environment["BOT_FAST"]="1";
        // Node cannot start on Windows without this one.
        var system=Environment.GetEnvironmentVariable("SystemRoot");
        if(system!=null)info.Environment["SystemRoot"]=system;
        process=Process.Start(info);
        string line=process.StandardOutput.ReadLine()??"";
        if(!line.StartsWith("WEB_ROOMS "))throw new Exception("Room host failed: "+line);
        url=line.Split(' ')[1];
    }
    static readonly System.Net.Http.HttpClient clock=new();
    // Move the host's clock forward, with --test-clock only.
    public void Advance(int ms)=>clock.PostAsync(url+"/__clock?advance="+ms,null).Result.Dispose();
    public void Dispose(){try{process.Kill();}catch(InvalidOperationException){}process.Dispose();}
    public static string Root(){
        var dir=AppContext.BaseDirectory;
        while(dir!=null&&!File.Exists(Path.Combine(dir,"test_rules.js")))dir=Path.GetDirectoryName(dir);
        return dir??throw new Exception("Repository root not found");
    }
}

public sealed class HttpRooms : IRoomTransport {
    static readonly HttpClient client=new(){Timeout=TimeSpan.FromMilliseconds(RoomLink.Timeout)};
    // Drop the reply for the next N matching posts after the server handles them.
    public string dropAction;
    public int dropCount;
    public int sent,dropped;
    public void Send(string method,string url,string body,string token,Action<int,string> done){
        Interlocked.Increment(ref sent);
        var request=new HttpRequestMessage(method=="GET"?HttpMethod.Get:HttpMethod.Post,url);
        if(body!=null)request.Content=new StringContent(body,Encoding.UTF8,"application/json");
        if(token!=null)request.Headers.Add("x-tok",token);
        bool drop=false;
        if(method=="POST"&&dropCount>0&&dropAction!=null&&body.Contains("\"action\":\""+dropAction+"\"")){dropCount--;drop=true;}
        client.SendAsync(request).ContinueWith(task=>{
            if(task.IsFaulted||task.IsCanceled){done(0,"");return;}
            var response=task.Result;
            string text=response.Content.ReadAsStringAsync().Result;
            if(drop){Interlocked.Increment(ref dropped);done(0,"");return;}
            done((int)response.StatusCode,text);
        });
    }
}

public static class RoomWait {
    // Step the view until a condition holds, applying replies between steps.
    public static T Until<T>(Func<T> step,Func<T,bool> ok,string what,int ms=15000){
        var watch=Stopwatch.StartNew();
        while(true){
            var v=step();
            if(ok(v))return v;
            if(watch.ElapsedMilliseconds>ms)throw new Exception("Timed out waiting for "+what);
            Thread.Sleep(15);
        }
    }
}
