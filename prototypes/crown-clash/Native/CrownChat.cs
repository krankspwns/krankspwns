#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using J=System.Collections.Generic.Dictionary<string,object>;

// The web table's chat room, reactions and passing notices (src/social.js).
public sealed partial class PartyTable {
    static readonly string[] ChatMarks={"heart","laugh","up","fire","wow"};
    static readonly int[] ChatHues={350,24,46,140,172,202,262,312};
    string chatText="";bool stickers;int chatPicked=-1,chatSeenN,chatPopN,chatLines=-1;float chatPopAt=-99,chatSent=-9;object chatPopped;
    string watchRoom,watchPhase;readonly Dictionary<string,string> watched=new();
    readonly List<(string text,float at)> notes=new();
    readonly List<(string id,string key,float at,int lane)> floats=new();
    int buzzedSecond=-1,buzzedRow=-1;
    bool ChatOn=>Table!=null&&(!Table.Map("settings").Has("chat")||Table.Map("settings").Flag("chat"));
    void Toast(string text)=>notes.Add((text,Time.unscaledTime));
    int ChatUnread()=>Table==null?0:(Table.List("chat")??new List<object>()).Count(m=>!m.Flag("sys")&&m.Text("id")!=Table.Text("meId")&&m.Int("n")>chatSeenN);

    // What changed in the room since the last frame: people, messages, reactions and the clock.
    void WatchRoom(){
        if(Event.current.type!=EventType.Repaint)return;
        var s=Table;if(s==null){watchRoom=null;return;}
        string code=s.Text("code"),me=s.Text("meId");
        var people=s.List("players").Where(p=>!p.Flag("departed")).ToList();
        var chat=s.List("chat")??new List<object>();int last=chat.Count==0?0:chat.Max(m=>m.Int("n"));
        bool first=watchRoom!=code;
        if(first){watchRoom=code;watched.Clear();chatSeenN=chatPopN=last;chatLines=-1;chatPopAt=-99;notes.Clear();floats.Clear();seenReaction=s.Int("emoteN");buzzedRow=s.List("rowResults")?.Count??0;}
        else{
            foreach(var p in people)if(!watched.ContainsKey(p.Text("id"))&&p.Text("id")!=me){CrownPlay("join");if(s.Text("phase")=="dealt"&&watchPhase=="dealt")Toast(p.Text("name")+" joined the table");}
            foreach(var gone in watched.Where(w=>w.Key!=me&&!people.Any(p=>p.Text("id")==w.Key)).ToList()){CrownPlay("leave");if(s.Text("phase")=="dealt"&&watchPhase=="dealt")Toast(gone.Value+" left the table");}
        }
        watched.Clear();foreach(var p in people)watched[p.Text("id")]=p.Text("name");watchPhase=s.Text("phase");
        if(sheet=="Chat")chatSeenN=chatPopN=last;
        else{
            var note=chat.Where(m=>!m.Flag("sys")&&m.Text("id")!=me&&m.Int("n")>chatPopN).OrderBy(m=>m.Int("n")).LastOrDefault();
            if(note!=null){chatPopped=note;chatPopAt=Time.unscaledTime;CrownPlay("pop");}
            chatPopN=Mathf.Max(chatPopN,last);
        }
        foreach(var x in s.List("emotes")??new List<object>()){
            if(x.Int("n")<=seenReaction)continue;
            seenReaction=x.Int("n");if(x.Text("id")!=me)FloatEmote(x.Text("id"),x.Text("e"));
        }
        // A buzz in the last five seconds of arranging, and when a row is lost.
        long until=s.Long("deadline");bool mine=s.Text("phase")=="dealt"&&MySeat()is J self&&!self.Flag("ready")&&!self.Flag("spectator");
        int left=until>0&&mine?Mathf.CeilToInt((until-RoomWeb.Current.ServerNow())/1000f):-1;
        if(left!=buzzedSecond){buzzedSecond=left;if(left>0&&left<=5){Buzz(left==1?70:25);CrownPlay("tick");}}
        int rows=s.List("rowResults")?.Count??0;
        if(rows<buzzedRow)buzzedRow=rows;
        if(rows>buzzedRow&&playingGuest==null){buzzedRow=rows;if(s.List("rowResults")[rows-1].Strings("losers").Contains(me))Buzz(90);}
    }
    void FloatEmote(string id,string key){
        ReactionSound(key);var busy=floats.Select(f=>f.lane).ToHashSet();
        var free=Enumerable.Range(0,CrownSocial.EmoteLanes).Where(l=>!busy.Contains(l)).ToArray();
        floats.Add((id,key,Time.unscaledTime,free.Length>0?free[UnityEngine.Random.Range(0,free.Length)]:UnityEngine.Random.Range(0,5)));
    }
    bool OnTable(string id){int seat=SeatOf(id);return seat>=0&&seat<12&&Time.frameCount-seatFrame[seat]<4;}
    void DrawFloats(){
        float now=Time.unscaledTime;floats.RemoveAll(f=>now-f.at>2.7f);
        foreach(var f in floats){
            float u=(now-f.at)/2.7f,pop=Mathf.Clamp01(u/.12f),fade=Mathf.Clamp01((1-u)/.2f);bool seated=OnTable(f.id);
            var at=seated?SpotOf(f.id):new Vector2(110+f.lane*148,300);
            float y=at.y-(reduce?30:seated?70*u:230*u);
            var old=GUI.color;GUI.color=new Color(1,1,1,fade);
            var p=Table?.List("players")?.Find(q=>q.Text("id")==f.id);
            if(p!=null&&fade>.5f){
                PersonFace(at.x,y-42,34,p);string name=p.Text("name");verbatim=true;float w=BoldWidth(name,11)+14;
                Fill(new Rect(at.x-w/2,y-24,w,17),0x090d1c,8,.85f);Bold(new Rect(at.x-w/2,y-24,w,17),name,11,0xffffff);verbatim=false;
            }
            float size=42*(pop<1?pop*1.15f:1);Emote(f.key,new Rect(at.x-size/2,y+15-size/2,size,size));GUI.color=old;
        }
    }
    void Notices(){
        WatchRoom();
        var link=RoomWeb.Current;float now=Time.unscaledTime;
        if(Table==null)return;
        DrawFloats();
        notes.RemoveAll(t=>now-t.at>3.3f);
        float y=10;
        void Pill(string text,int ink,bool plain){verbatim=!plain;float w=BoldWidth(text,14)+36;var r=new Rect(422-w/2,y,w,34);Pane(r,0x151c35,0xc9a96a,17);Bold(r,text,14,ink);verbatim=false;y+=38;}
        if(link.interrupted)Pill("Reconnecting…",0xffd98a,true);
        else if(!string.IsNullOrEmpty(link.error)&&link.connected)Pill(link.error,0xffb7b0,true);
        foreach(var t in notes)Pill(t.text,0xffe9b8,true);
        if(sheet!=null||chatPopped==null||now-chatPopAt>4.2f||!ChatOn)return;
        string said=Wordy(chatPopped.Text("text")),who=chatPopped.Text("name"),stick=Sticker(chatPopped.Text("text"));
        verbatim=true;
        float nw=BoldWidth(who,13),tw=stick!=null?30:Mathf.Min(260,BoldWidth(said,13)),wide=nw+tw+58;var box=new Rect(780-wide,166,wide,38);
        Pane(box,0x1b2440,0xc9a96a,19);PersonFace(box.x+20,box.center.y,28,chatPopped);
        Bold(new Rect(box.x+39,box.y,nw+2,38),who,13,ChatInk(chatPopped.Text("id")),TextAnchor.MiddleLeft);
        if(stick!=null)Emote(stick,new Rect(box.x+46+nw,box.y+5,28,28));else Bold(new Rect(box.x+46+nw,box.y,tw+4,38),said,13,0xffffff,TextAnchor.MiddleLeft);
        verbatim=false;
        if(GUI.Button(box,GUIContent.none,GUIStyle.none)){Tap();OpenChat();}
    }
    void OpenChat(){chatPopAt=-99;chatLines=-1;stickers=false;chatPicked=-1;ShowSheet("Chat");}
    static int ChatInk(string id){uint h=0;foreach(char c in id??"")h=h*31+c;var k=Color.HSVToRGB(ChatHues[h%8]/360f,.38f,1);return Mathf.RoundToInt(k.r*255)<<16|Mathf.RoundToInt(k.g*255)<<8|Mathf.RoundToInt(k.b*255);}
    static string Sticker(string text)=>text!=null&&text.StartsWith("[s:")&&text.EndsWith("]")&&Array.IndexOf(CrownSocial.Emotes,text.Substring(3,text.Length-4))>=0?text.Substring(3,text.Length-4):null;
    // The table's font has no colour pictures, so they are left out beside words.
    static string Wordy(string text){
        var made=new System.Text.StringBuilder();
        foreach(char c in text??"")if(!char.IsSurrogate(c)&&c!='\u23f0'&&c!='\ufe0f'&&c!='\u200d')made.Append(c);
        string kept=made.ToString().Trim();return kept.Length>0?kept:text;
    }
    static string TableLine(object m,int language){
        string from=m.Text("fn"),to=m.Text("tn");
        if(m.Text("k")=="called"){
            var hit=m.Strings("names");var miss=m.Strings("miss");var all=new List<string>();
            if(hit?.Length>0)all.Add(CrownSocial.Text("chatSysCalled",language,("names",string.Join(", ",hit)),("wp",m.Int("wp"))));
            if(miss?.Length>0)all.Add(CrownSocial.Text("chatSysMissed",language,("names",string.Join(", ",miss)),("pen",m.Int("pen"))));
            return string.Join(" · ",all);
        }
        return CrownSocial.SysLine(m.Text("k"),language,from,to,m.Text("item"),m.Strings("names"),m.Int("row"),m.Int("pen"),m.Int("wp"));
    }
    bool Say140(string text){
        text=(text??"").Trim();var link=RoomWeb.Current;
        if(text.Length==0||link==null||link.busy||Time.unscaledTime-chatSent<.6f)return false;
        if(!link.Act("chat",new J{["text"]=PartyText.Limit(text,140,out _)}))return false;
        chatSent=Time.unscaledTime;return true;
    }
    void CrownChat(){
        var s=Table;if(s==null||!ChatOn){sheet=null;return;}
        var box=new Rect(42,10,760,370);
        if(CrownFrame(box,"Chat",TALK))return;
#if PARTY_VOICE
        if(VoiceControls){if(GoldButton(new Rect(610,17,130,36),session!=null?"Voice on":"Join voice",13)){ShowSheet("Sound");return;}}
#endif
        var people=s.List("players").Where(p=>!p.Flag("departed")).ToList();
        for(int i=Mathf.Min(7,people.Count)-1;i>=0;i--)PersonFace(70+i*17,77,25,people[i]);
        Words(new Rect(92+Mathf.Min(7,people.Count)*17,66,200,22),people.Count+" in the room",12,0xb9bfd0,TextAnchor.MiddleLeft);
        var log=(s.List("chat")??new List<object>()).OrderBy(m=>m.Int("n")).ToArray();string me=s.Text("meId");var marks=s.Map("chatR");
        var view=new Rect(58,92,728,stickers?104:196);
        const float Most=430;
        bool Same(int i)=>i>0&&!log[i-1].Flag("sys")&&log[i-1].Text("id")==log[i].Text("id")&&Sticker(log[i].Text("text"))==null&&Sticker(log[i-1].Text("text"))==null;
        float TextWide(string t)=>Mathf.Min(Most,BoldWidth(t,14)+4);
        float High(int i){
            var m=log[i];if(m.Flag("sys"))return 30;
            float h=Same(i)?0:20;string stick=Sticker(m.Text("text"));
            h+=stick!=null?76:Tall(Wordy(m.Text("text")),14,TextWide(Wordy(m.Text("text"))))+16;
            if(chatPicked==m.Int("n"))h+=40;
            if(marks.Map(m.Int("n").ToString())?.Count>0)h+=26;
            return h+6;
        }
        verbatim=true;
        float tall=0;for(int i=0;i<log.Length;i++)tall+=High(i);
        if(chatLines!=log.Length){chatLines=log.Length;crownScroll.y=99999;}
        crownScroll=Dragged(view,crownScroll,tall);
        string act=null;int actOn=0;
        OpenGroup(view);
        float y=-crownScroll.y+Mathf.Max(0,Mathf.Min(20,view.height-tall));
        for(int i=0;i<log.Length;i++){
            var m=log[i];float h=High(i);
            if(y+h<0||y>view.height){y+=h;continue;}
            if(m.Flag("sys")){
                string line=Wordy(TableLine(m,language.index));float lw=Mathf.Min(700,BoldWidth(line,12)+(m.Text("k")=="gift"?40:22));var r=new Rect(364-lw/2,y+3,lw,23);
                Fill(r,0x2a3350,11);if(m.Text("k")=="gift"){GiftArt(m.Text("item"),new Rect(r.x+6,r.y+3,17,17));r.xMin+=20;}
                Bold(r,line,12,0xd9dcea);y+=h;continue;
            }
            bool mine=m.Text("id")==me;int n=m.Int("n"),hue=ChatInk(m.Text("id"));float at=y;
            string said=Wordy(m.Text("text")),stick=Sticker(m.Text("text"));
            if(!Same(i)){
                PersonFace(mine?706:22,y+22,34,m);
                float ago=(RoomWeb.Current.ServerNow()-m.Long("at"))/1000f;
                string name=m.Text("name"),when=ago<45?language.Pick("now","刚刚","剛剛"):ago<3600?Mathf.RoundToInt(ago/60)+"m":Mathf.RoundToInt(ago/3600)+"h";
                if(mine)Bold(new Rect(280,y,400,18),name+"   "+when,11,hue,TextAnchor.MiddleRight);
                else{float nw=BoldWidth(name,12);Bold(new Rect(48,y,nw+2,18),name,12,hue,TextAnchor.MiddleLeft);Words(new Rect(54+nw,y,60,18),when,10,0x8d93a5,TextAnchor.MiddleLeft);}
                at+=20;
            }
            Rect body;
            if(stick!=null){body=new Rect(mine?604:50,at,76,76);Emote(stick,body);}
            else{
                float w=TextWide(said),th=Tall(said,14,w);body=new Rect(mine?680-w-24:46,at,w+24,th+14);
                Pane(body,mine?0x3a3a2e:0x232d4a,mine?0xa98e58:hue,13);Passage(new Rect(body.x+12,body.y+7,w+2,th),said,14,0xffffff);
            }
            if(Hit(body))chatPicked=chatPicked==n?-1:n;
            at=body.yMax+2;
            var given=marks.Map(n.ToString());
            if(chatPicked==n){
                var bar=new Rect(mine?680-214:46,at,214,36);Pane(bar,0x141b33,0xa98e58,18);
                for(int k=0;k<5;k++){
                    var r=new Rect(bar.x+9+k*40,bar.y+3,34,30);if(given.Strings(ChatMarks[k])?.Contains(me)==true)Fill(r,0x5a4a24,10);
                    MarkArt(ChatMarks[k],new Rect(r.x+5,r.y+3,24,24));if(Hit(r)){act=ChatMarks[k];actOn=n;}
                }
                at+=40;
            }
            if(given?.Count>0){
                float x=mine?680-given.Count*46:46;
                foreach(var kv in given){var who=given.Strings(kv.Key);var r=new Rect(x,at,42,22);Pane(r,who.Contains(me)?0x4a3f22:0x2a3350,who.Contains(me)?0xe8c05a:0x46506e,11);MarkArt(kv.Key,new Rect(x+5,at+3,16,16));Bold(new Rect(x+21,at,18,22),who.Length.ToString(),11);if(Hit(r)){act=kv.Key;actOn=n;}x+=46;}
            }
            y+=h;
        }
        ShutGroup();
        verbatim=false;
        if(log.Length==0){Emote("laugh",new Rect(366,138,48,48));Emote("fire",new Rect(428,138,48,48));Words(new Rect(222,192,400,28),"No messages yet. Say hi!",14,0xb9bfd0);}
        if(act!=null&&RoomWeb.Current.Act("creact",new J{["n"]=actOn,["e"]=act}))chatPicked=-1;
        if(stickers)for(int i=0;i<18;i++){var r=new Rect(58+i%9*81,200+i/9*46,76,42);Pane(r,0x232d4a,0x3c476a,10);Emote(CrownSocial.Tray[i],new Rect(r.center.x-18,r.y+3,36,36));if(Hit(r)&&Say140("[s:"+CrownSocial.Tray[i]+"]"))stickers=false;}
        float qx=58;
        for(int i=1;i<=4;i++){
            string line=CrownSocial.Text("chatQ"+i,language.index),name=Wordy(line);verbatim=true;float w=BoldWidth(name,13)+44;
            if(WebButton(new Rect(qx,294,w,32),"",0x232d4a,Ice,13,0x46506e))Say140(line);
            var art=new Rect(qx+11,301,18,18);if(i==1)CrownIcon(art,PALM);else if(i==2)Emote("fire",art);else if(i==3)CrownIcon(art,TIMER);else Emote("oof",art);
            Bold(new Rect(qx+33,294,w-38,32),name,13,0xffffff,TextAnchor.MiddleLeft);verbatim=false;qx+=w+7;
        }
        if(Hit(new Rect(56,331,44,42)))stickers=!stickers;
        Pane(new Rect(56,331,44,42),stickers?0x4a3f22:0x232d4a,stickers?0xe8c05a:0x46506e,12);Emote("laugh",new Rect(63,337,30,30));
        bool enter=Event.current.type==EventType.KeyDown&&(Event.current.character=='\n'||Event.current.keyCode==KeyCode.Return);
        chatText=Field(new Rect(108,331,622,42),chatText,140,"Message…");
        bool send=Hit(new Rect(738,331,48,42));Pane(new Rect(738,331,48,42),0x2c3656,0xa98e58,12);CrownIcon(new Rect(749,339,26,26),SENDS);
        if((send||enter)&&Say140(chatText))chatText="";
    }
    void MarkArt(string key,Rect r){if(key=="up")CrownIcon(r,THUMB);else Emote(key,r);}

    // ---- the web's tray of eighteen reactions ----
    void ReactionTray(){
        var box=new Rect(610,44,170,326);var e=Event.current;
        if(e.type==EventType.MouseDown&&!box.Contains(e.mousePosition)||e.type==EventType.KeyDown&&e.keyCode==KeyCode.Escape){sheet=null;e.Use();return;}
        Pane(box,0x171f3a,0xc9a96a,16);
        for(int i=0;i<18;i++){
            var r=new Rect(box.x+8+i%3*52,box.y+8+i/3*52,49,49);bool over=r.Contains(e.mousePosition);
            Fill(r,over?0x3a4a78:0x232d4a,10);Emote(CrownSocial.Tray[i],new Rect(r.x+6,r.y+6,37,37));
            if(Hit(r)&&Time.unscaledTime-reactionTime>.9f&&RoomWeb.Current?.Act("emote",new J{["e"]=CrownSocial.Tray[i]})==true){
                reactionTime=Time.unscaledTime;FloatEmote(RoomWeb.Current.seat.pid,CrownSocial.Tray[i]);sheet=null;return;
            }
        }
    }
}
#endif
