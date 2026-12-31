using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using LiveKit;
using LiveKit.Proto;
using RoomOptions = LiveKit.RoomOptions;

// The web's LiveKit voice (last-train-call.js connectCloud and syncCloud) with LiveKit's Unity SDK.
// Compiled only when the io.livekit.livekit-sdk package resolves; see VaultVoiceLiveKit.asmdef.
public sealed class LiveKitCall : VoiceCall
{
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    static void Register()=>Make=host=>host.AddComponent<LiveKitCall>();

    sealed class Peer { public RemoteAudioTrack track; public AudioStream stream; public GameObject host; }
    Room room;
    LocalAudioTrack track;
    MicrophoneSource mic;
    GameObject micHost;
    readonly HashSet<string> allowed=new();
    readonly Dictionary<string,Peer> peers=new();
    bool muted,closed;
    volatile int loudAt; // Environment.TickCount of the last block above the web's threshold

    public override void Join(string url,string token)=>StartCoroutine(Run(url,token));

    IEnumerator Run(string url,string token)
    {
        State=Phase.Connecting;loudAt=Environment.TickCount-1000;
        room=new Room();
        room.TrackSubscribed+=(t,p,who)=>Refresh();
        room.TrackUnsubscribed+=(t,p,who)=>Refresh();
        room.ParticipantDisconnected+=who=>Refresh();
        room.Reconnecting+=_=>{if(!closed)Say("Reconnecting voice…");};
        room.Reconnected+=_=>{if(closed)return;Refresh();Say("Voice reconnected");};
        room.Disconnected+=_=>{if(closed||room==null)return; // a server-side end; Teardown clears room first
            bool was=State==Phase.Live;Teardown();State=was?Phase.Dropped:Phase.Failed;};
        var connect=room.Connect(url,token,new RoomOptions());
        yield return connect;
        if(closed)yield break;
        if(connect.IsError||!room.IsConnected){Teardown();State=Phase.Failed;yield break;}
        Refresh();

        // The web publishes the getUserMedia track with echo cancellation, noise suppression and gain control.
        if(Microphone.devices.Length==0){Teardown();State=Phase.Failed;yield break;}
        micHost=new GameObject("Voice microphone");micHost.transform.SetParent(transform,false);
        mic=new MicrophoneSource(Microphone.devices[0],micHost,new AudioProcessingOptions{EchoCancellation=true,NoiseSuppression=true,AutoGainControl=true});
        track=LocalAudioTrack.CreateAudioTrack("microphone",mic,room);
        // The grant allows the microphone source only. dtx and red as the web sets them.
        var publish=room.LocalParticipant.PublishTrack(track,new TrackPublishOptions{Source=TrackSource.SourceMicrophone,Dtx=true,Red=true});
        yield return publish;
        if(closed)yield break;
        if(publish.IsError){Teardown();State=Phase.Failed;yield break;}
        mic.AudioRead+=Meter;
        try{mic.Start();}
        catch(InvalidOperationException){Teardown();State=Phase.Failed;yield break;} // microphone not authorized
        if(muted)((ILocalTrack)track).SetMute(true);
        State=Phase.Live;
    }

    // The same test as the web's meter: an RMS above 0.014 counts as speaking for 210 ms. Audio thread.
    void Meter(float[] data,int channels,int rate)
    {
        if(muted||data.Length==0)return;
        double sum=0;for(int i=0;i<data.Length;i++)sum+=data[i]*data[i];
        if(Math.Sqrt(sum/data.Length)>0.014)loudAt=Environment.TickCount;
    }
    public override bool Speaking=>State==Phase.Live&&!muted&&unchecked(Environment.TickCount-loudAt) is >=0 and <210;

    public override bool Muted
    {
        get=>muted;
        set{
            muted=value;
            if(track!=null&&State==Phase.Live)((ILocalTrack)track).SetMute(value);
        }
    }

    public override void Allow(ICollection<string> identities)
    {
        allowed.Clear();foreach(var id in identities)allowed.Add(id);
        Refresh();
    }

    // Plays only the seats the game still authorizes, as syncCloud scopes playback.
    void Refresh()
    {
        if(closed||room==null)return;
        var want=new Dictionary<string,RemoteAudioTrack>();
        foreach(var who in room.RemoteParticipants.Values){
            if(!allowed.Contains(who.Identity))continue;
            foreach(var pub in who.Tracks.Values)
                if(pub.Source==TrackSource.SourceMicrophone&&pub.Track is RemoteAudioTrack audio){want[who.Identity]=audio;break;}
        }
        var gone=new List<string>();
        foreach(var kv in peers)if(!want.TryGetValue(kv.Key,out var t)||t!=kv.Value.track)gone.Add(kv.Key);
        foreach(var id in gone)Drop(id);
        foreach(var kv in want){
            if(peers.ContainsKey(kv.Key))continue;
            var host=new GameObject("Voice "+kv.Key);host.transform.SetParent(transform,false);
            var source=host.AddComponent<AudioSource>();
            try{peers[kv.Key]=new Peer{track=kv.Value,stream=new AudioStream(kv.Value,source),host=host};}
            catch(InvalidOperationException){Destroy(host);}
        }
    }
    void Drop(string id)
    {
        if(!peers.TryGetValue(id,out var p))return;
        peers.Remove(id);
        p.stream?.Dispose();
        if(p.host){p.host.GetComponent<AudioSource>()?.Stop();Destroy(p.host);}
    }

    void Teardown()
    {
        foreach(var id in new List<string>(peers.Keys))Drop(id);
        if(mic!=null){mic.AudioRead-=Meter;mic.Dispose();mic=null;}
        if(micHost){Destroy(micHost);micHost=null;}
        track=null;
        var old=room;room=null;
        old?.Disconnect(); // raises Disconnected with room already cleared, which the handler ignores
    }

    public override void Close()
    {
        if(closed)return;
        closed=true;State=Phase.Closed;
        Teardown();
        Destroy(this);
    }
    void OnDestroy(){if(!closed){closed=true;State=Phase.Closed;Teardown();}}
}
