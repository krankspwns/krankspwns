using System;
using System.Collections;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;
using UnityEngine;

// Voice chat as the web room has it (play.js setupVoice with last-train-call.js): the player opts in
// with the microphone button, the game server says who is in the call, and LiveKit carries the audio.
// The microphone is asked for only when the player joins. Without the LiveKit package the button
// says voice is unavailable and everything else still works.
public sealed class VaultVoice : MonoBehaviour
{
    public enum Mic { Off, Joining, Live, Muted }
    Func<VaultLink> room;
    VaultLink link;   // the seat this call was opened with
    VoiceCall call;
    string session,syncing;
    int epoch,retries;
    bool joining,pending,muted;
    float nextSync=-1;
    Task<(int status,JObject reply)> sync;
    readonly Queue<string> notes=new();

    public static VaultVoice Attach(GameObject host,Func<VaultLink> room){var v=host.AddComponent<VaultVoice>();v.room=room;return v;}
    public Mic State=>joining?Mic.Joining:call==null?Mic.Off:muted?Mic.Muted:Mic.Live;
    public bool Speaking=>call!=null&&!joining&&call.Speaking;
    public bool Said(out string note)=>notes.TryDequeue(out note);
    void Note(string text){notes.Enqueue(text);}

    // The microphone button: join voice, then mute and unmute.
    public void Press()
    {
        if(joining)return; // the web disables the button while joining
        if(call!=null){
            muted=!muted;
            try{call.Muted=muted;}
            catch(Exception){Leave();Note("Voice disconnected. Please rejoin.");}
            return;
        }
        var seat=room?.Invoke();
        if(seat==null)return;
        if(VoiceCall.Make==null){Note("Voice unavailable on this device.");return;}
        StartCoroutine(Join(seat,++epoch));
    }

    IEnumerator Join(VaultLink seat,int token)
    {
        joining=true;muted=false;link=seat;
        // Asked here, when the player turns voice on, as the web asks getUserMedia.
#if UNITY_ANDROID && !UNITY_EDITOR
        if(!UnityEngine.Android.Permission.HasUserAuthorizedPermission(UnityEngine.Android.Permission.Microphone)){
            Stop();link=null;Note("Allow microphone access, then rejoin voice.");
            UnityEngine.Android.Permission.RequestUserPermission(UnityEngine.Android.Permission.Microphone);
            yield break;
        }
        if(Microphone.devices.Length==0){
#elif UNITY_WEBGL && !UNITY_EDITOR
        // WebGL has no Unity Microphone API. Use the existing unavailable path.
        if(Application.platform==RuntimePlatform.WebGLPlayer){
#else
        if(!Application.HasUserAuthorization(UserAuthorization.Microphone))
            yield return Application.RequestUserAuthorization(UserAuthorization.Microphone);
        if(token!=epoch)yield break;
        if(!Application.HasUserAuthorization(UserAuthorization.Microphone)||Microphone.devices.Length==0){
#endif
            Stop();link=null;Note("Could not join voice. Check microphone access.");yield break;
        }
        session=Guid.NewGuid().ToString();pending=true;
        var send=Send("join",session);
        while(!send.IsCompleted)yield return null;
        if(token!=epoch)yield break;
        var (status,joined)=Result(send);
        if(status<200||status>=300||joined==null){Leave();Note("Voice could not connect. Please try again.");yield break;}
        retries=0;syncing=session;nextSync=Time.unscaledTime+.1f; // the web refreshes 100 ms after joining
        var grant=joined["livekit"] as JObject;
        string url=(string)grant?["url"],tok=(string)grant?["token"];
        if(url==null||tok==null||!Trusted(url)){
            // Without LIVEKIT_* settings the server issues no grant, and the web falls back to direct WebRTC.
            // That is a server not set up for voice, not a dropped call, so say so (hd-play-011's LiveKit retry).
            Debug.LogWarning("Voice: the server returned no LiveKit grant.");
            Leave();Note("Voice isn't set up on this server yet.");yield break;
        }
        call=VoiceCall.Make(gameObject);
        call.Join(url,tok);
        while(call!=null&&call.State==VoiceCall.Phase.Connecting)yield return null;
        if(token!=epoch)yield break;
        if(call==null||call.State!=VoiceCall.Phase.Live){Leave();Note("Voice could not connect. Please try again.");yield break;}
        Apply(joined);
        joining=false;
    }
    // The same rooms the server grants: wss on a LiveKit Cloud project (lib/livekit.js).
    static bool Trusted(string url)=>Regex.IsMatch(url,@"^wss://[a-z0-9-]+\.livekit\.cloud/?$",RegexOptions.IgnoreCase);

    Task<(int status,JObject reply)> Send(string op,string id)
    {
        try{return link.Voice(op,id);}
        catch(Exception e){return Task.FromException<(int,JObject)>(e);}
    }
    static (int status,JObject reply) Result(Task<(int status,JObject reply)> done)=>done.Status==TaskStatus.RanToCompletion?done.Result:(0,null);

    // Who the game still lets talk. Anyone else in the LiveKit room is not played.
    void Apply(JObject s)
    {
        var calls=s["calls"] as JObject;string me=(string)s["meId"];
        if(calls==null||me==null||(string)calls[me]!=session){if(!pending)Stop();return;}
        pending=false;
        var allow=new List<string>();
        foreach(var kv in calls)if(kv.Key!=me)allow.Add(kv.Key+":"+(string)kv.Value);
        if(call!=null)call.Allow(allow);
    }

    void Update()
    {
        if(session!=null&&room?.Invoke()!=link){Leave();return;} // the seat was given up or replaced
        if(call!=null)while(call.Said(out var n))Note(n);
        if(call!=null&&!joining&&(call.State==VoiceCall.Phase.Dropped||call.State==VoiceCall.Phase.Failed)){Leave();Note("Voice disconnected. Please rejoin.");return;}
        if(session!=null&&sync==null&&nextSync>=0&&Time.unscaledTime>=nextSync){nextSync=-1;syncing=session;sync=Send("sync",session);}
        if(sync!=null&&sync.IsCompleted){var done=sync;sync=null;Synced(done);}
    }
    // play.js refresh: every 2.3 s, two quick retries on a lost or busy server, then give up.
    void Synced(Task<(int status,JObject reply)> done)
    {
        if(syncing!=session||session==null)return;
        var (status,reply)=Result(done);
        if(status>=200&&status<300&&reply!=null){
            retries=0;nextSync=Time.unscaledTime+2.3f;
            if(!joining)Apply(reply);
            return;
        }
        if(retries<2&&(status==0||status>=500||status==429)){retries++;nextSync=Time.unscaledTime+.7f*retries;return;}
        Leave();Note("Voice disconnected. Tap the microphone to rejoin.");
    }

    void Stop()
    {
        epoch++;StopAllCoroutines();
        var old=call;call=null;if(old!=null)old.Close();
        joining=pending=muted=false;session=syncing=null;nextSync=-1;sync=null;retries=0;
    }
    // The web's Leave voice: end the call and tell the server, without waiting for it.
    public void Leave()
    {
        string old=session;var via=link;
        Stop();link=null;
        if(old!=null&&via!=null)_=Quietly(via,old);
    }
    static async Task Quietly(VaultLink via,string old){try{await via.Voice("leave",old);}catch(Exception){}}
    void OnApplicationPause(bool paused){if(paused)Leave();} // the web leaves when the page is hidden
    void OnDestroy()=>Leave();
}

public partial class Encounter {
    VaultVoice voice;
    VaultVoice Voice=>voice!=null?voice:(voice=VaultVoice.Attach(gameObject,()=>link));

    // The web's #voice controls: the microphone button, and Leave voice beside it while in the call.
    // keyed: a match button pressed through keys, like the rest of the match screen. Otherwise pressed like the lobby's.
    // Returns the far edge: the left one when drawn leftwards from x, else the right one.
    float VoiceControls(float x,float y,float d,bool leftwards,bool keyed)
    {
        var v=Voice;bool run=lobby!=null&&(string)lobby["phase"]=="run";
        while(v.Said(out var note)){if(run)Tell(note);else Toast(note);}
        var state=v.State;const float gap=5;
        int count=state==VaultVoice.Mic.Off?1:2;
        float width=count*d+(count-1)*gap,left=leftwards?x-width:x;
        float cx=left+d/2,cy=y+d/2;
        VoiceButton(state,cx,cy,d,v.Speaking);
        if(keyed)keys.Add(new Key{op="voice",x=cx,y=cy,r=d/2});
        else if(VoiceHit(cx,cy,d/2))v.Press();
        if(count==2){
            cx+=d+gap;VoiceButton(null,cx,cy,d,false);
            if(keyed)keys.Add(new Key{op="voiceLeave",x=cx,y=cy,r=d/2});
            else if(VoiceHit(cx,cy,d/2))v.Leave();
        }
        return leftwards?left:left+width;
    }
    void VoiceTap(string op){if(op=="voice")Voice.Press();else Voice.Leave();}
    // Pressed on release over the same button, as Press does. Covered while a lobby sheet or the account is open.
    bool VoiceHit(float cx,float cy,float r)
    {
        int me=drawn++;
        bool sheet=(lobby==null||(string)lobby["phase"]!="run")&&(rosterOpen||asking!=Ask.None);
        bool over=!inert&&!accountOpen&&!sheet&&(ScreenUI(Input.mousePosition)-new Vector2(cx,cy)).sqrMagnitude<r*r;
        if(over&&Input.GetMouseButtonDown(0))hot=me;
        if(!Input.GetMouseButtonUp(0)||!over||hot!=me)return false;
        hot=-1;sound.Play("click");return true;
    }

    // A round glass button with the web's icons (action-icons.js voiceIcons), drawn from discs and bars.
    // mic null draws Leave voice.
    void VoiceButton(VaultVoice.Mic? mic,float cx,float cy,float d,bool speaking)
    {
        void Disc(float x,float y,float across,Color c)=>paint.Mid("disc",x,y,across,across,c);
        Color rim=mic==null?Hex(0xff7886):mic==VaultVoice.Mic.Live?Hex(0x56ffd0):mic==VaultVoice.Mic.Muted?Hex(0xffbb63):Hex(0x6ceaff);
        if(speaking){Disc(cx,cy,d+14,Hex(0x22efaa,.45f));Disc(cx,cy,d+8,Hex(0x61ffcd));}
        Disc(cx,cy,d+4,speaking?Hex(0x0a253a):Hex(0x071632,.8f));
        Disc(cx,cy,d,rim);
        Disc(cx,cy,d*.9f,speaking?Hex(0x146e6a):Hex(0x1a3159));
        Disc(cx,cy-d*.08f,d*.62f,speaking?Hex(0x1d8a80,.6f):Hex(0x2c4d80,.55f));
        if(mic==VaultVoice.Mic.Joining){
            float a=Time.unscaledTime*Mathf.PI*2/.9f;
            Disc(cx+Mathf.Sin(a)*d*.47f,cy-Mathf.Cos(a)*d*.47f,d*.14f,rim);
        }
        // The icon fills 74% of the button in a 100-unit box, as the web's svg.
        float s=d*.74f/100,ox=cx-50*s,oy=cy-50*s;
        void Dot(float x,float y,float r,Color c)=>paint.Mid("disc",ox+x*s,oy+y*s,2*r*s,2*r*s,c);
        void Bar(float x,float y,float w,float h,Color c,float spin=0)=>paint.Mid("white",ox+x*s,oy+y*s,w*s,h*s,c,spin);
        if(mic==null){
            // A hung-up handset in reds.
            for(int i=0;i<=8;i++){float a=Mathf.Lerp(200,340,i/8f)*Mathf.Deg2Rad;Dot(50+Mathf.Cos(a)*36,66+Mathf.Sin(a)*36,10,Hex(0xa20945));}
            for(int i=0;i<=8;i++){float a=Mathf.Lerp(200,340,i/8f)*Mathf.Deg2Rad;Dot(50+Mathf.Cos(a)*36,62+Mathf.Sin(a)*36,8,Hex(0xff4756));}
            Dot(17,60,12,Hex(0xa20945));Dot(83,60,12,Hex(0xa20945));Dot(17,57,10,Hex(0xff4756));Dot(83,57,10,Hex(0xff4756));
            Bar(36,36,16,5,Hex(0xffcec1),-24);
            return;
        }
        bool live=mic==VaultVoice.Mic.Live,muted=mic==VaultVoice.Mic.Muted;
        Color body=live?Hex(0x15deaa):muted?Hex(0xabbddd):Hex(0x1387fc),shade=live?Hex(0x02728b):muted?Hex(0x5766a8):Hex(0x244495),tint=live?Hex(0xb3fff1):muted?Hex(0xf6fcff):Hex(0x92fbff);
        Color gold=Hex(0xffb323),orange=Hex(0xff6024);
        // Yoke and stand.
        for(int i=0;i<=12;i++){float a=Mathf.Lerp(0,180,i/12f)*Mathf.Deg2Rad;Dot(50+Mathf.Cos(a)*30,46+Mathf.Sin(a)*30,5,orange);}
        for(int i=0;i<=12;i++){float a=Mathf.Lerp(0,180,i/12f)*Mathf.Deg2Rad;Dot(50+Mathf.Cos(a)*30,43+Mathf.Sin(a)*30,4.5f,gold);}
        Bar(20,41,9,6,gold);Bar(80,41,9,6,gold);
        Bar(50,79,8,14,orange);Bar(50,87,34,7,orange);Bar(50,86,30,5,Hex(0xfff598));
        // Capsule.
        Dot(50,25,19,shade);Dot(50,44,19,shade);Bar(50,34.5f,38,19,shade);
        Dot(49,25,18,body);Dot(49,40,18,body);Bar(49,32.5f,36,15,body);
        Bar(38,30,9,26,tint);
        foreach(float gy in new[]{32f,42f}){Bar(38.5f,gy,9,5,shade);Bar(61.5f,gy,9,5,shade);}
        if(muted){Bar(50,51,96,15,Hex(0xa20945),45);Bar(50,48,94,11,Hex(0xff525b),45);}
        else if(mic==VaultVoice.Mic.Off){Dot(78,72,18,orange);Dot(78,70,17,gold);Bar(78,70,20,7,White);Bar(78,70,7,20,White);}
        else if(live){Bar(19,15,10,5,Hex(0x92fbff),53);Bar(81,15,10,5,Hex(0x92fbff),-53);Bar(9,25.5f,8.5f,5,Hex(0x92fbff),21);Bar(91,25.5f,8.5f,5,Hex(0x92fbff),-21);}
    }
}
