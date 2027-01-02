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
        if(showing&&!reduce&&playingGuest!=null&&rowShow?.strike==playingGuest&&playingGuest.show!=null&&ShowTime<rowShow.fuse&&Time.frameCount%8==0)CrownSheets.Want(playingGuest.show.style,playingGuest.show.tier);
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
            int cell=Mathf.Clamp(Mathf.CeilToInt((seats.Length<=6?108:84)*dense/8)*8,160,Mathf.Min(400,4096/seats.Length));
            // The shader already writes screen tones, so eight bits are enough until they are darkened for IMGUI.
            travellerLight=new RenderTexture(cell*seats.Length,cell,24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Linear);
            travellerLight.antiAliasing=SystemInfo.GetRenderTextureSupportedMSAASampleCount(new RenderTextureDescriptor(cell*seats.Length,cell,RenderTextureFormat.ARGB32,24){msaaSamples=4})>=4?4:1;
            var deep=!GuiTone.Plain&&SystemInfo.SupportsRenderTextureFormat(RenderTextureFormat.ARGBHalf)?RenderTextureFormat.ARGBHalf:RenderTextureFormat.ARGB32;
            // IMGUI encodes every picture it draws, so this one must read back as light, not as screen tones.
            feltStrip=new RenderTexture(cell*seats.Length,cell,0,deep,GuiTone.Plain?RenderTextureReadWrite.sRGB:RenderTextureReadWrite.Linear);
            if(!travellerInk)travellerInk=new Material(Resources.Load<Shader>("CrownInk"));
            feltCamera.targetTexture=travellerLight;
            feltCamera.orthographicSize=FeltCell/2;
            feltCamera.transform.position=new Vector3(0,.8f+AvatarStudio.Tilt*8,-8);
            feltCamera.transform.rotation=Quaternion.LookRotation(new Vector3(0,-AvatarStudio.Tilt,1));
            feltPoses=new FeltPose[seats.Length];
            for(int i=0;i<seats.Length;i++)feltPoses[i]=new FeltPose();
        }
        for(int i=0;i<feltNodes.Count;i++)if(feltNodes[i])feltNodes[i].gameObject.layer=29;
        AvatarStudio.Shine();
        float now=Time.unscaledTime;
        for(int i=0;i<seats.Length;i++){
            var pose=feltPoses[i];var who=seats[i];
            float left=(i-(seats.Length-1)*.5f)*FeltCell;
            if(who.studio!=null)who.Sit(state.actors[i],pose.mood,now-pose.since,now+(i+1)*1.7f,pose.yaw,reduce,new Vector3(left-who.studio.middle,0,0));
        }
        try{feltCamera.Render();}
        finally{for(int i=0;i<feltNodes.Count;i++)if(feltNodes[i])feltNodes[i].gameObject.layer=feltLayers[i];}
        Graphics.Blit(travellerLight,feltStrip,travellerInk);
    }
    // One square of the strip, in the avatars' own units, and how each of them stands in it.
    const float FeltCell=1.792f*AvatarStudio.Room;
    sealed class FeltPose {public string mood="idle";public float since,yaw;}
    FeltPose[] feltPoses;
    // Only one opaque backdrop is visible at once. Reuse its buffer and
    // convert once per change, without touching card or avatar colours.
    Material surfaceInk;
    RenderTexture surfaceBuffer;
    Texture2D surfaceSource;
    void CrownSurface(string key){
        if(Event.current.type!=EventType.Repaint)return;
        var art=Web(key);
        if(!art){Backdrop();return;}
        wholePage=Wing>0;
        var area=new Rect(-Wing,0,844+2*Wing,390);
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
        DropStrip();beasts?.Close();beasts=null;sparks?.Close();sparks=null;
    }
    void DropStrip(){
        if(feltStrip){feltStrip.Release();Destroy(feltStrip);feltStrip=null;}
        if(travellerLight){travellerLight.Release();Destroy(travellerLight);travellerLight=null;}
    }
    Texture2D footShade;
    // A soft shadow under the feet.
    // yaw and mood are the web's (arFigure, battle.js).
    void FeltFigure(int i,float x,float foot,float size,float yaw=0,string mood="idle"){
        if(!feltStrip||feltSeats!=seats)return;
        if(Event.current.type==EventType.Repaint&&feltPoses!=null&&i<feltPoses.Length){
            var pose=feltPoses[i];pose.yaw=yaw;
            if(pose.mood!=mood){pose.mood=mood;pose.since=Time.unscaledTime;}
        }
        float n=seats.Length,wide=size*.793f*AvatarStudio.Room;
        SeatAt(i,new Vector2(x,foot-size*.45f),size);
        if(!footShade){
            footShade=new Texture2D(64,64,TextureFormat.RGBA32,false,true){wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
            for(int q=0;q<4096;q++){float dx=(q%64-31.5f)/32,dy=(q/64-31.5f)/32,d=Mathf.Clamp01(1-Mathf.Sqrt(dx*dx+dy*dy));footShade.SetPixel(q%64,q/64,new Color(1,1,1,Mathf.Min(1,d*1.7f)));}
            footShade.Apply();
        }
        Stamped(footShade,new Rect(x-size*.42f,foot-size*.1f,size*.84f,size*.17f),0x05040c,.62f);
        GUI.DrawTextureWithTexCoords(new Rect(x-wide/2,foot-.354f*size-wide/2,wide,wide),feltStrip,new Rect(i/n,0,1/n,1));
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
