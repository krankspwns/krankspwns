#if UNITY_5_3_OR_NEWER
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using UnityEngine;

// The attack sheets. Phone and Mac apps carry them inside; the browser build keeps the large ones beside the game
// (shared-unity/build-client.sh moves them and lists them in Crown/sheets.txt), so it starts sooner and holds only a few.
static class CrownSheets {
    static readonly Dictionary<string,Texture2D> kept=new();
#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")] static extern void CrownSheetAsk(string name,string address,int decode);
    [DllImport("__Internal")] static extern int CrownSheetState(string name);
    [DllImport("__Internal")] static extern int CrownSheetGive(string name,int texture);
    sealed class Apart {public int w,h;public float used;}
    static Dictionary<string,Apart> apart;
    static List<string> queue;
    static Dictionary<string,Apart> List(){
        if(apart!=null)return apart;
        apart=new();
        foreach(var line in (Resources.Load<TextAsset>("Crown/sheets")?.text??"").Split('\n')){
            var p=line.Trim().Split(' ');
            if(p.Length==3)apart[p[0]]=new Apart{w=int.Parse(p[1]),h=int.Parse(p[2])};
        }
        queue=apart.Keys.ToList();
        return apart;
    }
    static void Ask(string key,bool decode)=>CrownSheetAsk(key,Application.streamingAssetsPath+"/Roster/crown-"+key.Replace('/','-')+".bytes",decode?1:0);
    public static bool Has(string key)=>List().ContainsKey(key);
#else
    public static bool Has(string key)=>false;
#endif
    // Null while a separate sheet is still on its way.
    public static Texture2D Open(string key){
        kept.TryGetValue(key,out var t);
#if UNITY_WEBGL && !UNITY_EDITOR
        if(List().TryGetValue(key,out var a)){
            a.used=Time.unscaledTime;
            if(t)return t;
            if(CrownSheetState(key)!=2){Ask(key,true);return null;}
            // Each is up to 22 MB in memory: let go of those no attack is using.
            foreach(var old in kept.Where(p=>p.Value&&apart.TryGetValue(p.Key,out var b)&&Time.unscaledTime-b.used>15).Select(p=>p.Key).ToArray()){Object.Destroy(kept[old]);kept.Remove(old);}
            t=new Texture2D(a.w,a.h,TextureFormat.RGBA32,false){wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
            t.Apply(false,true);
            if(CrownSheetGive(key,(int)t.GetNativeTexturePtr())==0){Object.Destroy(t);return null;}
            return kept[key]=t;
        }
#endif
        if(!t)kept[key]=t=Resources.Load<Texture2D>("Crown/"+key);
        return t;
    }
    // Called when a row's attack is known, while its cards still turn.
    public static void Want(string style,int tier){
        foreach(var key in style switch{
            "fist"=>new[]{"Strike/hammer-"+tier},"cannon"=>new[]{"Strike/cannon-"+tier,"Strike/ball-"+tier},"ufo"=>new[]{"Strike/ufo-"+tier,"Strike/ufo-2"},
            "comet"=>new[]{"Strike/comet-"+tier},"swords"=>new[]{"Strike/sword-"+tier,"Strike/wings-"+tier,"Strike/gate-"+tier},
            "ice"=>new[]{"Strike/ice-"+tier,"Strike/glacier-"+tier},"meteors"=>new[]{"meteors","meteor-trails"},"cards"=>new[]{"tarot"},
            "ninja" or "shark" or "kraken" or "thunder" or "blackhole"=>new[]{style},_=>new[]{style+"-"+tier}})
            if(Has(key))Open(key);
        if(tier>1)foreach(var key in new[]{"Strike/fuse-"+tier})if(Has(key))Open(key);
    }
    // With the table open and nothing urgent, fetches the files one at a time so later attacks start at once.
    static string coming;
    public static void Fetch(){
#if UNITY_WEBGL && !UNITY_EDITOR
        List();
        if(coming!=null&&CrownSheetState(coming)==0||queue.Count==0)return;
        coming=queue[0];queue.RemoveAt(0);
        if(CrownSheetState(coming)<0)Ask(coming,false);
#endif
    }
}
#endif
