using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using Debug = UnityEngine.Debug;

// Only when LiveKit's Unity SDK has been added (Tools/voice/add-livekit.sh): a Mac player needs the SDK's native
// library inside the app. hd-play-011's LiveKit retry found Unity left liblivekit_ffi.dylib out of the universal
// macOS app, and the player then failed with DllNotFoundException. This puts it in Contents/PlugIns, combining
// the SDK's arm64 and x86_64 copies with lipo when they come separately, and signs the library and app ad hoc,
// as the retry did by hand. Without the SDK, or for any other target, it does nothing.
sealed class VaultVoiceBuild : IPostprocessBuildWithReport
{
    const string Package = "io.livekit.livekit-sdk", Library = "liblivekit_ffi.dylib";
    public int callbackOrder => 100;

    public void OnPostprocessBuild(BuildReport report)
    {
        if (report.summary.platform != BuildTarget.StandaloneOSX) return;
        var info = UnityEditor.PackageManager.PackageInfo.FindForAssetPath("Packages/" + Package);
        if (info == null || string.IsNullOrEmpty(info.resolvedPath)) return;
        string app = report.summary.outputPath;
        if (!app.EndsWith(".app", StringComparison.OrdinalIgnoreCase) || !Directory.Exists(app)) return;
        string plugins = Path.Combine(app, "Contents", "PlugIns"), target = Path.Combine(plugins, Library);
        if (File.Exists(target)) { Sign(target, app); return; }
        var found = Directory.GetFiles(info.resolvedPath, Library, SearchOption.AllDirectories)
            .Where(p => p.Contains("mac", StringComparison.OrdinalIgnoreCase) || p.Contains("osx", StringComparison.OrdinalIgnoreCase) || p.Contains("darwin", StringComparison.OrdinalIgnoreCase))
            .ToArray();
        string arm = found.FirstOrDefault(p => p.Contains("arm64") || p.Contains("aarch64"));
        string intel = found.FirstOrDefault(p => p.Contains("x86_64") || p.Contains("x64"));
        Directory.CreateDirectory(plugins);
        if (arm != null && intel != null && arm != intel) Run("lipo", $"-create \"{arm}\" \"{intel}\" -output \"{target}\"");
        else if (found.Length > 0) File.Copy(arm ?? intel ?? found[0], target, true);
        else throw new BuildFailedException("Voice: " + Library + " was not found in " + info.resolvedPath + ". Is Git LFS installed?");
        Sign(target, app);
        Debug.Log("Voice: put " + Library + " in " + plugins);
    }

    static void Sign(string library, string app)
    {
        Run("codesign", $"--force --sign - \"{library}\"");
        Run("codesign", $"--force --deep --sign - \"{app}\"");
    }

    static void Run(string tool, string args)
    {
        using var p = Process.Start(new ProcessStartInfo("/usr/bin/" + tool, args) { UseShellExecute = false, RedirectStandardError = true });
        string error = p.StandardError.ReadToEnd();
        p.WaitForExit();
        if (p.ExitCode != 0) throw new BuildFailedException("Voice: " + tool + " failed: " + error.Trim());
    }
}

#if UNITY_ANDROID
// LiveKit includes video code even in voice-only players. Keep camera access out
// of the merged manifest and let the game's Join Voice action request the mic.
sealed class VoiceAndroidPermissions : UnityEditor.Android.IPostGenerateGradleAndroidProject
{
    public int callbackOrder => 1000;
    public void OnPostGenerateGradleAndroidProject(string path)
    {
        var file = Path.Combine(path, "src/main/AndroidManifest.xml");
        var doc = System.Xml.Linq.XDocument.Load(file);
        System.Xml.Linq.XNamespace android = "http://schemas.android.com/apk/res/android";
        var root = doc.Root;
        foreach (var permission in root.Elements("uses-permission").Where(e =>
            (string)e.Attribute(android + "name") == "android.permission.CAMERA").ToList())
            permission.Remove();
        var app = root.Element("application") ?? throw new BuildFailedException("Missing Android application");
        const string flag = "unityplayer.SkipPermissionsDialog";
        var skip = app.Elements("meta-data").FirstOrDefault(e => (string)e.Attribute(android + "name") == flag);
        if (skip == null)
        {
            skip = new System.Xml.Linq.XElement("meta-data", new System.Xml.Linq.XAttribute(android + "name", flag));
            app.Add(skip);
        }
        skip.SetAttributeValue(android + "value", "true");
        doc.Save(file);
    }
}
#endif
