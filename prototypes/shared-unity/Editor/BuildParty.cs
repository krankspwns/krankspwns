using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEditor.Build.Reporting;
using UnityEngine;
public static class BuildParty {
 public static void Build(){
    string game=System.Environment.GetEnvironmentVariable("PARTY_GAME");
    string service=System.Environment.GetEnvironmentVariable("PARTY_BUILD_ROOMS_ORIGIN");
    if(System.IO.File.Exists("Assets/Resources/PartyRooms.txt"))throw new UnityEditor.Build.BuildFailedException("Use a fresh build directory to avoid retaining an old room service.");
    if(!string.IsNullOrEmpty(service)){
        var origin=RoomService.Origin(service);
        if(origin==null)throw new UnityEditor.Build.BuildFailedException("Expected a non-loopback HTTPS room origin without a path or credentials.");
        const string asset="Assets/Resources/PartyRooms.txt";
        System.IO.Directory.CreateDirectory("Assets/Resources");
        System.IO.File.WriteAllText(asset,origin);
        AssetDatabase.ImportAsset(asset,ImportAssetOptions.ForceSynchronousImport);
    }
    PlayerSettings.productName=game;
    PlayerSettings.colorSpace=ColorSpace.Linear;
    PlayerSettings.runInBackground=true;
    var target=EditorUserBuildSettings.activeBuildTarget;
    string path="Output/"+game+".app";
    if(target==BuildTarget.iOS||target==BuildTarget.Android){
        if(game!="crown-clash"&&game!="last-train")throw new System.Exception("Unsupported phone game");
        var platform=target==BuildTarget.iOS?UnityEditor.Build.NamedBuildTarget.iOS:UnityEditor.Build.NamedBuildTarget.Android;
        PlayerSettings.SetApplicationIdentifier(platform,"com.krankspwns."+game.Replace("-","")+".lab");
        PlayerSettings.defaultInterfaceOrientation=UIOrientation.AutoRotation;
        PlayerSettings.allowedAutorotateToPortrait=false;
        PlayerSettings.allowedAutorotateToPortraitUpsideDown=false;
        PlayerSettings.allowedAutorotateToLandscapeLeft=true;
        PlayerSettings.allowedAutorotateToLandscapeRight=true;
        PlayerSettings.SetScriptingBackend(platform,ScriptingImplementation.IL2CPP);
        // Xcode 27 rejects Unity 6.0’s default iOS 13 deployment target.
        if(target==BuildTarget.iOS){
            PlayerSettings.iOS.targetOSVersionString="15.0";
            PlayerSettings.iOS.applicationDisplayName=game=="crown-clash"?"Crown Clash":"Last Train";
            PlayerSettings.iOS.requiresFullScreen=true;
            PlayerSettings.statusBarHidden=true;
            // Cards dragged from the bottom edge reach the game before the swipe home.
            PlayerSettings.iOS.deferSystemGesturesMode=UnityEngine.iOS.SystemGestureDeferMode.All;
        }
        if(target==BuildTarget.Android){
            PlayerSettings.Android.targetArchitectures=AndroidArchitecture.ARM64;
            PlayerSettings.Android.useCustomKeystore=false;
            EditorUserBuildSettings.buildAppBundle=false;
        }
        path=target==BuildTarget.iOS?"Output/"+game+"-Xcode":"Output/"+game+".apk";
    }else if(target==BuildTarget.WebGL){
        path="Output/"+game;
        if(System.Environment.GetEnvironmentVariable("UNITY_WEB_LAN")=="1"){
            PlayerSettings.insecureHttpOption=InsecureHttpOption.AlwaysAllowed;
            PlayerSettings.WebGL.dataCaching=false;
        }
        PlayerSettings.WebGL.compressionFormat=WebGLCompressionFormat.Gzip;
    }else if(target!=BuildTarget.StandaloneOSX)throw new System.Exception("Unsupported build target");
#if PARTY_VOICE
    PlayerSettings.iOS.microphoneUsageDescription="Speak on a live call or record a timed speech for your room when you choose Record.";
    PlayerSettings.iOS.cameraUsageDescription="The voice library includes camera support. This game only uses audio.";
#endif
    var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
    new GameObject("Table").AddComponent<PartyTable>();
    if(!EditorSceneManager.SaveScene(scene,"Assets/Table.unity")) throw new System.Exception("Scene");
    var report=BuildPipeline.BuildPlayer(new[]{"Assets/Table.unity"},path,target,BuildOptions.None);
    Debug.Log($"Party build {game} {target} {report.summary.result} errors={report.summary.totalErrors} warnings={report.summary.totalWarnings}");
    if(report.summary.result!=BuildResult.Succeeded)throw new System.Exception("Player build failed");
 }
}
