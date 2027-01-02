#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using J=System.Collections.Generic.Dictionary<string,object>;

// Letters, team chat, a ghost's choices, the journey summary and a paused journey: one full page in the web's style.
// Anyone who can be chosen is shown by their portrait.
public sealed partial class PartyTable {
    float resumeUntil=-1,resumeNext=-1;
    Vector2 panelRead,panelPick;string panelKey;
    static readonly string[] WaysBack={"Back to table","Close letters","Back to night","Back to results","Back","Cancel"};
    bool PausedPage(){
        var s=Room;if(s==null||!s.Flag("paused"))return false;
        PanelBack();
        if(RailMenu(new Rect(789,9,40,40)))ShowSheet(MenuSheet);
        Glass(new Rect(386,92,72,72),3);Icon(new Rect(400,106,44,44),30);
        Bold(new Rect(122,178,600,44),"Journey paused",30,0xfff3d6,TextAnchor.MiddleCenter,true);
        Words(new Rect(122,222,600,26),Hosting?"Everyone waits until you resume.":"The host will resume the journey soon.",15,0xd3dae5);
        if(Hosting&&WebButton(new Rect(322,266,200,48),"Resume",0x8a6420,Ice,17,0xffdf9c))resumeUntil=Time.unscaledTime+4;
        // A tap that lands while another request is out, or just behind a step, is sent again rather than lost.
        if(Time.unscaledTime<resumeUntil&&Time.unscaledTime>resumeNext&&!RoomWeb.Current.busy&&RoomWeb.Current.Act("resume"))resumeNext=Time.unscaledTime+.6f;
        return true;
    }
    void PanelBack(){
        Fill(new Rect(0,0,844,390),0x0b1420);
        var art=Art(state.trainPhase is "night" or "settling"?"cabin":"lounge-room");if(art)GUI.DrawTexture(new Rect(0,0,844,390),art,ScaleMode.ScaleAndCrop);
        Fill(new Rect(0,0,844,390),0x07101e,0,.74f);
    }
    int FaceIn(string option){
        int best=-1,longest=0;
        for(int i=0;i<state.names.Length;i++){string n=state.names[i].Replace(" OUT","");if(n.Length>longest&&(option==n||option.EndsWith(" "+n))){best=i;longest=n.Length;}}
        return best;
    }
    bool TrainPanel(){
        bool tools=openTools==LegacyKey;
        if(state.options==null||!tools&&(state.map?.Length>0||state.cards!=null||state.balance!=null||state.activity!=null||state.names==null||state.names.Length==0||state.phase=="Choose your role"))return false;
        trainLegacyFrame=Time.frameCount;
        string key=LegacyKey+state.phase+state.editor;if(panelKey!=key){panelKey=key;panelRead=panelPick=Vector2.zero;}
        PanelBack();
        string title=state.phase??"";title=title.Length>0?char.ToUpperInvariant(title[0])+title.Substring(1):title;
        Bold(new Rect(22,8,600,42),tools?"More actions":title,23,0xfff0c4,TextAnchor.MiddleLeft,true);
        string back=WaysBack.FirstOrDefault(w=>FindChoice(w)>=0);
        var x=new Rect(789,9,40,40);
        if(tools||back!=null){
            Glass(x,2);Icon(new Rect(797,17,24,24),CROSS);
            if(Press(x)||Event.current.type==EventType.KeyDown&&Event.current.keyCode==KeyCode.Escape){if(tools)openTools=null;else Send(FindChoice(back));return true;}
        }else if(RailMenu(x))ShowSheet(state.localRoom?MenuSheet:"Settings");
        bool letters=state.phase=="Letterbox",team=state.phase=="Team chat";
        if(!letters&&!string.IsNullOrEmpty(state.secret)&&RoundButton(new Rect(741,9,40,40),BOOK)){privateScroll=Vector2.zero;privateOpen=true;BookPage(1);return true;}
        string text=state.detail??"";
        if(letters)text=text.Replace("Open Private card to read letters. ","")+(string.IsNullOrEmpty(state.secret)?"":"\n\n"+state.secret);
        else if(team)text=string.IsNullOrEmpty(state.journal?.teamLog)?"Nobody has written yet.":state.journal.teamLog;
        text=string.Join("\n",text.Split('\n').Where(l=>!System.Text.RegularExpressions.Regex.IsMatch(l,@"^\d+s left$")).Select(l=>Say(l.Replace("    /    "," · ").Replace("   /   "," · ")))).Trim();
        var picks=Enumerable.Range(0,state.options.Length).Where(i=>!WaysBack.Contains(state.options[i])&&i!=state.submitPlusOne-1&&!(state.options[i] is "Leave" or "Pause" or "Resume" or "Ghost climb")).ToArray();
        bool writing=state.draft!=null&&state.submitPlusOne>0&&state.submitPlusOne<=state.options.Length;
        float floor=writing?326:382;
        int rows=(picks.Length+3)/4;float need=rows*58,pickHigh=picks.Length==0?0:Mathf.Min(need,text.Length>160||letters?132:232);
        var read=new Rect(20,58,804,floor-58-(pickHigh>0?pickHigh+8:0));
        if(text.Length>0&&read.height>24){
            float tall=Tall(text,14,read.width-36)+18;
            if(!letters&&!team&&tall<read.height&&picks.Length>0){read.height=Mathf.Max(34,tall);pickHigh=Mathf.Min(need,floor-read.yMax-8);}
            Tile(read,0x14263b,0x3f5f78,14,.95f);
            var inside=new Rect(read.x+2,read.y+2,read.width-4,read.height-4);
            panelRead=Dragged(inside,panelRead,tall);
            GUI.BeginGroup(inside);Passage(new Rect(16,8-panelRead.y,read.width-36,tall),text,14,0xffffff);GUI.EndGroup();
        }else pickHigh=Mathf.Min(need,floor-58);
        if(picks.Length>0){
            var view=new Rect(20,(text.Length>0?read.yMax:50)+8,804,pickHigh);
            panelPick=Dragged(view,panelPick,need);
            GUI.BeginGroup(view);
            for(int i=0;i<picks.Length;i++){
                string option=state.options[picks[i]];int seat=FaceIn(option);
                var r=new Rect(i%4*202,i/4*58-panelPick.y,196,52);
                bool hit=WebButton(r,"",0x25364f,Ice,14,0x56708f);
                if(seat>=0)Portrait(r.x+27,r.y+26,38,seat);
                Bold(new Rect(r.x+(seat>=0?52:8),r.y,r.width-(seat>=0?58:16),52),option,14,0xffffff,seat>=0?TextAnchor.MiddleLeft:TextAnchor.MiddleCenter);
                if(hit&&!waiting){GUI.EndGroup();if(tools)openTools=null;Send(picks[i]);return true;}
            }
            GUI.EndGroup();
        }
        if(writing){
            bool enter=Event.current.type==EventType.KeyDown&&Event.current.character=='\n';
            state.draft=Field(new Rect(20,334,650,48),state.draft,state.draftLimit,state.draftLabel??"");
            bool ok=state.draft.Trim().Length>0;
            if((WebButton(new Rect(678,334,146,48),state.options[state.submitPlusOne-1],ok?0x8a6420:0x29344a,Ice,14,ok?0xffdf9c:0x454d62)||enter)&&ok&&!waiting)Send(state.submitPlusOne-1);
        }
        return true;
    }

    // ---- the turning model on a traveller's card ----
    Camera lookCamera;RenderTexture lookArt;int lookSeat=-1,lookShown=-1,lookFrame=-10;
    void ShowTraveller(){
        if(Time.frameCount-lookFrame>2||seats==null||lookSeat<0||lookSeat>=seats.Length){lookShown=-1;if(Time.frameCount-lookFrame>2)turned=0;return;}
        if(!lookCamera){
            lookCamera=new GameObject("Traveller card").AddComponent<Camera>();lookCamera.transform.SetParent(transform,false);lookCamera.enabled=false;
            lookCamera.clearFlags=CameraClearFlags.SolidColor;lookCamera.backgroundColor=Color.clear;lookCamera.orthographic=true;lookCamera.allowHDR=false;lookCamera.cullingMask=1<<29;
            lookArt=new RenderTexture(426,564,24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Linear){antiAliasing=4};lookCamera.targetTexture=lookArt;
        }
        var root=seats[lookSeat].root.transform;var turn=root.rotation;
        var parts=root.GetComponentsInChildren<Transform>(true);var layers=parts.Select(p=>p.gameObject.layer).ToArray();
        foreach(var p in parts)p.gameObject.layer=29;
        float before=Shader.GetGlobalFloat("_TrainStationPortrait");Shader.SetGlobalFloat("_TrainStationPortrait",1);
        try{
            root.rotation=Quaternion.Euler(0,turned,0)*turn;
            lookCamera.orthographicSize=1.2f*SeatScale;lookCamera.transform.position=root.position+new Vector3(0,1.02f*SeatScale,-6);lookCamera.transform.rotation=Quaternion.identity;
            lookCamera.Render();lookShown=lookSeat;
        }finally{root.rotation=turn;Shader.SetGlobalFloat("_TrainStationPortrait",before);for(int i=0;i<parts.Length;i++)parts[i].gameObject.layer=layers[i];}
    }
}
#endif
