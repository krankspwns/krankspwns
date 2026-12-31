using System;
using System.Net.Http;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

// Signs in to the site's existing account service the way the web's app sign-in does: the browser shows a
// one-time code after Google or Apple sign-in, and the game trades that code for a session. The session lives
// in memory only, never in PlayerPrefs or on disk, so every launch signs in again. No Unity objects here.
public sealed partial class VaultAccount : IDisposable
{
    public const string Live = "https://krankspwns.vercel.app";
    public readonly Uri site;
    readonly HttpClient http;
    readonly Uri api;
    volatile string session, cookieName;
    public JObject account;          // the site's public account: nick, eq (look), profile (stats)
    public volatile string error;
    public volatile bool busy;
    public bool SignedIn=>session!=null&&account!=null;

    // Only the live site over https, or a loopback test server.
    public VaultAccount(string at=Live){
        var u=new Uri(at.TrimEnd('/')+"/");
        if(u.Scheme!="https"&&!(u.Scheme=="http"&&u.IsLoopback))throw new ArgumentException("Account site must be https");
        site=u;api=new Uri(u,"api/platform");
        http=new HttpClient(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false}){Timeout=TimeSpan.FromSeconds(12)};
    }
    public void Dispose()=>http.Dispose();

    // For room requests, as the web's same-site requests carry the session: the handler adds the cookie at send
    // time, only to POSTs for this site's /api/vault, so a sign-in or sign-out in the lobby counts at once. It keeps
    // no copy, and the health check goes without it, as the web's does.
    public HttpMessageHandler RoomSession()=>new Session(this);
    sealed class Session:DelegatingHandler{
        readonly VaultAccount owner;
        public Session(VaultAccount a):base(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false}){owner=a;}
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage m,CancellationToken ct){
            m.Headers.Remove("Cookie");
            string name=owner.cookieName,value=owner.session;
            if(value!=null&&name!=null&&m.Method==HttpMethod.Post&&m.RequestUri.AbsolutePath=="/api/vault"&&VaultServers.SameSite(m.RequestUri,owner.site))
                m.Headers.Add("Cookie",name+"="+value);
            return base.SendAsync(m,ct);
        }
    }

    // The page where the player signs in and gets the code.
    public string SignInPage=>new Uri(site,"?games=1&appLogin=1").AbsoluteUri;

    HttpRequestMessage Make(HttpMethod method,JObject body=null){
        var m=new HttpRequestMessage(method,api);
        m.Headers.Add("x-kp","1"); // the site refuses state changes without it
        if(session!=null)m.Headers.Add("Cookie",cookieName+"="+session);
        if(body!=null)m.Content=new StringContent(body.ToString(Formatting.None),Encoding.UTF8,"application/json");
        return m;
    }
    async Task<JObject> Send(HttpRequestMessage m){
        using(m)using(var r=await http.SendAsync(m)){
            var text=await r.Content.ReadAsStringAsync();
            JObject j;try{j=JObject.Parse(text);}catch(JsonException){throw new InvalidOperationException("The account service didn't answer. Try again.");}
            if(!r.IsSuccessStatusCode)throw new InvalidOperationException((string)j["error"]??"Sign-in failed. Try again.");
            if(r.Headers.TryGetValues("Set-Cookie",out var set))foreach(var line in set){
                int eq=line.IndexOf('='),end=line.IndexOf(';');if(eq<0)continue;
                string name=line[..eq].Trim(),value=line[(eq+1)..(end<0?line.Length:end)];
                if(name is "__Host-kp_session" or "kp_session"){cookieName=name;session=value.Length>0?value:null;}
            }
            return j;
        }
    }
    Task Run(Func<Task> work)=>Task.Run(async()=>{
        if(busy)return;busy=true;error=null;
        try{await work();}catch(Exception e){error=e is InvalidOperationException?e.Message:"Couldn't reach the account service. Check your connection.";}
        finally{busy=false;}
    });

    // Trade the browser's 16-character code for a session.
    public Task Redeem(string code)=>Run(async()=>{
        code=(code??"").Trim();
        if(code.Length!=16)throw new InvalidOperationException("The code is 16 letters and numbers. Copy it again from your browser.");
        var j=await Send(Make(HttpMethod.Post,new JObject{["action"]="redeemAppCode",["code"]=code}));
        if(session==null||!(j["account"] is JObject a))throw new InvalidOperationException("Sign-in did not finish. Get a new code and try again.");
        account=a;
    });
    // Fresh account details, such as stats after a match.
    public Task Refresh()=>Run(async()=>{
        if(session==null)return;
        var j=await Send(Make(HttpMethod.Get));
        if(j["account"] is JObject a)account=a;else{account=null;session=null;throw new InvalidOperationException("You were signed out. Sign in again.");}
    });
    public Task SignOut()=>Run(async()=>{
        try{if(session!=null)await Send(Make(HttpMethod.Post,new JObject{["action"]="logout"}));}
        finally{session=null;account=null;}
    });

    public string Nick=>(string)account?["nick"]??"";
    public string Look(string k)=>(string)account?["eq"]?[k]??"";
    // Totals the way the web's player card adds them up.
    public (int played,int wins,string joined) Totals(){
        int played=0,wins=0;
        if(account?["profile"]?["stats"] is JObject stats)foreach(var g in stats.Properties()){played+=(int?)g.Value["played"]??0;wins+=(int?)g.Value["wins"]??0;}
        return (played,wins,(string)account?["profile"]?["joined"]);
    }
    public (int played,int wins) Game(string key){
        var g=account?["profile"]?["stats"]?[key];return ((int?)g?["played"]??0,(int?)g?["wins"]??0);
    }
}
