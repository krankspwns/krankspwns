#if UNITY_5_3_OR_NEWER
using System.Linq;
using System.Collections.Generic;
using UnityEngine;
public sealed partial class PartyTable {
    bool consoleHidden;
    readonly HashSet<string> pickedRoles=new();
    static readonly string[][] roleGroups={
        new[]{"inspector","medic","trainee","conductor","porter","guard","steward","signalman"},
        new[]{"careful","brave","witness","speaker"},
        new[]{"blocker","forger","framer","silencer","smuggler"}
    };
    void OpenRoles(){
        pickedRoles.Clear();
        foreach(var m in RoomWeb.Current.state.List("mix")??new List<object>())pickedRoles.Add(m.Text("role"));
        if(!roleGroups[0].Any(pickedRoles.Contains))pickedRoles.Add("inspector");
        ShowSheet("Choose Roles");
    }
    partial void DrawTrainSheet(string current){
        var link=RoomWeb.Current;
        if(link?.state==null)return;
        if(current=="Journey"){
            int i=0;
            foreach(string name in state.options){
                if(!(name.StartsWith("Quick play ")||name.StartsWith("Open lounge ")||name.StartsWith("Speeches ")))continue;
                int p=i++;
                if(Choice(new Rect(178+249*(p%2),117+55*(p/2),239,45),name,name.StartsWith("Quick play ")?(name.EndsWith(" on")?"Switch to Full Journey":"Switch to Quick Journey"):name)){
                    sheet=null;return;
                }
            }
            return;
        }
        if(current!="Choose Roles")return;
        int n=state.names.Length,bad=n==5?1:n<10?2:3,good=n-bad,max=n==6?2:Mathf.Min(3,(good-1)/2);
        if(!link.IsHost||n<5||n>12){sheet=null;return;}
        for(int g=0;g<3;g++){
            var group=roleGroups[g];
            float pitch=494f/group.Length;
            for(int i=0;i<group.Length;i++){
                string key=group[i];
                var r=new Rect(175+i*pitch,105+g*53,pitch-3,49);
                bool selected=pickedRoles.Contains(key);
                if(WebButton(r,"",selected?0x20504a:0x222d43,Ice,12,selected?Mint:0x414a60)){
                    if(!pickedRoles.Remove(key))pickedRoles.Add(key);
                }
                PaintRole(key,new Rect(r.center.x-14,r.y+2,28,28));
                Words(new Rect(r.x,r.y+30,r.width,18),char.ToUpperInvariant(key[0])+key.Substring(1),11,selected?Mint:Ice);
            }
        }
        var crew=roleGroups[0].Where(pickedRoles.Contains).ToArray();
        var passengers=roleGroups[1].Where(pickedRoles.Contains).ToArray();
        var special=roleGroups[2].Where(pickedRoles.Contains).ToArray();
        var issue=crew.Length<1||crew.Length>max?"Choose 1 to "+max+" Crew in the top row.":
            max==1&&!(crew[0] is "inspector" or "medic" or "conductor" or "porter")?"Solo Crew needs Inspector, Medic, Conductor or Porter.":
            crew.Contains("trainee")&&!crew.Contains("medic")&&!crew.Contains("inspector")?"Trainee needs Inspector or Medic.":
            passengers.Length>good-crew.Length?"Remove a Passenger power.":
            special.Length>bad?"Remove a Saboteur power.":
            bad==1&&special.Contains("blocker")?"A lone Saboteur cannot be a Blocker.":null;
        Words(new Rect(174,265,497,28),issue??((good-crew.Length)+" Passengers   ·   "+crew.Length+" Crew   ·   "+bad+" Saboteurs"),14,issue==null?Mint:Cream);
        bool standard=WebButton(new Rect(180,298,229,42),"Recommended roles");
        bool apply=issue==null&&WebButton(new Rect(425,298,239,42),"Use These Roles",0x365983);
        if((standard||apply)&&!link.busy){
            var settings=new Dictionary<string,object>(link.state.Map("settings")??new Dictionary<string,object>());
            settings["autoShuffle"]=false;
            settings["roles"]=standard?null:new Dictionary<string,object>{{"crew",crew},{"passengers",passengers},{"bad",special}};
            if(link.Act("settings",settings))sheet=null;
        }
    }
}
#endif
