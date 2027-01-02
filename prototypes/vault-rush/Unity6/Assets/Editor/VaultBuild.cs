using System;
using System.Collections.Generic;
using System.IO;
using System.Text.RegularExpressions;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;

// iPhone and Android players, set up as the web game runs on phones: landscape only, full screen into the
// safe area, touch, and the enhanced pipeline the Mac's interactive builds use (Encounter picks Balanced on phones).
// Batch mode, from the Mac:
//   Unity -batchmode -nographics -quit -projectPath Unity6 -buildTarget iOS -executeMethod VaultBuild.IOS
//   Unity -batchmode -nographics -quit -projectPath Unity6 -buildTarget Android -executeMethod VaultBuild.Android
// Tools/phones/build.sh wraps both. Everything comes from the environment and nothing secret is written:
//   VAULT_BUILD                output (an Xcode project folder for iOS, an .apk or .aab for Android)
//   VAULT_BUNDLE_ID            default com.krankspwns.vaultrush
//   VAULT_APP_NAME             default Vault Rush
//   VAULT_VERSION              default the project's bundle version
//   VAULT_BUILD_NUMBER         default 1 (iOS build number and Android version code)
//   VAULT_DEVELOPMENT=1        development player, for device logs and the profiler
//   VAULT_TEST_HOST            the Mac's private Wi-Fi address (192.168.x.x, 10.x.x.x or 172.16-31.x.x). The build then
//                              plays only on Tools/net/local.cjs --lan there. Without it the phone plays on the live servers.
//   VAULT_IOS_TEAM_ID          Apple team ID; with it Xcode signs automatically. Without it, pick the team in Xcode.
//   VAULT_ANDROID_BUNDLE=1     an .aab for Google Play instead of an .apk
//   VAULT_ANDROID_KEYSTORE, VAULT_ANDROID_KEYSTORE_PASS, VAULT_ANDROID_KEY_ALIAS, VAULT_ANDROID_KEY_PASS
//                              release signing. Without them Unity signs with its debug key, fine for a test phone.
// Every player setting changed here is put back afterwards, so the checkout keeps its committed settings.
static class VaultBuild
{
    const string Scene="Assets/Encounter.unity";
    const string TestAsset="Assets/Resources/VaultTestHost.txt"; // ignored by Git, and removed after the build
    const string DefaultId="com.krankspwns.vaultrush";

    [MenuItem("Vault Rush/Build iPhone (Xcode project)")]
    public static void IOS()=>Run(BuildTarget.iOS);
    [MenuItem("Vault Rush/Build Android")]
    public static void Android()=>Run(BuildTarget.Android);

    static string Env(string key,string fallback=null){var v=Environment.GetEnvironmentVariable(key);return string.IsNullOrEmpty(v)?fallback:v;}

    static readonly List<Action> undo=new();
    static void Set<T>(Func<T> get,Action<T> set,T value){var was=get();undo.Add(()=>set(was));set(value);}

    static void Run(BuildTarget target)
    {
        bool ios=target==BuildTarget.iOS;
        var named=ios?NamedBuildTarget.iOS:NamedBuildTarget.Android;
        var group=ios?BuildTargetGroup.iOS:BuildTargetGroup.Android;
        if(Application.isBatchMode&&EditorUserBuildSettings.activeBuildTarget!=target)
            Debug.LogWarning("Start Unity with -buildTarget "+(ios?"iOS":"Android")+" so scripts compile for the phone before this runs.");

        string id=Env("VAULT_BUNDLE_ID",DefaultId);
        if(!Regex.IsMatch(id,@"^[A-Za-z][A-Za-z0-9]*(\.[A-Za-z][A-Za-z0-9_]*)+$"))throw new Exception("VAULT_BUNDLE_ID must look like com.example.game (letters, digits, dots; no hyphens for Android)");
        string number=Env("VAULT_BUILD_NUMBER","1");
        if(!int.TryParse(number,out int code)||code<1)throw new Exception("VAULT_BUILD_NUMBER must be a whole number from 1");
        string project=Path.GetFullPath(Path.Combine(Application.dataPath,".."));
        string output=Env("VAULT_BUILD",Path.Combine(project,ios?"Builds/iOS":"Builds/Android/VaultRush."+(Env("VAULT_ANDROID_BUNDLE")=="1"?"aab":"apk")));
        output=Path.GetFullPath(output);
        if(ios?Directory.Exists(output)&&Directory.GetFileSystemEntries(output).Length>0:File.Exists(output))
            throw new Exception("Build output exists: choose a fresh path ("+output+")");
        Directory.CreateDirectory(Path.GetDirectoryName(output));

        string testHost=Env("VAULT_TEST_HOST");
        if(testHost!=null&&!VaultServers.PrivateHost(testHost))throw new Exception("VAULT_TEST_HOST must be a private IPv4 address");
        if(File.Exists(TestAsset))AssetDatabase.DeleteAsset(TestAsset); // left by a build that was killed

        undo.Clear();
        var pipelineWas=GraphicsSettings.defaultRenderPipeline;
        var qualityWas=QualitySettings.renderPipeline;
        BuildReport report;
        try{
            // The same pipeline asset as the Mac's interactive (plus) build. Encounter clones it at run time
            // and sets Balanced on phones: 2x MSAA, one cascade, hard shadows to 32 units.
            var pipeline=AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>("Assets/EnhancedPipeline.asset");
            if(!pipeline)pipeline=AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>("Assets/VaultPipeline.asset");
            if(!pipeline)throw new Exception("Missing Assets/EnhancedPipeline.asset and VaultPipeline.asset");
            GraphicsSettings.defaultRenderPipeline=pipeline;
            QualitySettings.renderPipeline=pipeline;

            if(testHost!=null){
                File.WriteAllText(TestAsset,testHost);
                AssetDatabase.ImportAsset(TestAsset,ImportAssetOptions.ForceSynchronousImport);
            }

            // Who the app is.
            Set(()=>PlayerSettings.productName,v=>PlayerSettings.productName=v,Env("VAULT_APP_NAME","Vault Rush"));
            Set(()=>PlayerSettings.GetApplicationIdentifier(named),v=>PlayerSettings.SetApplicationIdentifier(named,v),id);
            Set(()=>PlayerSettings.bundleVersion,v=>PlayerSettings.bundleVersion=v,Env("VAULT_VERSION",PlayerSettings.bundleVersion));

            // Landscape only, either way round, as the web's rotate prompt and the mobile app's lock have it.
            Set(()=>PlayerSettings.defaultInterfaceOrientation,v=>PlayerSettings.defaultInterfaceOrientation=v,UIOrientation.AutoRotation);
            Set(()=>PlayerSettings.allowedAutorotateToPortrait,v=>PlayerSettings.allowedAutorotateToPortrait=v,false);
            Set(()=>PlayerSettings.allowedAutorotateToPortraitUpsideDown,v=>PlayerSettings.allowedAutorotateToPortraitUpsideDown=v,false);
            Set(()=>PlayerSettings.allowedAutorotateToLandscapeLeft,v=>PlayerSettings.allowedAutorotateToLandscapeLeft=v,true);
            Set(()=>PlayerSettings.allowedAutorotateToLandscapeRight,v=>PlayerSettings.allowedAutorotateToLandscapeRight=v,true);
            Set(()=>PlayerSettings.useAnimatedAutorotation,v=>PlayerSettings.useAnimatedAutorotation=v,true);
            Set(()=>PlayerSettings.colorSpace,v=>PlayerSettings.colorSpace=v,ColorSpace.Linear);

            if(ios){
                // Xcode 27 rejects Unity 6.0’s default iOS 13 deployment target.
                Set(()=>PlayerSettings.iOS.targetOSVersionString,v=>PlayerSettings.iOS.targetOSVersionString=v,"15.0");
                Set(()=>PlayerSettings.iOS.buildNumber,v=>PlayerSettings.iOS.buildNumber=v,code.ToString());
                Set(()=>PlayerSettings.iOS.targetDevice,v=>PlayerSettings.iOS.targetDevice=v,iOSTargetDevice.iPhoneAndiPad);
                Set(()=>PlayerSettings.iOS.requiresFullScreen,v=>PlayerSettings.iOS.requiresFullScreen=v,true);
                // Drags that start at an edge, such as the stick and slide, reach the game before iOS's own swipes.
                Set(()=>PlayerSettings.iOS.deferSystemGesturesMode,v=>PlayerSettings.iOS.deferSystemGesturesMode=v,UnityEngine.iOS.SystemGestureDeferMode.All);
                Set(()=>PlayerSettings.statusBarHidden,v=>PlayerSettings.statusBarHidden=v,true);
                string team=Env("VAULT_IOS_TEAM_ID","");
                if(team!=""&&!Regex.IsMatch(team,"^[A-Z0-9]{10}$"))throw new Exception("VAULT_IOS_TEAM_ID must be the 10-character Apple team ID");
                Set(()=>PlayerSettings.iOS.appleDeveloperTeamID,v=>PlayerSettings.iOS.appleDeveloperTeamID=v,team);
                Set(()=>PlayerSettings.iOS.appleEnableAutomaticSigning,v=>PlayerSettings.iOS.appleEnableAutomaticSigning=v,team!="");
            }else{
                Set(()=>PlayerSettings.Android.bundleVersionCode,v=>PlayerSettings.Android.bundleVersionCode=v,code);
                Set(()=>PlayerSettings.GetScriptingBackend(named),v=>PlayerSettings.SetScriptingBackend(named,v),ScriptingImplementation.IL2CPP);
                Set(()=>PlayerSettings.Android.targetArchitectures,v=>PlayerSettings.Android.targetArchitectures=v,AndroidArchitecture.ARM64);
                // The room and account clients use HttpClient, which Unity doesn't detect as needing the network.
                Set(()=>PlayerSettings.Android.forceInternetPermission,v=>PlayerSettings.Android.forceInternetPermission=v,true);
                Set(()=>PlayerSettings.Android.startInFullscreen,v=>PlayerSettings.Android.startInFullscreen=v,true);
                // Draw under a cutout, as the web's viewport-fit=cover; the HUD keeps to Screen.safeArea.
                Set(()=>PlayerSettings.Android.renderOutsideSafeArea,v=>PlayerSettings.Android.renderOutsideSafeArea=v,true);
                Set(()=>EditorUserBuildSettings.buildAppBundle,v=>EditorUserBuildSettings.buildAppBundle=v,output.EndsWith(".aab",StringComparison.OrdinalIgnoreCase));
                string store=Env("VAULT_ANDROID_KEYSTORE","");
                if(store!=""){
                    store=Path.GetFullPath(store);
                    if(!File.Exists(store))throw new Exception("VAULT_ANDROID_KEYSTORE does not exist");
                    if(InsideCheckout(store,project))throw new Exception("Keep the keystore outside the checkout");
                    string storePass=Env("VAULT_ANDROID_KEYSTORE_PASS"),alias=Env("VAULT_ANDROID_KEY_ALIAS"),aliasPass=Env("VAULT_ANDROID_KEY_PASS",storePass);
                    if(storePass==null||alias==null)throw new Exception("Release signing needs VAULT_ANDROID_KEYSTORE_PASS and VAULT_ANDROID_KEY_ALIAS too");
                    Set(()=>PlayerSettings.Android.useCustomKeystore,v=>PlayerSettings.Android.useCustomKeystore=v,true);
                    Set(()=>PlayerSettings.Android.keystoreName,v=>PlayerSettings.Android.keystoreName=v,store);
                    Set(()=>PlayerSettings.Android.keyaliasName,v=>PlayerSettings.Android.keyaliasName=v,alias);
                    // Unity keeps these two in memory only. They are cleared again below all the same.
                    Set(()=>PlayerSettings.Android.keystorePass,v=>PlayerSettings.Android.keystorePass=v,storePass);
                    Set(()=>PlayerSettings.Android.keyaliasPass,v=>PlayerSettings.Android.keyaliasPass=v,aliasPass);
                }else Set(()=>PlayerSettings.Android.useCustomKeystore,v=>PlayerSettings.Android.useCustomKeystore=v,false);
            }

            var options=Env("VAULT_DEVELOPMENT")=="1"?BuildOptions.Development:BuildOptions.None;
            Debug.Log("Vault phone build: "+target+" "+id+" "+PlayerSettings.bundleVersion+" ("+code+") pipeline "+pipeline.name+" servers "+(testHost==null?"LIVE":"test")+" -> "+output);
            report=BuildPipeline.BuildPlayer(new BuildPlayerOptions{scenes=new[]{Scene},locationPathName=output,target=target,targetGroup=group,options=options});
        }finally{
            for(int i=undo.Count-1;i>=0;i--)undo[i]();
            undo.Clear();
            if(testHost!=null)AssetDatabase.DeleteAsset(TestAsset);
            PlayerSettings.Android.keystorePass="";PlayerSettings.Android.keyaliasPass="";
            GraphicsSettings.defaultRenderPipeline=pipelineWas;
            QualitySettings.renderPipeline=qualityWas;
            AssetDatabase.SaveAssets();
        }
        var summary=report.summary;
        Debug.Log("Vault phone build "+summary.result+": "+summary.totalErrors+" errors, "+summary.totalWarnings+" warnings, "+(summary.totalSize/1048576)+" MiB, "+summary.totalTime);
        if(summary.result!=BuildResult.Succeeded)throw new Exception("Build failed");
        if(!Application.isBatchMode)EditorUtility.RevealInFinder(output);
    }

    // A keystore never goes in the repository: refuse one anywhere under the checkout's root.
    static bool InsideCheckout(string path,string project)
    {
        var dir=new DirectoryInfo(project);
        while(dir!=null&&!Directory.Exists(Path.Combine(dir.FullName,".git"))&&!File.Exists(Path.Combine(dir.FullName,".git")))dir=dir.Parent;
        string root=(dir??new DirectoryInfo(project)).FullName.TrimEnd(Path.DirectorySeparatorChar)+Path.DirectorySeparatorChar;
        return path.StartsWith(root,StringComparison.Ordinal);
    }
}
