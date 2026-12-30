using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEditor;
using UnityEditor.SceneManagement;

[InitializeOnLoad]
static class VaultSetup
{
    const string Scene = "Assets/Encounter.unity";

    static VaultSetup() { if (!Application.isBatchMode) EditorApplication.delayCall += Setup; }

    public static void Build()
    {
        Setup();
        var baseline=GraphicsSettings.defaultRenderPipeline;
        if(System.Environment.GetEnvironmentVariable("VAULT_ENHANCED")=="1"){
            var enhanced=AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>("Assets/EnhancedPipeline.asset");
            if(!enhanced){
                enhanced=Object.Instantiate((UniversalRenderPipelineAsset)baseline);
                AssetDatabase.CreateAsset(enhanced,"Assets/EnhancedPipeline.asset");
            }
            var so=new SerializedObject(enhanced);
            so.FindProperty("m_SoftShadowsSupported").boolValue=true;
            so.ApplyModifiedPropertiesWithoutUndo();
            enhanced.useSRPBatcher=true;
            enhanced.shadowDistance=42;
            enhanced.shadowCascadeCount=2;
            GraphicsSettings.defaultRenderPipeline=enhanced;
            QualitySettings.renderPipeline=enhanced;
            AssetDatabase.SaveAssets();
        }
        PlayerSettings.SetArchitecture(UnityEditor.Build.NamedBuildTarget.Standalone, 1);
        PlayerSettings.SetUseDefaultGraphicsAPIs(BuildTarget.StandaloneOSX,false);
        PlayerSettings.SetGraphicsAPIs(BuildTarget.StandaloneOSX,new[] {GraphicsDeviceType.Metal});
        PlayerSettings.enableFrameTimingStats=true;
        PlayerSettings.productName="VaultRush";
        PlayerSettings.companyName="KrankspwnsLab";
        PlayerSettings.fullScreenMode=FullScreenMode.Windowed;
        PlayerSettings.defaultScreenWidth=1280;
        PlayerSettings.defaultScreenHeight=720;
        PlayerSettings.resizableWindow=true;
        var build=BuildPipeline.BuildPlayer(new[]{Scene},System.Environment.GetEnvironmentVariable("VAULT_BUILD"),BuildTarget.StandaloneOSX,BuildOptions.None);
        GraphicsSettings.defaultRenderPipeline=baseline;
        QualitySettings.renderPipeline=baseline;
        AssetDatabase.SaveAssets();
        if(build.summary.result!=UnityEditor.Build.Reporting.BuildResult.Succeeded) throw new System.Exception("Build failed");
    }

    [MenuItem("Vault Rush/Open encounter")]
    static void Setup()
    {
        if (EditorApplication.isPlayingOrWillChangePlaymode) return;
        if (!Application.isBatchMode && (EditorApplication.isCompiling || EditorApplication.isUpdating))
        {
            EditorApplication.delayCall += Setup;
            return;
        }
        var pipeline = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>("Assets/VaultPipeline.asset");
        if (!pipeline)
        {
            var renderer = ScriptableObject.CreateInstance<UniversalRendererData>();
            AssetDatabase.CreateAsset(renderer, "Assets/VaultRenderer.asset");
            pipeline = UniversalRenderPipelineAsset.Create(renderer);
            pipeline.shadowDistance = 65;
            pipeline.msaaSampleCount = 4;
            AssetDatabase.CreateAsset(pipeline, "Assets/VaultPipeline.asset");
        }
        GraphicsSettings.defaultRenderPipeline = pipeline;
        QualitySettings.renderPipeline = pipeline;
        PlayerSettings.colorSpace = ColorSpace.Linear;
        AssetDatabase.SaveAssets();
        if (!Application.isBatchMode && UnityEngine.SceneManagement.SceneManager.GetActiveScene().isDirty) return;
        if (AssetDatabase.LoadAssetAtPath<SceneAsset>(Scene))
        {
            if (UnityEngine.SceneManagement.SceneManager.GetActiveScene().path == "") EditorSceneManager.OpenScene(Scene);
            return;
        }
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        new GameObject("Vault Rush").AddComponent<Encounter>();
        EditorSceneManager.SaveScene(scene, Scene);
        EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(Scene, true) };
    }
}
