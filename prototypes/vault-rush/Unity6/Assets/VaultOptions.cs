using System;
using Newtonsoft.Json.Linq;
using UnityEngine;
// The web's Settings sheet (vault.html #options, play.js options): one record kept on the device, as the web
// keeps vr-options in localStorage, plus the camera choice kept as vr-view. Everything that reads a setting
// reads it here, so a change in the sheet applies at once.
public static class VaultOptions {
    public static bool Monitor; // Performance monitor
    public static bool Buzz=true; // Vibration
    public static bool Gentle; // "Camera shake, tilt and strong flashes" unticked: reduced motion
    public static int Look=100; // Look speed, 50 to 180 in steps of 10, as the web's slider
    public static string Graphics="auto"; // auto, performance, balanced, ultra
    public static string Glass="clear"; // Action buttons: clear, balanced, dark
    public static bool Chase; // the camera button: false is first person, the web's normal view
    public static event Action Changed;
    public static readonly string[] GraphicsChoices={"auto","performance","balanced","ultra"};
    public static readonly string[] GraphicsNames={"Auto · up to 120 FPS","Performance","Balanced","Ultra"};
    public static readonly string[] GlassChoices={"clear","balanced","dark"};
    public static readonly string[] GlassNames={"Clear","Balanced","Dark"};
    // The web's look speed 100 is the Unity port's sensitivity 1.
    public static float LookScale=>Look/100f;
    static VaultOptions(){Load();}
    public static void Load(){
        // The web starts from the system's reduced-motion setting. Unity can't read it, so the -reducedMotion
        // launch flag stands in for it until the player changes the setting.
        Gentle=Array.IndexOf(Environment.GetCommandLineArgs(),"-reducedMotion")>=0;
        Monitor=false;Buzz=true;Look=100;Graphics="auto";Glass="clear";
        try{
            var raw=PlayerPrefs.GetString("vr-options","");
            if(raw!=""&&JToken.Parse(raw) is JObject o){
                if(o["monitor"]?.Type==JTokenType.Boolean)Monitor=(bool)o["monitor"];
                if(o["buzz"]?.Type==JTokenType.Boolean)Buzz=(bool)o["buzz"];
                if(o["gentle"]?.Type==JTokenType.Boolean)Gentle=(bool)o["gentle"];
                if(o["look"]?.Type is JTokenType.Integer or JTokenType.Float)Look=(int)Math.Round((double)o["look"]);
                if(o["graphics"]?.Type==JTokenType.String)Graphics=(string)o["graphics"];
                if(o["glass"]?.Type==JTokenType.String)Glass=(string)o["glass"];
            }
        }catch(Exception){} // a damaged record falls back to the defaults, as the web's try/catch does
        if(Graphics=="high")Graphics="ultra"; // older names, renamed as the web does
        if(Graphics=="low")Graphics="performance";
        if(Array.IndexOf(GraphicsChoices,Graphics)<0)Graphics="auto";
        if(Array.IndexOf(GlassChoices,Glass)<0)Glass="clear";
        Look=Mathf.Clamp((int)Math.Round(Look/10.0)*10,50,180);
        Chase=PlayerPrefs.GetString("vr-view","")=="chase";
    }
    public static void Save(){
        var o=new JObject{["monitor"]=Monitor,["look"]=Look,["buzz"]=Buzz,["gentle"]=Gentle,["graphics"]=Graphics,["glass"]=Glass};
        PlayerPrefs.SetString("vr-options",o.ToString(Newtonsoft.Json.Formatting.None));
        PlayerPrefs.SetString("vr-view",Chase?"chase":"first");
        PlayerPrefs.Save();
        Changed?.Invoke();
    }
    // Glass behind the action buttons: the centre and edge alpha of arcade.css #moves[data-glass].
    public static Vector2 GlassAlpha=>Glass=="dark"?new Vector2(0xc9/255f,0xf2/255f):Glass=="balanced"?new Vector2(0x62/255f,0xcb/255f):new Vector2(0x16/255f,0x74/255f);
}
