#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;

// The web tables' Switch game: the host moves everyone to another game, and
// every player's table follows with the same seat. Only games open to all
// players are offered, as on the web.
public sealed partial class PartyTable {
    const string SwitchSheet="Switch game";
    sealed class Stop{public string key,title,module,service;public int min,max;}
    static readonly Stop[] stops={
        new Stop{key="reckoning",title="Crown Clash",module="crown-clash",service="game",min=2,max=12},
        new Stop{key="last-train",title="Last Train",module="last-train",service="last-train",min=5,max=12},
    };
    string switchPick;
    RoomLink.Move strayMove;
    static List<object> RoomPeople(Dictionary<string,object> room)=>
        (room.List("players")??new List<object>()).Concat(room.List("observers")??new List<object>())
        .Where(p=>!p.Flag("departed")&&!p.Flag("kicked")&&!p.Flag("released")).ToList();
    bool CanSwitch(){
        var link=RoomWeb.Current;
        return state?.localRoom==true&&link?.state!=null&&link.IsHost&&RoomPeople(link.state).Count(p=>!p.Flag("bot"))>=2;
    }
    void OpenSwitch(){switchPick=null;ShowSheet(SwitchSheet);}
    void DrawSwitch(){
        Fill(new Rect(-400,-200,1644,790),0x030711,0,.78f);
        var box=new Rect(182,12,479,366);
        Fill(new Rect(box.x-1,box.y-1,box.width+2,box.height+2),0x4a4a60,15);Fill(box,0x161629,14);
        var to=stops.FirstOrDefault(s=>s.key==switchPick);
        Words(new Rect(200,30,380,40),to==null?"Switch game":"Switch to "+to.title+"?",20,0xf7f4ff,TextAnchor.MiddleLeft);
        if(WebButton(new Rect(607,31,36,36),"×",0x34344a,Ice,19,0x34344a)||Event.current.type==EventType.KeyDown&&Event.current.keyCode==KeyCode.Escape){sheet=null;strayMove=null;return;}
        var link=RoomWeb.Current;
        if(strayMove!=null){
            var stop=stops.FirstOrDefault(s=>s.key==strayMove.game);
            Words(new Rect(200,104,443,30),"Your room moved to "+(stop?.title??"another game")+".",15,0xf7f4ff);
            Words(new Rect(200,138,443,64),strayMove.seat.code,46,Cream);
            Words(new Rect(200,206,443,26),"Open that game and join with this code.",14,0xd0cfe0);
            if(WebButton(new Rect(302,252,240,46),Time.unscaledTime<copiedUntil?"Copied":"Copy room code",0x345582)){GUIUtility.systemCopyBuffer=strayMove.seat.code;copiedUntil=Time.unscaledTime+1.6f;}
            return;
        }
        if(link?.state==null||!CanSwitch()){sheet=null;return;}
        int people=RoomPeople(link.state).Count;
        if(to==null){
            Words(new Rect(200,80,443,28),"Bring everyone to another game. Only the host can switch.",14,0xe8e6f2,TextAnchor.MiddleLeft);
            float y=128;
            foreach(var stop in stops){
                if(stop.module==state.game)continue;
                bool fits=people<=stop.max;
                if(WebButton(new Rect(201,y,442,52),"",0x25384a,Ice,15,0x56737f)&&fits)switchPick=stop.key;
                Words(new Rect(213,y,230,52),stop.title,15,fits?0xfff3d6:0x8d93a5,TextAnchor.MiddleLeft);
                Words(new Rect(400,y,231,52),fits?stop.min+"\u2013"+stop.max+" players":"Fits up to "+stop.max+" players",12,0xe8e6f2,TextAnchor.MiddleRight);
                y+=62;
            }
            return;
        }
        string phase=link.state.Text("phase");
        bool live=phase!="lobby"&&phase!="finished";
        var lines=new List<string>(live?new[]{"This ends the current game without awarding unfinished results.","Everyone still in the room moves to a fresh lobby."}:new[]{"Everyone still in the room moves to a fresh lobby together."});
        lines.Add("Names, seats and Crowns stay with you. Game progress and roles reset.");
        lines.Add("The room code stays the same unless that game already uses it.");
        if(people<to.min)lines.Add(to.title+" needs "+to.min+" players to start. You can invite more friends there.");
        for(int i=0;i<lines.Count;i++)Words(new Rect(200,80+i*26,443,26),lines[i],13,0xe8e6f2,TextAnchor.MiddleLeft);
        Words(new Rect(200,80+lines.Count*26+4,443,26),link.error,13,0xff9a8f,TextAnchor.MiddleLeft);
        if(WebButton(new Rect(201,266,442,42),"Cancel",0x26263a,Ice,15))switchPick=null;
        if(WebButton(new Rect(201,318,442,46),link.busy?"Switching\u2026":"Switch everyone to "+to.title,0xe2c98e,Navy,15,0xffe9b8)&&!link.busy)
            link.Act("switchGame",new Dictionary<string,object>{["game"]=to.key,["version"]=(long)link.version,["confirm"]=true});
    }
    // Runs every frame. When the room has moved, open the other game with the same seat.
    void FollowRoom(){
        var move=RoomWeb.Current?.TakeMove();
        if(move==null)return;
        StopVoice();sheet=null;switchPick=null;
        var stop=stops.FirstOrDefault(s=>s.key==move.game);
        if(stop==null||!nativeGames.TryGetValue(stop.module,out var factory)){
            strayMove=move;ShowSheet(SwitchSheet);return;
        }
        RoomWeb.Hand(stop.service,move.seat);
        string look=state?.actors?.Length>0?state.actors[0]:null;
        local=factory(look);
        pending=local(-1);
        // Crown Clash keeps its room door on the settings page of a practice table.
        int door=Array.IndexOf(pending.options,"Online room"),setup=Array.IndexOf(pending.options,"Settings");
        if(door<0&&setup>=0){pending=local(setup);door=Array.IndexOf(pending.options,"Online room");}
        if(door>=0)pending=local(door);
        pending.arcade=menu!=null;
        waiting=false;
    }
}
#endif
