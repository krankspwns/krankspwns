#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
using System;
using System.Collections.Generic;
using System.Linq;

// A Crown Clash seat in a web room, with no local Node helper. This follows
// prototypes/arcade/rooms.cjs and crown-room.cjs line for line, so the table
// receives the same views and packets as a desktop local room. The unchanged
// api/game.js rules stay authoritative for hands, calls, scores and timers.
public sealed class CrownWebRoom {
    // Which seat hosts, for the lobby's badge.
    public static int hostSeat=-1;
    static readonly string[] Rows={"High","Low","Closest to 10.5","Pattern"};
    static readonly int[] Edges={0,1,2,4,7};
    readonly RoomLink link;
    readonly RoomEntry entry;
    readonly Func<long> clock;
    readonly List<Action> actions=new();
    PartyTable.View last;
    string panel;
    int round=int.MinValue,reactTo=-1,serial;
    bool reacting;
    readonly Dictionary<string,long[]> flips=new();
    public CrownWebRoom(RoomLink link,string name,string avatar,Func<long> clock,Action exit){
        this.link=link;this.clock=clock;
        link.echo=new[]{"version","match","round","step","lotNumber","board","dealStep","turn"};
        link.fixedFields["cn"]=0;
        link.pollQuery="&f=1&cn=0";
        link.wearByEquip=false;
        entry=new RoomEntry(link,"crown","Create a table for 2–12 players and share its code, or join a friend's table.",name,avatar,exit);
    }
    Dictionary<string,object> S=>link.state;
    int Add(PartyTable.View v,string label,Action fn){
        Array.Resize(ref v.options,v.options.Length+1);
        v.options[v.options.Length-1]=label;actions.Add(fn);
        return v.options.Length-1;
    }
    void Act(PartyTable.View v,string label,string action,Dictionary<string,object> data=null)=>Add(v,label,()=>Send(action,data));
    void Send(string action,Dictionary<string,object> data=null){
        if(action=="leave"){entry.Leave();Reset();return;}
        if(action is "place" or "move" or "unplace" or "flipRow" or "flipRowAll" or "ready" or "predict"){
            var next=Foresee(action,data);
            if(action=="ready"&&data.Flag("ready")&&next!=null){
                // Ready carries the whole layout, so moves still waiting to be sent are not needed.
                var mine=(next.List("players")??new List<object>()).First(p=>p.Text("id")==link.seat.pid);
                data["layout"]=mine.List("board").Select(c=>(object)c.Text("c")).ToList();
                link.DropUnsent(a=>a is "place" or "move" or "unplace");
            }
            link.Queue(action,data,next);
            return;
        }
        link.Act(action,data);
    }
    // The room as it will be after this move, like the web's predict(). Null when only the server can tell.
    Dictionary<string,object> Foresee(string action,Dictionary<string,object> x){
        if(S.Text("phase")!="dealt"||link.seat==null)return null;
        var players=new List<object>(S.List("players")??new List<object>());
        int at=players.FindIndex(p=>p.Text("id")==link.seat.pid);
        if(at<0||players[at] is not Dictionary<string,object> was||was.Flag("spectator"))return null;
        bool all=players.All(p=>p.Flag("spectator")||p.Flag("ready"));
        var me=new Dictionary<string,object>(was);players[at]=me;
        var board=new List<object>(was.List("board")??new List<object>());me["board"]=board;
        var hand=new List<object>(S.List("hand")??new List<object>());
        if(board.Count!=7)return null;
        Dictionary<string,object> Card(string code,bool up)=>D(("c",code),("up",up));
        int N(string key)=>x.TryGetValue(key,out var v)?v is int n?n:v is double d?(int)d:-1:-1;
        switch(action){
            case "place":{
                int slot=N("slot");string card=x.Text("card");
                if(me.Flag("ready")||slot<0||slot>6||!hand.Remove(card))return null;
                if(board[slot]!=null)hand.Add(board[slot].Text("c"));
                board[slot]=Card(card,false);break;}
            case "move":{
                int from=N("from"),to=N("to");
                if(me.Flag("ready")||from<0||from>6||to<0||to>6||board[from]==null)return null;
                (board[from],board[to])=(board[to],board[from]);break;}
            case "unplace":{
                int slot=N("slot");
                if(me.Flag("ready")||slot<0||slot>6||board[slot]==null)return null;
                hand.Add(board[slot].Text("c"));board[slot]=null;break;}
            case "flipRow":{
                int row=N("row");
                if(!all||row<0||row>3)return null;
                for(int i=Edges[row];i<Edges[row+1];i++)if(board[i]!=null)board[i]=Card(board[i].Text("c"),true);
                break;}
            case "ready":
                if(x.Flag("ready")?me.Flag("ready")||board.Contains(null):all)return null;
                me["ready"]=x.Flag("ready");
                if(x.Flag("ready"))for(int i=0;i<7;i++)board[i]=Card(board[i].Text("c"),false);
                break;
            default:return null;
        }
        return new Dictionary<string,object>(S){["players"]=players,["hand"]=hand};
    }
    static Dictionary<string,object> D(params (string k,object v)[] pairs){
        var d=new Dictionary<string,object>();foreach(var (k,v) in pairs)d[k]=v;return d;
    }
    void Reset(){reacting=false;reactTo=-1;panel=null;flips.Clear();round=int.MinValue;}
    List<Dictionary<string,object>> Players=>(S.List("players")??new List<object>()).OfType<Dictionary<string,object>>().ToList();

    public PartyTable.View Step(int index){
        if(index>=0&&index<actions.Count)actions[index]();
        else if(index==-3){entry.Leave();Reset();}
        link.Pump();
        actions.Clear();
        var v=new PartyTable.View{title="CROWN CLASH",game="crown-clash",poll=true,options=Array.Empty<string>()};
        if(entry.Build(v,(l,a)=>Add(v,l,a),last,"Crown Clash room   /   2–12 players")){
            v.game="crown-clash";
        }else Draw(v);
        entry.Finish(v);
        last=v;
        return v;
    }
    void Compose(PartyTable.View v,string action,string label,int limit){
        v.editor="input-"+serial;
        v.textLimit=limit;v.editorLabel=label;
        v.draft=last?.editor==v.editor?last.draft??"":"";
        v.countCodePoints=true;v.draftLimit=limit;v.draftLabel=label;
        var view=v;
        v.submitPlusOne=Add(v,"Send message",()=>{
            string text=(view.draft??"").Trim();
            if(text.Length==0)return;
            var mine=(S.List("chat")??new List<object>()).LastOrDefault(m=>m.Text("id")==link.seat.pid&&!m.Flag("sys"));
            if(mine!=null&&link.ServerNow()-mine.Long("at")<600)return;
            link.Act(action,D(("text",text)));
            serial++;
        })+1;
    }
    // Crown Clash keeps each guest's chosen character. Bots avoid duplicates.
    Dictionary<string,string> Looks(List<Dictionary<string,object>> present){
        var looks=new Dictionary<string,string>();var used=new HashSet<string>();
        foreach(var p in present.Where(p=>!p.Flag("bot"))){
            string id=p.Text("avatar");string model=id!=null&&RoomLink.KnownCharacter(id)?id:"fox";
            looks[p.Text("id")]=model;used.Add(model);
        }
        var fallback=new[]{"fox","panda","ninja","rabbit","owl","cat","dog","bear","frog","lion","koala","tiger"};
        foreach(var p in present.Where(p=>p.Flag("bot"))){
            string id=p.Text("avatar");
            string model=id!=null&&RoomLink.KnownCharacter(id)&&!used.Contains(id)?id:fallback.FirstOrDefault(a=>!used.Contains(a))??"fox";
            looks[p.Text("id")]=model;used.Add(model);
        }
        return looks;
    }
    void Draw(PartyTable.View v){
        var players=Players;
        string me=link.seat.pid;
        bool host=me==S.Text("hostId")||S.Flag("isHost");
        var self=players.FirstOrDefault(p=>p.Text("id")==me);
        var present=players.Where(p=>!p.Flag("departed")).ToList();
        var looks=Looks(present);
        var visible=// Clockwise from your left, as on the web.
            new[]{self}.Concat(present.Skip(present.IndexOf(self)+1)).Concat(present.Take(Math.Max(0,present.IndexOf(self)))).Where(p=>p!=null).Take(12).ToList();
        string Name(string id)=>players.FirstOrDefault(p=>p.Text("id")==id)?.Text("name")??"Skip";
        v.localRoom=true;v.title="Crown Clash    /    "+S.Text("code");v.phase=S.Text("phase");
        v.actors=visible.Select(p=>looks.TryGetValue(p.Text("id"),out var a)?a:"fox").ToArray();
        v.names=visible.Select(p=>p.Text("name")).ToArray();hostSeat=visible.FindIndex(p=>p.Text("id")==S.Text("hostId"));
        v.detail=string.Join("   ",present.Select(p=>p.Text("name")+(p.Text("id")==S.Text("hostId")?" (host)":"")));
        bool handled=self!=null&&DrawCrown(v,self,visible,host,Name);
        Attach(v);
        if(handled)return;
        if(v.phase=="lobby"||v.phase=="finished"){
            if(host){
                if(visible.Count<12)Act(v,"Add bot","addBot");
                if(players.Any(p=>p.Flag("bot")))Act(v,"Remove bot","removeBot");
                Act(v,"Start","deal",D(("openFloor",true)));
                foreach(var q in present.Where(p=>p.Text("id")!=me&&!p.Flag("bot")))
                    Act(v,"Remove "+q.Text("name"),"kick",D(("target",q.Text("id")),("targetId",q.Text("id"))));
            }
            v.detail+="\nShare room code "+S.Text("code")+".";
            Act(v,"Leave","leave");v.leavePlusOne=v.options.Length;
        }
    }
    static int Points(Dictionary<string,object> s,Dictionary<string,object> p,out int late){
        late=s.Map("latePen").Int(p.Text("id"));
        int total=late;
        foreach(var r in s.List("rowResults")??new List<object>())
            if(!r.Flag("tie")&&r.Strings("losers").Contains(p.Text("id")))total+=r.Int("penalty");
        return total;
    }
    IEnumerable<(string name,int total,int late)> Totals()=>Players.Where(p=>!p.Flag("spectator"))
        .Select(p=>{int t=Points(S,p,out int l);return (p.Text("name"),t,l);}).OrderBy(t=>t.Item2);
    (string row,List<Dictionary<string,object>> owed)? Pending(){
        if(!S.Map("settings").Flag("drink")||!S.Flag("allReady"))return null;
        var active=Players.Where(p=>!p.Flag("spectator")).ToList();
        var results=(S.List("rowResults")??new List<object>()).OfType<Dictionary<string,object>>().ToList();
        foreach(string row in new[]{"late"}.Concat(results.Select(r=>r.Int("row").ToString()))){
            var result=row=="late"?null:results.FirstOrDefault(r=>r.Int("row").ToString()==row);
            var owed=active.Where(p=>!S.Map("drunk").Map(row).Flag(p.Text("id"))&&(row=="late"?S.Map("latePen").Int(p.Text("id"))>0:
                !result.Flag("tie")&&result.Strings("losers").Contains(p.Text("id")))).ToList();
            if(owed.Count>0)return (row,owed);
        }
        return null;
    }
    PartyTable.RevealPacket Reveal(List<Dictionary<string,object>> visible){
        long now=clock();int row=S.Int("currentRow");
        var seats=new List<int>();var faces=new List<string>();var ages=new List<int>();var pts=new List<int>();var losses=new List<int>();
        int limit=new[]{1,2,4,7,7}[Math.Min(4,Math.Max(0,row))];
        var results=S.List("rowResults")??new List<object>();
        for(int seat=0;seat<visible.Count;seat++){
            var p=visible[seat];
            if(p.Flag("spectator"))continue;
            seats.Add(seat);
            pts.Add(Points(S,p,out _));
            int mask=0;
            foreach(var r in results)if(!r.Flag("tie")&&r.Strings("losers").Contains(p.Text("id")))mask|=1<<r.Int("row");
            losses.Add(mask);
            if(!flips.TryGetValue(p.Text("id"),out var times)){times=Enumerable.Repeat(-1L,7).ToArray();flips[p.Text("id")]=times;}
            var board=p.List("board")??new List<object>();
            for(int i=0;i<7;i++){
                var card=i<board.Count?board[i] as Dictionary<string,object>:null;
                if(i>=limit||card==null||!card.Flag("up")||card.Text("c")=="?"){faces.Add("");ages.Add(-1);continue;}
                // A poll, score sheet or seat reordering must not restart a flip.
                if(times[i]<0)times[i]=now;
                faces.Add(card.Text("c"));
                ages.Add((int)Math.Min(1000,Math.Max(0,now-times[i])));
            }
        }
        var packet=new PartyTable.RevealPacket{row=row,seats=seats.ToArray(),faces=faces.ToArray(),ages=ages.ToArray(),points=pts.ToArray(),losses=losses.ToArray()};
        var verdict=results.FirstOrDefault(r=>r.Int("row")==row-1) as Dictionary<string,object>;
        var roster=seats.Select(i=>visible[i]).ToList();
        var index=new Dictionary<string,int>();
        for(int i=0;i<roster.Count;i++)index[roster[i].Text("id")]=i;
        var entries=verdict?.List("entries")??new List<object>();
        if(verdict!=null&&verdict.Has("at")&&index.Count==roster.Count&&entries.Count==roster.Count&&
           entries.Select(e=>e.Text("id")).Distinct().Count()==roster.Count&&entries.All(e=>index.ContainsKey(e.Text("id")??""))){
            int Seat(string id)=>id!=null&&index.TryGetValue(id,out int k)?k:-2;
            packet.strike=new PartyTable.StrikePacket{deal=S.Int("round"),
                age=(int)Math.Max(0,Math.Min(60000,link.ServerNow()-verdict.Long("at"))),
                penalty=verdict.Int("penalty"),order=entries.Select(e=>Seat(e.Text("id"))).ToArray(),
                picks=roster.Select(p=>{
                    var calls=S.Map("allCalls").Strings(p.Text("id"));
                    string id=row-1<calls.Length?calls[row-1]:null;
                    return id=="-"?-1:Seat(id);
                }).ToArray()};
        }
        return packet;
    }
    bool DrawCrown(PartyTable.View v,Dictionary<string,object> self,List<Dictionary<string,object>> visible,bool host,Func<string,string> name){
        var settings=S.Map("settings")??new Dictionary<string,object>();
        var active=Players.Where(p=>!p.Flag("spectator")).ToList();
        string me=link.seat.pid;
        int currentRow=S.Int("currentRow");
        bool done=currentRow==4;
        if(round!=S.Int("round")){Reset();round=S.Int("round");}
        long serverNow=S.Long("now");
        string Seconds(long until)=>Math.Max(0,(until-serverNow+999)/1000)+"s";
        string summary=(settings.Int("timer")>0?settings.Int("timer")+"s":"Untimed")+"   /   Jokers "+(settings.Flag("jokers")?"on":"off")+
            "   /   Penalty ×"+Num(settings,"mult")+"   /   Calls "+settings.Int("predSec")+"s"+(settings.Flag("drink")?"   /   Drink mode":"");
        if(!settings.Flag("chat")&&panel=="Chat")panel=null;
        if(panel=="Chat"){
            v.phase="Table chat";
            var messages=(S.List("chat")??new List<object>()).Where(m=>!m.Flag("sys")).Reverse().ToList();
            var target=reacting?messages.FirstOrDefault(m=>m.Int("n")==reactTo):null;
            if(target!=null){
                v.detail=target.Text("name")+"    /    "+target.Text("text");
                foreach(string e in new[]{"heart","laugh","up","fire","wow"})
                    Add(v,e,()=>{link.Act("creact",D(("n",target.Int("n")),("e",e)));reacting=false;});
                Add(v,"Cancel",()=>reacting=false);
            }else{
                reacting=false;
                v.detail=messages.Count==0?"No messages yet.":string.Join("\n",messages.Select(m=>{
                    var reactions=S.Map("chatR").Map(m.Int("n").ToString());
                    string r=reactions==null?"":string.Join("  ",reactions.Select(kv=>kv.Key+" ×"+((kv.Value as List<object>)?.Count??0)));
                    return "#"+m.Int("n")+"   "+m.Text("name")+"    /    "+m.Text("text")+(r.Length>0?"   •   "+r:"");
                }));
                Compose(v,"chat","Table chat",140);
                foreach(var m in messages){int n=m.Int("n");Add(v,"React #"+n,()=>{reacting=true;reactTo=n;});}
            }
            Add(v,"Back to table",()=>{panel=null;reacting=false;});
            return true;
        }
        if(panel=="Settings"&&host&&(v.phase=="lobby"||done)){
            v.phase="Table settings";v.detail=summary+"\nChat and drink mode changes take effect immediately.";
            void Change(string label,string key,object value)=>Act(v,label,"settings",D((key,value)));
            foreach(int n in new[]{0,30,45,60,90,120})Change(n>0?"Arrange "+n+"s":"Untimed","timer",n);
            foreach(int n in new[]{7,10,15,20,25,30})Change("Calls "+n+"s","predSec",n);
            foreach(double n in new[]{.5,1,2,3})Change("Penalty ×"+n.ToString(System.Globalization.CultureInfo.InvariantCulture),"mult",n);
            foreach(string key in new[]{"jokers","chat","drink"})Change((settings.Flag(key)?"Disable ":"Enable ")+key,key,!settings.Flag(key));
            Add(v,"Back to table",()=>panel=null);
            return true;
        }
        if(v.phase=="lobby"){
            v.detail+="\n"+summary;
            if(host)Add(v,"Settings",()=>panel="Settings");
            return false;
        }
        var waiting=active.Where(p=>!p.Flag("ready")).ToList();
        if(waiting.Count>0){
            v.detail="Waiting for "+string.Join(", ",waiting.Select(p=>p.Text("name")))+(S.Long("deadline")>0?"   /   "+Seconds(S.Long("deadline")):"");
            if(self.Flag("spectator"))return true;
            if(self.Flag("ready")){Act(v,"Unlock hand","ready",D(("ready",false)));return true;}
            var board=(self.List("board")??new List<object>()).Select(slot=>slot.Text("c")??"").ToArray();
            var hand=S.Strings("hand");
            if(board.Length==7&&board.Count(c=>c.Length==0)==hand.Length){
                v.cards=board;
                v.crown=new PartyTable.CrownPacket{pocket=hand.ToArray(),moves=new int[14*8]};
                v.detail="High / Low / 10.5 / Pattern   •   "+(7-hand.Length)+"/7"+(S.Long("deadline")>0?"   /   "+Seconds(S.Long("deadline")):"");
                // The first seven shortcuts always tap a real card, starting in hand.
                int free=Array.IndexOf(board,"");
                for(int i=0;i<hand.Length;i++){
                    string card=hand[i];
                    Act(v,card,"place",D(("card",card),("slot",free)));
                    v.crown.moves[(7+i)*8+free]=v.options.Length;
                }
                for(int slot=0;slot<7;slot++){
                    if(board[slot].Length==0)continue;
                    Act(v,board[slot],"unplace",D(("slot",slot)));
                    v.crown.moves[slot*8+7]=v.options.Length;
                }
                if(hand.Length==0)Act(v,"Lock hand","ready",D(("ready",true)));
            }
            return true;
        }
        var gate=Pending();
        if(gate.HasValue){
            var (row,owed)=gate.Value;
            v.detail="Waiting for "+string.Join(", ",owed.Select(p=>p.Text("name")));
            object rowValue=row=="late"?(object)"late":int.Parse(row);
            if(owed.Contains(self))Act(v,"Done","drank",D(("row",rowValue)));
            if(host)Act(v,"Continue for everyone","drank",D(("row",rowValue),("all",true)));
            if(S.Map("allCalls")!=null||row=="late")v.reveal=Reveal(visible);
            return true;
        }
        var predWin=S.Map("predWin");
        var myPreds=(S.List("myPreds")??new List<object>()).Select(x=>x as string).ToArray();
        if(predWin!=null&&serverNow<predWin.Long("until")){
            int row=Array.IndexOf(myPreds,null);
            v.detail=Seconds(predWin.Long("until"))+"   /   "+S.Int("predN")+" of "+active.Count+" called";
            if(self.Flag("spectator"))return true;
            // Map active choices to the viewer's roster without sending player IDs.
            var roster=visible.Where(p=>!p.Flag("spectator")).ToList();
            if(roster.Count==active.Count&&roster[0]==self){
                var targets=myPreds.Select(id=>{
                    if(id=="-")return -1;
                    int seat=roster.FindIndex(p=>p.Text("id")==id);
                    return seat>0?seat:-2;
                }).ToArray();
                v.prediction=new PartyTable.PredictionPacket{seats=roster.Select(p=>visible.IndexOf(p)).ToArray(),targets=targets,
                    complete=S.Int("predN"),duration=(int)(predWin.Long("until")-predWin.Long("from")),remaining=(int)(predWin.Long("until")-serverNow)};
            }
            v.secret=string.Join("\n",myPreds.Select((id,i)=>Rows[i]+"   /   "+(id==null?"Undecided":id=="-"?"Skip":name(id))));
            if(row>=0){
                v.phase="Predict the loser   /   Row "+(row+1);
                foreach(var p in active)if(p!=self)Act(v,p.Text("name"),"predict",D(("row",row),("target",p.Text("id"))));
                Act(v,"Skip","predict",D(("row",row),("target","-")));
            }
            for(int i=0;i<myPreds.Length;i++)if(myPreds[i]!=null)Act(v,"Edit row "+(i+1),"predict",D(("row",i),("target","")));
            return true;
        }
        if(panel=="Session"){
            v.phase="Session standings";
            v.detail=string.Join("\n",active.Select(p=>{
                var t=p.Map("sess");
                return p.Text("name")+"   /   "+(t!=null?p.Int("wins")+" wins in "+t.Int("rounds")+(t.Int("rounds")==1?" round":" rounds")+"   •   "+t.Int("pen")+" penalty   •   "+
                    t.Int("hits")+"/"+t.Int("calls")+" calls   •   Best streak "+t.Int("best"):"First round");
            }));
            Add(v,"Back to table",()=>panel=null);
            return true;
        }
        var allCalls=S.Map("allCalls");
        var results=(S.List("rowResults")??new List<object>()).OfType<Dictionary<string,object>>().ToList();
        if(allCalls!=null&&panel=="Calls"){
            v.phase="Table predictions";
            // Use public rows only. An expired blank and a deliberate skip are distinct.
            var roster=visible.Where(p=>!p.Flag("spectator")).ToList();
            if(roster.Count==active.Count&&results.Select((r,i)=>r.Int("row")==i).All(x=>x)){
                var index=new Dictionary<string,int>();for(int i=0;i<roster.Count;i++)index[roster[i].Text("id")]=i;
                v.publicCalls=new PartyTable.PublicCallsPacket{
                    seats=roster.Select(p=>visible.IndexOf(p)).ToArray(),
                    targets=roster.SelectMany(p=>Enumerable.Range(0,4).Select(r=>{
                        var calls=allCalls.List(p.Text("id"));
                        string id=calls!=null&&r<calls.Count?calls[r] as string:null;
                        return id=="-"?-1:id!=null&&index.TryGetValue(id,out int k)?k:-2;
                    })).ToArray(),
                    late=roster.Select(p=>S.Map("latePen").Int(p.Text("id"))).ToArray(),
                    lossMasks=results.Select(r=>r.Flag("tie")?0:roster.Select((p,i)=>r.Strings("losers").Contains(p.Text("id"))?1<<i:0).Sum()).ToArray(),
                    penalties=results.Select(r=>r.Int("penalty")).ToArray()};
            }
            v.detail=string.Join("\n",active.Select(p=>p.Text("name")+"   /   "+string.Join("    ",
                (allCalls.List(p.Text("id"))??new List<object>()).Select(x=>{var id=x as string;return id==null?"—":id=="-"?"Skip":name(id);}))));
            Add(v,"Back to table",()=>panel=null);
            return true;
        }
        if(allCalls!=null&&v.phase=="dealt")v.reveal=Reveal(visible);
        var lines=results.Select(r=>"Row "+(r.Int("row")+1)+"   /   "+Rows[r.Int("row")]+"   /   "+
            (r.Flag("tie")?"Tie":string.Join(", ",r.Strings("losers").Select(name))+" +"+r.Int("penalty"))+"\n"+
            string.Join("    ",(r.List("entries")??new List<object>()).Select(e=>e.Text("name")+" "+string.Join(" ",e.Strings("cards"))))+
            (r.Strings("hitIds").Length>0?"\nCorrect calls   /   "+string.Join(", ",r.Strings("hitIds").Select(name)):"")).ToList();
        if(!done){
            v.phase="Reveal   /   "+Rows[Math.Max(0,currentRow)];
            // The owner also receives face-down values. Never copy those into shared text.
            var revealed=active.SelectMany(p=>{
                var cards=(p.List("board")??new List<object>()).Skip(Edges[currentRow]).Take(Edges[currentRow+1]-Edges[currentRow]).ToList();
                if(!cards.Any(c=>c.Flag("up")))return Enumerable.Empty<string>();
                return new[]{p.Text("name")+" "+string.Join(" ",cards.Select(c=>c.Flag("up")?c.Text("c"):"—"))};
            }).ToList();
            if(revealed.Count>0)lines.Insert(0,"Face up   /   "+string.Join("    ",revealed));
            lines.Add("Penalty totals   /   "+string.Join("    ",Totals().Select(t=>t.name+" "+t.total)));
            if(host)Act(v,"Reveal next","flipRowAll",D(("row",currentRow),("up",true)));
            if(!self.Flag("spectator"))Act(v,"Reveal my row","flipRow",D(("row",currentRow),("up",true)));
        }else{
            var winners=S.Strings("winners");
            v.phase=winners.Length>0?"Winner   /   "+string.Join(", ",winners.Select(name)):"Draw";
            lines.Insert(0,"Penalty totals   /   "+string.Join("    ",Totals().Select(t=>t.name+" "+t.total+(t.late>0?" (late +"+t.late+")":""))));
            lines.Insert(1,active.Count(p=>p.Flag("nextReady"))+" of "+active.Count+" ready for another round");
            if(!self.Flag("spectator"))Act(v,self.Flag("nextReady")?"Cancel ready":"Ready again","nextReady",D(("ready",!self.Flag("nextReady"))));
            if(host){
                Act(v,"Deal again","deal");
                if(Players.Count<S.Int("maxPlayers",12))Act(v,"Add bot","addBot");
                if(Players.Any(p=>p.Flag("bot")))Act(v,"Remove bot","removeBot");
                Add(v,"Settings",()=>panel="Settings");
            }
        }
        v.detail=lines.Count>0?string.Join("\n",lines):"Waiting for the first reveal";
        if(allCalls!=null)Add(v,"Table predictions",()=>panel="Calls");
        Add(v,"Session standings",()=>panel="Session");
        return true;
    }
    static string Num(Dictionary<string,object> d,string key)=>
        d.TryGetValue(key,out var x)&&x is double n?n.ToString(System.Globalization.CultureInfo.InvariantCulture):"1";
    void Attach(PartyTable.View v){
        var settings=S.Map("settings")??new Dictionary<string,object>();
        if(panel==null&&settings.Flag("chat"))Add(v,"Table chat",()=>panel="Chat");
        if(v.prediction!=null){
            // Keep the row shortcuts and chat at their existing indices.
            var grid=v.prediction;
            grid.first=v.options.Length;
            grid.chatPlusOne=settings.Flag("chat")?grid.first:0;
            var choices=Players.Where(p=>!p.Flag("spectator")&&p.Text("id")!=link.seat.pid).Select(p=>p.Text("id")).ToList();
            choices.Add("-");
            var myPreds=(S.List("myPreds")??new List<object>()).Select(x=>x as string).ToArray();
            for(int row=0;row<4;row++)foreach(string id in choices){
                int r=row;string target=row<myPreds.Length&&myPreds[row]==id?"":id;
                Add(v,"Predict",()=>Send("predict",D(("row",r),("target",target))));
            }
        }
        if(v.crown==null)return;
        // Only expose legal moves for this seat, at the same indices as a local room.
        var packet=v.crown;
        packet.buttons=v.options.Length;
        for(int from=0;from<7+packet.pocket.Length;from++){
            if(from<7&&string.IsNullOrEmpty(v.cards[from]))continue;
            for(int slot=0;slot<7;slot++){
                int index=from*8+slot;
                if(from==slot||packet.moves[index]!=0)continue;
                int f=from,s=slot;
                if(from<7)Add(v,"Move",()=>Send("move",D(("from",f),("to",s))));
                else Add(v,"Place",()=>Send("place",D(("card",packet.pocket[f-7]),("slot",s))));
                packet.moves[index]=v.options.Length;
            }
        }
    }
}
#endif
