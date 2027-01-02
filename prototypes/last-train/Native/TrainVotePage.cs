#if UNITY_5_3_OR_NEWER
using System.Linq;
using System.Collections.Generic;
using UnityEngine;

// The web's page after the flight: who left, their team, and who voted for whom.
public sealed partial class PartyTable {
    Vector2 voteScroll;
    bool VotePage(Dictionary<string,object> s,int seconds){
        var last=s.List("history")?.LastOrDefault();
        var people=s.List("players");
        if(last==null||people==null||state.trainIds==null)return false;
        var outs=last.List("outs")??new List<object>();
        int Seat(string id)=>System.Array.IndexOf(state.trainIds,id);
        string Who(string id){var p=people.Find(q=>q.Text("id")==id);return p==null?"Former traveller":p.Text("name");}
        void Head(float x,float y,float size,string id){int seat=Seat(id);if(seat>=0)Portrait(x,y,size,seat);else{Fill(new Rect(x-size/2,y-size/2,size,size),0x33465c,size/2);Words(new Rect(x-size/2,y-size/2,size,size),"—",11);}}
        Fill(new Rect(0,0,844,390),0x0b1420);
        Bold(new Rect(20,8,560,32),outs.Count>0?"One player leaves the train.":"No one leaves this time.",23,0xffffff,TextAnchor.MiddleLeft);
        Words(new Rect(20,39,560,20),"Their team is revealed. Their role stays secret until the end.",12,0xd6dfe8,TextAnchor.MiddleLeft);
        var ring=new Rect(722,8,48,48);Fill(ring,0xff7288,24);Fill(new Rect(724,10,44,44),0x1a1a26,22);
        Bold(new Rect(722,12,48,26),seconds.ToString("00"),16,0xff9aa8);Words(new Rect(722,33,48,12),"SECONDS",7,0xffc2cb);
        // The lounge with everyone's place in it.
        var room=new Rect(16,70,402,212);
        Fill(new Rect(15,69,404,214),0x775735,12);
        var art=Art("lounge-room");if(art)GUI.DrawTexture(room,art,ScaleMode.ScaleAndCrop,true,0,Color.white,0,11);
        int n=state.names.Length,across=n>8?6:4;
        for(int i=0;i<n;i++){
            var p=people.Find(q=>q.Text("id")==state.trainIds[i]);bool gone=!p.Flag("alive");
            int rows=(n+across-1)/across,row=i/across;
            float x=16+402f*(i%across+.5f)/across,y=70+212f*(row+.5f)/rows-8;
            Portrait(x,y,38,i);
            if(gone)Fill(new Rect(x-19,y-19,38,38),0x0b1420,19,.55f);
            Fill(new Rect(x-35,y+20,70,26),0x0b1526,7,.86f);
            Bold(new Rect(x-34,y+20,68,15),state.names[i].Replace(" OUT",""),11);
            Words(new Rect(x-34,y+33,68,12),gone?"OUT":"ON BOARD",8,gone?0xff9aa8:0xb9c6d4);
            if(gone){var old=GUI.matrix;GUI.matrix=old*Matrix4x4.TRS(new Vector3(x,y),Quaternion.Euler(0,0,-9),Vector3.one);Fill(new Rect(-21,-9,42,18),0xff7288,4);Fill(new Rect(-20,-8,40,16),0x3a1420,3);Bold(new Rect(-21,-9,42,18),"OUT",11,0xffc2cb);GUI.matrix=old;}
        }
        // Who is out.
        Tile(new Rect(428,70,304,254),0x1b3144,0x3f5f78,12);
        float at=80;
        if(outs.Count==0){Bold(new Rect(442,at+8,276,24),"Everyone is still aboard.",16);Words(new Rect(442,at+32,276,18),"Nobody left the train this time.",12,0xd6dfe8);at+=66;}
        foreach(var o in outs.Take(1)){
            bool bad=o.Text("alignment")=="bad";
            Tile(new Rect(438,at,284,70),0x1f4256,bad?0xff7288:0x57d9a0,10);
            Head(474,at+35,50,o.Text("id"));
            Bold(new Rect(508,at+5,206,24),Who(o.Text("id"))+" is out",16,0xffffff,TextAnchor.MiddleLeft);
            if(o.Has("alignment"))Bold(new Rect(508,at+27,206,14),bad?"BAD":"GOOD",11,bad?0xff9aa8:0x8ff5c4,TextAnchor.MiddleLeft);
            Words(new Rect(508,at+40,210,14),"Their role stays secret until the",10,0xc7d3de,TextAnchor.MiddleLeft);Words(new Rect(508,at+52,210,14),"journey ends.",10,0xc7d3de,TextAnchor.MiddleLeft);
            at+=74;
            if(o.Text("id")!=s.Text("meId"))Words(new Rect(442,at,276,18),Who(o.Text("id"))+" may say a few last words…",11,0xc7d3de);
            at+=20;
            if(last.Text("reason")=="random"){Words(new Rect(438,at,284,18),"The re-vote tied. One tied player was chosen at random.",10,0xc7d3de);at+=20;}
        }
        var groups=(last.List("votes")??new List<object>()).GroupBy(v=>v.Text("targetId")??"")
            .Select(g=>(id:g.Key,votes:g.ToList(),total:g.Sum(v=>Mathf.Max(1,v.Int("weight"))))).OrderByDescending(g=>g.id.Length>0?g.total:-1).ToArray();
        var view=new Rect(438,at,288,320-at);
        float tall=(groups.Length+1)/2*78;
        voteScroll=GUI.BeginScrollView(view,voteScroll,new Rect(0,0,284,tall),false,false,GUIStyle.none,GUIStyle.none);
        for(int i=0;i<groups.Length;i++){
            var g=groups[i];float x=i%2*143,y=i/2*78;
            Tile(new Rect(x,y,140,72),0x152738,0x35516a,9);
            if(g.id.Length>0)Head(x+18,y+17,24,g.id);
            Bold(new Rect(x+(g.id.Length>0?33:8),y+6,62,22),g.id.Length>0?Who(g.id):"Skip",11,0xffffff,TextAnchor.MiddleLeft);
            Words(new Rect(x+82,y+6,54,22),g.id.Length>0?g.total+(g.total==1?" vote":" votes"):g.votes.Count+" skipped",10,0xffe3a0,TextAnchor.MiddleRight);
            Words(new Rect(x+8,y+29,80,12),g.id.Length>0?"VOTED BY":"SKIPPED",8,0xa9b8c8,TextAnchor.MiddleLeft);
            float step=Mathf.Min(24,124f/Mathf.Max(1,g.votes.Count));
            for(int k=0;k<g.votes.Count;k++)Head(x+19+k*step,y+55,22,g.votes[k].Text("id"));
        }
        GUI.EndScrollView();
        Fill(new Rect(0,338,844,52),0x1d3048);
        if(!string.IsNullOrEmpty(state.secret)){Bold(new Rect(322,346,200,34),"Show Role",15,0xffe3a0);if(Press(new Rect(0,338,844,52))){privateScroll=Vector2.zero;privateOpen=true;BookPage(0);return true;}}
        SideIcons(62);
        return true;
    }
    // The web's round buttons down the right edge: journal, letters and reactions.
    void SideIcons(float y){
        int mail=System.Array.FindIndex(state.options,o=>o.StartsWith("Letters")),react=FindChoice("Reactions");
        if(!string.IsNullOrEmpty(state.secret)){
            if(RoundButton(new Rect(789,y,40,40),BOOK)){privateScroll=Vector2.zero;privateOpen=true;BookPage(1);}
            y+=48;
        }
        if(mail>=0){if(RoundButton(new Rect(789,y,40,40),MAIL))Send(mail);y+=48;}
        if(react>=0){
            var r=new Rect(789,y,40,40);Glass(r,2);
            Fill(new Rect(r.x+8,r.y+8,24,24),0xffc83d,12);Fill(new Rect(r.x+14,r.y+15,3,5),0x4a2b0a,1.5f);Fill(new Rect(r.x+23,r.y+15,3,5),0x4a2b0a,1.5f);
            Fill(new Rect(r.x+13,r.y+22,14,6),0x7a2f12,3);Fill(new Rect(r.x+14,r.y+22,12,2),0xffffff,1);
            if(Press(r))Send(react);
        }
    }
}
#endif
