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

    public static void BuildWeb()
    {
        Setup();
        const string source="Assets/WebLighting";
        if(!AssetDatabase.IsValidFolder(source))throw new System.Exception("Use the isolated build-web.sh staging script");
        var textures=System.IO.Directory.GetFiles(source,"*.jpg");
        const string bundles="Temp/WebLighting";
        System.IO.Directory.CreateDirectory(bundles);
        var jobs=System.Array.ConvertAll(textures,t=>new AssetBundleBuild{
            assetBundleName="tile-"+System.IO.Path.GetFileNameWithoutExtension(t),assetNames=new[]{t}});
        var manifest=BuildPipeline.BuildAssetBundles(bundles,jobs,
            BuildAssetBundleOptions.UncompressedAssetBundle,BuildTarget.WebGL);
        if(!manifest)throw new System.Exception("Lighting bundle failed");
        if(System.Environment.GetEnvironmentVariable("UNITY_WEB_LAN")=="1"){
            PlayerSettings.insecureHttpOption=InsecureHttpOption.AlwaysAllowed;
            PlayerSettings.WebGL.dataCaching=false;
        }
        // The browser loader stays up through the first rendered lobby frame.
        // Avoid a second splash between WASM startup and scene construction.
        PlayerSettings.SplashScreen.show=false;
        PlayerSettings.WebGL.compressionFormat=WebGLCompressionFormat.Gzip;
        // The same look as the Mac player: soft shadows, and two close cascades.
        // This project is a throwaway copy (build-web.sh), so nothing needs putting back.
        var look=(UniversalRenderPipelineAsset)GraphicsSettings.defaultRenderPipeline;
        var soft=new SerializedObject(look);
        soft.FindProperty("m_SoftShadowsSupported").boolValue=true;
        soft.ApplyModifiedPropertiesWithoutUndo();
        look.shadowDistance=42;look.shadowCascadeCount=2;
        AssetDatabase.SaveAssets();
        var report=BuildPipeline.BuildPlayer(new[]{Scene},System.Environment.GetEnvironmentVariable("VAULT_BUILD"),BuildTarget.WebGL,BuildOptions.None);
        if(report.summary.result!=UnityEditor.Build.Reporting.BuildResult.Succeeded)
            throw new System.Exception("Vault WebGL build failed");
        var output=System.Environment.GetEnvironmentVariable("VAULT_BUILD");
        foreach(var job in jobs)
            System.IO.File.Copy(bundles+"/"+job.assetBundleName,output+"/StreamingAssets/"+job.assetBundleName,true);
    }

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
        // Include URP's own post assets only in the new player. Restore the renderer on exit.
        var renderer=new SerializedObject(AssetDatabase.LoadAssetAtPath<UniversalRendererData>("Assets/VaultRenderer.asset"));
        var post=renderer.FindProperty("postProcessData");
        var original=post.objectReferenceValue;
        UnityEditor.Build.Reporting.BuildReport build;
        try {
        if(System.Environment.GetEnvironmentVariable("VAULT_PHASE6")=="1" && !original){
            post.objectReferenceValue=AssetDatabase.LoadAssetAtPath<PostProcessData>("Packages/com.unity.render-pipelines.universal/Runtime/Data/PostProcessData.asset");
            if(!post.objectReferenceValue)throw new System.Exception("Missing URP post data");
            renderer.ApplyModifiedPropertiesWithoutUndo();
            AssetDatabase.SaveAssets();
        }
        build=BuildPipeline.BuildPlayer(new[]{Scene},System.Environment.GetEnvironmentVariable("VAULT_BUILD"),BuildTarget.StandaloneOSX,BuildOptions.None);
        }finally{
        renderer.Update();
        renderer.FindProperty("postProcessData").objectReferenceValue=original;
        renderer.ApplyModifiedPropertiesWithoutUndo();
        GraphicsSettings.defaultRenderPipeline=baseline;
        QualitySettings.renderPipeline=baseline;
        AssetDatabase.SaveAssets();
        }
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
