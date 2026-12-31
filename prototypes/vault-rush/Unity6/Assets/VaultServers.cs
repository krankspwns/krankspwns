using System;
using System.Net.Http;

// Which servers a room uses, as the web has them. The web game always plays on the live site, so players do too.
// The Mac's test commands keep the loopback server. No Unity objects here, so Tools/net/check can test it.
public static class VaultServers
{
    public const string Live = VaultAccount.Live;
    // The vault game servers in the web's Content-Security-Policy connect-src (vercel.json): the Mac named in
    // lib/vault-primary.json and the Render backup lib/vault-live.js allows. The gateway grants /play on them and
    // its health check names /latency on them. Voice and chat hosts in that list never carry a match.
    static readonly string[] Sockets = { "vault.krankspwns.cc.cd", "krankspwns-vault-rush.onrender.com" };
    // What the web's readiness check wakes when Render may be asleep (public/vault/readiness.js).
    public static readonly Uri Wake = new Uri("https://krankspwns-vault-rush.onrender.com/health");

    public static bool LiveSocket(Uri u, string path = "/play") =>
        u != null && u.IsAbsoluteUri && u.Scheme == "wss" && u.Port == 443 && u.UserInfo == "" && u.Query == "" && u.Fragment == "" &&
        Array.IndexOf(Sockets, u.Host) >= 0 && u.AbsolutePath == path;
    public static bool TestSocket(Uri u) => u != null && u.AbsoluteUri == "ws://127.0.0.1:3194/play";

    // -pilot runs and -local always use the loopback test server, and so does a bare -room, the Mac's manual test
    // launch, so every existing Mac command stays on this computer. -live picks the live servers for a -room
    // launch. Anything else, such as a phone, plays live.
    public static bool PickLive(string[] args)
    {
        bool Has(string flag) => Array.IndexOf(args, flag) >= 0;
        if (Has("-pilot") || Has("-local")) return false;
        if (Has("-live")) return true;
        return !Has("-room");
    }

    // Small text for the entry card.
    public static string Label(bool live) => live ? "Live servers · krankspwns.vercel.app" : "Test server · this computer (127.0.0.1)";

    // A room link. On the account's own site it joins as that account, as the web's same-site requests do.
    public static VaultLink Link(bool live, VaultAccount account)
    {
        var site = new Uri(live ? Live : VaultLink.Loopback);
        bool mine = account != null && SameSite(site, account.site);
        if (!live && !mine) return new VaultLink();
        HttpMessageHandler session = mine ? account.RoomSession() : new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false };
        return new VaultLink(site, session, live ? (Func<Uri, bool>)(u => LiveSocket(u)) : TestSocket);
    }
    public static bool SameSite(Uri a, Uri b) =>
        Uri.Compare(a, b, UriComponents.SchemeAndServer, UriFormat.Unescaped, StringComparison.OrdinalIgnoreCase) == 0;
    // Whether this room link carries the account's session.
    public static bool Carries(VaultLink link, VaultAccount account) =>
        link != null && account != null && SameSite(new Uri(link.Site), account.site);
}
