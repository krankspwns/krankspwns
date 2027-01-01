#if PARTY_VOICE && UNITY_5_3_OR_NEWER
using System;
using System.Runtime.InteropServices;
using UnityEngine;

// Invoked only from a player's timed speech controls.
static class TrainRecorder {
#if UNITY_IOS && !UNITY_EDITOR || UNITY_STANDALONE_OSX
#if UNITY_IOS
    const string Plugin="__Internal";
#else
    const string Plugin="TrainMemo";
#endif
    [DllImport(Plugin)] static extern int TrainCapture(string path);
    [DllImport(Plugin)] static extern void TrainSilence();
    [DllImport(Plugin)] static extern int TrainReplay(string path);
    internal static bool Record(string path)=>TrainCapture(path)==1;
    internal static bool Replay(string path)=>TrainReplay(path)==1;
    internal static void Stop()=>TrainSilence();
#elif UNITY_ANDROID && !UNITY_EDITOR
    static AndroidJavaObject rec,player;
    internal static bool Record(string path){
        Stop();
        rec=new AndroidJavaObject("android.media.MediaRecorder");
        rec.Call("setAudioSource",1);
        rec.Call("setOutputFormat",2);
        rec.Call("setAudioEncoder",3);
        rec.Call("setAudioSamplingRate",24000);
        rec.Call("setAudioEncodingBitRate",32000);
        rec.Call("setMaxDuration",45000);
        rec.Call("setOutputFile",path);
        rec.Call("prepare");rec.Call("start");return true;
    }
    internal static bool Replay(string path){
        Stop();
        player=new AndroidJavaObject("android.media.MediaPlayer");
        player.Call("setDataSource",path);player.Call("prepare");
        if(player.Call<int>("getDuration")>46000){Stop();return false;}
        player.Call("start");return true;
    }
    internal static void Stop(){
        foreach(var item in new[]{rec,player})if(item!=null){
            try{item.Call("stop");}catch(AndroidJavaException){}
            try{item.Call("release");}finally{item.Dispose();}
        }
        rec=player=null;
    }
#else
    internal static bool Record(string path)=>false;
    internal static bool Replay(string path)=>false;
    internal static void Stop(){}
#endif
}
#endif
