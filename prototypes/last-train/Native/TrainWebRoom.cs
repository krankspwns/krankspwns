#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
using System;
using System.Collections.Generic;
using System.Linq;
using J=System.Collections.Generic.Dictionary<string,object>;

// A Last Train seat in a web room, with no local Node helper. This follows
// prototypes/arcade/rooms.cjs and its night, activities, ghost, lounge and
// train-social modules, so the table receives the same views, patrol,
// journal and map packets as a desktop local room. The unchanged
// api/last-train.js rules stay authoritative for roles, nights and votes.
public sealed partial class TrainWebRoom {
    const int Complete=-4;
    readonly RoomLink link;
    readonly RoomEntry entry;
    readonly List<Action> actions=new();
    PartyTable.View last;
    bool visiting,whispering,showFloor,box;
    string recipient;
    int serial,page,journey;
    readonly Dictionary<string,int> cabinIds=new();
    J before;
    // activities.cjs
    string activityKey,activityMode;
    bool peak;int rubs;
    // ghost.cjs
    string ghostMode,ghostTo,ghostWord,ghostSignature;object ghostAbout;
    readonly List<string> ghostIds=new();
    // train-social.cjs
    string socialPanel;
    public TrainWebRoom(RoomLink link,string name,string avatar,Action exit){
        this.link=link;
        link.echo=new[]{"version","match","round","step","lotNumber","board","dealStep","turn"};
        link.pollQuery="&f=1";
        link.wearByEquip=false;
        entry=new RoomEntry(link,"train","Create a journey for 5–12 travellers and share its code, or join a friend's journey.",name,avatar,exit);
    }
    J S=>link.state;
    J Me=>S.Map("me")??new J();
    List<J> Players=>(S.List("players")??new List<object>()).OfType<J>().ToList();
    string Name(string id)=>Players.FirstOrDefault(p=>p.Text("id")==id)?.Text("name");
    static J D(params (string k,object v)[] pairs){var d=new J();foreach(var (k,v) in pairs)d[k]=v;return d;}
    int Add(PartyTable.View v,string label,Action fn){
        Array.Resize(ref v.options,v.options.Length+1);
        v.options[v.options.Length-1]=label;actions.Add(fn);
        return v.options.Length-1;
    }
    void DoIt(PartyTable.View v,string label,string action,J data=null)=>Add(v,label,()=>Send(action,data));
    void Send(string action,J data=null){
        if(action=="leave"){entry.Leave();CloseBox();return;}
        if(action=="corridor")corridorOp=data?.Text("op");
        link.Act(action,data);
    }
    string corridorOp;
    int callSeat;long callAt;
    const int CallMs=2200;
    void CloseBox(){box=false;recipient=null;page=0;serial++;}
    void ResetGhost(){ghostMode=ghostTo=ghostWord=ghostSignature=null;ghostAbout=null;ghostIds.Clear();}

    public PartyTable.View Step(int index){
        if(index==Complete&&S!=null)ActivityComplete();
        else if(index>=0&&index<actions.Count)actions[index]();
        else if(index==-3){entry.Leave();CloseBox();}
        link.Pump();
        Observe();
        actions.Clear();
        var v=new PartyTable.View{title="LAST TRAIN",game="last-train",train=true,poll=true,options=Array.Empty<string>()};
        if(!entry.Build(v,(l,a)=>Add(v,l,a),last,"Last Train room   /   5–12 travellers"))Draw(v);
        entry.Finish(v);
        last=v;
        return v;
    }
    // rooms.cjs send(): end private drafts when the step, seat or role changes.
    void Observe(){
        var next=S;
        if(next==null||ReferenceEquals(next,before))return;
        var b=before;
        var bm=b?.Map("me");var nm=next.Map("me");
        bool changedGuest=b!=null&&(b.Text("meId")!=next.Text("meId")||b.Text("code")!=next.Text("code")||
            bm.Text("role")!=nm.Text("role")||bm.Flag("alive")!=nm.Flag("alive"));
        if(changedGuest||b?.Text("phase")!=next.Text("phase")||b?.Int("match")!=next.Int("match")||b?.Int("round")!=next.Int("round")||
           b?.Int("step")!=next.Int("step")||b?.Flag("paused")!=next.Flag("paused")){
            whispering=false;showFloor=false;CloseBox();ResetGhost();socialPanel=null;
        }
        visiting=VisitAfter(visiting,b,next,corridorOp);
        // The rules send you home as soon as a visit counts. Keep the cabin on screen while it plays out.
        if(corridorOp=="enter"&&!visiting&&b.Map("corridor")?.Int("at")>0&&next.Text("phase")=="night"&&next.Map("corridor")?.Int("at")==0){
            callSeat=b.Map("corridor").Int("at");callAt=DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        }else if(next.Text("phase")!="night")callSeat=0;
        corridorOp=null;
        if(b==null||b.Int("match")!=next.Int("match")||b.Text("meId")!=next.Text("meId")||b.Text("code")!=next.Text("code")||
           (b.Text("phase")=="lobby"||b.Text("phase")=="finished")&&!(next.Text("phase")=="lobby"||next.Text("phase")=="finished")){
            journey++;cabinIds.Clear();
        }
        before=next;
    }
    // night.cjs visitAfter: remember an accepted entry while the patrol stays at the same door.
    static bool VisitAfter(bool visiting,J b,J next,string op){
        var h=next.Map("corridor");
        if(b==null||next.Text("phase")!="night"||b.Int("match")!=next.Int("match")||b.Int("round")!=next.Int("round")||b.Int("nightPhase")!=next.Int("nightPhase"))return false;
        if(next.Flag("paused"))return visiting;
        if(h==null||!h.Has("at")||h.Int("at")==0||h.Flag("empty")||(!b.Flag("paused")&&b.Map("corridor")?.Int("at")!=h.Int("at")))return false;
        if(op!=null)return op=="enter";
        return visiting;
    }
    void Compose(PartyTable.View v,string action,string label,int limit){
        v.editor="input-"+serial;
        v.textLimit=limit;v.editorLabel=label;
        v.draft=last?.editor==v.editor?last.draft??"":"";
        v.countCodePoints=true;v.draftLimit=limit;v.draftLabel=label;
        var view=v;
        v.submitPlusOne=Add(v,action=="letter"?"Send letter":"Send message",()=>{
            string text=(view.draft??"").Trim();
            if(text.Length==0)return;
            var data=D(("text",text));
            if(action=="letter")data["targetId"]=recipient;
            link.Act(action,data);
            serial++;recipient=null;page=0;
        })+1;
    }
    Dictionary<string,string> Looks(List<J> present){
        var looks=new Dictionary<string,string>();var used=new HashSet<string>();
        var fallback=new[]{"fox","panda","rabbit","owl","cat","dog","bear","frog","lion","koala","tiger","pig"};
        foreach(var p in present.Where(p=>!p.Flag("bot"))){
            string id=p.Map("look").Text("av");string model=id!=null&&RoomLink.KnownCharacter(id)?id:"fox";
            looks[p.Text("id")]=model;used.Add(model);
        }
        foreach(var p in present.Where(p=>p.Flag("bot"))){
            string id=p.Map("look").Text("av");
            string model=id!=null&&RoomLink.KnownCharacter(id)&&!used.Contains(id)?id:fallback.FirstOrDefault(a=>!used.Contains(a))??"fox";
            looks[p.Text("id")]=model;used.Add(model);
        }
        return looks;
    }
    void Draw(PartyTable.View v){
        var players=Players;string meId=link.seat.pid;
        bool host=meId==S.Text("hostId");
        var self=players.FirstOrDefault(p=>p.Text("id")==meId)??(S.List("observers")??new List<object>()).OfType<J>().FirstOrDefault(p=>p.Text("id")==meId);
        var peers=players.Where(p=>p.Text("id")!=meId&&!p.Flag("departed")&&!(p.Has("alive")&&!p.Flag("alive"))).ToList();
        var present=players.Where(p=>!p.Flag("departed")).ToList();
        var looks=Looks(present);
        var visible=(self!=null&&players.Contains(self)?new[]{self}:Array.Empty<J>()).Concat(present.Where(p=>p!=self)).Take(12).ToList();
        string phase=S.Text("phase");
        v.localRoom=true;v.title="Last Train    /    "+S.Text("code");v.phase=phase;
        v.trainPhase=phase;
        v.platformOrder=visible.Select(p=>p.Int("seat")).ToArray();
        if(phase=="finished"&&S.Has("winner")){
            v.trainWinner=S.Text("winner");
            bool badWon=v.trainWinner=="bad";
            v.trainWinners=visible.Select(p=>!p.Has("role")||TrainNight.Bad(p.Text("role"))==badWon).ToArray();
        }
        if(S.Has("duration")&&S.Has("remainingMs")){
            // Seconds the server has already spent in this phase, on this device's clock.
            v.trainPhaseLength=S.Long("duration");
            // The state may be a poll old, so count the time since it was sent too.
            long since=S.Has("now")&&!S.Flag("paused")?Math.Max(0,link.ServerNow()-S.Long("now")):0;
            v.trainPhaseStart=DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()-Math.Max(0,S.Long("duration")*1000-S.Long("remainingMs")+since);
        }
        v.trainIds=visible.Select(p=>p.Text("id")).ToArray();
        if(phase=="morning"||phase=="discussion"){
            var places=S.Map(phase=="morning"?"timeSpots":"spots");
            v.trainMinutes=S.Int("minutes");
            // Someone who has not moved yet has no place of their own; the scene stands them in the ring.
            v.trainSpots=visible.Select(p=>{
                var q=places.Map(p.Text("id"));
                float At(string key)=>q!=null&&q.TryGetValue(key,out var o)&&o is double d?(float)d:float.NaN;
                return (At("x"),At("y"),At("angle"));
            }).ToArray();
            v.trainHits=(S.List("punches")??new List<object>()).OfType<J>().Select(hit=>
                (Array.IndexOf(v.trainIds,hit.Text("from")),hit.Has("to")?Array.IndexOf(v.trainIds,hit.Text("to")):-1,
                (float)((link.ServerNow()-hit.Long("at"))*.001),hit.TryGetValue("direction",out var way)&&way is double w?(float)w:float.NaN)).ToArray();
        }
        if((phase=="voting"||phase=="revoteInfo")&&S.Has("voteCandidates")){
            var can=S.Strings("voteCandidates");
            v.trainBarred=visible.Select(p=>!can.Contains(p.Text("id"))).ToArray();
        }
        v.actors=visible.Select(p=>looks.TryGetValue(p.Text("id"),out var a)?a:"fox").ToArray();
        // The scenes and the overlay leave out anyone whose name ends in OUT.
        v.names=visible.Select(p=>p.Text("name")+(phase!="lobby"&&phase!="finished"&&p.Has("alive")&&!p.Flag("alive")?" OUT":"")).ToArray();
        if(phase=="voteResult"){
            var gone=(S.List("history")??new List<object>()).OfType<J>().LastOrDefault()?.List("outs")?.FirstOrDefault() as J;
            int seat=gone==null?-1:Array.IndexOf(v.trainIds,gone.Text("id"));
            if(seat>=0)v.trainExit=new TrainBallot(null,null,gone.Has("alignment")?gone.Text("alignment")=="bad"?"Saboteur":"Good":null,
                new TrainDeparture(seat,()=>DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),v.trainPhaseStart));
        }
        v.detail=string.Join("   ",present.Select(p=>p.Text("name")+(p.Text("id")==S.Text("hostId")?" (host)":"")));
        bool calm=phase=="lobby"||phase=="finished";
        if(phase!="lobby"){
            var cabins=visible.Select(p=>{
                if(!cabinIds.TryGetValue(p.Text("id"),out int k)){k=cabinIds.Count;cabinIds[p.Text("id")]=k;}
                return k;
            }).ToArray();
            v.journal=new PartyTable.JournalPacket{journey=journey,cabins=cabins,enabled=false,seconds=(int)Math.Max(0,(S.Long("remainingMs")+999)/1000)};
        }
        SyncActivity(v);
        if(SocialDraw(v))return;
        var letters=(Me.List("letters")??new List<object>()).OfType<J>().ToList();
        void MailButton(){
            int unread=letters.Count(m=>!m.Flag("read"));
            Add(v,unread>0?"Letters ("+unread+")":"Letters",()=>{box=true;serial++;});
        }
        if(box&&!S.Flag("paused")){Letterbox(v,letters,present,self);return;}
        if(calm){
            if(phase=="finished"&&Me.Has("role")){
                // Your notebook stays open to you after the journey, as on the web.
                var kept=JournalReports();string top=CardHeader();
                v.secret=Reports(kept,top);v.journal.enabled=true;v.journal.reports=kept;v.journal.cardStart=top.Length;v.journal.cardRole=Me.Text("role");
            }
            if(phase=="finished")v.detail=S.Text("winReason")??S.Text("winningTeam")??S.Text("winner")??"Match complete";
            if(host){
                if(visible.Count<12)DoIt(v,"Add bot","addBot");
                if(players.Any(p=>p.Flag("bot")))DoIt(v,"Remove bot","removeBot");
                DoIt(v,"Start","start",D(("openFloor",true)));
                HostSettings(v,visible.Count);
                foreach(var q in peers.Where(p=>!p.Flag("bot")))DoIt(v,"Remove "+q.Text("name"),"kick",D(("target",q.Text("id")),("targetId",q.Text("id"))));
            }
            v.detail+="\nShare room code "+S.Text("code")+".";
            MailButton();SocialAttach(v);
            DoIt(v,"Leave","leave");v.leavePlusOne=v.options.Length;
            return;
        }
        var reports=JournalReports();
        string header=CardHeader();
        v.secret=Reports(reports,header);
        var team=TeamCopy();
        v.journal.enabled=true;v.journal.reports=reports;v.journal.cardStart=header.Length;v.journal.cardRole=Me.Text("role");
        if(team!=null){v.journal.teamStatus=team.Value.en;v.journal.teamZh=team.Value.zh;v.journal.teamTw=team.Value.tw;}
        var quest=Me.Map("quest");
        if(quest!=null){
            v.journal.questKey=quest.Text("key");
            v.journal.questCount=quest.Flag("done")?quest.Int("target"):quest.Flag("end")?-1:quest.Int("n");
        }
        v.secret+=QuestCard(quest);
        if(S.Flag("paused")){
            v.phase="Paused";v.detail="Journey paused    /    "+phase;
            if(host)DoIt(v,"Resume","resume");
            return;
        }
        if(ActivityDraw(v))return;
        if(GhostDraw(v))return;
#if UNITY_5_3_OR_NEWER
        if(phase=="briefing"&&S.List("mix")!=null)v.briefing=S.List("mix").SelectMany(m=>Enumerable.Repeat(m.Text("role"),Math.Clamp(m.Int("count"),0,12))).ToArray();
#endif
        if(phase=="briefing"&&!Me.Flag("ready"))DoIt(v,"Ready","ready");
        if(phase=="night"&&Me.Flag("alive")){
            var chat=TeamChat();
            if(chat!=null){
                v.journal.teamRound=chat.Value.round;v.journal.sent=chat.Value.sent;v.journal.incoming=chat.Value.incoming;v.journal.teamLog=chat.Value.log;
                var messages=(Me.List("whispers")??new List<object>()).OfType<J>().ToList();
                v.secret+="\nTeam   /   "+string.Join(", ",(Me.List("allies")??new List<object>()).Select(p=>p.Text("name")+(p.Flag("alive")?"":" (out)")))+
                    "\n"+string.Join("\n",messages.Select(m=>(Name(m.Text("id"))??"Skip")+"   "+m.Text("text")));
                if(whispering){
                    v.phase="Team chat";
                    v.detail="Open Private card to read team messages.";
                    if(messages.Count(m=>m.Text("id")==meId)<6)Compose(v,"whisper","Team only",160);
                    else v.detail+=" You have sent six messages this turn.";
                    Add(v,"Back to night",()=>{whispering=false;serial++;});
                    return;
                }
                Add(v,"Team chat",()=>{whispering=true;serial++;});
                v.journal.teamPlusOne=v.options.Length;
            }
            Controls(v);
        }
        if(phase=="discussion"){
            v.detail=string.Join("\n",(S.List("messages")??S.List("speeches")??new List<object>()).Select(q=>(Name(q.Text("id"))??"Skip")+"   "+q.Text("text")));
            bool open=S.Flag("openFloor");
            bool speaking=open?S.Flag("canTalk"):S.Text("speakerId")==meId;
#if UNITY_5_3_OR_NEWER && PARTY_VOICE
            if(!open&&SpeechControls(v,speaking))return;
#endif
            if(speaking&&!showFloor)Compose(v,open?"loungeChat":"speak","Discussion",280);
            if(speaking)foreach(var q in peers)DoIt(v,"Suspect "+q.Text("name"),open?"loungeChat":"speak",D(("text","I suspect "+q.Text("name"))));
            if(host&&open)DoIt(v,"End discussion","endFloor");
            if(open){
                Add(v,showFloor?"Read messages":"Lounge floor",()=>showFloor=!showFloor);
                if(showFloor){
                    v.detail=string.Join("\n",(S.List("messages")??new List<object>()).Skip(Math.Max(0,(S.List("messages")?.Count??0)-2)).Select(q=>(Name(q.Text("id"))??"Skip")+"   "+q.Text("text")));
                    Lounge(v);
                }
            }
        }
        if(phase=="voting"&&Me.Flag("alive")&&!Me.Has("vote")){
            var candidates=S.Strings("voteCandidates");
            foreach(var q in peers.Concat(new[]{self}).Where(q=>q!=null&&(!S.Has("voteCandidates")||candidates.Contains(q.Text("id"))))){
                DoIt(v,q.Text("name"),"vote",D(("targetId",q.Text("id"))));
                if(Me.Text("role")=="speaker"&&!Me.Map("used").Flag("double"))DoIt(v,"Double "+q.Text("name"),"vote",D(("targetId",q.Text("id")),("doubled",true)));
            }
            DoIt(v,"Skip","vote");
        }
        var history=(S.List("history")??new List<object>()).OfType<J>().ToList();
        var lastEvent=history.LastOrDefault();
        if(phase=="morning"||phase=="voteResult"||phase=="revoteInfo"){
            var lastWords=lastEvent?.Map("lastWords");
            if(lastWords!=null)v.detail=Name(lastWords.Text("id"))+"   /   "+lastWords.Text("text")+"\n"+v.detail;
            else if(phase=="voteResult"&&lastEvent?.Text("type")=="vote"&&(lastEvent.List("outs")??new List<object>()).Any(p=>p.Text("id")==meId))
                Compose(v,"lastWords","Last words",120);
            var outs=(lastEvent?.List("outs")??new List<object>()).Select(p=>Name(p.Text("id"))).ToList();
            v.detail="Out   /   "+(outs.Count>0?string.Join(", ",outs):"Nobody")+"\n"+v.detail;
        }
        if(phase=="morning"&&S.Flag("canChooseTime"))Lounge(v);
        if(S.Has("remainingMs"))v.detail=(S.Long("remainingMs")+999)/1000+"s left\n"+v.detail;
        if(host)DoIt(v,"Pause","pause");
        SocialAttach(v);
        MailButton();
        if(host&&(!S.Flag("openFloor")||phase=="voteResult"&&(S.Flag("revealed")||(lastEvent?.List("outs")?.Count??0)==0))&&(phase=="morning"||phase=="voteResult"))
            DoIt(v,"Continue","advance");
    }
    void HostSettings(PartyTable.View v,int count){
        var settings=new J{["extra"]="brave",["blocker"]=false,["discussion"]="chat",["events"]=true,["footsteps"]=true,["observers"]=true};
        foreach(var kv in S.Map("settings")??new J())settings[kv.Key]=kv.Value;
        if(!settings.ContainsKey("openFloor")||settings["openFloor"]==null)settings["openFloor"]=true;
        bool F(string k)=>settings.Flag(k);
        J With(string k,object value){var n=new J(settings);n[k]=value;return n;}
        v.detail+="\n"+count+"/12 travellers   /   "+(F("openFloor")?"Open lounge":"Timed speeches")+"   /   "+(F("quick")?"Quick":"Standard");
        DoIt(v,"Shuffle roles","shuffleRoles");
        foreach(var (key,label) in new[]{("events","Events"),("observers","Observers"),("footsteps","Footsteps"),("quick","Quick play"),("openFloor","Open lounge"),("autoShuffle","Auto shuffle")})
            DoIt(v,label+(F(key)?" on":" off"),"settings",With(key,!F(key)));
        if(settings.Has("roles")||F("autoShuffle")){
            var n=With("autoShuffle",false);n["roles"]=null;
            DoIt(v,"Use standard roles","settings",n);
        }else{
            if(count==12)DoIt(v,"Blocker "+(F("blocker")?"on":"off"),"settings",With("blocker",!F("blocker")));
            if(count>=9)DoIt(v,settings.Text("extra")=="brave"?"Use Speaker":"Use Brave","settings",With("extra",settings.Text("extra")=="brave"?"speaker":"brave"));
        }
        if(!F("openFloor")){
            foreach(int seconds in new[]{15,20,30,45})DoIt(v,"Speeches "+seconds+"s","settings",With("speakSeconds",seconds));
            v.detail+="   /   "+settings.Int("speakSeconds")+"s";
        }
    }
    void Letterbox(PartyTable.View v,List<J> letters,List<J> present,J self){
        string phase=S.Text("phase");
        v.phase="Letterbox";
        bool quiet=S.Map("event").Text("key")=="quiet"&&(phase=="settling"||phase=="night");
        bool calm=phase=="lobby"||phase=="finished";
        var targets=present.Where(p=>p!=self&&!p.Flag("bot")&&(calm||p.Flag("alive")==self?.Flag("alive"))).ToList();
        var to=targets.FirstOrDefault(p=>p.Text("id")==recipient);
        if(to!=null&&!quiet){
            v.detail="Private letter to "+to.Text("name");
            Compose(v,"letter","Letter",500);
            Add(v,"Cancel",()=>{recipient=null;serial++;});
        }else{
            recipient=null;
            int pages=Math.Max(1,(letters.Count+9)/10);
            page=Math.Min(page,pages-1);
            var batch=Enumerable.Reverse(letters).Skip(page*10).Take(10).ToList();
            var unread=batch.Where(m=>!m.Flag("read")&&m.Text("to")==link.seat.pid).ToList();
            v.detail=(batch.Count>0?"Open Private card to read letters. Page "+(page+1)+" of "+pages:"No letters yet.")+
                (quiet?"\nQuiet carriage. Writing is closed tonight.":targets.Count>0?"\nChoose a traveller to write to.":"\nNo eligible human recipients.");
            v.secret=string.Join("\n\n",batch.Select(m=>(m.Text("from")==link.seat.pid?"To "+(Name(m.Text("to"))??"Skip"):"From "+(Name(m.Text("from"))??"Skip"))+
                (m.Flag("read")?"":"   NEW")+"\n"+m.Text("text")));
            if(unread.Count>0)DoIt(v,"Mark page read","dismissLetters",D(("letterIds",unread.Select(m=>m.Text("id")).ToList())));
            if(page>0)Add(v,"Newer letters",()=>page--);
            if(page+1<pages)Add(v,"Older letters",()=>page++);
            if(!quiet)foreach(var target in targets){string id=target.Text("id");Add(v,"Write to "+target.Text("name"),()=>{recipient=id;serial++;});}
        }
        Add(v,"Close letters",CloseBox);
    }

    // ---- night.cjs ----
    void Controls(PartyTable.View v){
        var m=Me;var used=m.Map("used")??new J();string stage=S.Text("nightRole"),role=m.Text("role");
        if(!m.Flag("alive")||m.Flag("departed")||m.Flag("observer")||S.Text("phase")!="night"||S.Flag("paused"))return;
        var hall=S.Map("corridor");bool cut=S.Map("event").Text("key")=="power-cut";
        string meId=link.seat.pid;
        var others=Players.Where(p=>p.Text("id")!=meId&&p.Flag("alive")&&!p.Flag("departed")).ToList();
        var team=new HashSet<string>((m.List("allies")??new List<object>()).Select(p=>p.Text("id")));
        string N(string id)=>Name(id)??"Unknown";
        var targeted=new Dictionary<string,string>{["inspector"]="check",["guard"]="guard",["porter"]="post",["brave"]="cover",["conductor"]="manifest",["steward"]="pill"};
        var chosen=m.Map("nightChoice");
        bool bad=stage=="saboteur"&&m.Text("group")=="saboteur";
        if(hall!=null){
            int at=hall.Int("at");
            var target=others.FirstOrDefault(p=>p.Int("seat")==at&&at!=0);
            bool inspector=role=="inspector"&&!cut&&chosen==null;
            bool visit=role==stage&&chosen==null&&(role=="medic"?!m.Flag("blocked")&&!m.Has("medicineChoice"):
                targeted.ContainsKey(role??"")&&role!="inspector"&&!(role=="brave"&&used.Flag("cover")));
            bool scout=role=="speaker"||role=="trainee"||role=="careful"||role=="passenger"&&S.Int("round")>1;
            var device=S.Map("receiver");
            var nearbyRaw=(hall.List("nearby")??new List<object>()).OfType<J>().ToList();
            v.detail="Corridor   /   "+(at!=0?"Door "+at+"   "+(target?.Text("name")??""):"Home")+"   /   "+(hall.Long("remaining")+999)/1000+"s left"+
                "\n"+string.Join("  ",(visiting||hall.Flag("empty")?new List<J>():nearbyRaw).Select(q=>
                    (q.Has("ally")&&team.Contains(q.Text("ally"))?N(q.Text("ally")):"Footsteps")+" at "+q.Int("seat")+(q.Int("dir")<0?" ←":q.Int("dir")>0?" →":"")));
            if(at!=0){
                var available=new bool[Players.Count];
                foreach(var p in Players){int seat=p.Int("seat");if(seat>0&&seat<=available.Length)available[seat-1]=p.Flag("alive")&&!p.Flag("departed");}
                var nearby=hall.Flag("empty")||visiting?new PartyTable.Sighting[0]:nearbyRaw.Select(q=>new PartyTable.Sighting{
                    seat=q.Int("seat"),dir=q.Int("dir"),ally=q.Has("ally")&&m.Text("group")=="saboteur"&&team.Contains(q.Text("ally"))}).ToArray();
                v.roomActivity="patrol";
                v.patrol=new PartyTable.PatrolPacket{at=at,remaining=hall.Int("remaining"),hidden=hall.Flag("hidden"),empty=hall.Flag("empty"),visiting=visiting,available=available,nearby=nearby};
                if(!visiting&&target!=null&&(bad||inspector||visit)){
                    string op=hall.Flag("empty")?(bad?"bomb":"dust"):bad&&hall.Text("lead")!=meId?"mark":"enter";
                    if(!(op=="mark"&&hall.Flag("hidden")))DoIt(v,op+" "+target.Text("name"),"corridor",D(("op",op),("targetId",target.Text("id"))));
                }
                if(hall.Flag("empty")||visiting)DoIt(v,"Exit cabin","corridor",D(("op","exit")));
                else{
                    DoIt(v,hall.Flag("hidden")?"Show":"Hide","corridor",D(("op","hide")));
                    foreach(int dir in new[]{-1,1})DoIt(v,dir<0?"Left":"Right","corridor",D(("op","step"),("dir",dir)));
                }
                DoIt(v,"Return","corridor",D(("op","return")));
            }else{
                if(callSeat>0&&DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()-callAt<CallMs){
                    v.roomActivity="patrol";v.trainCallAt=callAt;v.trainRaid=bad;
                    v.patrol=new PartyTable.PatrolPacket{at=callSeat,remaining=1000,visiting=true,available=Players.Select(p=>true).ToArray(),nearby=new PartyTable.Sighting[0]};
                }else if((bad||inspector||visit||scout)&&!hall.Flag("done")&&hall.Long("remaining")>0&&!device.Flag("pending")&&!device.Flag("moving")&&!device.Has("doorMs"))
                    DoIt(v,"Enter hall","corridor",D(("op","out")));
                if(device!=null){
                    var log=device.List("log")??new List<object>();
                    if(log.Count>0)v.secret+="\nReceiver\n"+string.Join("\n",log.Select(e=>"Phase "+e.Int("phase")+"   /   "+e.Text("walker")+(e.Int("dir")<0?" left":" right")));
                    v.detail+="\nReceiver parts "+(device.List("parts")?.Count??0)+(device.Flag("pending")?"   Searching…":device.Flag("listening")?"   Listening":device.Flag("found")?"   Moving to door":"");
                    var tried=(device.List("tried")??new List<object>()).Select(x=>(int)(double)x).ToHashSet();
                    if(!device.Flag("found")&&!device.Flag("pending")&&!device.Flag("moving")&&(S.Int("nightPhase")==1||S.Long("remainingMs")>=2000))
                        for(int dir=0;dir<(device.Flag("legacy")?20:15);dir++)
                            if(!tried.Contains(dir))DoIt(v,"Search "+(dir+1),"corridor",D(("op","search"),("dir",dir)));
                }
            }
        }
        if(bad){
            string attackId=chosen?.Text("attackId");
            var powers=new Dictionary<string,string>{["blocker"]="block",["forger"]="disguise",["framer"]="frame",["silencer"]="gag",["smuggler"]="smuggle"};
            if(powers.TryGetValue(role??"",out var power)&&!used.Flag(power)){
                if(power=="smuggle")DoIt(v,"Smuggle","night",D(("power",power),("attackId",attackId)));
                else foreach(var p in Players){
                    if(!p.Flag("alive")||p.Flag("departed"))continue;
                    if(power=="disguise"?!team.Contains(p.Text("id")):p.Text("id")==meId||power=="frame"&&team.Contains(p.Text("id")))continue;
                    DoIt(v,power+" "+p.Text("name"),"night",D(("power",power),("targetId",p.Text("id")),("attackId",attackId)));
                }
            }
            if(!(hall?.Flag("done")??false)&&!(hall?.Flag("planted")??false)&&!(S.Map("event").Text("key")=="full-moon"&&S.Long("remainingMs")<=(S.Long("duration")-15)*1000))
                DoIt(v,"Skip attack","night",D(("power","pass")));
            return;
        }
        if(stage!=role||stage=="rest")return;
        if(role=="medic"){
            if(m.Flag("blocked")||m.Has("medicineChoice"))return;
            var medicine=m.Map("medicine")??new J();
            if(m.Has("patientId")&&medicine.Int("heal")>0){
                v.secret+="\nPatient   /   "+N(m.Text("patientId"));
                DoIt(v,"Heal","medicine",D(("power","heal")));
            }
            if(medicine.Int("poison")>0)foreach(var p in others)DoIt(v,"Poison "+p.Text("name"),"medicine",D(("power","poison"),("targetId",p.Text("id"))));
            DoIt(v,"Skip medicine","medicine",D(("power","pass")));
            return;
        }
        if(chosen!=null)return;
        if(targeted.TryGetValue(role??"",out var own)&&!(cut&&own=="check")&&!(own=="cover"&&used.Flag("cover")))foreach(var p in others){
            var lastUse=used.Map("last");
            if((own=="post"||own=="guard"||own=="pill")&&lastUse!=null&&lastUse.Int("round")==S.Int("round")-1&&lastUse.Text("targetId")==p.Text("id"))continue;
            DoIt(v,own+" "+p.Text("name"),"night",D(("power",own),("targetId",p.Text("id"))));
        }
        if(role=="witness"&&!cut&&m.Int("sightsLeft")>0)foreach(string key in new[]{"watch","glimpse"})DoIt(v,key,"night",D(("power",key)));
        var solo=new Dictionary<string,string>{["careful"]="lock",["signalman"]="signal"};
        if(solo.TryGetValue(role??"",out var s1)&&!used.Flag(s1))DoIt(v,s1,"night",D(("power",s1)));
        DoIt(v,"Pass night action","night",D(("power","pass")));
    }
    PartyTable.JournalReport[] JournalReports(){
        string N(string id)=>Name(id)??"Unknown";
        string Cabin(int seat)=>Players.FirstOrDefault(p=>p.Int("seat")==seat)?.Text("name")??"Cabin "+seat;
        var catalog=S.Map("catalog");
        string[] Facts(J q){
            string type=q.Text("type")??"";
            switch(type){
                case "clue":case "ghostReveal":return new[]{N(q.Text("targetId")),q.Text("role")};
                case "promotion":return new[]{q.Text("role"),q.Flag("backup")?"backup":"trainee"};
                case "check":return new[]{N(q.Text("targetId")),q.Text("alignment"),q.Flag("dust")?"dust":""};
                case "watch":return new[]{q.Has("targetId")?N(q.Text("targetId")):""};
                case "manifest":return new[]{N(q.Text("targetId")),q.Flag("walked")?"out":"in"};
                case "glimpse":return q.Strings("ids").Select(N).ToArray();
                case "post":return new[]{N(q.Text("targetId"))}.Concat(q.Strings("ids").Select(N)).ToArray();
                case "sleep":return Array.Empty<string>();
                case "footsteps":return new[]{q.Text("time")}.Concat((q.List("from")??new List<object>()).Select(x=>Convert.ToString(x is double d?(object)(long)d:x,System.Globalization.CultureInfo.InvariantCulture))).ToArray();
                case "lock":return new[]{q.Text("time")}.Concat(Near(q).Select(Cabin)).ToArray();
                case "ghostWhisper":return new[]{N(q.Text("from")),q.Text("word"),q.Has("aboutId")?N(q.Text("aboutId")):""};
                default:return type.EndsWith("-blocked")?new[]{type.Substring(0,type.Length-8)}:null;
            }
        }
        string Message(J q){
            string type=q.Text("type")??"";
            string role=catalog.Map(q.Text("role")??"").Text("name")??q.Text("role");
            string target=N(q.Text("targetId"));
            switch(type){
                case "clue":return target+" cannot be the "+role+".";
                case "ghostReveal":return target+" is the "+role+".";
                case "promotion":return (q.Flag("backup")?"Five-player backup. You lose your previous power. ":"Trainee promotion. ")+
                    "You inherited the "+role+" role. Your new power starts next night.";
                case "check":return target+" is "+(q.Text("alignment")??"").ToUpperInvariant()+"."+(q.Flag("dust")?" Dust trace.":"");
                case "watch":return q.Has("targetId")?"The Saboteurs targeted "+target+". This does not reveal their side.":"No attack was chosen.";
                case "manifest":return target+"   /   "+(q.Flag("walked")?"Walked":"Stayed in");
                case "glimpse":return q.Strings("ids").Length>0?"One of these travellers is a Saboteur: "+string.Join(", ",q.Strings("ids").Select(N)):"The corridor was empty.";
                case "post":return target+"   /   "+(q.Strings("ids").Length>0?"Visitors: "+string.Join(", ",q.Strings("ids").Select(N)):"No visitors");
                case "sleep":return "A sleeping pill stopped your power and protected you from the attack.";
                case "footsteps":return q.Text("time")+"   /   Possible origins "+string.Join(", ",(q.List("from")??new List<object>()).Select(x=>x is double d?((long)d).ToString():Convert.ToString(x)));
                case "lock":return q.Text("time")+"   /   Lock heard next door   /   "+string.Join(" or ",Near(q).Select(Cabin));
                case "ghostWhisper":return N(q.Text("from"))+" whispered “"+q.Text("word")+"”"+(q.Has("aboutId")?" about "+N(q.Text("aboutId")):"")+".";
                default:return type.EndsWith("-blocked")?"Your "+type.Substring(0,type.Length-8)+" was blocked. No result is known.":type;
            }
        }
        return (Me.List("reports")??new List<object>()).OfType<J>().Select(q=>new PartyTable.JournalReport{
            night=q.Int("round"),kind=(q.Text("type")??"").EndsWith("-blocked")?"blocked":q.Text("type"),message=Message(q),facts=Facts(q)}).ToArray();
    }
    static IEnumerable<int> Near(J q)=>(q.List("near")??new List<object>()).Select(x=>(int)(double)x).Distinct();
    bool TeamActive(){
        var m=Me;
        return S.Text("phase")=="night"&&!S.Flag("paused")&&m.Flag("alive")&&!m.Flag("departed")&&!m.Flag("observer")&&m.Text("group")=="saboteur";
    }
    List<string> TeamStatus(int lang=0){
        string T(string en,string zh,string tw)=>lang==1?zh:lang==2?tw:en;
        var lines=new List<string>();
        if(!TeamActive())return lines;
        var m=Me;var hall=S.Map("corridor");
        string N(string id)=>Name(id)??T("Unknown","未知","未知");
        var allies=new HashSet<string>((m.List("allies")??new List<object>()).Where(p=>p.Flag("alive")).Select(p=>p.Text("id")));
        allies.Add(link.seat.pid);
        if(S.Int("nightPhase")==2){
            lines.Add(T("Attack target","袭击目标","襲擊目標")+"   /   "+(m.Has("attackId")?N(m.Text("attackId")):T("No attack","无人","無人")));
            var strike=hall?.Map("strike");
            if(strike!=null&&allies.Contains(strike.Text("by")??""))
                lines.Add(T("Executor","执行者","執行者")+"   /   "+N(strike.Text("by"))+(strike.Flag("bomb")?"   /   "+T("Bomb","炸弹","炸彈"):""));
            return lines;
        }
        var choices=m.List("teamChoices");
        if(S.Text("nightRole")!="saboteur"||choices==null)return new List<string>();
        if(hall!=null&&allies.Contains(hall.Text("lead")??""))lines.Add(T("Lead","领队","領隊")+"   /   "+N(hall.Text("lead")));
        lines.Add(T("Team votes","队伍投票","隊伍投票"));
        foreach(var q in choices.OfType<J>()){
            string id=q.Text("id");
            if(!allies.Contains(id??""))continue;
            string vote=!q.Flag("selected")?T("Pending","待决定","待決定"):q.Has("attackId")?N(q.Text("attackId")):T("Skip","跳过","跳過");
            int door=id==link.seat.pid?hall?.Int("at")??0:(hall?.List("team")??new List<object>()).FirstOrDefault(p=>p.Text("id")==id)?.Int("seat")??0;
            string where=door>0&&door<=Players.Count?"   /   "+T("Door","房门","房門")+" "+door:"";
            lines.Add((id==link.seat.pid?T("You","你","你"):N(id))+"   /   "+vote+where);
        }
        return lines;
    }
    (string en,string zh,string tw)? TeamCopy(){
        string en=string.Join("\n",TeamStatus());
        if(en.Length==0)return null;
        return (en,string.Join("\n",TeamStatus(1)),string.Join("\n",TeamStatus(2)));
    }
    string CardHeader(){
        var m=Me;var supplies=m.Text("role")=="medic"&&m.Flag("alive")?m.Map("medicine"):null;
        var card=new List<string>{m.Text("role")};card.AddRange(TeamStatus());
        if(supplies!=null)card.Add("Heal "+(supplies.Int("heal")>0?"available":"used")+"   /   Poison "+(supplies.Int("poison")>0?"available":"used"));
        return string.Join("\n",card);
    }
    static string Reports(PartyTable.JournalReport[] rows,string header)=>
        string.Join("\n",new[]{header}.Concat(rows.Reverse().Select(r=>"Night "+r.night+"   /   "+r.kind+"   /   "+r.message)));
    (int round,int sent,int incoming,string log)? TeamChat(){
        var m=Me;var whispers=m.List("whispers");
        if(!TeamActive()||S.Text("nightRole")!="saboteur"||S.Int("nightPhase")==2||whispers==null)return null;
        int sent=whispers.Count(q=>q.Text("id")==link.seat.pid);
        var lines=whispers.AsEnumerable().Reverse().Select(q=>(Name(q.Text("id"))??"Former traveller")+"   /   "+q.Text("text"));
        return (S.Int("round"),sent,whispers.Count-sent,string.Join("\n",new[]{"Team only    /    "+sent+" of 6 sent"}.Concat(TeamStatus()).Concat(lines)));
    }

    // ---- activities.cjs ----
    (bool listen,bool climb,J run) SyncActivity(PartyTable.View v){
        var m=Me;
        bool listen=m.Flag("alive")&&!m.Flag("departed")&&!m.Flag("observer")&&m.Text("group")!="saboteur"&&
            S.Text("phase")=="night"&&S.Int("nightPhase")==1&&!S.Has("receiver")&&!FootstepsOff();
        bool climb=m.Flag("climbOpen")&&!m.Flag("alive")&&!m.Flag("departed")&&!m.Flag("observer");
        var gc=m.Map("ghostClimb");
        var run=climb&&gc!=null&&!gc.Flag("done")?gc:null;
        string id=run!=null?"climb-"+run.Long("seed"):listen?"listen-"+S.Int("round"):null;
        string next=id!=null?S.Text("code")+"-"+S.Int("match")+"-"+id:null;
        if(next!=activityKey){activityKey=next;peak=false;rubs=0;activityMode=run!=null&&activityMode=="start"?"climb":null;}
        if(activityKey!=null)v.activityKey=activityKey;
        if(S.Flag("paused"))activityMode=null;
        return (listen,climb,run);
    }
    bool FootstepsOff()=>S.Map("settings") is J st&&st.TryGetValue("footsteps",out var f)&&f is bool on&&!on;
    bool ActivityDraw(PartyTable.View v){
        var (listen,climb,run)=SyncActivity(v);
        if(S.Flag("paused"))return false;
        var m=Me;
        if(climb){
            var seen=new HashSet<string>((m.List("reports")??new List<object>()).Where(r=>r.Text("type")=="ghostReveal").Select(r=>r.Text("targetId")));
            var choices=Players.Where(p=>p.Text("id")!=link.seat.pid&&!seen.Contains(p.Text("id"))).ToList();
            if(choices.Count==0)return false;
            if(run==null){
                if(activityMode=="confirm"){
                    v.phase="Ghost climb";
                    v.detail="Reach the peak to learn one role. Starting a climb closes any unused ghost whisper.";
                    Add(v,"Start climb",()=>{link.Act("ghostClimb");activityMode="start";});
                    Add(v,"Cancel",()=>activityMode=null);
                    return true;
                }
                Add(v,"Ghost climb",()=>activityMode="confirm");
            }else if(activityMode=="climb"){
                v.phase="Ghost climb";
                Add(v,"Back",()=>activityMode=null);
                if(peak){
                    v.detail="Peak reached. Choose a traveller to learn their role privately.";
                    foreach(var p in choices){string id=p.Text("id");Add(v,"Reveal "+p.Text("name"),()=>link.Act("ghostReveal",D(("targetId",id))));}
                }else{v.courseSeed=(int)run.Long("seed");v.roomActivity="climb";}
                return true;
            }else Add(v,peak?"Reveal role":"Resume climb",()=>activityMode="climb");
        }
        if(listen){
            var coin=m.Map("listen")??new J();
            if(activityMode!="listen"){Add(v,"Listen at door",()=>activityMode="listen");return false;}
            v.phase="Listen at door";
            int bonus=coin.Int("bonus"),flips=coin.List("flips")?.Count??0,left=2+bonus-flips;
            if(coin.Flag("heads")){
                v.detail=coin.Flag("sharp")?"Sharp hearing active. Check your private card at dawn.":"Hold to lean. Keep the needle in green for eight seconds.";
                if(!coin.Flag("sharp"))v.roomActivity="balance";
            }else if(left>0){
                v.detail=(flips>0?"Tails. ":"")+"Flip heads to hear footsteps. Flips left   /   "+left;
                Add(v,"Flip",()=>link.Act("listen"));
            }else if(bonus<2){
                int needed=new[]{15,25}[bonus];
                v.detail="Rub the coin to earn another flip.";
                Add(v,"Rub "+rubs+" / "+needed,()=>{
                    if(rubs+1<needed){rubs++;return;}
                    link.Act("earnFlip");rubs=0;
                });
            }else v.detail="All four flips landed tails. Try again next night.";
            v.detail+="   /   "+(S.Long("remainingMs")+999)/1000+"s";
            Add(v,"Back",()=>activityMode=null);
            return true;
        }
        return false;
    }
    void ActivityComplete(){
        if(S.Flag("paused"))return;
        var m=Me;
        if(activityMode=="climb"&&m.Map("ghostClimb")!=null&&!m.Map("ghostClimb").Flag("done"))peak=true;
        if(activityMode=="listen"&&m.Map("listen")?.Flag("heads")==true&&!m.Map("listen").Flag("sharp")){
            activityMode=null;
            link.Act("sharpen");
        }
    }

    // ---- ghost.cjs ----
    bool GhostDraw(PartyTable.View v){
        var m=Me;
        if(!m.Flag("ghostOpen")||m.Flag("alive")||m.Flag("departed")||m.Flag("observer")||S.Flag("paused")){ResetGhost();return false;}
        var living=Players.Where(p=>p.Flag("alive")&&!p.Flag("departed")).ToList();
        string N(string id)=>Name(id)??"Unknown";
        var roles=m.Strings("ghostRoles");
        var allies=new HashSet<string>((m.List("allies")??new List<object>()).Select(p=>p.Text("id")));
        var pool=living.Where(p=>m.Text("ghostKind")!="powers"||!allies.Contains(p.Text("id"))).ToList();
        string key=RoomJson.Write(new List<object>{S.Int("match"),S.Int("round"),S.Text("phase"),m.Int("ghostNeed"),roles.ToList(),living.Select(p=>p.Text("id")).ToList()});
        if(key!=ghostSignature){ResetGhost();ghostSignature=key;}
        int need=m.Int("ghostNeed");
        bool guess=need>0&&!m.Has("ghostGuess")&&pool.Count>=need;
        bool whisper=m.Flag("whisperOpen")&&living.Count>0;
        if(ghostMode=="guess"&&!guess||ghostMode=="whisper"&&!whisper){ResetGhost();ghostSignature=key;}
        string Role(int i)=>i<roles.Length&&!string.IsNullOrEmpty(roles[i])?roles[i]:"Saboteur";
        if(ghostMode==null){
            if(guess)Add(v,"Ghost guess",()=>ghostMode="guess");
            if(whisper)Add(v,"Ghost whisper",()=>ghostMode="whisper");
            var locked=m.Map("ghostGuess");
            if(locked!=null){
                var lr=locked.Strings("roles");
                v.secret+="\nLocked guess   /   "+string.Join(", ",locked.Strings("ids").Select((id,i)=>(i<lr.Length&&!string.IsNullOrEmpty(lr[i])?lr[i]:"Saboteur")+" — "+N(id)));
            }
            var sent=m.Map("whisper");
            if(sent!=null)v.secret+="\nWhisper to "+N(sent.Text("to"))+"   /   "+sent.Text("word")+(sent.Has("aboutId")?"   /   "+N(sent.Text("aboutId")):"");
            return false;
        }
        v.phase=ghostMode=="guess"?"Ghost guess":"Ghost whisper";
        if(ghostMode=="guess"){
            v.detail=string.Join("\n",ghostIds.Select((id,i)=>Role(i)+" — "+N(id)));
            if(ghostIds.Count<need){
                v.detail+="\nChoose "+Role(ghostIds.Count)+"    /    "+(ghostIds.Count+1)+" of "+need;
                foreach(var p in pool){string id=p.Text("id");if(!ghostIds.Contains(id))Add(v,p.Text("name"),()=>ghostIds.Add(id));}
            }else{
                v.detail+="\nLock once for this journey.";
                Add(v,"Lock guess",()=>{link.Act("ghostGuess",D(("ids",ghostIds.ToList<object>())));ResetGhost();});
            }
            if(ghostIds.Count>0)Add(v,"Undo",()=>ghostIds.RemoveAt(ghostIds.Count-1));
        }else if(ghostTo==null){
            v.detail="Choose a living traveller to receive one word.";
            foreach(var p in living){string id=p.Text("id");Add(v,p.Text("name"),()=>ghostTo=id);}
        }else if(ghostWord==null){
            v.detail="Whisper to "+N(ghostTo);
            foreach(string w in S.Strings("whisperWords")){string word=w;Add(v,w,()=>ghostWord=word);}
        }else if(ghostAbout==null){
            v.detail=N(ghostTo)+"   /   "+ghostWord+"\nOptionally name another traveller.";
            Add(v,"Word only",()=>ghostAbout=false);
            foreach(var p in living){string id=p.Text("id");if(id!=ghostTo)Add(v,"About "+p.Text("name"),()=>ghostAbout=id);}
        }else{
            string about=ghostAbout as string;
            v.detail="To "+N(ghostTo)+"   /   "+ghostWord+(about!=null?"   /   "+N(about):"")+"\nOne whisper per journey. Confirm the recipient and word.";
            Add(v,"Send whisper",()=>{link.Act("ghostWhisper",D(("targetId",ghostTo),("word",ghostWord),("aboutId",about)));ResetGhost();});
        }
        Add(v,"Cancel",ResetGhost);
        return true;
    }

    // ---- lounge.cjs ----
    void Lounge(PartyTable.View v){
        bool dawn=S.Text("phase")=="morning";
        var positions=dawn?S.Map("timeSpots"):S.Map("spots");
        if(positions==null||dawn&&!S.Flag("canChooseTime"))return;
        var map=new List<PartyTable.MapItem>();
        void Tile(float x,float y,float w,float h,string label,string action,J data){
            int plus=0;
            if(action!=null){DoIt(v,label,action,data);plus=v.options.Length;}
            map.Add(new PartyTable.MapItem{x=x,y=y,w=w,h=h,label=action!=null?label:"",actionPlusOne=plus});
        }
        string meId=link.seat.pid;
        if(dawn){
            for(int i=0;i<4;i++)Tile(800*(i%2),490*(i/2),800,490,(i+2)+" minutes","minutes",D(("minutes",i+2)));
            DoIt(v,"Clear time choice","minutes",D(("x",.5),("y",.5)));
            v.detail="Your choice   /   "+(S.Int("minutes")>0?S.Int("minutes")+" minutes":"Undecided")+"\n"+v.detail;
        }else{
            var here=positions.Map(meId);
            bool active=Me.Flag("alive")&&!Me.Flag("departed")&&!Me.Flag("observer")&&here!=null;
            double X(J p)=>p.TryGetValue("x",out var o)&&o is double d?d:0;
            double Y(J p)=>p.TryGetValue("y",out var o)&&o is double d?d:0;
            foreach(var p in Players){
                var spot=positions.Map(p.Text("id"));
                if(active&&spot!=null&&p.Text("id")!=meId&&p.Flag("alive")&&!p.Flag("departed")&&
                   Math.Sqrt(Math.Pow((X(spot)-X(here))*12,2)+Math.Pow((Y(spot)-Y(here))*5,2))<=3)
                    DoIt(v,"Punch "+p.Text("name"),"punch",D(("targetId",p.Text("id"))));
            }
            for(int row=0;row<4;row++)for(int col=0;col<7;col++){
                double x=(col+.5)/7,y=(row+.5)/4;
                bool free=active&&positions.All(kv=>kv.Key==meId||!(kv.Value is J q)||Math.Sqrt(Math.Pow((X(q)-x)*12,2)+Math.Pow((Y(q)-y)*4.5,2))>=1);
                var data=D(("x",x),("y",y));
                if(here!=null&&here.TryGetValue("bump",out var bump))data["bump"]=bump;
                Tile(col*1600f/7,row*245,1600f/7,245,"Walk "+(char)('A'+row)+(col+1),free?"roam":null,data);
            }
            var recent=(S.List("punches")??new List<object>()).LastOrDefault(hit=>hit.Has("to"));
            v.detail=(active?"Tap a free tile to move.":"Watching the lounge.")+
                (recent!=null?"\n"+Name(recent.Text("from"))+" hit "+Name(recent.Text("to")):"")+"\n"+v.detail;
        }
        foreach(var p in Players){
            var spot=positions.Map(p.Text("id"));
            if(spot!=null&&p.Flag("alive")&&!p.Flag("departed"))
                map.Add(new PartyTable.MapItem{x=(float)(spot.TryGetValue("x",out var a)&&a is double dx?dx*1600:0),y=(float)(spot.TryGetValue("y",out var b)&&b is double dy?dy*980:0),
                    label=p.Text("id")==meId?"You":p.Text("name")});
        }
        v.map=map.ToArray();
    }

    // ---- train-social.cjs ----
    static readonly Dictionary<string,string> Labels=new(){["laugh"]="Laugh",["wow"]="Wow",["cry"]="Cry",["think"]="Thinking",["angry"]="Angry",["cool"]="Cool",
        ["sus"]="Suspicious",["shh"]="Quiet",["eyes"]="Watching",["heart"]="Heart",["oof"]="Oof",["rip"]="RIP",["aiyo"]="Aiyo",
        ["steady"]="Steady",["faster"]="Faster",["gg"]="Good game",["wp"]="Well played",["gl"]="Good luck"};
    static readonly (string key,string title)[] Awards={("eye","Sharp eye"),("liar","Best bluff"),("guard","Guardian")};
    static readonly string[] Tabs={"Results","Ballots","Nights","Session"};
    static string QuestCard(J q){
        if(q==null)return "";
        string status=q.Flag("done")?"Complete":q.Flag("end")?"Scored at journey end":q.Int("n")+"/"+q.Int("target");
        return "\nSide quest    /    +"+q.Int("wp")+" C\n"+q.Text("name")+"    /    "+status+"\n"+q.Text("goal");
    }
    List<TrainQuestRow> FinalQuests(){
        var rows=new List<TrainQuestRow>();
        if(S.Text("phase")!="finished")return rows;
        foreach(var kv in S.Map("quests")??new J()){
            var player=Players.FirstOrDefault(p=>p.Text("id")==kv.Key);
            if(player!=null&&kv.Value is J q)rows.Add(new TrainQuestRow{player=player.Text("name"),key=q.Text("key"),count=q.Int("n")});
        }
        return rows;
    }
    string Debrief(string tab){
        if(S.Text("phase")!="finished")return "";
        string N(string id)=>Name(id)??"Former traveller";
        string Names(IEnumerable<string> ids){var list=ids.Select(N).ToList();return list.Count>0?string.Join(", ",list):"None";}
        var lines=new List<string>();
        if(tab=="Results"){
            lines.Add(S.Text("winReason")??"Journey complete");
            foreach(var (key,title) in Awards)lines.Add(title+"   /   "+Names(S.Map("awards").Strings(key)));
            foreach(var p in Players.Where(p=>p.Has("role"))){
                var q=S.Map("quests").Map(p.Text("id"));
                lines.Add(p.Text("name")+"   /   "+p.Text("role")+(p.Flag("alive")?"   •   aboard":"   •   out")+(q!=null?"   /   "+q.Text("name")+" "+q.Int("n")+"/"+q.Int("target"):""));
            }
        }else if(tab=="Session"){
            foreach(var p in Players){
                var t=S.Map("session").Map(p.Text("id"));
                if(t!=null)lines.Add(p.Text("name")+"   /   "+t.Int("wins")+" wins in "+t.Int("journeys")+" journeys   /   "+string.Join("   •   ",Awards.Select(a=>a.title+" "+t.Int(a.key))));
            }
        }else if(tab=="Ballots"){
            foreach(var e in (S.List("history")??new List<object>()).OfType<J>().Where(e=>e.Text("type")=="vote")){
                lines.Add("Round "+e.Int("round")+"   /   Vote "+e.Int("attempt")+"   /   "+e.Text("reason"));
                foreach(var b in e.List("votes")??new List<object>())
                    lines.Add(N(b.Text("id"))+" → "+(b.Has("targetId")?N(b.Text("targetId")):"Skip")+(b.Int("weight")>1?" ×"+b.Int("weight"):""));
                lines.Add("Out   /   "+Names((e.List("outs")??new List<object>()).Select(o=>o.Text("id"))));
                var lw=e.Map("lastWords");if(lw!=null)lines.Add(N(lw.Text("id"))+"   /   "+lw.Text("text"));
            }
        }else if(tab=="Nights"){
            var moves=new[]{("attackId","Attack"),("blockedId","Blocked"),("disguiseId","Disguised"),("frameId","Framed"),("gagId","Silenced"),
                ("lockId","Locked"),("coverId","Covered"),("healId","Healed"),("poisonId","Poisoned"),("sleepId","Asleep"),("guardTook","Intercepted")};
            foreach(var n in (S.List("nightLog")??new List<object>()).OfType<J>()){
                lines.Add("Night "+n.Int("round")+(n.Has("event")?"   /   "+n.Text("event"):"")+(n.Flag("bomb")?"   /   Bomb":""));
                foreach(var (key,title) in moves)if(n.Has(key))lines.Add(title+"   /   "+N(n.Text(key)));
                foreach(string key in new[]{"guards","posts","manifests","checks","sights"})
                    foreach(var a in n.List(key)??new List<object>())
                        lines.Add(N(a.Text("by"))+"   /   "+(a.Text("type")??key)+(a.Has("targetId")?" → "+N(a.Text("targetId")):"")+(a.Flag("stopped")?" (blocked)":""));
                var signal=n.Map("signal");
                if(signal!=null)lines.Add("Signal   /   "+N(signal.Text("by"))+(signal.Flag("stopped")?" (blocked)":""));
                lines.Add("Out   /   "+Names((n.List("outs")??new List<object>()).Select(o=>o.Text("id"))));
            }
        }
        return lines.Count>0?string.Join("\n",lines):"No entries this journey.";
    }
    string Recent(){
        if(!S.Flag("socialOpen"))return "";
        long now=S.Long("now");
        var list=(S.List("emotes")??new List<object>()).Where(m=>now-m.Long("at")<8000&&Labels.ContainsKey(m.Text("e")??"")).ToList();
        return string.Join("    ",list.Skip(Math.Max(0,list.Count-3)).Select(m=>(Name(m.Text("id"))??"Traveller")+" · "+Labels[m.Text("e")]));
    }
    string PinTotals(){
        var list=Players.Where(p=>p.Int("pins")>0).Select(p=>p.Text("name")+" ×"+p.Int("pins")).ToList();
        return list.Count>0?string.Join("    ",list):"No pins yet";
    }
    bool SocialDraw(PartyTable.View v){
        var m=Me;bool finished=S.Text("phase")=="finished";
        bool pins=S.Flag("pinsOpen")&&m.Flag("alive")&&!m.Flag("observer")&&!m.Flag("departed");
        if(socialPanel=="Side quests"&&(S.Flag("paused")||!finished))socialPanel=null;
        if(S.Flag("paused")||socialPanel=="Reactions"&&!S.Flag("socialOpen")||socialPanel=="Suspicion pins"&&!pins||Tabs.Contains(socialPanel)&&!finished)socialPanel=null;
        if(socialPanel==null)return false;
        v.phase=socialPanel;
        if(socialPanel=="Side quests"){
            v.questRows=FinalQuests().ToArray();
            v.detail="Side quests for this journey";
            Add(v,"Back to results",()=>socialPanel="Results");
            return true;
        }
        if(socialPanel=="Reactions"){
            string recent=Recent();
            v.detail=recent.Length>0?recent:"Choose a reaction for the table.";
            foreach(string key in S.Strings("emoteKeys"))if(Labels.ContainsKey(key)){string k=key;Add(v,Labels[key],()=>{link.Act("emote",D(("e",k)));socialPanel=null;});}
        }else if(socialPanel=="Suspicion pins"){
            v.detail="Pin totals are public. Your choice is private.\n"+PinTotals();
            v.secret=m.Has("suspect")?"You pinned "+(Name(m.Text("suspect"))??"Former traveller"):"No pin selected";
            if(m.Has("suspect"))Add(v,"Clear pin",()=>{link.Act("suspect",D(("targetId",null)));socialPanel=null;});
            foreach(var p in Players)if(p.Flag("alive")&&!p.Flag("departed")&&p.Text("id")!=link.seat.pid){
                string id=p.Text("id");Add(v,"Pin "+p.Text("name"),()=>{link.Act("suspect",D(("targetId",id)));socialPanel=null;});
            }
        }else{
            v.detail=Debrief(socialPanel);
            if(socialPanel=="Results"&&FinalQuests().Count>0)Add(v,"Side quests",()=>socialPanel="Side quests");
            foreach(string tab in Tabs)if(tab!=socialPanel){string t=tab;Add(v,tab,()=>socialPanel=t);}
        }
        Add(v,"Back to table",()=>socialPanel=null);
        return true;
    }
    void SocialAttach(PartyTable.View v){
        if(S.Flag("paused"))return;
        if(S.Text("phase")=="finished")Add(v,"Journey summary",()=>socialPanel="Results");
        if(S.Flag("socialOpen")){
            Add(v,"Reactions",()=>socialPanel="Reactions");
            string line=Recent();
            if(line.Length>0)v.detail=line+"\n"+v.detail;
        }
        if(S.Flag("pinsOpen")){
            if(Players.Any(p=>p.Int("pins")>0))v.detail="Pins   /   "+PinTotals()+"\n"+v.detail;
            if(Me.Flag("alive")&&!Me.Flag("observer")&&!Me.Flag("departed"))Add(v,"Suspicion pins",()=>socialPanel="Suspicion pins");
        }
    }
}
#endif
