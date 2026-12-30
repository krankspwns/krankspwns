using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEditor;
using UnityEditor.SceneManagement;

[InitializeOnLoad]
static class VaultSetup
{
    const string Scene = "Assets/Encounter.unity";

    static VaultSetup() => EditorApplication.delayCall += Setup;

    [MenuItem("Vault Rush/Open encounter")]
    static void Setup()
    {
        if (EditorApplication.isPlayingOrWillChangePlaymode || Application.isBatchMode) return;
        if (EditorApplication.isCompiling || EditorApplication.isUpdating)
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
        if (UnityEngine.SceneManagement.SceneManager.GetActiveScene().isDirty) return;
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
