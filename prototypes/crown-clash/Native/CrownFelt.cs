#if UNITY_5_3_OR_NEWER
using System.Linq;
using System.Collections.Generic;
using UnityEngine;
public sealed partial class PartyTable {
    Camera feltCamera;
    RenderTexture feltStrip,travellerLight;
    Material travellerInk;
    readonly List<Transform> feltNodes=new();
    readonly List<int> feltLayers=new();
    AvatarRig[] feltSeats;
    // Mono compiles the scoring and timeline paths on first use. Exercise the
    // pure planner during setup, with private inputs and no room or RNG state.
#if ENABLE_MONO
    static System.Threading.Tasks.Task plannerWarm;
    static void WarmPlanner(){
        var cards=new[]{"3C","AS","AH","AD","3D","3H"}.Select(c=>new[]{c}).ToArray();
        var result=CrownArena.Score(0,new[]{0,1,2,3,4,5},cards,1);
        var plan=CrownArena.PlanReveal(result,"warm",1,1,new List<int>());
        CrownArena.PotSpans(plan);
        CrownArena.Spotlight(plan);
        CrownArena.Sounds(plan);
    }
#endif
    partial void CrownFrame(){
#if ENABLE_MONO
        if(state?.game=="crown-clash")plannerWarm??=System.Threading.Tasks.Task.Run(WarmPlanner);
#endif
        if(state?.game=="crown-clash"&&!reduce&&!dropShape){
            maskPixels??=Later.Run(AirPixels);
            if(maskPixels.IsCompletedSuccessfully)AirShapes();
        }
        // While cards are arranged there is time to spare: ready the creatures' brushwork and shader.
        if(state?.game=="crown-clash"&&!reduce&&(state.activity is CrownArrange||state.activity is CrownCalls))(beasts??=new CrownBeast()).Heat();
        if(state?.game!="crown-clash"||seats==null||seats.Length==0||privacy.Hidden)return;
        bool showing=state.activity is RevealPacket||TableRow()!=null&&Time.frameCount-tableFrame<=2;
        // Render the strip once while arranging, before its first visible frame.
        if(!showing&&(feltSeats==seats||seats.Length<2||!(state.activity is CrownArrange||state.activity is CrownCalls||state.phase=="dealt")))return;
        CollectStrikeSounds();
        if(showing&&!reduce&&playingGuest!=null&&rowShow?.strike==playingGuest&&ShowTime<rowShow.fuse&&System.Array.IndexOf(creatureStyles,playingGuest.show.style)>=0){
            var fight=playingGuest.show;
            if(rowShow.prepareFrame>=0&&Time.frameCount>=rowShow.prepareFrame){
                rowShow.prepareFrame=-1;
                (beasts??=new CrownBeast()).Warm(fight.style,fight.tier);
                PrepareStrikeSounds(rowShow.sounds.Select(cue=>cue.name));
            }else if(rowShow.prepareFrame<0){
                beasts?.Prepare();
                if(beasts!=null&&beasts.TakeBackdrop(out var art)){
                    sceneKey=fight.style+"-"+fight.tier;
                    scenePicture=ScenePaint(art);
                }
                if(fight.style=="shark")SeaShapes(fight.tier,true);
            }
        }
        if(!feltCamera){
            feltCamera=new GameObject("Podium players").AddComponent<Camera>();
            feltCamera.transform.SetParent(transform,false);feltCamera.enabled=false;
            feltCamera.clearFlags=CameraClearFlags.SolidColor;feltCamera.backgroundColor=Color.clear;
            feltCamera.orthographic=true;feltCamera.allowHDR=false;feltCamera.cullingMask=1<<29;
        }
        if(feltSeats!=seats){
            feltSeats=seats;
            feltNodes.Clear();feltLayers.Clear();
            foreach(var seat in seats)foreach(var part in seat.root.GetComponentsInChildren<Transform>(true)){
                feltNodes.Add(part);feltLayers.Add(part.gameObject.layer);
            }
            DropStrip();
            // As sharp as the screen shows them: a phone has three pixels to a point.
            float dense=Mathf.Min(Screen.width/844f,Screen.height/390f);
            int width=Mathf.Clamp(Mathf.CeilToInt((seats.Length<=6?80:60)*dense/8)*8,seats.Length<=6?232:152,Mathf.Min(360,4096/seats.Length));
            // Half floats, because eight bits band badly once the picture is darkened for IMGUI.
            var deep=SystemInfo.SupportsRenderTextureFormat(RenderTextureFormat.ARGBHalf)?RenderTextureFormat.ARGBHalf:RenderTextureFormat.ARGB32;
            int tall=Mathf.RoundToInt(width*2.26f/1.95f);
            travellerLight=new RenderTexture(width*seats.Length,tall,24,deep,RenderTextureReadWrite.Linear);
            travellerLight.antiAliasing=SystemInfo.GetRenderTextureSupportedMSAASampleCount(new RenderTextureDescriptor(width*seats.Length,tall,deep,24){msaaSamples=4})>=4?4:1;
            feltStrip=new RenderTexture(width*seats.Length,tall,0,deep,RenderTextureReadWrite.Linear);
            if(!travellerInk)travellerInk=new Material(Resources.Load<Shader>("CrownInk"));
            feltCamera.targetTexture=travellerLight;
            feltCamera.orthographicSize=1.13f*SeatScale;
            feltCamera.transform.position=new Vector3(0,.42f+SeatScale,-6);
        }
        if(reduce&&feltStrip.IsCreated())return;
        for(int i=0;i<feltNodes.Count;i++)if(feltNodes[i])feltNodes[i].gameObject.layer=29;
        if(feltTurns==null||feltTurns.Length!=seats.Length)feltTurns=new float[seats.Length];
        for(int i=0;i<seats.Length;i++)seats[i].root.Rotate(0,feltTurns[i],0,Space.World);
        try{feltCamera.Render();}
        finally{for(int i=0;i<seats.Length;i++)seats[i].root.Rotate(0,-feltTurns[i],0,Space.World);for(int i=0;i<feltNodes.Count;i++)if(feltNodes[i])feltNodes[i].gameObject.layer=feltLayers[i];}
        Graphics.Blit(travellerLight,feltStrip,travellerInk);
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
        if(GuiTone.Plain||QualitySettings.activeColorSpace!=ColorSpace.Linear){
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
    partial void CrownOff(){
        if(surfaceInk){Destroy(surfaceInk);surfaceInk=null;}
        DropSurface();
        if(sceneBuffer){sceneBuffer.Release();Destroy(sceneBuffer);sceneBuffer=null;scenePicture=null;sceneKey=null;}
        feltSeats=null;if(feltCamera)feltCamera.targetTexture=null;
        if(seaSheet){Destroy(seaSheet);seaSheet=null;}
        strikeSounds=null;
        if(dropShape)Destroy(dropShape);
        if(petalShape)Destroy(petalShape);
        if(sightShape)Destroy(sightShape);
        DropStrip();beasts?.Close();beasts=null;
    }
    void DropStrip(){
        if(feltStrip){feltStrip.Release();Destroy(feltStrip);feltStrip=null;}
        if(travellerLight){travellerLight.Release();Destroy(travellerLight);travellerLight=null;}
    }
    Texture2D footShade;
    // A soft shadow under the feet.
    // How far each traveller turns towards the middle, in the web's arFigure angles.
    float[] feltTurns;
    void FeltFigure(int i,float x,float foot,float size,float yaw=0){
        if(!feltStrip||feltSeats!=seats)return;
        if(feltTurns!=null&&i<feltTurns.Length)feltTurns[i]=-yaw*Mathf.Rad2Deg;
        float n=seats.Length;
        SeatAt(i,new Vector2(x,foot-size*.45f),size);
        if(!footShade){
            footShade=new Texture2D(64,64,TextureFormat.RGBA32,false,true){wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
            for(int q=0;q<4096;q++){float dx=(q%64-31.5f)/32,dy=(q/64-31.5f)/32,d=Mathf.Clamp01(1-Mathf.Sqrt(dx*dx+dy*dy));footShade.SetPixel(q%64,q/64,new Color(1,1,1,Mathf.Min(1,d*1.7f)));}
            footShade.Apply();
        }
        Stamped(footShade,new Rect(x-size*.42f,foot-size*.1f,size*.84f,size*.17f),0x05040c,.62f);
        GUI.DrawTextureWithTexCoords(new Rect(x-size*.43f,foot-.94f*size,size*.86f,size),feltStrip,new Rect(i/n,0,1/n,1));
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
