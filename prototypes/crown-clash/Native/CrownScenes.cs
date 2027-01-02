#if UNITY_5_3_OR_NEWER
using UnityEngine;

// The attacks' painted backdrops travel as their own JPEGs, untouched by Unity's importer, and are opened one at a time.
static class CrownScenes {
    static Texture2D open;
    public static Texture2D Open(TextAsset file){
        if(!file)return null;
        if(open&&open.name==file.name)return open;
        if(open)Object.Destroy(open);
        open=new Texture2D(2,2,TextureFormat.RGB24,false){name=file.name,wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
        open.LoadImage(file.bytes,false);
        return open;
    }
    public static Texture2D Open(string key)=>Open(Resources.Load<TextAsset>("Crown/Scenes/"+key+".jpg"));
}
#endif
