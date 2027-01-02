#if UNITY_5_3_OR_NEWER
using System.Linq;
using System.Collections.Generic;
using UnityEngine;
public sealed partial class PartyTable {
    Camera platformCamera;
    RenderTexture travellerStrip,travellerLight;
    Material travellerInk;
    readonly List<Transform> feltNodes=new();
    readonly List<int> feltLayers=new();
    AvatarRig[] cachedSeats;
    void LateUpdate(){
        RenderStrike();
        if(state==null||!(state.activity is RevealPacket||TableRow()!=null&&Time.frameCount-tableFrame<=2)||seats==null||seats.Length==0||privacy.Hidden)return;
        if(!platformCamera){
            platformCamera=new GameObject("Podium players").AddComponent<Camera>();
            platformCamera.transform.SetParent(transform,false);platformCamera.enabled=false;
            platformCamera.clearFlags=CameraClearFlags.SolidColor;platformCamera.backgroundColor=Color.clear;
            platformCamera.orthographic=true;platformCamera.allowHDR=false;platformCamera.cullingMask=1<<29;
        }
        if(cachedSeats!=seats){
            cachedSeats=seats;
            feltNodes.Clear();feltLayers.Clear();
            foreach(var seat in seats)foreach(var part in seat.root.GetComponentsInChildren<Transform>(true)){
                feltNodes.Add(part);feltLayers.Add(part.gameObject.layer);
            }
            DropStrip();
            int width=seats.Length<=6?232:152;
            // Half floats, because eight bits band badly once the picture is darkened for IMGUI.
            var deep=SystemInfo.SupportsRenderTextureFormat(RenderTextureFormat.ARGBHalf)?RenderTextureFormat.ARGBHalf:RenderTextureFormat.ARGB32;
            int tall=Mathf.RoundToInt(width*2.26f/1.95f);
            travellerLight=new RenderTexture(width*seats.Length,tall,24,deep,RenderTextureReadWrite.Linear);
            travellerStrip=new RenderTexture(width*seats.Length,tall,0,deep,RenderTextureReadWrite.Linear);
            if(!travellerInk)travellerInk=new Material(Resources.Load<Shader>("CrownInk"));
            platformCamera.targetTexture=travellerLight;
            platformCamera.orthographicSize=1.13f*SeatScale;
            platformCamera.transform.position=new Vector3(0,.42f+SeatScale,-6);
        }
        if(reduce&&travellerStrip.IsCreated())return;
        for(int i=0;i<feltNodes.Count;i++)if(feltNodes[i])feltNodes[i].gameObject.layer=29;
        try{platformCamera.Render();}
        finally{for(int i=0;i<feltNodes.Count;i++)if(feltNodes[i])feltNodes[i].gameObject.layer=feltLayers[i];}
        Graphics.Blit(travellerLight,travellerStrip,travellerInk);
    }
    // Only one opaque backdrop is visible at once. Reuse its buffer and
    // convert once per change, without touching card or avatar colours.
    Material surfaceInk;
    RenderTexture surfaceBuffer;
    Texture2D surfaceSource;
    void CrownSurface(string key){
        if(Event.current.type!=EventType.Repaint)return;
        var art=Web(key);
        if(!art){Backdrop();return;}
        var area=new Rect(0,0,844,390);
        if(QualitySettings.activeColorSpace!=ColorSpace.Linear){
            GUI.DrawTexture(area,art,ScaleMode.StretchToFill);return;
        }
        if(surfaceSource!=art||!surfaceBuffer||!surfaceBuffer.IsCreated()){
            if(!surfaceInk)surfaceInk=new Material(Resources.Load<Shader>("CrownSurface"));
            if(surfaceBuffer&&(surfaceBuffer.width!=art.width||surfaceBuffer.height!=art.height))DropSurface();
            if(!surfaceBuffer){
                var format=SystemInfo.SupportsRenderTextureFormat(RenderTextureFormat.ARGBHalf)?
                    RenderTextureFormat.ARGBHalf:RenderTextureFormat.ARGB32;
                surfaceBuffer=new RenderTexture(art.width,art.height,0,format,RenderTextureReadWrite.Linear);
            }
            var old=RenderTexture.active;
            try{Graphics.Blit(art,surfaceBuffer,surfaceInk);surfaceSource=art;}
            finally{RenderTexture.active=old;}
        }
        GUI.DrawTexture(area,surfaceBuffer,ScaleMode.StretchToFill);
    }
    void DropSurface(){
        if(surfaceBuffer){surfaceBuffer.Release();Destroy(surfaceBuffer);surfaceBuffer=null;}
        surfaceSource=null;
    }
    void OnDisable(){
        if(surfaceInk){Destroy(surfaceInk);surfaceInk=null;}
        DropSurface();
        if(sceneBuffer){sceneBuffer.Release();Destroy(sceneBuffer);sceneBuffer=null;scenePicture=null;sceneKey=null;}
        cachedSeats=null;if(platformCamera)platformCamera.targetTexture=null;
        DropStrip();DropStrike();beasts?.Close();beasts=null;
    }
    void DropStrip(){
        if(travellerStrip){travellerStrip.Release();Destroy(travellerStrip);travellerStrip=null;}
        if(travellerLight){travellerLight.Release();Destroy(travellerLight);travellerLight=null;}
    }
    void Traveller(int i,float x,float foot,float size){
        if(!travellerStrip||cachedSeats!=seats)return;
        float n=seats.Length;
        Fill(new Rect(x-size*.32f,foot-size*.07f,size*.64f,size*.105f),0x090617,size*.06f,.55f);
        GUI.DrawTextureWithTexCoords(new Rect(x-size*.43f,foot-.94f*size,size*.86f,size),travellerStrip,new Rect(i/n,0,1/n,1));
    }
    // Never look up another player's private board. Opponent faces come exclusively
    // from the validated reveal packet, including partially opened rows.
    string MyFace(int index){
        if(!state.localRoom){var own=TableRow()?.own;return own!=null&&index>=0&&index<own.Length?own[index]:null;}
        var s=RoomWeb.Current?.state;
        var cards=s?.List("players")?.Find(p=>p.Text("id")==s.Text("meId")).List("board");
        if(cards==null||index<0||index>=cards.Count)return null;
        string face=cards[index].Text("c");
        return face=="?"?null:face;
    }
}
#endif
