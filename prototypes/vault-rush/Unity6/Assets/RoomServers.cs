using System;
using UnityEngine;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

// Live or test servers for rooms (VaultServers.PickLive), the lobby's server badge (VaultReadiness) and joining as
// the signed-in account, as the web does.
public partial class Encounter
{
    static readonly string[] launchArgs = Environment.GetCommandLineArgs();
    static bool liveServers => VaultServers.PickLive(launchArgs); // not cached: Phone.cs sets a test build's server at start
    static VaultReadiness readiness; // kept across the scene reload a map switch does

    // The room link for this launch. Pilots never carry an account.
    VaultLink NewLink() => VaultServers.Link(liveServers, automation == "" ? Account : null);

    VaultReadiness Readiness()
    {
        string site = link?.Site ?? (liveServers ? VaultServers.Live : VaultServers.Test);
        if (readiness != null && readiness.Site == site) return readiness;
        readiness?.Dispose();
        return readiness = site == VaultServers.Live ? VaultReadiness.For(true) : new VaultReadiness(new Uri(site));
    }

    static string ServerLabel => VaultServers.Label(liveServers);

    // Whether rooms join as the signed-in account: only on the account's own site.
    bool AccountRooms => automation == "" && (link != null ? VaultServers.Carries(link, Account)
        : VaultServers.SameSite(new Uri(liveServers ? VaultServers.Live : VaultServers.Test), Account.site));

    // A guest seat in this lobby that the signed-in account can take over, as the web's Use account does.
    bool CanLinkSeat => link != null && !link.failed && Account.SignedIn && AccountRooms &&
        lobby != null && (string)lobby["phase"] == "lobby" && Yes(lobby, "guestSeat");
    void LinkSeat() => Order(new JObject { ["action"] = "linkAccount" });

    // ---- The seat across app restarts, as the web's localStorage vr-seat (play.js:72-78, 985-986) ----
    // Saved as the web saves it, {"code","pid","tok"}, whenever the link holds a seat, so a guest whose app the phone
    // closed can take their place in a running match again. The site goes beside it, since PlayerPrefs, unlike
    // localStorage, is shared by the live and test servers. Forgotten on Leave and when the room answers that the
    // seat or room is gone, as the web's stop() does. Pilots never save one.
    const string SeatKey = "vr-seat", SeatSiteKey = "vr-seat-site";
    string keptSeat;          // what was saved last, so PlayerPrefs is written only when the seat changes
    VaultLink resumedLink;    // the link that picked a saved seat up at launch

    // Every frame in Vault Rush (from FriendFrame).
    void SeatFrame()
    {
        if (automation != "" || link == null) return;
        if (link.failed)
        {
            if (link.seatLost && link.Seat != null && PlayerPrefs.GetString(SeatKey, "") == link.Seat) ForgetSeat();
            // A saved seat whose room has gone: back to the entry card, as the web's stop() does, not an error sheet.
            if (link == resumedLink && lobby == null && link.seatLost) { resumedLink = null; joinCode = ""; if (codeBox) codeBox.text = ""; ExitRoom(); }
            return;
        }
        string seat = link.Seat;
        if (seat == null || seat == keptSeat) return;
        keptSeat = seat;
        PlayerPrefs.SetString(SeatKey, seat); PlayerPrefs.SetString(SeatSiteKey, link.Site);
        PlayerPrefs.SetString("arcade-last-game", "vault"); PlayerPrefs.Save();
    }
    void ForgetSeat()
    {
        keptSeat = null;
        PlayerPrefs.DeleteKey(SeatKey); PlayerPrefs.DeleteKey(SeatSiteKey); PlayerPrefs.Save();
    }
    // At launch (InitializeRoom): ask the room for a saved seat again. True when a link is on its way.
    bool ResumeSeat()
    {
        string saved = PlayerPrefs.GetString(SeatKey, ""), site = PlayerPrefs.GetString(SeatSiteKey, "");
        if (saved == "" || automation != "") return false;
        JObject seat = null;
        try { seat = JObject.Parse(saved); } catch (JsonException) { }
        string Field(string k) => seat?[k]?.Type == JTokenType.String ? (string)seat[k] : null;
        string code = Field("code"), pid = Field("pid"), tok = Field("tok");
        if (code == null || pid == null || tok == null) { ForgetSeat(); return false; }
        // An invite to another room drops the old seat, as the web's ?room= does.
        string join = (joinCode != "" ? joinCode : Flag("-join")).Trim().ToUpperInvariant();
        if (join != "" && join != code) { ForgetSeat(); return false; }
        var next = NewLink();
        if (next.Site != site) { next.Dispose(); return false; } // kept for a launch on the servers it was made on
        next.Keep(code, pid, tok);
        joinCode = code; keptSeat = saved;
        ConnectRoom(next);
        if (link != next) { next.Dispose(); return false; }
        resumedLink = next;
        return true;
    }

    // ---- Back in the foreground or back online: the server badge looks again (readiness.js:96-107) ----
    // From OnApplicationFocus(true) in RoomHUD.cs.
    void Foreground()
    {
        readiness?.Resume();
        account?.Foregrounded();
    }
    NetworkReachability? reachable;
    // Every frame in Vault Rush (from FriendFrame): the web's online and connection change events.
    void NetworkFrame()
    {
        var now = Application.internetReachability;
        if (reachable == null || now == reachable) { reachable = now; return; }
        bool back = reachable == NetworkReachability.NotReachable;
        reachable = now;
        if (now == NetworkReachability.NotReachable) return;
        // play.js recover(): a new network retimes the routes in the lobby; coming back online rechecks.
        if (lobby != null && (string)lobby["phase"] == "lobby") readiness?.NetworkChanged();
        if (back) Foreground();
    }
}
