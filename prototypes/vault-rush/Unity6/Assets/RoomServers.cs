using System;
using UnityEngine;
using Newtonsoft.Json.Linq;

// Live or test servers for rooms (VaultServers.PickLive), the lobby's server badge (VaultReadiness) and joining as
// the signed-in account, as the web does.
public partial class Encounter
{
    static readonly bool liveServers = VaultServers.PickLive(Environment.GetCommandLineArgs());
    static VaultReadiness readiness; // kept across the scene reload a map switch does

    // The room link for this launch. Pilots never carry an account.
    VaultLink NewLink() => VaultServers.Link(liveServers, automation == "" ? Account : null);

    VaultReadiness Readiness()
    {
        string site = link?.Site ?? (liveServers ? VaultServers.Live : VaultLink.Loopback);
        if (readiness != null && readiness.Site == site) return readiness;
        readiness?.Dispose();
        return readiness = site == VaultServers.Live ? VaultReadiness.For(true) : new VaultReadiness(new Uri(site));
    }

    static string ServerLabel => VaultServers.Label(liveServers);

    // Whether rooms join as the signed-in account: only on the account's own site.
    bool AccountRooms => automation == "" && (link != null ? VaultServers.Carries(link, Account)
        : VaultServers.SameSite(new Uri(liveServers ? VaultServers.Live : VaultLink.Loopback), Account.site));

    // A guest seat in this lobby that the signed-in account can take over, as the web's Use account does.
    bool CanLinkSeat => link != null && !link.failed && Account.SignedIn && AccountRooms &&
        lobby != null && (string)lobby["phase"] == "lobby" && Yes(lobby, "guestSeat");
    void LinkSeat() => Order(new JObject { ["action"] = "linkAccount" });
}
