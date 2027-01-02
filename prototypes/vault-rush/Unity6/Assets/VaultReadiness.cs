#if UNITY_WEBGL && !UNITY_EDITOR
using VaultJobs=VaultBrowser;
#else
using VaultJobs=System.Threading.Tasks.Task;
#endif
using System;
using System.Diagnostics;
using System.Net.Http;
using System.Net.WebSockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;

// The web's lobby server badge (public/vault/readiness.js) and its route check (public/vault/network.js): while the
// lobby shows, ask the gateway's signed health check every 30 s when ready and every 5 s otherwise (15 s offline),
// wake a sleeping Render server, and time both real-time routes so the host can prefer the faster backup at Start.
// Start waits for "Server ready", as on the web. A newer server map means this build is out of date: the web reloads
// the page, which a native build can't, so it says to update. No Unity objects here.
public sealed class VaultReadiness : IDisposable
{
    public const int Map = 43; // the simulation this build carries; VaultLink checks the same
    enum State { Checking, Retrying, Ready, Update, Deploy, Offline }
    readonly HttpClient http;
    readonly Uri health, wake, origin;
    readonly Func<Uri, bool> routeOk;
    readonly CancellationTokenSource stop = new();
    volatile State state = State.Checking;
    volatile bool pending, force, host;
    long checkedAt, since = Now, lastWake = -60000, seenAt = -9999;
    string[] routes;
    public volatile int serverMap; // the gateway's map when it is newer than this build's
    static long Now => DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();

    // wake is the public URL the web pokes when the server may be asleep, or null on the test server. routeOk
    // accepts a latency route the health check names, or null to time none.
    public VaultReadiness(Uri site, Uri wake = null, Func<Uri, bool> routeOk = null, HttpMessageHandler handler = null)
    {
        origin = new Uri(site.GetLeftPart(UriPartial.Authority));
        health = new Uri(origin, "/api/vault?health=1");
        this.wake = wake; this.routeOk = routeOk;
        // No cookie: the web sends this check with credentials omitted.
        http = new HttpClient(handler ?? new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false }) { Timeout = Timeout.InfiniteTimeSpan };
        _ = VaultJobs.Run(Loop);
    }
    public static VaultReadiness For(bool live) => live
        ? new VaultReadiness(new Uri(VaultServers.Live), VaultServers.Wake, u => VaultServers.LiveSocket(u, "/latency"))
        : new VaultReadiness(new Uri(VaultServers.Test));
    public string Site => origin.AbsoluteUri.TrimEnd('/');
    public void Dispose() { stop.Cancel(); }

    // Call every frame the lobby shows. Checks pause while nothing shows, as the web's do in a hidden tab.
    public void Seen(bool isHost) { Interlocked.Exchange(ref seenAt, Now); host = isHost; }
    public bool Ready => state == State.Ready && Now - Interlocked.Read(ref checkedAt) < 30000;
    public bool Busy => pending; // a check is out
    // The badge is a button while it can help: the web's Retry server.
    public bool CanRetry => !pending && (state == State.Retrying || state == State.Offline || state == State.Deploy);
    public string Label
    {
        get
        {
            long elapsed = (Now - Interlocked.Read(ref since)) / 1000;
            switch (state)
            {
                case State.Ready: return "Server ready";
                case State.Update: return "Update the game";
                case State.Deploy: return "Server updating";
                case State.Retrying: return elapsed >= 5 ? "Reconnecting · " + elapsed + "s" : "Reconnecting";
                case State.Offline: return "Retry server";
                default: return "Checking server";
            }
        }
    }
    public string Hint => state == State.Update ? "This version is older than the server's. Update the game to play."
        : state == State.Ready ? "Real-time server ready" : "Waiting for the real-time server. Your room stays open.";
    public void Recheck() { Interlocked.Exchange(ref checkedAt, 0); Interlocked.Exchange(ref since, Now); force = true; }
    // Back in the foreground or online again (readiness.js:100-111): look again unless the last answer still holds.
    // The check itself waits for the lobby to show, as the web's does for a visible badge.
    public void Resume() { if (!Ready && !pending) Recheck(); }
    // A new network (play.js recover, readiness.js networkChanged): the route timings are old, so take them again.
    public void NetworkChanged() { current = null; if (state == State.Ready) Sample(); }

    async Task Loop()
    {
        bool shown = false;
        try
        {
            while (!stop.IsCancellationRequested)
            {
                bool visible = Now - Interlocked.Read(ref seenAt) < 1000;
                // Back in view: look again unless the last answer still holds, as the web's resume does.
                if (visible && !shown && !Ready) Recheck();
                shown = visible;
                long delay = state == State.Ready ? 30000 : state == State.Offline ? 15000 : 5000;
                if (visible && (force || Now - Interlocked.Read(ref checkedAt) >= delay)) { force = false; await Probe(); }
                else await VaultJobs.Delay(100, stop.Token);
            }
        }
        catch (OperationCanceledException) { }
        finally { http.Dispose(); }
    }

    async Task Probe()
    {
        pending = true;
        if (state == State.Ready) Interlocked.Exchange(ref since, Now);
        if (state != State.Retrying) state = State.Checking;
        JObject result = null;
        using (var wait = CancellationTokenSource.CreateLinkedTokenSource(stop.Token))
        {
#if !UNITY_WEBGL || UNITY_EDITOR
            wait.CancelAfter(9000);
            // Render's sleeping proxy can hold a signed probe. Wake it alongside a slow one.
            var slow = VaultJobs.Delay(1500, wait.Token).ContinueWith(t => { if (!t.IsCanceled) Wake(); }, TaskScheduler.Default);
#endif
            try
            {
#if UNITY_WEBGL && !UNITY_EDITOR
                using var r = await VaultBrowser.Request(health,null,wait.Token);
#else
                using var r = await http.GetAsync(health, wait.Token);
#endif
                result = r.IsSuccessStatusCode ? JObject.Parse(await r.Content.ReadAsStringAsync()) : new JObject { ["status"] = "server-" + (int)r.StatusCode };
            }
            catch (Exception) when (!stop.IsCancellationRequested) { result = null; }
            wait.Cancel();
        }
        stop.Token.ThrowIfCancellationRequested();
        long now = Now; Interlocked.Exchange(ref checkedAt, now);
        bool signed = result?.Value<bool?>("authenticated") == true && result.Value<int?>("protocol") == 1;
        var map = result?["map"];
        string status = (string)result?["status"];
        if (signed && map?.Type == JTokenType.Integer && (int)map == Map)
        {
            state = State.Ready;
            routes = result["routes"] is JArray a && a.Count == 2 ? new[] { (string)a[0], (string)a[1] } : null;
            Sample();
        }
        else if (signed && map?.Type == JTokenType.Integer && (int)map > Map) { serverMap = (int)map; state = State.Update; }
        else if (status == "protocol-mismatch") state = State.Deploy;
        else
        {
            bool unavailable = status == "unconfigured" || status == "server-403";
            state = unavailable || now - Interlocked.Read(ref since) >= 90000 ? State.Offline : State.Retrying;
            if (!unavailable && (result == null || status is "timeout" or "unavailable" or "server-502" or "server-503" or "server-504")) Wake();
        }
        pending = false;
    }

    void Wake()
    {
        if (wake == null || stop.IsCancellationRequested || Now - Interlocked.Read(ref lastWake) < 60000) return;
        Interlocked.Exchange(ref lastWake, Now);
        _ = VaultJobs.Run(async () =>
        {
            try
            {
                using var w = CancellationTokenSource.CreateLinkedTokenSource(stop.Token); w.CancelAfter(55000);
                using var r = await http.GetAsync(wake, HttpCompletionOption.ResponseHeadersRead, w.Token);
            }
            catch (Exception) { }
        });
    }

    // ---- Route choice, as network.js: leave Render asleep unless the Mac is clearly slower ----
    sealed class Choice { public string key; public long at; public Task<bool> result; }
    volatile Choice current;
    public static bool PreferBackup(double mac, double render) =>
        !double.IsInfinity(render) && !double.IsNaN(render) && mac >= 85 && mac - render >= 35 && render < mac * .75;
    void Sample()
    {
        var r = routes;
        if (!host || routeOk == null) return;
        if (r == null || !Uri.TryCreate(r[0], UriKind.Absolute, out var mac) || !Uri.TryCreate(r[1], UriKind.Absolute, out var backup) || !routeOk(mac) || !routeOk(backup))
        { current = null; return; }
        string key = r[0] + "," + r[1];
        var c = current;
        if (c != null && Now - c.at < 20000 && c.key == key) return;
        var entry = new Choice { key = key, at = Now };
        current = entry;
        entry.result = VaultJobs.Run(async () =>
        {
            try
            {
                var first = Measure(mac);
                var early = await Task.WhenAny(first, VaultJobs.Delay(500, stop.Token));
                if ((early == first && first.Result < 85) || current != entry) return false;
                double other = await Measure(backup);
                return PreferBackup(await first, other);
            }
            catch (Exception) { return false; }
        });
    }
    // Whether the host's Start should ask for the backup. Uses only a finished, fresh measurement: the web waits for
    // it, but it finishes within seconds of the lobby becoming ready.
    public bool PreferRender
    {
        get
        {
            var c = current;
            return c != null && Now - c.at <= 35000 && c.result != null && c.result.IsCompleted && c.result.Result && current == c;
        }
    }
    // Median of three ping-pongs on an open socket, excluding DNS, TLS and cold start. Infinity on any failure.
    async Task<double> Measure(Uri url)
    {
        try
        {
            using var life = CancellationTokenSource.CreateLinkedTokenSource(stop.Token); life.CancelAfter(2100);
            using var ws = new ClientWebSocket();
            ws.Options.SetRequestHeader("Origin", Site);
            await ws.ConnectAsync(url, life.Token);
            var samples = new double[3];
            var buffer = new byte[16];
            var ping = new ArraySegment<byte>(Encoding.UTF8.GetBytes("ping"));
            for (int i = 0; i < 3; i++)
            {
                var clock = Stopwatch.StartNew();
                await ws.SendAsync(ping, WebSocketMessageType.Text, true, life.Token);
                var got = await ws.ReceiveAsync(new ArraySegment<byte>(buffer), life.Token);
                if (got.MessageType != WebSocketMessageType.Text || !got.EndOfMessage || Encoding.UTF8.GetString(buffer, 0, got.Count) != "pong") return double.PositiveInfinity;
                samples[i] = clock.Elapsed.TotalMilliseconds;
            }
            try { await ws.CloseOutputAsync(WebSocketCloseStatus.NormalClosure, "", CancellationToken.None); } catch (Exception) { }
            Array.Sort(samples);
            return samples[1];
        }
        catch (Exception) { return double.PositiveInfinity; }
    }
    // Test only: start timing these two routes now, as a ready check would.
    public Task<bool> TimeRoutes(string mac, string backup) { routes = new[] { mac, backup }; host = true; current = null; Sample(); return current?.result ?? Task.FromResult(false); }
}
