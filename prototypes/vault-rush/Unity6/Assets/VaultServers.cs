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
    // The test server: this computer, or for a phone test build the Mac's own address on the same Wi-Fi. The address
    // is baked in by VaultBuild (VAULT_TEST_HOST) and must be a private IPv4 address, so it can never be a public server.
    public static string TestHost { get; private set; } = "127.0.0.1";
    public static string Test => "http://" + TestHost + ":3193";
    public static bool UseTestHost(string host)
    {
        host = host?.Trim();
        if (!PrivateHost(host)) return false;
        TestHost = host; return true;
    }
    public static bool PrivateHost(string host)
    {
        var parts = (host ?? "").Split('.');
        if (parts.Length != 4) return false;
        var n = new int[4];
        for (int i = 0; i < 4; i++) if (!int.TryParse(parts[i], out n[i]) || n[i] < 0 || n[i] > 255 || n[i].ToString() != parts[i]) return false;
        return n[0] == 10 || n[0] == 192 && n[1] == 168 || n[0] == 172 && n[1] >= 16 && n[1] <= 31;
    }
    public static bool TestSocket(Uri u) => u != null && u.AbsoluteUri == "ws://" + TestHost + ":3194/play";

    // -pilot runs and -local always use the loopback test server, and so does a bare -room, the Mac's manual test
    // launch, so every existing Mac command stays on this computer. -live picks the live servers for a -room
    // launch. Anything else plays live, except a phone test build, which only knows its test server.
    public static bool PickLive(string[] args)
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        return false; // Browser comparison builds never contact live services.
#else
        bool Has(string flag) => Array.IndexOf(args, flag) >= 0;
        if (Has("-pilot") || Has("-local")) return false;
        if (Has("-live")) return true;
        return TestHost == "127.0.0.1" && !Has("-room");
#endif
    }

    // Small text for the entry card.
    public static string Label(bool live) => live ? "Live servers · krankspwns.vercel.app" : TestHost == "127.0.0.1" ? "Test server · this computer (127.0.0.1)" : "Test server · " + TestHost;

    // A room link. On the account's own site it joins as that account, as the web's same-site requests do.
    public static VaultLink Link(bool live, VaultAccount account)
    {
        var site = new Uri(live ? Live : Test);
        bool mine = account != null && SameSite(site, account.site);
                HttpMessageHandler session = mine ? account.RoomSession() : new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false };
        return new VaultLink(site, session, live ? (Func<Uri, bool>)(u => LiveSocket(u)) : TestSocket);
    }
    public static bool SameSite(Uri a, Uri b) =>
        Uri.Compare(a, b, UriComponents.SchemeAndServer, UriFormat.Unescaped, StringComparison.OrdinalIgnoreCase) == 0;
    // Whether this room link carries the account's session.
    public static bool Carries(VaultLink link, VaultAccount account) =>
        link != null && account != null && SameSite(new Uri(link.Site), account.site);
}
