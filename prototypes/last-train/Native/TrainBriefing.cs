#if UNITY_5_3_OR_NEWER
using System;
using System.Linq;
using UnityEngine;

public sealed partial class PartyTable {
    public partial class View {
        // Public composition only. Never retain the association between a seat and its role.
        [NonSerialized] internal string[] briefing;
    }
    // Sprite positions match ROLE_ART and ADDITIONAL_ROLE_ART in public/last-train.js.
    static readonly string[] rolesArt={"passenger","careful","brave","witness","speaker","inspector","medic","trainee","saboteur","blocker","steward","forger",
        "conductor","porter","guard","signalman","framer","silencer","smuggler"};
    Texture2D mainRoles,extraRoles;
    partial void DrawBriefing(ref bool drawn){
        if(state.briefing==null||state.briefing.Length==0||state.briefing.Length>12)return;
        mainRoles??=Resources.Load<Texture2D>("TrainArt/roles");
        extraRoles??=Resources.Load<Texture2D>("TrainArt/roles-additional");
        if(!mainRoles||!extraRoles)return;
        var groups=state.briefing.GroupBy(k=>k).OrderBy(g=>Array.IndexOf(rolesArt,g.Key)).ToArray();
        if(groups.Any(g=>Array.IndexOf(rolesArt,g.Key)<0))return;
        float pitch=Mathf.Min(172,1180f/groups.Length);
        for(int i=0;i<groups.Length;i++){
            var g=groups[i];int k=Array.IndexOf(rolesArt,g.Key);
            float x=640+(i-groups.Length*.5f)*pitch;
            bool bad=k==8||k==9||k==11||k>=16;
            int row=k%12,rows=k<12?3:2;
            float size=Mathf.Min(116,pitch-10);
            Box(new Rect(x+3,372,pitch-6,173),bad?new Color(.38f,.08f,.13f):new Color(.035f,.23f,.21f));
            GUI.DrawTextureWithTexCoords(new Rect(x+(pitch-size)/2,377,size,size),k<12?mainRoles:extraRoles,
                new Rect(row%4*.25f,1-(row/4+1f)/rows,.25f,1f/rows));
            string name=char.ToUpperInvariant(g.Key[0])+g.Key.Substring(1);
            Label(new Rect(x,493,pitch,26),name,pitch<125?17:21,Color.white);
            Label(new Rect(x,518,pitch,23),(bad?"Saboteurs":k<5?"Passengers":"Crew")+(g.Count()>1?" ×"+g.Count():""),16,Gold);
        }
        drawn=true;
    }
}
#endif
