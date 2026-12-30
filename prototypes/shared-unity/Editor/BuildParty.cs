using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEditor.Build.Reporting;
using UnityEngine;
public static class BuildParty {
 public static void Build(){
    string game=System.Environment.GetEnvironmentVariable("PARTY_GAME");
    PlayerSettings.productName=game;
    PlayerSettings.colorSpace=ColorSpace.Linear;
    PlayerSettings.runInBackground=true;
    var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
    new GameObject("Table").AddComponent<PartyTable>();
    if(!EditorSceneManager.SaveScene(scene,"Assets/Table.unity")) throw new System.Exception("Scene");
    var report=BuildPipeline.BuildPlayer(new[]{"Assets/Table.unity"},"Output/"+game+".app",
       BuildTarget.StandaloneOSX,BuildOptions.None);
    if(report.summary.result!=BuildResult.Succeeded)throw new System.Exception("Player build failed");
 }
}
