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
        Bold(new Rect(21,3,400,11),"ROUND "+s.Int("round")+" · THE GATHERING LOUNGE",8,0xf2ce86,TextAnchor.MiddleLeft);Words(new Rect(20,39,560,20),"Their team is revealed. Their role stays secret until the end.",12,0xd6dfe8,TextAnchor.MiddleLeft);
        if(seconds>=0){
        var ring=new Rect(722,8,48,48);Fill(ring,0xff7288,24);Fill(new Rect(724,10,44,44),0x1a1a26,22);
        Bold(new Rect(722,12,48,26),seconds.ToString("00"),16,0xff9aa8);Words(new Rect(722,33,48,12),"SECONDS",7,0xffc2cb);}
        // The lounge with everyone's place in it.
        var room=new Rect(16,70,402,212);
        Fill(new Rect(15,69,404,214),0x775735,12);
        var art=Art("lounge-room");if(art)GUI.DrawTexture(room,art,ScaleMode.ScaleAndCrop,true,0,Color.white,0,11);
        LoungeSeats(s,room);
        // Who is out.
        Tile(new Rect(428,70,304,254),0x1b3144,0x3f5f78,12);
        float at=80;
        if(outs.Count==0){
            Tile(new Rect(438,at,284,66),0x1d4643,0x3c9a76,12);Fill(new Rect(454,at+14,38,38),0x45cd8f,19);Bold(new Rect(454,at+14,38,38),"✓",22,0x0d2a22);
            Bold(new Rect(502,at+12,216,24),"Everyone is still aboard.",15,0xb9f5d8,TextAnchor.MiddleLeft);Words(new Rect(502,at+34,216,18),"Nobody left the train this time.",12,0x9fd9c0,TextAnchor.MiddleLeft);at+=76;}
        foreach(var o in outs.Take(1)){
            bool bad=o.Text("alignment")=="bad";
            Tile(new Rect(438,at,284,70),0x1f4256,bad?0xff7288:0x57d9a0,10);
            Head(474,at+35,50,o.Text("id"));
            Bold(new Rect(508,at+5,206,24),Who(o.Text("id"))+(Who(o.Text("id"))=="You"?" are out":" is out"),16,0xffffff,TextAnchor.MiddleLeft);
            if(o.Has("alignment"))Bold(new Rect(508,at+27,206,14),bad?"BAD":"GOOD",11,bad?0xff9aa8:0x8ff5c4,TextAnchor.MiddleLeft);
            Words(new Rect(508,at+40,210,14),"Their role stays secret until the",10,0xc7d3de,TextAnchor.MiddleLeft);Words(new Rect(508,at+52,210,14),"journey ends.",10,0xc7d3de,TextAnchor.MiddleLeft);
            at+=74;
            if(state.localRoom&&o.Text("id")!=s.Text("meId"))Words(new Rect(442,at,276,18),Who(o.Text("id"))+" may say a few last words…",11,0xc7d3de);
            at+=20;
            if(last.Text("reason")=="random"){Words(new Rect(438,at,284,18),"The re-vote tied. One tied player was chosen at random.",10,0xc7d3de);at+=20;}
        }
        var final=last.Map("lastWords");
        if(final!=null){Fill(new Rect(438,at,284,36),0x2a2f22,8);Bold(new Rect(446,at+2,268,13),"LAST WORDS · "+Who(final.Text("id")),9,0xf2ce86,TextAnchor.MiddleLeft);Words(new Rect(446,at+14,268,20),"“"+final.Text("text")+"”",12,0xffffff,TextAnchor.MiddleLeft);at+=42;}
        // The event of this round, when it changes what the page may show.
        string happening=s.Map("event").Text("key");
        if(happening=="sealed"){Words(new Rect(438,at,284,18),"Sealed ballots: who voted for whom is revealed at the end.",10,0xffe3a0);at+=20;}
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
        if(!state.localRoom){PracticeResultTools();return true;}
        if(!string.IsNullOrEmpty(state.secret)){Bold(new Rect(322,346,200,34),"Show Role",15,0xffe3a0);if(Press(new Rect(236,338,450,52))){BookPage(0);privateScroll=Vector2.zero;privateOpen=true;BookPage(0);return true;}}
        SideIcons(62);
        if(RailMenu(new Rect(789,12,40,40)))ShowSheet(MenuSheet);
        int go=FindChoice("Continue");if(go>=0&&WebButton(new Rect(700,344,132,40),"Continue",0x8a6420,Ice,14,0xffdf9c)&&!waiting)Send(go);
        if(MayLastWords(s)&&WebButton(new Rect(12,344,210,40),"Say your last words",0x8a6420,Ice,14,0xffdf9c))ShowSheet(WordsSheet);
        return true;
    }
    // The web's round buttons down the right edge: map, roles, journal, letters and reactions.
    void SideIcons(float y,bool book=true){
        int mail=System.Array.FindIndex(state.options,o=>o.StartsWith("Letters")),react=FindChoice("Reactions");
        var s=RoomWeb.Current?.state;const float step=46;
        if(s?.List("players")?.Any(p=>p.Int("seat")>0)==true){if(RoundButton(new Rect(789,y,40,40),CHART)){ShowSheet(MapSheet);return;}y+=step;}
        if(s?.List("mix")?.Count>0){if(RoundButton(new Rect(789,y,40,40),ROLE)){pageScroll=Vector2.zero;openRule=null;ShowSheet(RolesSheet);return;}y+=step;}
        if(book&&(!string.IsNullOrEmpty(state.secret)||state.notebook!=null)){
            if(RoundButton(new Rect(789,y,40,40),BOOK)){privateScroll=Vector2.zero;privateOpen=true;BookPage(1);}
            y+=step;
        }
        if(mail>=0){if(RoundButton(new Rect(789,y,40,40),MAIL))Send(mail);y+=step;}
        if(react>=0&&RoundButton(new Rect(789,y,40,40),FACE)){if(state.localRoom)ShowSheet(TraySheet);else Send(react);}
    }
}
#endif
