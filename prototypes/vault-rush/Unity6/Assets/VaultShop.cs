using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;

// The web's shop for a signed-in account, against the same endpoint and with the same request bodies the web's
// platform.js sends: every POST carries a fresh requestId, so the site applies a buy or an equip once.
// Crowns buy items. Royals already in the account unlock premium items (gemBuy), after a confirm step as on the web.
// Royals are only ever bought with money in the player's own browser, on the site: this class never sends gemCheckout.
public sealed partial class VaultAccount
{
    public JObject catalog;          // Crowns prices per kind, gift uses and the free avatars, as GET returns it
    public JObject gems;             // the Royals catalogue: tiers, prices, packs, and whether checkout is on

    // A requestId the way the web makes one: a UUID without dashes, 32 letters and digits.
    public static string RequestId()=>Guid.NewGuid().ToString("N");

    // The page where the player tops up Royals themselves, in their browser.
    public string RoyalsPage=>new Uri(site,"?games=1").AbsoluteUri;
    public string PaymentTerms=>new Uri(site,"privacy.html#gems").AbsoluteUri;

    public Task LoadShop()=>Run(async()=>{
        var j=await Send(Make(HttpMethod.Get));
        if(j["catalog"] is JObject c)catalog=c;
        if(j["gems"] is JObject g)gems=g;
        if(j["account"] is JObject a)account=a;else if(session!=null){account=null;session=null;throw new InvalidOperationException("You were signed out. Sign in again.");}
    });
    Task Act(JObject body)=>Run(async()=>{
        if(session==null)throw new InvalidOperationException("Please sign in.");
        var j=await Send(Make(HttpMethod.Post,body));
        if(j["account"] is JObject a)account=a;
    });
    // { requestId, action, kind, key }, as the web's api() spreads its body after the requestId.
    static JObject Body(string action,string kind,string key,string requestId)=>
        new JObject{["requestId"]=requestId??RequestId(),["action"]=action,["kind"]=kind,["key"]=key??""};
    public Task Buy(string kind,string key,string requestId=null)=>Act(Body("buy",kind,key,requestId));
    // An empty key takes off a border or an accessory.
    public Task Equip(string kind,string key,string requestId=null)=>Act(Body("equip",kind,key,requestId));
    public Task RoyalBuy(string kind,string key,string requestId=null)=>Act(Body("gemBuy",kind,key,requestId));

    // ---- Reading the account and the catalogue ----
    public int Crowns=>(int?)account?["pts"]??0;
    public int Royals=>(int?)account?["gems"]??0;
    public bool Owns(string kind,string key)=>account?["owned"]?[kind] is JArray o&&o.Any(t=>(string)t==key);
    public string Wearing(string kind)=>(string)account?["eq"]?[kind]??"";
    public int GiftsLeft(string key)=>(int?)account?["gifts"]?[key]??0;
    public int GiftUses=>(int?)catalog?["uses"]??3;
    // Crowns price of an item. Null: shown, but only for Royals.
    public IEnumerable<(string key,int? price)> Prices(string kind)=>
        catalog?[kind] is JObject o?o.Properties().Select(p=>(p.Name,p.Value.Type==JTokenType.Null?(int?)null:(int)p.Value)):Enumerable.Empty<(string,int?)>();
    public IEnumerable<string> FreeAvatars=>catalog?["avatars"] is JArray a?a.Select(t=>(string)t):Enumerable.Empty<string>();
    public string RoyalTier(string kind,string key)=>
        gems?["tiers"] is JObject t?t.Properties().FirstOrDefault(p=>p.Value[kind] is JArray l&&l.Any(k=>(string)k==key))?.Name:null;
    public int RoyalPrice(string tier,string kind)=>(int?)gems?["royalPrices"]?[tier]?[kind]??0;
    public IEnumerable<string> RoyalKinds(string tier)=>gems?["tiers"]?[tier] is JObject o?o.Properties().Select(p=>p.Name):Enumerable.Empty<string>();
    public IEnumerable<string> RoyalItems(string tier,string kind)=>gems?["tiers"]?[tier]?[kind] is JArray l?l.Select(t=>(string)t):Enumerable.Empty<string>();
    public IEnumerable<int> Packs=>gems?["packs"] is JArray p?p.Select(t=>(int)t):Enumerable.Empty<int>();
    public bool RoyalsOn=>(bool?)gems?["enabled"]==true;
    public bool RoyalsTest=>(bool?)gems?["test"]==true;
}
