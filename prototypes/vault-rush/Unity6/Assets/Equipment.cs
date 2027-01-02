using UnityEngine;
using System.Collections.Generic;

// Visual catalog only. Ownership, ammo and effective slots always come from the gateway.
static class Equipment {
    public static readonly Dictionary<string,string> Socket=new(){
        {"hammer","HandSocket_R"},{"spear","HandSocket_R"},{"bomb","HandSocket_R"},
        {"net","HandSocket_R"},{"mine","HandSocket_R"},{"rocket","BackSocket"},
        {"hook","HandSocket_R"},{"bubble","HandSocket_L"},{"magnet","HandSocket_L"},{"medkit","HandSocket_R"}
    };
    static readonly HashSet<string> ready=new(){"fox","panda","rabbit"};
    public static string Body(string id,string accessory){
        // Select only the appearance assigned to the seat. A baked variant cannot grant an item.
        if(!string.IsNullOrEmpty(accessory)&&!string.IsNullOrEmpty(id)&&accessory.Length<32&&
           System.Text.RegularExpressions.Regex.IsMatch(id+"+"+accessory,@"^[a-z0-9_-]+\+[a-z0-9_-]+$")){
            string fitted="Roster/"+id+"+"+accessory; // only for looks baked in one piece
            if(Resources.Load<TextAsset>(fitted))return fitted;
        }
        if(string.IsNullOrEmpty(id)||id.Length>32)return "fox";
        foreach(char c in id)if(!(c>='a'&&c<='z'||c>='0'&&c<='9'||c=='_'))return "fox";
#if UNITY_WEBGL && !UNITY_EDITOR
        if(VaultBrowser.Files.ContainsKey("Roster/"+id))return "Roster/"+id;
#endif
        if(Resources.Load<TextAsset>("Roster/"+id))return "Roster/"+id;
        if(ready.Contains(id))return id;
        return "fox";
    }
}
