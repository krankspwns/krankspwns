#if PARTY_VOICE && UNITY_5_3_OR_NEWER
using System;
using System.IO;
using System.Linq;
using UnityEngine;
using J=System.Collections.Generic.Dictionary<string,object>;

public sealed partial class RoomLink {
    // The clip response is not a room snapshot. Never adopt it as game state.
    internal void LoadSpeech(string id,Action<J> done){
        var owner=seat;
        if(owner==null)return;
        string query="?code="+Uri.EscapeDataString(owner.code)+"&pid="+Uri.EscapeDataString(owner.pid)+"&voice="+Uri.EscapeDataString(id);
        transport.Send("GET",endpoint+query,null,owner.tok,(status,text)=>{
            J result=null;
            if(status==200&&seat==owner)try{result=RoomJson.Parse(text) as J;}catch(FormatException){}
            done(result);
        });
    }
}
public sealed partial class PartyTable {
    partial void ResetSpeech()=>TrainWebRoom.StopAudio();
    partial void TickSpeech()=>TrainWebRoom.CheckAudio(privacy.Hidden||state?.localRoom!=true||error!=null||session!=null);
}

public sealed partial class TrainWebRoom {
    static TrainWebRoom active;
    RoomLink.Seat owner;
    int round,serialAudio,match;
    string path,notice,clip;
    float started,stopAt;
    bool pending,sending,playing;
    J upload;
    bool SameTurn()=>S!=null&&link.connected&&link.seat==owner&&S.Text("phase")=="discussion"&&!S.Flag("paused")
        &&S.Int("round")==round&&S.Int("match")==match;
    bool Shared()=>S.List("speeches")?.Any(m=>m.Int("round")==round&&m.Text("id")==owner.pid)==true;
    bool CanRecord()=>SameTurn()&&Me.Flag("alive")&&S.Text("speakerId")==owner.pid&&!S.Flag("openFloor")&&!Shared();
    internal static void StopAudio()=>active?.ClearSpeech();
    void Erase(){
        if(path!=null)try{File.Delete(path);}catch(IOException){}
        path=null;
    }
    void ClearSpeech(string reason=null){
        serialAudio++;pending=sending=playing=false;
        if(active==this){
            try{TrainRecorder.Stop();}catch(Exception){}
            active=null;
        }
        Erase();upload=null;clip=null;notice=reason;
    }
    void BindSpeech(){
        StopAudio();active=this;owner=link.seat;round=S.Int("round");match=S.Int("match");notice=null;
    }
    static string Temp()=>Path.Combine(Application.temporaryCachePath,Guid.NewGuid().ToString("N")+".m4a");
    void Begin(){
        if(link.busy||link.seat==null)return;
        BindSpeech();
        if(!CanRecord()){ClearSpeech();return;}
#if UNITY_ANDROID && !UNITY_EDITOR
        if(!UnityEngine.Android.Permission.HasUserAuthorizedPermission(UnityEngine.Android.Permission.Microphone)){
            UnityEngine.Android.Permission.RequestUserPermission(UnityEngine.Android.Permission.Microphone);
#else
        if(!Application.HasUserAuthorization(UserAuthorization.Microphone)){
            Application.RequestUserAuthorization(UserAuthorization.Microphone);
#endif
            ClearSpeech("Allow microphone access, then tap Record again or type instead.");return;
        }
        pending=link.Act("beginVoice");stopAt=Time.realtimeSinceStartup+9;
    }
    void SendClip(){
        if(upload==null||link.busy)return;
        if(!CanRecord()){ClearSpeech();return;}
        sending=link.Act("speakVoice",upload);
    }
    void Finish(){
        if(path==null||playing||!CanRecord()){ClearSpeech();return;}
        try{
            TrainRecorder.Stop();
            int duration=Math.Min(45000,(int)((Time.realtimeSinceStartup-started)*1000));
            if(duration<200||!File.Exists(path)||new FileInfo(path).Length>524288)throw new IOException();
            byte[] data=File.ReadAllBytes(path);Erase();
            if(data.Length<=16)throw new IOException();
            upload=D(("voiceId",clip),("audioData",Convert.ToBase64String(data)),("mimeType","audio/mp4"),
                ("durationMs",duration),("requestId",Guid.NewGuid().ToString("N")));
            SendClip();
        }catch(Exception){ClearSpeech("Recording unavailable. Type your message.");}
    }
    void PlayClip(string id){
        BindSpeech();if(!SameTurn()){ClearSpeech();return;}
        int key=++serialAudio;playing=true;stopAt=Time.realtimeSinceStartup+10;
        link.LoadSpeech(id,data=>{
            if(active!=this||key!=serialAudio||!SameTurn())return;
            try{
                if(data==null||data.Text("id")!=id||data.Text("data").Length>699052)throw new IOException();
                byte[] bytes=Convert.FromBase64String(data.Text("data"));
                if(bytes.Length<17||bytes.Length>524288)throw new IOException();
                path=Temp();File.WriteAllBytes(path,bytes);
                if(!TrainRecorder.Replay(path))throw new IOException();
                Erase();stopAt=Time.realtimeSinceStartup+Mathf.Clamp(data.Int("durationMs")/1000f,.1f,45.5f)+.5f;
            }catch(Exception){ClearSpeech("Cannot play this recording here. Try the web player.");}
        });
    }
    internal static void CheckAudio(bool hidden){
        var a=active;if(a==null)return;
        if(hidden||a.link!=RoomWeb.Current||!a.SameTurn()){a.ClearSpeech();return;}
        a.TickRecording();
    }
    void TickRecording(){
        float now=Time.realtimeSinceStartup;
        if(playing){if(now>=stopAt)ClearSpeech();return;}
        if(!CanRecord()){ClearSpeech();return;}
        if(pending){
            if(now>=stopAt){ClearSpeech("Timed out. Type instead.");return;}
            if(link.busy)return;
            pending=false;clip=Me.Map("voiceDraft")?.Text("id");
            if(string.IsNullOrEmpty(clip)||link.error!=""){ClearSpeech("Recording refused. Type instead.");return;}
            long left=link.Remaining(S.Long("now")+S.Long("remainingMs"));
            if(left<900){ClearSpeech("Too little time to record.");return;}
            try{
                path=Temp();
                if(!TrainRecorder.Record(path))throw new IOException();
                started=now;stopAt=now+Mathf.Min(44.6f,left/1000f-.6f);
            }catch(Exception){ClearSpeech("Microphone unavailable. Type instead.");}
        }else if(path!=null&&now>=stopAt)Finish();
        else if(sending&&!link.busy){sending=false;notice="Upload unconfirmed. Retry or type.";}
    }
    bool SpeechControls(PartyTable.View v,bool own){
        if(active==this){
            if(playing){Add(v,"Stop playback",()=>ClearSpeech());return false;}
            if(path!=null)Add(v,"Stop and send",Finish);
            if(upload!=null&&!sending)Add(v,"Retry upload",SendClip);
            if(!sending)Add(v,"Cancel recording",()=>ClearSpeech());
            v.detail=(notice??(pending?"Preparing microphone":sending?"Sending recording":"Recording • "+(int)(Time.realtimeSinceStartup-started)+" s"))+"\n"+v.detail;
            return true;
        }
        if(notice!=null)v.detail=notice+"\n"+v.detail;
        if(own&&Me.Flag("alive")&&!S.Flag("paused"))Add(v,"Record speech",Begin);
        if(S.List("speeches")!=null)foreach(var m in S.List("speeches")){
            var audio=m.Map("audio");
            if(audio?.Flag("available")==true)Add(v,"Replay "+Name(m.Text("id")),()=>PlayClip(audio.Text("id")));
        }
        return false;
    }
}
#endif
