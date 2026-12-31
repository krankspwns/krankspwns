using System;
using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

// The HD map is what players see. `-classicMap`, or VAULT_MAP=classic, keeps the older scenery for comparisons.
public partial class Encounter
{
    static readonly bool HdWanted=!Arg("-classicMap")&&Environment.GetEnvironmentVariable("VAULT_MAP")!="classic";
    public static bool HdOn=>Refined&&HdWanted;
    HdMap hd;
    readonly List<Vector3> crowd=new();
    int chased=-1; // the frame the follow camera last ran
    JToken dealtFrom;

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
    void HdDaylight(Light sun)
    {
        if(!HdOn)return;
        sun.transform.rotation=Quaternion.LookRotation(new Vector3(-HdMap.SunWeb.x,-HdMap.SunWeb.y,HdMap.SunWeb.z));
        var lens=view.GetUniversalAdditionalCameraData();
        lens.requiresColorTexture=true; // water and mist blend against it
        livePipeline.supportsCameraOpaqueTexture=true;
    }
    void LateUpdate()
    {
        DrawHd();
        if(Online&&!LabMode)RoomHUD();
    }
    void DrawHd()
    {
        if(hd==null||DrawStage())return;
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
        hd.Draw(view,aim,Shader.GetGlobalFloat("_RushTime"),Time.deltaTime,crowd);
    }
}
