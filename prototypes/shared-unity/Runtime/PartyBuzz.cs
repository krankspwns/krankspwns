#if UNITY_5_3_OR_NEWER
using UnityEngine;
#if (UNITY_IOS || UNITY_WEBGL) && !UNITY_EDITOR
using System.Runtime.InteropServices;
#endif

// Short vibrations on phones: 1 light, 2 medium, 3 heavy. Does nothing elsewhere.
static class PartyBuzz {
    // The functional check shows the setting on a desktop.
    internal static bool pretend;
#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")] static extern int PartyBuzzHas();
    [DllImport("__Internal")] static extern void PartyBuzzPlay(int ms);
    static int has=-1;
    public static bool Available=>(has<0?has=PartyBuzzHas():has)>0;
    static void Send(int strength)=>PartyBuzzPlay(strength==1?18:strength==2?35:90);
#else
    public static bool Available=>pretend||Application.isMobilePlatform;
#endif
    // What was asked for last, for checks.
    internal static int played,last;
#if UNITY_IOS && !UNITY_EDITOR
    [DllImport("__Internal")] static extern void PartyBuzzPlay(int strength);
    static void Send(int strength)=>PartyBuzzPlay(strength);
#elif UNITY_ANDROID && !UNITY_EDITOR
    static AndroidJavaObject motor;
    static readonly AndroidJavaObject[] taps=new AndroidJavaObject[3];
    static readonly long[] Long={18,35,90};
    static readonly int[] Hard={90,170,255};
    static bool tried,plain;
    static void Send(int strength){
        try{
            if(!tried){
                tried=true;
                using var player=new AndroidJavaClass("com.unity3d.player.UnityPlayer");
                using var activity=player.GetStatic<AndroidJavaObject>("currentActivity");
                motor=activity.Call<AndroidJavaObject>("getSystemService","vibrator");
                if(motor!=null&&!motor.Call<bool>("hasVibrator"))motor=null;
                using var version=new AndroidJavaClass("android.os.Build$VERSION");
                // Strength needs Android 8. Older phones only know how long.
                plain=version.GetStatic<int>("SDK_INT")<26;
                if(motor!=null&&!plain){
                    using var effect=new AndroidJavaClass("android.os.VibrationEffect");
                    for(int i=0;i<3;i++)taps[i]=effect.CallStatic<AndroidJavaObject>("createOneShot",Long[i],Hard[i]);
                }
            }
            if(motor==null)return;
            if(plain)motor.Call("vibrate",Long[strength-1]);else motor.Call("vibrate",taps[strength-1]);
            // Unity's own buzz as a last resort. Using it here is also what makes Unity ask for the vibration permission.
        }catch(AndroidJavaException){motor=null;Handheld.Vibrate();}
    }
#elif !UNITY_WEBGL || UNITY_EDITOR
    static void Send(int strength){}
#endif
    public static void Play(int strength){
        if(strength<1)return;
        strength=Mathf.Min(3,strength);played++;last=strength;
        if(Available)Send(strength);
    }
}
#endif
