using System;
using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

// Players start on Classic. Tests can select a map explicitly.
public partial class Encounter
{
    // A launch flag decides for test runs: -classicMap or VAULT_MAP=classic, -hdMap or VAULT_MAP=hd.
    // Pilots and lab captures stay on HD, as the Mac's checks expect. Everyone else gets their last
    // pick, kept on this device as the web keeps vr-options, and starts on Classic as the web does.
    static readonly string MapFlag=Arg("-classicMap")?"classic":Arg("-hdMap")?"hd":Environment.GetEnvironmentVariable("VAULT_MAP") is "classic" or "hd"?Environment.GetEnvironmentVariable("VAULT_MAP"):null;
    static bool MapForced=>MapFlag!=null||automation!=""||LabMode;
    static bool? hdChoice;
    static bool HdWanted=>MapFlag!=null?MapFlag=="hd":automation!=""||LabMode||(hdChoice??=PlayerPrefs.GetString("vr-map","classic")=="hd");
#if UNITY_WEBGL && !UNITY_EDITOR
    internal static readonly Dictionary<string,Texture2D> WebTiles=new();
    static readonly string[] zones={"court","vault","verdant","verdant-mark","glacier","glacier-mark","astral","astral-mark","inferno","inferno-mark"};
    static bool prepared;
    bool downloading;
    string loadError,progress;
    public static bool HdOn=>Refined&&HdWanted&&prepared;
    System.Collections.IEnumerator GetLighting(){
        var timer=System.Diagnostics.Stopwatch.StartNew();
        downloading=true;loadError=null;progress="Loading HD…";
        var root=Application.streamingAssetsPath+"/";
        int n=0;
        foreach(string zone in zones){
            // Overlap the two mesh transfers with the first tile. Keep only one
            // large lighting bundle in flight so mobile memory stays bounded.
            using var main=MeshRequest(zone);
            using var far=MeshRequest(zone+"-far");
            foreach(string suffix in new[]{"-a","-l","-b"}){
                if(suffix=="-b"&&(zone=="court"||zone=="vault"))continue;
                string key=zone+suffix;
                progress="HD lighting "+(++n)+"/28";
                if(WebTiles.ContainsKey(key))continue;
                using var req=UnityEngine.Networking.UnityWebRequestAssetBundle.GetAssetBundle(root+"tile-"+key+".gz");
                req.timeout=30;
                yield return req.SendWebRequest();
                if(req.result!=UnityEngine.Networking.UnityWebRequest.Result.Success){Failed();yield break;}
                var bundle=UnityEngine.Networking.DownloadHandlerAssetBundle.GetContent(req);
                if(!bundle){Failed();yield break;}
                var load=bundle.LoadAssetAsync<Texture2D>("Assets/WebLighting/"+key+".jpg");
                yield return load;
                var tex=load.asset as Texture2D;
                bundle.Unload(false);
                if(!tex){Failed();yield break;}
                WebTiles[key]=tex;
            }
            if(main!=null){while(!main.isDone)yield return null;if(!Store(main,zone)){Failed();yield break;}}
            if(far!=null){while(!far.isDone)yield return null;if(!Store(far,zone+"-far")){Failed();yield break;}}
        }
        Debug.Log($"HD stage downloads {timer.ElapsedMilliseconds} ms");
        yield return null;
        var staged=new HdMap(staged:true);
        foreach(int step in staged.PrepareAreas()){
            progress=step==14?"Preparing HD shaders…":"Building HD "+step+"/13";
            yield return null;
        }
        // Allocate the higher resolution target away from the first HD draw.
        WebHdScale();
        yield return null;
        // Keep the current camera, room connection, controllers and colliders alive.
        foreach(var part in classicMap.root.GetComponentsInChildren<Renderer>(true))part.enabled=false;
        classicLooks?.DropSky();staged.TakeOver(); // its materials stay: the treasure uses them
        hd=staged;prepared=true;hdChoice=true;downloading=false;
        PlayerPrefs.SetString("vr-map","hd");PlayerPrefs.Save();
        RenderSettings.skybox=hd.Sky;
        HdDaylight(RenderSettings.sun);
        hd.Relight();dealtFrom=dealtSolids=null;
        Debug.Log($"HD ready {timer.ElapsedMilliseconds} ms, render scale {livePipeline.renderScale}");
        UnityEngine.Networking.UnityWebRequest MeshRequest(string key){
            if(VaultBrowser.Files.ContainsKey("HD/"+key))return null;
            var r=UnityEngine.Networking.UnityWebRequest.Get(root+key+".bytes");
            r.timeout=30;r.SendWebRequest();return r;
        }
        bool Store(UnityEngine.Networking.UnityWebRequest r,string key){
            if(r.result!=UnityEngine.Networking.UnityWebRequest.Result.Success)return false;
            VaultBrowser.Files["HD/"+key]=r.downloadHandler.data;
            return true;
        }
        void Failed(){downloading=false;loadError="HD unavailable. Tap to retry";}
    }
#else
    public static bool HdOn=>Refined&&HdWanted;
#endif
    // The room link and entry fields, kept across the reload a map switch needs.
    static VaultLink carried; static string carriedGuest,carriedCode;

    // Each look is built once, so switching reloads the scene. A seat in a room is kept, as on the web.
    void SwitchMap(bool toHd){
#if UNITY_WEBGL && !UNITY_EDITOR
        if(toHd&&hd==null){
            if(!downloading)StartCoroutine(GetLighting());
            return;
        }
#endif
        hdChoice=toHd;PlayerPrefs.SetString("vr-map",toHd?"hd":"classic");PlayerPrefs.Save();
        carried=link;link=null;carriedGuest=guest;carriedCode=joinCode;
        Cursor.lockState=CursorLockMode.None;
        UnityEngine.SceneManagement.SceneManager.LoadScene(0);
    }
    // The web's Map · Classic / Map · HD button. Off when a launch flag or the Classic lighting fixes the map.
    // True when it switched: the room link has gone to the next scene, so the caller draws nothing more (hd-play-005 M2).
    bool MapButton(float x,float y,float w,float h,float size=13){
        bool fixedMap=MapForced||!Refined;
#if UNITY_WEBGL && !UNITY_EDITOR
        if(downloading||loadError!=null){
            if(Press("glass",downloading?progress:loadError,x,y,w,h,size,downloading)&&!downloading)SwitchMap(true);
            return false;
        }
#endif
        if(!Swap(HdOn?"Map · HD":"Map · Classic",x,y,w,h,size,fixedMap))return false;
        SwitchMap(!HdOn);return true;
    }
    public static bool DressedPlayers=>HdOn||(!LabMode&&Refined&&(Arg("-room")||automation!=""||Application.isMobilePlatform));
    HdMap hd,classicLooks;
    HdMap Presentation=>hd??classicLooks;
    readonly List<Vector3> crowd=new();
    int chased=-1; // the frame the follow camera last ran
    JToken dealtFrom,dealtSolids;

    void LoadHd(VaultModel classic)
    {
        var watch=System.Diagnostics.Stopwatch.StartNew();
        // Its colliders and measurements stay. Only the old looks go.
        foreach(var part in classic.root.GetComponentsInChildren<Renderer>(true))part.enabled=false;
        hd=new HdMap();
        RenderSettings.skybox=hd.Sky;
        Debug.Log($"HD map ready in {watch.ElapsedMilliseconds} ms");
    }
    // The HD light is baked for one sun, so characters and their shadows must use it too.
#if UNITY_WEBGL && !UNITY_EDITOR
    void WebHdScale(){
        // Supersample small canvases only. Keep depth copies for water and mist
        // and never downscale a Retina canvas or override the performance preset.
        livePipeline.renderScale=GraphicsLook=="performance"?1:
            Mathf.Clamp(Mathf.Sqrt(1100000f/Mathf.Max(1f,(float)Screen.width*Screen.height)),1f,1.6f);
    }
#endif
    void HdDaylight(Light sun)
    {
        if(!HdOn){sun.transform.rotation=Quaternion.LookRotation(new Vector3(-ClassicSky.SunWeb.x,-ClassicSky.SunWeb.y,ClassicSky.SunWeb.z));return;}
        sun.transform.rotation=Quaternion.LookRotation(new Vector3(-HdMap.SunWeb.x,-HdMap.SunWeb.y,HdMap.SunWeb.z));
#if UNITY_WEBGL && !UNITY_EDITOR
        WebHdScale();
#endif
        var lens=view.GetUniversalAdditionalCameraData();
        lens.requiresColorTexture=true; // water and mist blend against it
        livePipeline.supportsCameraOpaqueTexture=true;
    }
    void LateUpdate()
    {
        if(building)return;
        DrawHd();
        if(Online&&!LabMode)RoomHUD();
    }
    void DrawHd()
    {
        if(Online&&lobby!=null&&(string)lobby["phase"]=="run"&&lobby["tricks"] is JArray deal&&deal.Count==4&&deal!=dealtSolids){dealtSolids=deal;DealIslands(deal.Select(x=>(int)x).ToArray());}
        if(Presentation==null||DrawStage())return;
        if(hd==null){
            // The same afternoon, gold and dusk as the web, by the time left.
            long rest=lobby!=null&&(string)lobby["phase"]=="run"?(lobby.Value<long?>("end")??long.MaxValue)-(link?.Clock??0):long.MaxValue;
            classicLooks.SetMood(rest>150000?0:rest>60000?1:2,rest==long.MaxValue?0:Time.deltaTime);
            Shader.SetGlobalFloat("_HdTime",Shader.GetGlobalFloat("_RushTime"));
            // The web draws the same treasure, chests, gear, guardians and effects on both maps.
            if(snapshot!=null&&lobby!=null&&(string)lobby["phase"]=="run"&&localRunner!=null)DrawRoomItems();
            else if(link==null&&inRoom)EntryGems();
            else{if(lobby!=null&&(string)lobby["phase"]=="lobby")WarmRoom();if(Online||inRoom)LobbyLights();}
            return;
        }
        crowd.Clear();
        foreach(var actor in Online?actors.Values:party.Concat(cast))if(actor!=null&&actor.root&&actor.root.gameObject.activeInHierarchy)crowd.Add(actor.root.position);
        int stage=0;
        if(Online&&lobby!=null&&(string)lobby["phase"]=="run"){
            long left=(lobby.Value<long?>("end")??long.MaxValue)-(link?.Clock??0);
            stage=left>150000?0:left>60000?1:2;
            if(lobby["tricks"] is JArray dealt&&dealt.Count==4&&dealt!=dealtFrom){dealtFrom=dealt;hd.Deal(dealt.Select(x=>(int)x).ToArray());}
        }
        hd.SetMood(stage,Online?Time.deltaTime:0);
        // Fixed lenses look at nothing in particular, so nothing opens up for them.
        var aim=Online&&Hands?view.transform.position:Online&&localRunner!=null&&actors.TryGetValue(link?.id??"",out var me)?me.root.position+Vector3.up:chased==Time.frameCount?cameraFocus:view.transform.position;
        if(Online&&snapshot!=null&&lobby!=null&&(string)lobby["phase"]=="run"&&localRunner!=null)DrawRoomItems();
        else if(link==null&&inRoom)EntryGems();
        else if(Online&&lobby!=null&&(string)lobby["phase"]=="lobby")WarmRoom(); // HdRoom.cs: build the match's shaders during the lobby
        hd.Draw(view,aim,Shader.GetGlobalFloat("_RushTime"),Time.deltaTime,crowd);
    }
}
