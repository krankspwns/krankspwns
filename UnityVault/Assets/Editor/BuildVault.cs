using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEditor.Build.Reporting;
using UnityEngine;
public static class BuildVault {
 public static void Run(){
    var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene);
    new GameObject("Island").AddComponent<Island>();
    EditorSceneManager.SaveScene(scene,"Assets/Island.unity");
    PlayerSettings.WebGL.compressionFormat=WebGLCompressionFormat.Disabled;
    PlayerSettings.WebGL.dataCaching=false;
    PlayerSettings.companyName="Game Room";
    PlayerSettings.productName="Vault Rush Prototype";
    var report=BuildPipeline.BuildPlayer(new[]{"Assets/Island.unity"},"Build",BuildTarget.WebGL,BuildOptions.None);
    if(report.summary.result!=BuildResult.Succeeded) throw new System.Exception("Web build failed");
 }
}
