using UnityEditor;
using UnityEngine;

// IMGUI in the linear Metal player encodes GUI texture samples again.
// Keep adjustment local to the legacy interface, leaving the source art,
// scene textures, fonts and other games unchanged.
sealed class LegacyTextures : AssetPostprocessor {
    bool IsInterface => assetPath.Contains("/Resources/Legacy/")||assetPath.Contains("/Resources/TrainArt/");
    // Raise this when the conversion changes, so cached projects import the art again.
    public override uint GetVersion()=>8;
    // The browser canvas does not encode them again (Runtime/GuiTone.cs).
    bool Plain=>context.selectedBuildTarget==BuildTarget.WebGL;
    // The attack sheets are drawn by the same panel. The painted scenes beside them are
    // too dark for an 8-bit step and go through CrownSurface instead.
    bool IsAttack => assetPath.Contains("/Resources/Crown/")&&!assetPath.Contains("/Crown/Scenes/");
    void OnPreprocessTexture(){
        // Left alone, Unity squeezes these to a power of two and compresses them, which blurred every attack.
        if(!IsInterface&&!assetPath.Contains("/Resources/Crown/"))return;
        // Faces are drawn at many sizes; they shrink cleanly through smaller copies.
        bool face=assetPath.Contains("/Legacy/People/")||assetPath.Contains("/Legacy/Shop/worn-")||assetPath.Contains("/Crown/Seals/");
        var importer=(TextureImporter)assetImporter;
        importer.mipmapEnabled=face;if(face){importer.filterMode=FilterMode.Trilinear;importer.mipMapBias=-.4f;}
        importer.npotScale=TextureImporterNPOTScale.None;
        importer.wrapMode=TextureWrapMode.Clamp;
        importer.textureCompression=TextureImporterCompression.Uncompressed;
        importer.maxTextureSize=4096;
    }
    void OnPostprocessTexture(Texture2D texture){
        if(!IsInterface&&!IsAttack)return;
        // CrownSurface applies the GUI transfer at half precision. An 8-bit
        // conversion here merges neighbouring dark tones into visible bands.
        if(assetPath.Contains("/Resources/Legacy/Crown/Tables/")||assetPath.EndsWith("/Resources/Legacy/Crown/Felt.png")||
           assetPath.EndsWith("/Resources/Legacy/Crown/Hall.png")||
           assetPath.EndsWith("/Resources/Legacy/Crown/Room.png"))return;
        bool plain=Plain,css=assetPath.Contains("/Legacy/Controls/");
        if(plain&&!css)return;
        var pixels=texture.GetPixels32();
        var lut=new byte[256];
        for(int i=0;i<256;i++)lut[i]=(byte)Mathf.RoundToInt(255*Mathf.GammaToLinearSpace(i/255f));
        // Web layers blend in sRGB over the slate button face. Preserve
        // coverage while compensating for linear compositing in the player.
        byte Web(byte channel,byte backdrop,float alpha){
            float bg=Mathf.GammaToLinearSpace(backdrop/255f);
            float merged=Mathf.GammaToLinearSpace(Mathf.Lerp(backdrop,channel,alpha)/255f);
            float level=Mathf.Clamp01(bg+(merged-bg)/alpha);
            return (byte)Mathf.RoundToInt(255*(plain?Mathf.LinearToGammaSpace(level):level));
        }
        for(int i=0;i<pixels.Length;i++){
            var p=pixels[i];
            if(css&&p.a>0&&p.a<255){
                float a=p.a/255f;
                pixels[i]=new Color32(Web(p.r,26,a),Web(p.g,34,a),Web(p.b,53,a),p.a);
                continue;
            }
            if(!plain)pixels[i]=new Color32(lut[p.r],lut[p.g],lut[p.b],p.a);
        }
        texture.SetPixels32(pixels);texture.Apply(texture.mipmapCount>1);
    }
}
