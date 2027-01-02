#if UNITY_5_3_OR_NEWER
using UnityEngine;

// IMGUI brightens every picture it samples in the linear Metal player, so the art is darkened first to
// cancel that (Editor/LegacyTextures.cs and the *Ink shaders). The browser canvas draws pictures as they
// are: there the darkening is skipped. Measured with a grey ramp on both, see Web/README.md.
public static class GuiTone {
#if UNITY_WEBGL && !UNITY_EDITOR
    public const bool Plain=true;
#else
    public const bool Plain=false;
#endif
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void Tell()=>Shader.SetGlobalFloat("_GuiPlain",Plain?1:0);
}
#endif
