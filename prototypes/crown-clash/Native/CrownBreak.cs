#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    // ---- the break after every third match (pendingBreak and syncMatchBreak in src/stage.js) ----
    string breakId;float breakAt;Texture2D breakArt;
    // True while the final page should wait behind it.
    bool MatchBreak(){
        string id=Table.Text("matchBreak");
        if(string.IsNullOrEmpty(id)||DrinkWaiting||playingGuest!=null||PlayerPrefs.GetString("crown.break","")==id&&breakId!=id)return false;
        float now=Time.unscaledTime;
        if(breakId!=id){
            if(now-nextCard<NextCard+.1f)return true;
            breakId=id;breakAt=now;PlayerPrefs.SetString("crown.break",id);PlayerPrefs.Save();
        }
        if(breakAt<0)return false;
        if(now-breakAt>5){breakAt=-1;return false;}
        if(!breakArt)breakArt=CrownArt("LastTrain");
        Fill(CrownAll,0x050b18,0,.93f);
        var box=new Rect(242,38,360,314);
        Fill(new Rect(box.x-1,box.y-1,362,316),0xa98656,19);Fill(box,0x10202f,18);
        if(breakArt&&Event.current.type==EventType.Repaint)GUI.DrawTexture(new Rect(box.x,box.y,360,95),breakArt,ScaleMode.ScaleAndCrop,true,0,Color.white,Vector4.zero,new Vector4(18,18,0,0));
        verbatim=true;Words(new Rect(box.x+10,155,340,18),Say("Ad · From our arcade").ToUpperInvariant(),12,0xffc476);verbatim=false;
        Words(new Rect(box.x+10,176,340,40),"Last Train",28,0xfff6e0);
        string pitch=Say("Board the night train. Find the traitor before the last stop.");
        int cut=pitch.Length>40?pitch.LastIndexOf(' ',Mathf.Min(pitch.Length-1,42)):-1;
        verbatim=true;Words(new Rect(box.x+10,cut<0?231:222,340,22),cut<0?pitch:pitch.Substring(0,cut),15,0xc5d4e6);if(cut>0)Words(new Rect(box.x+10,244,340,22),pitch.Substring(cut+1),15,0xc5d4e6);verbatim=false;
        var go=new Rect(263,284,318,47);
        Fill(go,0xf9b957,14);Sheen(go,0xffe6a5,14,1);Words(go,"Hall of Fame →",14,0x302017);
        float left=Mathf.Clamp01(1-(now-breakAt)/5);Fill(new Rect(422-159*left,338,318*left,2),0xffc476,1,.7f);
        if(Hit(go))breakAt=-1;
        return true;
    }
}
#endif
