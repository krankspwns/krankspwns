using UnityEngine;
// The web's buzz (hud.js:13): a short vibration pattern on a phone, skipped when Vibration is off or reduced
// motion is on. Like navigator.vibrate, the pattern is on, off, on, ... in milliseconds.
public static class VaultBuzz {
    public static void Buzz(params int[] pattern){
        if(!VaultOptions.Buzz||VaultOptions.Gentle||pattern==null||pattern.Length==0||!Application.isMobilePlatform)return;
#if UNITY_ANDROID && !UNITY_EDITOR
        try{
            // Android's pattern starts with a pause, so a zero goes first.
            var times=new long[pattern.Length+1];for(int i=0;i<pattern.Length;i++)times[i+1]=System.Math.Max(0,pattern[i]);
            using var player=new AndroidJavaClass("com.unity3d.player.UnityPlayer");
            using var activity=player.GetStatic<AndroidJavaObject>("currentActivity");
            using var vibrator=activity.Call<AndroidJavaObject>("getSystemService","vibrator");
            if(vibrator!=null)vibrator.Call("vibrate",times,-1);
        }catch(System.Exception){try{Handheld.Vibrate();}catch(System.Exception){}} // Handheld.Vibrate also makes Unity add the VIBRATE permission
#elif UNITY_IOS && !UNITY_EDITOR
        // iOS has only one fixed buzz, so single taps are left out and each pattern gets one buzz.
        if(pattern.Length>1)try{Handheld.Vibrate();}catch(System.Exception){}
#endif
    }
}
