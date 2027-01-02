using UnityEngine;

// Phones, as the web game runs there: landscape only, the page's 60 frames a second and touch.
// Room mode and the Balanced look are chosen by Encounter (Application.isMobilePlatform), not here.
static class Phone
{
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void Prepare()
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        if(System.Uri.TryCreate(Application.absoluteURL,System.UriKind.Absolute,out var page)&&page.Port==3193)
            VaultServers.UseTestHost(page.Host);
#endif
        if(!Application.isMobilePlatform)return;
        // A test build carries the Mac's address on the same Wi-Fi and never plays on the live servers.
        var host=Resources.Load<TextAsset>("VaultTestHost");
        if(host&&!VaultServers.UseTestHost(host.text))Debug.LogError("Ignored a test server address that is not private");
        // Waiting in a lobby or watching a replay must not lock the phone and drop the player.
        Screen.sleepTimeout=SleepTimeout.NeverSleep;
        // Landscape either way round, never portrait. The build sets the same, this keeps it if a setting drifts.
#if !UNITY_WEBGL || UNITY_EDITOR
        Screen.autorotateToPortrait=false;
        Screen.autorotateToPortraitUpsideDown=false;
        Screen.autorotateToLandscapeLeft=true;
        Screen.autorotateToLandscapeRight=true;
        Screen.orientation=ScreenOrientation.AutoRotation;
#endif
        // Unity's phone default is 30. The web draws at the browser's 60 (Safari on iPhone holds 60).
        Application.targetFrameRate=60;
        // The lobby, entry card and menus read the mouse. Unity turns the first touch into it; keep that on,
        // and several touches for stick, aim and buttons together.
        Input.simulateMouseWithTouches=true;
        Input.multiTouchEnabled=true;
        // The same quality level the Mac's Balanced was checked at (Standalone uses Ultra), so LOD distances
        // and four-bone skinning match. Phones would otherwise start on Medium (LOD bias 0.7, two bones).
        int level=System.Array.IndexOf(QualitySettings.names,"Ultra");
        if(level>=0&&QualitySettings.GetQualityLevel()!=level)QualitySettings.SetQualityLevel(level,true);
        Debug.Log("Phone start: landscape, 60 FPS, quality "+QualitySettings.names[QualitySettings.GetQualityLevel()]+", safe area "+Screen.safeArea+", "+VaultServers.Label(VaultServers.PickLive(System.Environment.GetCommandLineArgs())));
    }
}
