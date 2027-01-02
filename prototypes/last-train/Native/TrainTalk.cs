#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using J=System.Collections.Generic.Dictionary<string,object>;

// Talking in the lounge: messages, quick phrases, timed speaking turns, last words and the Saboteurs' cover story.
// Also bets on the vote, and the notes that appear over any screen.
public sealed partial class PartyTable {
    const string ChatSheet="Lounge Chat",StorySheet="Cover Story",WordsSheet="Your last words",BetSheet="Who leaves this round?";
    string chatDraft="",lastDraft="",phrase,betOn;int betStake=5;bool betChosen;
    readonly Dictionary<string,string> stories=new();
    string StoryKey=>Room.Text("code")+"/"+Room.Int("match")+"/"+Room.Int("round");
    string Story=>Room!=null&&stories.TryGetValue(StoryKey,out var t)?t:"";
    string NameOf(string id)=>id==null?null:id==Room.Text("meId")?"You":Room.List("players")?.Find(p=>p.Text("id")==id).Text("name");
    int PlaceOf(string id)=>Array.IndexOf(state.trainIds??Array.Empty<string>(),id);
    bool TalkSheets(string current){
        switch(current){
            case ChatSheet:DrawChat();return true;
            case StorySheet:DrawStory();return true;
            case WordsSheet:DrawLastWords();return true;
            case BetSheet:DrawBet();return true;
        }
        return false;
    }
    // ---- quick phrases ----
    struct Chip{public string label,text;public Func<string,string> pick,role;public bool cover,report;}
    static readonly string[] Claims={"passenger","careful","brave","witness","speaker","inspector","medic","trainee","conductor","porter","guard","steward","signalman"};
    static string RoleClaim(string k)=>k=="passenger"?"I’m just a Passenger, no night power.":"I’m the "+RoleTitle(k)+".";
    static IEnumerable<Chip> CoverChips(){
        yield return new Chip{cover=true,label="Claim a role…",role=RoleClaim};
        yield return new Chip{cover=true,label="Say … is GOOD",pick=n=>"I checked "+n+": GOOD."};
        yield return new Chip{cover=true,label="Say … is BAD",pick=n=>"I checked "+n+": BAD."};
        yield return new Chip{cover=true,label="Heard steps…",pick=n=>"I heard footsteps from "+n+"’s side of the corridor."};
        yield return new Chip{cover=true,label="Protected…",pick=n=>"I protected "+n+" last night."};
        yield return new Chip{cover=true,label="Quiet night",text="I stayed in my cabin and heard nothing."};
    }
    List<Chip> TalkChips(){
        var me=Room.Map("me");var list=new List<Chip>();
        var reports=state.journal?.reports;
        if(reports!=null){int night=reports.Length>0?reports.Max(r=>r.night):0;foreach(var r in reports)if(r.night==night&&night>0&&!string.IsNullOrEmpty(r.message))list.Add(new Chip{report=true,label=Short(r.message.Replace("\n"," "),30),text=r.message.Replace("\n"," ")});}
        string role=me.Text("role");
        if(me.Text("group")=="saboteur"){if(Story.Length>0)list.Add(new Chip{cover=true,label="Cover story",text=Story});list.AddRange(CoverChips());}
        else if(role!=null)list.Add(new Chip{label=RoleTitle(role),text=role=="passenger"?"I’m a Passenger, no night power.":"I’m the "+RoleTitle(role)+"."});
        list.Add(new Chip{label="I suspect…",pick=n=>"I suspect "+n+"."});list.Add(new Chip{label="I trust…",pick=n=>"I trust "+n+"."});list.Add(new Chip{label="Vote out…",pick=n=>"Let’s vote out "+n+"."});
        list.Add(new Chip{label="No info",text="I have nothing from last night."});list.Add(new Chip{label="Let’s skip",text="If we’re unsure, let’s skip this vote."});
        return list;
    }
    float chipSlide;
    // One line of phrases, or the faces to fill one in. Returns the words to add.
    string Chips(List<Chip> chips,Rect r){
        string added=null;
        var open=chips.FirstOrDefault(c=>c.label==phrase);
        if(phrase!=null&&open.label==null)phrase=null;
        var faces=new List<(string name,int seat,string role)>();
        if(phrase!=null){
            if(open.pick!=null)for(int i=1;i<state.names.Length;i++){var p=PersonAt(i);if(p.Flag("alive"))faces.Add((p.Text("name"),i,null));}
            if(open.role!=null){var mix=Mix(Room);foreach(string k in Claims)if(k=="passenger"||mix.Length==0||mix.Any(m=>m.role==k))faces.Add((RoleTitle(k),-1,k));}
        }
        var e=Event.current;
        GUI.BeginGroup(r);float x=-chipSlide;
        if(phrase!=null){
            if(WebButton(new Rect(x,0,34,r.height),"‹",0x29344a,Ice,18)){phrase=null;chipSlide=0;}x+=40;
            foreach(var f in faces){
                float w=Mathf.Min(150,BoldWidth(f.name,13)+48);
                if(WebButton(new Rect(x,0,w,r.height),"",0x29344a,Ice,13)){added=f.role!=null?open.role(f.role):open.pick(f.name);phrase=null;chipSlide=0;}
                if(f.seat>=0)Portrait(x+20,r.height/2,26,f.seat);else PaintRole(f.role,new Rect(x+7,r.height/2-13,26,26));
                Bold(new Rect(x+36,0,w-40,r.height),f.name,13,0xffffff,TextAnchor.MiddleLeft);x+=w+6;
            }
        }else foreach(var c in chips){
            float w=BoldWidth(c.label,13)+24;
            if(WebButton(new Rect(x,0,w,r.height),c.label,c.cover?0x4a2338:c.report?0x1f5a4c:0x29344a,Ice,13)){if(c.text!=null)added=c.text;else{phrase=c.label;chipSlide=0;}}
            x+=w+6;
        }
        GUI.EndGroup();
        float most=Mathf.Max(0,x+chipSlide-r.width);
        if(r.Contains(e.mousePosition)&&(e.type==EventType.MouseDrag||e.type==EventType.ScrollWheel)){chipSlide+=e.type==EventType.MouseDrag?-e.delta.x:(e.delta.x+e.delta.y)*14;e.Use();}
        chipSlide=Mathf.Clamp(chipSlide,0,most);
        return added;
    }
    static string Joined(string a,string b,int limit)=>PartyText.Limit(a.Trim().Length==0?b:a.TrimEnd()+" "+b,limit,out _);
    void DrawChat(){
        var s=Room;if(s==null||s.Text("phase")!="discussion"){sheet=null;return;}
        bool open=s.Flag("openFloor"),mine=open?s.Flag("canTalk"):s.Text("speakerId")==s.Text("meId")&&s.Map("me").Flag("alive")&&!Spoken(s)&&s.Map("settings").Text("discussion")!="in-person";
        if(SheetFrame(new Rect(92,10,660,370),open?ChatSheet:"Speeches"))return;
        var lines=(s.List("messages")??s.List("speeches")??new List<object>()).ToArray();
        var view=new Rect(112,60,620,mine?206:300);float tall=0;
        float High(object m)=>Mathf.Max(38,Tall(SaidText(m),13,view.width-70)+24);
        foreach(var m in lines)tall+=High(m)+5;
        string key=lines.Length+"/"+s.Int("round");if(chatSeen!=key){chatSeen=key;menuScroll.y=99999;}
        menuScroll=Dragged(view,menuScroll,tall);
        GUI.BeginGroup(view);float y=-menuScroll.y;
        if(lines.Length==0)Words(new Rect(0,60,view.width,30),"Nobody has spoken yet.",14,0xb9bfd0);
        foreach(var m in lines){
            float h=High(m);bool me=m.Text("id")==s.Text("meId");int seat=PlaceOf(m.Text("id"));
            Fill(new Rect(44,y,view.width-50,h),me?0x2f4a3c:0x16273b,10);if(seat>=0)Portrait(20,y+19,34,seat);
            Bold(new Rect(54,y+3,300,18),NameOf(m.Text("id"))??"Former traveller",12,0xffe3a0,TextAnchor.MiddleLeft);
            Passage(new Rect(54,y+20,view.width-70,h),SaidText(m),13,0xffffff);
            int replay=FindChoice("Replay "+NameOf(m.Text("id")));
            if(replay>=0&&WebButton(new Rect(view.width-96,y+4,84,30),"▶  Play",0x8a6420,Ice,12))Send(replay);
            y+=h+5;
        }
        GUI.EndGroup();
        if(!mine){return;}
        string add=Chips(TalkChips(),new Rect(112,274,620,34));if(add!=null)chatDraft=Joined(chatDraft,Say(add),280);
        bool enter=Event.current.type==EventType.KeyDown&&Event.current.character=='\n';
        chatDraft=Field(new Rect(112,316,486,50),chatDraft,280,"What did you find? Who do you trust?");
        bool ok=chatDraft.Trim().Length>0&&!RoomWeb.Current.busy;
        if((WebButton(new Rect(606,316,126,50),open?"Send":"Share Message",ok?0x8a6420:0x29344a,Ice,14,0xffdf9c)||enter)&&ok&&RoomWeb.Current.Act(open?"loungeChat":"speak",new J{["text"]=chatDraft.Trim()})){chatDraft="";if(!open)sheet=null;}
    }
    string chatSeen;
    static bool Spoken(J s)=>s.List("speeches")?.Any(m=>m.Int("round")==s.Int("round")&&m.Text("id")==s.Text("meId"))==true;
    // A timed turn: whose it is, and your ways to speak.
    void SpeechBar(J s,float left){
        string speaker=s.Text("speakerId");var me=s.Map("me");bool own=speaker!=null&&speaker==s.Text("meId")&&me.Flag("alive");
        var order=s.List("speakingOrder");int seat=s.List("players")?.Find(p=>p.Text("id")==speaker).Int("seat")??0;
        Fill(new Rect(left,338,834-left,46),0x0d1727,14,.9f);
        int who=PlaceOf(speaker);if(who>=0)Portrait(left+25,361,36,who);
        Bold(new Rect(left+50,340,230,16),"SEAT "+seat+" · "+(s.Int("speakerIndex")+1)+"/"+(order?.Count??0),10,0xf0c878,TextAnchor.MiddleLeft);
        bool person=s.Map("settings").Text("discussion")=="in-person",said=Spoken(s);
        Bold(new Rect(left+50,355,own?210:420,24),own?said?"You’ve had your say.":"It’s your turn.":NameOf(speaker)+" has the floor.",15,0xffffff,TextAnchor.MiddleLeft);
        float x=826;
        bool Way(string name,int icon,float w,int face){x-=w;bool hit=WebButton(new Rect(x,341,w-6,40),"",face,Ice,13,0xffdf9c);Icon(new Rect(x+6,347,28,28),icon);Bold(new Rect(x+36,341,w-46,40),name,13);return hit&&!waiting;}
        foreach(string name in new[]{"Stop and send","Retry upload","Cancel recording","Stop playback"}){int k=FindChoice(name);if(k>=0&&Way(name,name=="Stop and send"?MIC:CROSS,160,name=="Stop and send"?0x8a2f45:0x29344a)){Send(k);return;}}
        bool taping=FindChoice("Cancel recording")>=0;
        if(taping){string line=(state.detail??"").Split('\n')[0];Words(new Rect(left+262,340,x-left-270,42),line,12,0xffb3a8);return;}
        if(own&&!said&&!s.Flag("paused")){
            if(person){if(Way("I’m Done Speaking",25,176,0x1f5a4c)){RoomWeb.Current.Act("finishSpeech");return;}}
            else if(Way("Type Message",0,148,0x8a6420)){phrase=null;ShowSheet(ChatSheet);return;}
            int record=FindChoice("Record speech");if(record>=0&&Way("Record Voice",MIC,148,0x29405e)){Send(record);return;}
            if(!string.IsNullOrEmpty(Story)&&me.Text("group")=="saboteur"&&Way("My story",MASK,112,0x4a2338)){ShowSheet(StorySheet);return;}
        }else if(Way("Speeches",0,126,0x29344a)){ShowSheet(ChatSheet);return;}
    }
    // Before a timed discussion: a quiet moment to look around and pin a suspect.
    void ThinkStage(J s){
        string first=s.List("players")?.Where(p=>p.Flag("alive")).OrderBy(p=>p.Int("seat")).FirstOrDefault().Text("id"),pinned=s.Map("me").Text("suspect");
        PinStage(s,s.Flag("pinsOpen")&&s.Map("me").Flag("alive"));
        var last=s.List("history")?.LastOrDefault();var lost=last.List("outs")?.Select(q=>s.List("players")?.Find(t=>t.Text("id")==q.Text("id")).Text("name")).Where(a=>a!=null).ToArray();
        string news=lost?.Length>0?string.Join(" · ",lost.Select(a=>Say(a+" is out"))):"Everyone is still aboard.";
        Edge(1);
        Fill(new Rect(152,344,540,40),0x0d1727,14,.9f);
        Bold(new Rect(162,345,520,20),news,13,0xffe3a0);
        Words(new Rect(162,363,520,18),first==s.Text("meId")?"Take a moment to think. You speak first.":"Take a moment to think. "+NameOf(first)+" speaks first.",12,0xffffff);
        int go=FindChoice("Continue");if(go>=0&&WebButton(new Rect(704,344,130,40),"Continue",0x8a6420,Ice,14,0xffdf9c)&&!waiting)Send(go);
    }
    void PinStage(J s,bool may){
        string pinned=s.Map("me").Text("suspect");
        for(int i=state.names.Length-1;i>=0;i--){
            if(state.names[i].EndsWith(" OUT")||!StandingAt(i,out var feet,out float tall)||state.trainIds==null)continue;
            string id=state.trainIds[i];int flags=s.List("players")?.Find(q=>q.Text("id")==id).Int("pins")??0;
            NameTag(new Vector2(feet.x,feet.y+2),(i==0?"You":state.names[i])+(flags>0?"  ·  "+flags:""),12,i==0,false,1,96,id==pinned);
            if(may&&i>0&&Press(new Rect(feet.x-tall*.3f,feet.y-tall,tall*.6f,tall+20)))RoomWeb.Current.Act("suspect",new J{["targetId"]=id==pinned?null:id});
        }
    }
    void DrawStory(){
        var s=Room;if(s==null){sheet=null;return;}
        if(SheetFrame(new Rect(132,46,580,298),"Prepare your cover story.","Optional. Only you can see this, on this device. It never casts a vote."))return;
        string text=Story;
        string add=Chips(CoverChips().ToList(),new Rect(156,120,532,36));if(add!=null)text=Joined(text,Say(add),280);
        stories[StoryKey]=Field(new Rect(156,166,532,112),text,280,"What did you claim to see or do tonight?",true);
        if(WebButton(new Rect(156,290,532,40),"Done",0x8a6420,Ice,15,0xffdf9c))sheet=null;
    }
    bool MayLastWords(J s){
        if(s.Text("phase")!="voteResult")return false;
        var last=s.List("history")?.LastOrDefault();
        return last.Text("type")=="vote"&&last.Map("lastWords")==null&&last.List("outs")?.Any(p=>p.Text("id")==s.Text("meId"))==true;
    }
    void DrawLastWords(){
        var s=Room;if(s==null||!MayLastWords(s)){sheet=null;return;}
        if(SheetFrame(new Rect(162,96,520,198),WordsSheet,"One line for the group…"))return;
        lastDraft=Field(new Rect(186,174,472,46),lastDraft,120,"One line for the group…");
        bool ok=lastDraft.Trim().Length>0;
        if(WebButton(new Rect(186,232,472,44),"Say It",ok?0x8a6420:0x29344a,Ice,15,0xffdf9c)&&ok&&RoomWeb.Current.Act("lastWords",new J{["text"]=lastDraft.Trim()})){lastDraft="";sheet=null;}
    }

    // ---- bets ----
    void BetSpot(J s,float x,float y){
        var me=s.Map("me");var bet=me.Map("bet");
        if(bet!=null){
            string on=bet.Text("targetId")==null?"Nobody":NameOf(bet.Text("targetId")),text="Your bet: "+bet.Int("stake")+" C · "+on;
            float w=BoldWidth(text,13)+24;Fill(new Rect(x,y,w,30),0x0d1727,15,.9f);Bold(new Rect(x,y,w,30),text,13,0xffe3a0);return;
        }
        if(!me.Flag("betOpen"))return;
        if(WebButton(new Rect(x,y,176,42),"",0x5b2a4f,Ice,14,0xffdf9c)){betOn=null;betChosen=false;ShowSheet(BetSheet);return;}
        Icon(new Rect(x+8,y+6,30,30),27);Bold(new Rect(x+40,y+2,130,22),"Place A Bet",14,0xffffff,TextAnchor.MiddleLeft);Words(new Rect(x+40,y+21,130,17),"A right bet pays double",10,0xffe3a0,TextAnchor.MiddleLeft);
    }
    void DrawBet(){
        var s=Room;if(s==null||!s.Map("me").Flag("betOpen")){sheet=null;return;}
        if(SheetFrame(new Rect(92,10,660,370),BetSheet,"A right bet pays back double; a wrong one loses the stake. You have "+Purse+" C."))return;
        int[] stakes=(s.List("betStakes")??new List<object>()).OfType<double>().Select(d=>(int)d).ToArray();if(stakes.Length==0)stakes=new[]{5,10};
        for(int i=0;i<stakes.Length;i++)if(WebButton(new Rect(116+i*154,84,148,36),stakes[i]+" C",betStake==stakes[i]?0x8a6420:0x29344a,Purse<stakes[i]?0x8d93a5:Ice,14,betStake==stakes[i]?0xffdf9c:0x454d62))betStake=stakes[i];
        var people=s.List("players").Where(p=>p.Flag("alive")&&!p.Flag("departed")).ToList();int n=people.Count+1,cols=Mathf.Max(5,(n+1)/2);float w=612f/cols;
        for(int i=0;i<n;i++){
            var p=i<people.Count?people[i]:null;string id=p.Text("id");var r=new Rect(116+i%cols*w,130+i/cols*94,w-6,88);
            bool on=betChosen&&betOn==id;
            if(WebButton(r,"",on?0x5b4a1c:0x1f2f45,Ice,13,on?0xffdf9c:0x454d62)){betChosen=true;betOn=id;}
            if(p!=null)Portrait(r.center.x,r.y+34,48,PlaceOf(id));else Icon(new Rect(r.center.x-20,r.y+14,40,40),CROSS);
            Bold(new Rect(r.x+3,r.y+61,r.width-6,22),p==null?"Nobody":Fit(p.Text("name"),r.width-8,13),13);
        }
        bool ok=betChosen&&Purse>=betStake;
        if(WebButton(new Rect(116,324,612,44),!betChosen?"Choose Who Leaves":Purse<betStake?"You do not have enough Crowns for that bet.":"Bet "+betStake+" C · "+(betOn==null?"Nobody":NameOf(betOn)),ok?0x8a6420:0x29344a,Ice,15,ok?0xffdf9c:0x454d62)&&ok&&RoomWeb.Current.Act("bet",new J{["targetId"]=betOn,["stake"]=(long)betStake}))sheet=null;
    }

    // ---- notes over any screen ----
    readonly List<(float until,string head,string text)> toasts=new();
    string toastRoom,toastBet,toastNotice;bool toastQuest;
    void Toast(string head,string text){toasts.Add((Time.unscaledTime+4,head,text));if(toasts.Count>3)toasts.RemoveAt(0);}
    void Notes(J s){
        var link=RoomWeb.Current;
        if(Event.current.type!=EventType.Repaint)return;
        var me=s.Map("me");var quest=me.Map("quest");var bet=me.Map("lastBet");string betKey=bet==null?null:RoomJson.Write(bet),room=s.Text("code")+"/"+s.Int("match");
        if(toastRoom==room){
            if(quest.Flag("done")&&!toastQuest)Toast("Side Quest Complete!",quest.Text("name")+" · +"+quest.Int("wp",10)+" C");
            if(betKey!=null&&betKey!=toastBet)Toast(bet.Flag("won")?"Your Bet Paid Out":"Your Bet Missed",bet.Flag("won")?"+"+bet.Int("stake")*2+" C":"−"+bet.Int("stake")+" C");
            if(s.Text("notice")!=null&&s.Text("notice")!=toastNotice)Toast("Notice",s.Text("notice"));
        }
        toastRoom=room;toastQuest=quest.Flag("done");toastBet=betKey;toastNotice=s.Text("notice");
        toasts.RemoveAll(t=>t.until<Time.unscaledTime);
        float y=52;
        void Note(string head,string text,int edge){
            float w=Mathf.Min(600,Mathf.Max(BoldWidth(head,14),BoldWidth(text,12))+36),h=string.IsNullOrEmpty(text)?30:46;
            Fill(new Rect(421-w/2,y-1,w+2,h+2),edge,13);Fill(new Rect(422-w/2,y,w,h),0x121d30,12);
            Bold(new Rect(430-w/2,y+(h>30?4:0),w-16,h>30?20:30),head,14,0xffe3a0);if(h>30)Bold(new Rect(430-w/2,y+23,w-16,18),text,12);y+=h+6;
        }
        if(!link.connected)Note("Reconnecting. Your ticket is saved.",null,0xff9aa8);
        else if(!string.IsNullOrEmpty(link.error))Note(link.error,null,0xff9aa8);
        if(s.Flag("storageWarning"))Note("This room may not be saved. Finish soon.",null,0xffc27a);
        foreach(var t in toasts)Note(t.head,t.text,0xffdf9c);
    }
    void Watcher(J s,float y){
        if(!s.Map("me").Flag("observer"))return;
        Fill(new Rect(172,y,500,24),0x1d3a66,12,.92f);Bold(new Rect(178,y,488,24),"You are watching this journey. You take a seat when the next journey starts.",12);
    }
}
#endif
