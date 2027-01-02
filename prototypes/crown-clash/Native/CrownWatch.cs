#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using J=System.Collections.Generic.Dictionary<string,object>;

// Someone who joined mid-round watches (src/game.js), the arranging clock, and the drinks between rows (src/results.js).
public sealed partial class PartyTable {
    bool Watching=>Table!=null&&MySeat()is J me&&me.Flag("spectator");
    void WatchPage(){
        var s=Table;var people=s.List("players").Where(p=>!p.Flag("spectator")&&!p.Flag("departed")).ToList();
        Tile(new Rect(14,203,816,180),0x20263a,0x394055,14);
        var w=s.Map("predWin");bool calls=w!=null&&RoomWeb.Current.ServerNow()<w.Long("until");
        CrownIcon(new Rect(36,218,44,44),EYE);
        if(Watching){
            Bold(new Rect(96,212,660,26),"You’re watching this round",18,0xf4ead2,TextAnchor.MiddleLeft);
            Passage(new Rect(96,238,670,40),"You joined while a game was in progress. You can follow along below — the host will deal you in when the next round starts.",12,0xc9c6c0);
        }else Bold(new Rect(96,212,660,50),"Waiting for the next round…",18,0xf4ead2,TextAnchor.MiddleLeft);
        string line=calls?s.Int("predN")+" of "+people.Count+" have called · "+Mathf.CeilToInt((w.Long("until")-RoomWeb.Current.ServerNow())/1000f)+"s":people.Count(p=>p.Flag("ready"))+"/"+people.Count+" Ready";
        Bold(new Rect(96,276,400,20),line,13,0x8fe0ae,TextAnchor.MiddleLeft);
        // Every seat's seven places, turned down.
        int n=people.Count,cols=Mathf.Min(6,Mathf.Max(1,n)),rows=(n+cols-1)/cols;float wide=752f/cols,high=rows>1?40:76;
        for(int i=0;i<n;i++){
            var r=new Rect(28+i%cols*wide,300+i/cols*high,wide-6,high-4);bool ready=people[i].Flag("ready");
            Pane(r,ready?0x24493f:0x2b3048,ready?0x6fcf97:0x46506e,9);PersonFace(r.x+19,r.y+(rows>1?18:20),28,people[i]);
            verbatim=true;Bold(new Rect(r.x+36,r.y+(rows>1?0:6),r.width-40,rows>1?high-4:28),people[i].Text("name"),12,0xffffff,TextAnchor.MiddleLeft);verbatim=false;
            if(rows==1){int placed=people[i].List("board")?.Count(c=>!string.IsNullOrEmpty(c.Text("c")))??0;float step=Mathf.Min(18,(r.width-20)/7);for(int k=0;k<7;k++){var c=new Rect(r.x+8+k*step,r.y+40,step-3,24);if(ready||k<placed)CardBack(c);else Fill(c,0x1a2036,3);}}
        }
    }
    // The gold arranging clock under the players.
    void ArrangeClock(){
        var s=Table;long until=s.Long("deadline");if(until<=0||s.Text("phase")!="dealt")return;
        float total=Mathf.Max(1,s.Map("settings").Int("timer")),left=Mathf.Max(0,(until-RoomWeb.Current.ServerNow())/1000f);
        int sec=Mathf.CeilToInt(left);bool soon=sec<=10;
        CrownIcon(new Rect(344,76,17,17),TIMER);Bold(new Rect(363,67,44,35),sec/60+":"+(sec%60).ToString("00"),14,soon?0xff8a7a:0xffd56b,TextAnchor.MiddleLeft);
        Fill(new Rect(14,196,816,5),0x3a3f52,2.5f);Fill(new Rect(14,196,816*Mathf.Clamp01(left/total),5),soon?0xff6b5a:0xffc04a,2.5f);
    }

    // ---- drink mode: the losers finish before the next row ----
    string drinkRow;float drinkAt,drinkCheer=-9;readonly HashSet<string> drank=new();
    (object row,Dictionary<string,int> owed)? Owed(){
        var s=Table;if(s==null||!DrinkMode||!s.Flag("allReady")&&!s.Has("allReady"))return null;
        var active=s.List("players").Where(p=>!p.Flag("spectator")&&!p.Flag("departed")).Select(p=>p.Text("id")).ToArray();var done=s.Map("drunk");
        var late=active.Where(id=>s.Map("latePen").Int(id)>0).ToDictionary(id=>id,id=>s.Map("latePen").Int(id));
        if(late.Keys.Any(id=>!done.Map("late").Flag(id)))return ("late",late);
        foreach(var r in s.List("rowResults")??new List<object>()){
            if(r.Flag("tie"))continue;
            var owed=active.Where(id=>r.Strings("losers").Contains(id)).ToDictionary(id=>id,id=>r.Int("penalty"));
            if(owed.Keys.Any(id=>!done.Map(r.Int("row").ToString()).Flag(id)))return (r.Int("row"),owed);
        }
        return null;
    }
    bool DrinkWaiting=>Owed().HasValue;
    void DrinkPage(){
        var gate=Owed();float now=Time.unscaledTime;
        if(!gate.HasValue){
            if(drinkRow!=null){drinkRow=null;drank.Clear();drinkCheer=now;CrownPlay("chime");}
            float c=now-drinkCheer;
            if(c<1.3f){float pop=Mathf.Clamp01(c/.2f)*Mathf.Clamp01((1.3f-c)/.25f);Fill(CrownAll,0x070a16,0,.7f*pop);if(pop>.5f){CrownIcon(new Rect(352,120,64,64),NOGLASS);CrownIcon(new Rect(428,120,64,64),NOGLASS);Words(new Rect(222,190,400,60),"Cheers!",40,0xffe3a0,TextAnchor.MiddleCenter,true);}}
            return;
        }
        // The cards, the strike and the verdict are seen first.
        if(playingGuest!=null||now-nextCard<.5f){drinkAt=now;return;}
        var (row,owed)=gate.Value;string key=row.ToString();var s=Table;var link=RoomWeb.Current;
        if(drinkRow!=key){if(drinkRow==null&&now-drinkAt<.4f)return;drinkRow=key;drank.Clear();foreach(string id in owed.Keys)if(s.Map("drunk").Map(key).Flag(id))drank.Add(id);CrownPlay("pop");}
        foreach(string id in owed.Keys)if(s.Map("drunk").Map(key).Flag(id)&&drank.Add(id))CrownPlay("gulp");
        string me=s.Text("meId");bool late=key=="late",mine=owed.ContainsKey(me),done=mine&&drank.Contains(me);
        int n=owed.Count,cols=n>4?2:1,rows=(n+cols-1)/cols;float h=Mathf.Min(376,186+rows*50),wide=cols==2?620:430;
        Fill(CrownAll,0x070a16,0,.78f);var box=new Rect(422-wide/2,195-h/2,wide,h);Glow(box.center,wide*.6f,0xffa23a,.16f);Pane(box,0x1d1a30,0xe0a84a,20);
        Words(new Rect(box.x,box.y+10,wide,18),late?"Last To Be Ready · Drink Up":"Row "+((int)row+1)+" · Drink Up",12,0xe8d3a2);
        Words(new Rect(box.x,box.y+25,wide,38),"Bottoms Up!",27,0xffe3a0,TextAnchor.MiddleCenter,true);
        var bar=new Rect(box.x+60,box.y+70,wide-210,8);Fill(bar,0x3a3550,4);Fill(new Rect(bar.x,bar.y,bar.width*drank.Count/n,8),0xffc04a,4);Words(new Rect(bar.xMax+8,bar.y-8,90,24),drank.Count+"/"+n+" Done",12,0xf4ead2,TextAnchor.MiddleLeft);
        int i=0;
        foreach(var kv in owed){
            var r=new Rect(box.x+14+i%cols*((wide-20)/cols),box.y+88+i/cols*50,(wide-20)/cols-8,46);i++;bool ok=drank.Contains(kv.Key);
            Pane(r,ok?0x1c4237:0x2b2740,kv.Key==me?0xffd56b:ok?0x5fae86:0x4a4460,11);
            var p=s.List("players").Find(q=>q.Text("id")==kv.Key);PersonFace(r.x+25,r.center.y,36,p);
            verbatim=true;Bold(new Rect(r.x+50,r.y+2,170,20),p.Text("name")+(kv.Key==me?" "+Say("(You)"):""),13,0xffffff,TextAnchor.MiddleLeft);verbatim=false;
            int glasses=Mathf.Min(8,kv.Value);for(int k=0;k<glasses;k++)CrownIcon(new Rect(r.x+48+k*17,r.y+21,20,22),ok?NOGLASS:FULLGLASS);
            if(kv.Value>8)Bold(new Rect(r.x+50+glasses*17,r.y+21,40,22),"×"+kv.Value,12,0xffe3a0,TextAnchor.MiddleLeft);
            Bold(new Rect(r.xMax-92,r.y,84,46),ok?"Finished":kv.Value==1?"1 Drink":kv.Value+" Drinks",12,ok?0x9ff0c0:0xffc98a,TextAnchor.MiddleRight);
        }
        float foot=box.yMax-(TableHost?86:50);
        if(mine&&!done){if(WebButton(new Rect(box.x+30,foot,wide-60,40),owed[me]==1?"I've finished my drink":"I've finished my drinks",0x2fa35c,0xffffff,15,0x8fe0ae)&&!link.busy&&link.Act("drank",new J{["row"]=row}))Buzz(30);}
        else{
            string wait=string.Join(", ",owed.Keys.Where(id=>!drank.Contains(id)).Select(id=>link.NameOf(id)));
            Words(new Rect(box.x+10,foot,wide-20,40),mine?"Done! Waiting for the others…":"Waiting for "+wait,14,0xd6d3cb);
        }
        if(TableHost&&WebButton(new Rect(box.x+80,box.yMax-40,wide-160,32),"Continue Without Waiting",0x2b2740,0xd6d3cb,12,0x4a4460)&&!link.busy)link.Act("drank",new J{["row"]=row,["all"]=true});
    }
}
#endif
