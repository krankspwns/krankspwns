#if PARTY_VOICE && UNITY_5_3_OR_NEWER
using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using J=System.Collections.Generic.Dictionary<string,object>;

// Signalling is separate from game actions. Only the game server grants a call.
public sealed partial class RoomLink {
    internal void Signal(string channel,string op,string session,Action<J> done){
        var owner=seat;
        if(owner==null){done(null);return;}
        var data=new J{{"code",owner.code},{"pid",owner.pid},{"tok",owner.tok},{"session",session},
            {"action",channel=="crown"?"voice":"call"},{"op",op},{"requestId",RequestId()}};
        if(channel=="team")data["channel"]="saboteurs";
        foreach(var k in echo)if(state!=null&&state.TryGetValue(k,out var v))data[k]=v;
        Post(data,false,(status,text)=>{
            J result=null;
            if(status==200&&seat==owner)try{result=RoomJson.Parse(text) as J;}catch(FormatException){}
            done(result);
        });
    }
}

public sealed partial class PartyTable {
    VoiceCall audioCall;
    RoomLink audioLink;
    RoomLink.Seat audioSeat;
    string session,channel,notice;
    float noticeEnd,nextHeartbeat,joinedAt;
    bool syncing;
    string AvailableChannel(){
        var link=RoomWeb.Current;
        if(error!=null||state?.localRoom!=true||privacy.Hidden||link?.seat==null||!link.connected)return null;
        if(state.game=="crown-clash"&&RoomWeb.Game=="game")return "crown";
        if(state.game!="last-train"||RoomWeb.Game!="last-train")return null;
        if(link.state.Flag("nightVoice")&&link.state.Text("phase")=="night")return "team";
        return link.state.Flag("canTalk")&&link.state.Text("phase")=="discussion"?"floor":null;
    }
    void EndVoice(string reason=null){
        var prior=session;
        session=null;syncing=false;
        if(audioCall)audioCall.Close();
        audioCall=null;
        if(prior!=null&&audioLink?.seat==audioSeat)audioLink.Signal(channel,"leave",prior,_=>{});
        audioLink=null;audioSeat=null;
        notice=reason;noticeEnd=Time.realtimeSinceStartup+4;
    }
    bool Members(J response){
        var members=response.Map("calls");
        if(members==null||members.Text(audioSeat.pid)!=session)return false;
        var ids=new List<string>();
        foreach(var kv in members)if(kv.Key!=audioSeat.pid&&kv.Value is string s)ids.Add(kv.Key+":"+s);
        audioCall.Allow(ids);return true;
    }
    void JoinAudio(string name){
        channel=name;audioLink=RoomWeb.Current;audioSeat=audioLink.seat;
        string key=session=Guid.NewGuid().ToString();
        joinedAt=Time.realtimeSinceStartup;
        audioLink.Signal(channel,"join",key,response=>{
            if(!this||session!=key)return;
            var grant=response?.Map("livekit");
            string url=grant?.Text("url"),token=grant?.Text("token");
            if(string.IsNullOrEmpty(token)||!Uri.TryCreate(url,UriKind.Absolute,out var uri)||
               uri.Scheme!="wss"||!uri.Host.EndsWith(".livekit.cloud",StringComparison.OrdinalIgnoreCase)||
               response.Map("calls").Text(audioSeat.pid)!=key){EndVoice("Voice unavailable");return;}
            StartCoroutine(ConnectAudio(key,response,url,token));
        });
    }
    IEnumerator ConnectAudio(string key,J response,string url,string token){
#if UNITY_ANDROID && !UNITY_EDITOR
        if(!UnityEngine.Android.Permission.HasUserAuthorizedPermission(UnityEngine.Android.Permission.Microphone)){
            EndVoice("Allow microphone, then retry");
            UnityEngine.Android.Permission.RequestUserPermission(UnityEngine.Android.Permission.Microphone);
            yield break;
        }
#else
        if(!Application.HasUserAuthorization(UserAuthorization.Microphone))
            yield return Application.RequestUserAuthorization(UserAuthorization.Microphone);
        if(key!=session)yield break;
        if(!Application.HasUserAuthorization(UserAuthorization.Microphone)){EndVoice("Microphone denied");yield break;}
#endif
        if(key!=session||channel!=AvailableChannel())yield break;
        audioCall=VoiceCall.Make(gameObject);
        if(!Members(response)){EndVoice();yield break;}
        audioCall.Join(url,token);nextHeartbeat=Time.realtimeSinceStartup+1;
        yield break;
    }
    partial void PollVoice(){
        if(session==null)return;
        if(audioLink!=RoomWeb.Current||audioSeat!=audioLink.seat||channel!=AvailableChannel()){EndVoice();return;}
        float now=Time.realtimeSinceStartup;
        if((!audioCall||audioCall.State==VoiceCall.Phase.Connecting)&&now-joinedAt>20){EndVoice("Voice timed out");return;}
        if(!audioCall)return;
        if(audioCall.State==VoiceCall.Phase.Dropped||audioCall.State==VoiceCall.Phase.Failed||audioCall.State==VoiceCall.Phase.Closed){EndVoice("Voice disconnected");return;}
        if(syncing||now<nextHeartbeat)return;
        nextHeartbeat=now+2;
        if(channel!="crown"){
            if(!Members(audioLink.state))EndVoice();
            return;
        }
        string key=session;syncing=true;
        audioLink.Signal(channel,"sync",key,r=>{
            if(!this||key!=session)return;
            syncing=false;
            if(r==null||!Members(r))EndVoice("Voice disconnected");
        });
    }
    partial void StopVoice(){EndVoice();}
    partial void DrawVoice(){
        string name=AvailableChannel();
        if(name==null||VoiceCall.Make==null)return;
        if(session==null){
            if(notice!=null&&Time.realtimeSinceStartup<noticeEnd){Label(new Rect(10,8,264,46),notice,16,Gold);return;}
            if(Button(new Rect(10,10,264,42),name=="team"?"Join team voice":"Join voice"))JoinAudio(name);
        }else{
            if(audioCall&&audioCall.State==VoiceCall.Phase.Live&&Button(new Rect(10,10,126,42),audioCall.Muted?"Unmute":"Mute",!audioCall.Muted))
                audioCall.Muted=!audioCall.Muted;
            if(Button(new Rect(140,10,132,42),"End voice"))EndVoice();
        }
    }
    bool voiceOpen=>session!=null;
    // The web's lounge button: join, then mute or leave. False when this table has no voice.
    bool VoicePill(Rect r){
        string name=AvailableChannel();
        if(name==null||VoiceCall.Make==null)return false;
        bool live=audioCall&&audioCall.State==VoiceCall.Phase.Live;
        string text=session==null?notice!=null&&Time.realtimeSinceStartup<noticeEnd?notice:"Join voice":live?audioCall.Muted?"Unmute":"Mute":"Joining…";
        var main=session==null?r:new Rect(r.x,r.y,r.width-44,r.height);
        if(WebButton(main,"",live&&!audioCall.Muted?0x1f6a5a:0x173e46,Cream,14)){if(session==null)JoinAudio(name);else if(live)audioCall.Muted=!audioCall.Muted;}
        VoiceIcon(new Rect(main.x+7,main.y+5,28,28));
        Words(new Rect(main.x+34,main.y,main.width-40,main.height),text,text.Length>12?10:14,Cream);
        if(session!=null&&WebButton(new Rect(r.xMax-40,r.y,40,r.height),"×",0x6b2b38,Cream,20))EndVoice();
        return true;
    }
    partial void VoiceIcon(Rect r);
    bool VoiceControls=>VoiceCall.Make!=null&&AvailableChannel()!=null;
}
#endif
