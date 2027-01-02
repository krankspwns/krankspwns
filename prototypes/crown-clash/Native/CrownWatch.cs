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
        int n=owed.Count,cols=n>6?3:n>2?2:1,rows=(n+cols-1)/cols;bool host=TableHost;
        float gap=6,foot=54,skip=host?56:0,room=390-16-104-foot-skip-30,rowH=Mathf.Clamp((room-(rows-1)*gap)/rows,28,95),h=104+rows*rowH+(rows-1)*gap+14+foot+skip+16,wide=cols==1?420:cols==2?580:680;
        Fill(CrownAll,0x060814,0,.94f);Glow(new Vector2(422,156),460,0xff9628,.035f);
        var box=new Rect(422-wide/2,195-h/2,wide,h);Glow(box.center,wide*.62f,0xff9628,.05f);
        Fill(new Rect(box.x-1,box.y-1,wide+2,h+2),0xbf8a50,23);DrinkWood(box);Glow(new Vector2(422,box.y+14),100,0xffb446,.13f);
        string kick=Say(late?"Last To Be Ready · Drink Up":"Row "+((int)row+1)+" · Drink Up").ToUpperInvariant();verbatim=true;Words(new Rect(box.x,box.y+17,wide,16),kick,12,0xffc27a);verbatim=false;
        Words(new Rect(box.x,box.y+32,wide,44),"Bottoms Up!",35,0xffd083);
        var bar=new Rect(422-91,box.y+84,120,6);Fill(bar,0x4f4440,3);if(drank.Count>0)Fill(new Rect(bar.x,bar.y,120f*drank.Count/n,6),0x4ccf83,3);Words(new Rect(bar.xMax+8,bar.y-9,90,24),drank.Count+"/"+n+" Done",12,0xd9d2cc,TextAnchor.MiddleLeft);
        int i=0;float cell=(wide-32-(cols-1)*gap)/cols;
        foreach(var kv in owed){
            var r=new Rect(box.x+16+i%cols*(cell+gap),box.y+104+i/cols*(rowH+gap),cell,rowH);i++;bool ok=drank.Contains(kv.Key),own=kv.Key==me,full=rowH>=78,slim=rowH<50;
            Pane(r,ok?0x2b3a31:0x3b2d2a,ok?0x5fae86:own?0xd6a566:0x7a5a40,Mathf.Min(16,rowH*.3f));
            var p=s.List("players").Find(q=>q.Text("id")==kv.Key);float face=full?50:slim?rowH-8:40,fx=r.x+12+face/2;
            Fill(new Rect(fx-face/2-2,r.center.y-face/2-2,face+4,face+4),ok?0x4cd483:0x675852,face/2+2);PersonFace(fx,r.center.y,face,p);
            if(ok){var tick=new Rect(fx+face/2-12,r.center.y+face/2-13,16,16);Fill(tick,0x23a25a,8);Words(tick,"✓",10,0xffffff);}
            float tx=fx+face/2+12,ty=full?r.y+10:slim?r.y:r.y+5;
            string count=ok?"Finished":kv.Value==1?"1 Drink":kv.Value+" Drinks";float pill=Wide(Say(count),12)+22;
            verbatim=true;Words(new Rect(tx,ty,r.xMax-tx-pill-12,slim?rowH:20),p.Text("name")+(own?" "+Say("(You)"):""),slim?12:15,0xfff3df,TextAnchor.MiddleLeft);verbatim=false;
            if(!slim){
                float each=full?24:19;int most=Mathf.Clamp(Mathf.FloorToInt((r.xMax-tx-pill-20)/each),1,8),glasses=Mathf.Min(most,kv.Value);float gy=ty+21,since=now-drinkAt;
                for(int k=0;k<glasses;k++){
                    float drop=reduce?1:Mathf.Clamp01((since-.1f*i-.07f*k)/.35f);if(drop<=0)continue;
                    var g=new Rect(tx+k*each-(full?7:4),gy-(full?3:0)-(1-drop)*12,full?38:25,full?38:25);
                    Turned(ok?-12:0,g.center,()=>CrownIcon(g,ok?NOGLASS:FULLGLASS,ok?.6f:drop));
                }
                if(kv.Value>glasses)Words(new Rect(tx+4+glasses*each,gy,40,24),"×"+kv.Value,13,0xffc27a,TextAnchor.MiddleLeft);
                if(full&&late)Words(new Rect(tx,r.yMax-26,r.xMax-tx-pill,16),s.Map("allReady").Flag("timer")?"Cards Placed By The Timer":"Last To Be Ready",11,0xffc27a,TextAnchor.MiddleLeft);
            }
            var tag=new Rect(r.xMax-pill-10,r.center.y-Mathf.Min(13,rowH*.4f),pill,Mathf.Min(26,rowH*.8f));Pane(tag,ok?0x2f5140:0x56402c,ok?0x6fcf97:0xa8763f,tag.height/2);Words(new Rect(tag.x-2,tag.y,tag.width+4,tag.height),count,12,ok?0xb9f0cd:0xffd08a);
        }
        var act=new Rect(box.x+16,box.y+104+rows*rowH+(rows-1)*gap+14,wide-32,foot);
        if(mine&&!done){
            float breathe=reduce?.5f:.5f+.5f*Mathf.Sin(now*2.6f);Fill(new Rect(act.x-2,act.y+4,act.width+4,act.height+4),0x23a25a,18,.22f+.2f*breathe);
            Fill(act,0x8fe8b4,16);Fill(new Rect(act.x+1,act.y+1,act.width-2,act.height-2),0x23a05a,15);Sheen(new Rect(act.x+1,act.y+1,act.width-2,act.height-2),0x4cd483,15,1);
            string say=owed[me]==1?"I've finished my drink":"I've finished my drinks";float w=Wide(Say(say),17)+36,x=act.center.x-w/2;
            Fill(new Rect(x,act.center.y-12,24,24),0xffffff,12,.28f);Words(new Rect(x,act.center.y-12,24,24),"✓",15,0xffffff);Words(new Rect(x+34,act.y,w,foot),say,17,0xffffff,TextAnchor.MiddleLeft);
            if(Hit(act)&&!link.busy&&link.Act("drank",new J{["row"]=row}))Buzz(30);
        }else{
            string wait=string.Join(", ",owed.Keys.Where(id=>!drank.Contains(id)).Select(id=>link.NameOf(id)));
            Fill(act,0x2b2629,14);Words(new Rect(act.x+10,act.y,act.width-20,foot),mine?"Done! Waiting for the others…":"Waiting for "+wait,14,0xd6d3cb);
        }
        if(host){
            var go=new Rect(act.x,act.yMax+10,act.width,46);Pane(go,0x3a2826,0xb17d49,14);
            float a=Wide(Say("Continue Without Waiting"),14),c=Wide(Say("HOST"),10)+16,w=32+a+10+c,x=go.center.x-w/2;
            Fill(new Rect(x,go.center.y-11,22,22),0x6b4f3a,11);for(int q=0;q<2;q++)for(int k=0;k<6;k++)Fill(new Rect(x+5+q*6+k,go.center.y-4.5f+k*.75f,1.1f,9-k*1.5f),0xffc27a);
            Words(new Rect(x+32,go.y,a+8,46),"Continue Without Waiting",14,0xffe2b8,TextAnchor.MiddleLeft);
            var tag=new Rect(x+42+a,go.center.y-8,c,16);Fill(tag,0xf0b850,8);Words(new Rect(tag.x-2,tag.y,c+4,16),"HOST",10,0x2a1a06);
            if(Hit(go)&&!link.busy)link.Act("drank",new J{["row"]=row,["all"]=true});
        }
    }
    Texture2D drinkFade;
    // Clear at the bottom, solid at the top.
    Texture2D DrinkFade(){
        if(drinkFade)return drinkFade;
        drinkFade=new Texture2D(1,32,TextureFormat.RGBA32,false,true){wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
        for(int i=0;i<32;i++)drinkFade.SetPixel(0,i,new Color(1,1,1,i/31f));drinkFade.Apply();return drinkFade;
    }
    // A rounded face that grows lighter towards the top.
    void Sheen(Rect r,int ink,float radius,float alpha){if(Event.current.type==EventType.Repaint)GUI.DrawTexture(r,DrinkFade(),ScaleMode.StretchToFill,true,0,Paint(ink,alpha),0,radius);}
    void DrinkWood(Rect r){Fill(r,0x17131f,22);Fill(new Rect(r.x,r.y,r.width,60),0x3a2414,22);Fill(new Rect(r.x,r.y+30,r.width,r.height-60),0x17131f);Stamped(DrinkFade(),new Rect(r.x,r.y+30,r.width,r.height-60),0x3a2414,1);}
}
#endif
