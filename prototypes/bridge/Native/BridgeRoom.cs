using System;
using System.Collections.Generic;
using System.Linq;

// A Hidden Alliance seat in a web room. The unchanged api/bridge.js rules stay
// authoritative. The room's view becomes the same table, auction, results and
// deal review that practice draws, in the room's absolute seat order.
public sealed class BridgeRoom {
    static readonly string[] Fallback={"rabbit","dragon","tiger","owl"};
    static readonly int[] DealOptions={2,4,6,8},TurnOptions={60,90,0,30};
    static readonly string[] Deck="CDHS".SelectMany(s=>"23456789TJQKA".Select(r=>s.ToString()+r)).ToArray();
    readonly RoomLink link;
    readonly RoomEntry entry;
    readonly Func<long> clock;
    readonly List<(string label,Action act)> buttons=new();
    PartyTable.View last;
    BridgeChoice choice;
    string choiceStep;
    int review=-1;
    bool lobby;
    BridgeReview browser;
    public BridgeRoom(RoomLink link,string name,string avatar,Func<long> clock,Action exit){
        this.link=link;this.clock=clock;
        entry=new RoomEntry(link,"bridge","Create a four-seat room and share its code, or join a friend's room. The host can fill seats with bots.",name,avatar,exit);
    }
    Dictionary<string,object> S=>link.state;
    int Add(string label,Action act){buttons.Add((label,act));return buttons.Count-1;}
    static Dictionary<string,object> Args(string key,object value)=>new(){[key]=value};
    static string Card(string c)=>(c[1]=='T'?"10":c[1].ToString())+c[0];
    static string Bid(string c)=>c=="P"?"Pass":c.Replace("N","NT");
    static string Contract(object c)=>c==null?null:c.Int("level")+(c.Text("denom")??"");

    public PartyTable.View Step(int action){
        if(action>=0&&action<buttons.Count)buttons[action].act();
        link.Pump();
        buttons.Clear();
        var v=new PartyTable.View{title="HIDDEN ALLIANCE",game="bridge",poll=true};
        if(!entry.Build(v,Add,last,"Hidden Alliance room   /   4 players")){
            string phase=S.Text("phase");
            if(phase=="lobby"||lobby&&phase=="finished")Lobby(v);
            else Seated(v);
        }
        entry.Finish(v);
        v.options=buttons.Select(b=>b.label).ToArray();
        last=v;
        return v;
    }
    string[] SeatIds(){
        var seats=S.Strings("seats");
        return seats.Length>0?seats:(S.List("players")??new List<object>()).Where(p=>!p.Flag("departed")).Select(p=>p.Text("id")).Take(4).ToArray();
    }
    void Names(PartyTable.View v,string[] ids){
        v.names=ids.Select(id=>{
            // Departed and result players keep the name they played under.
            foreach(var p in S.List("players")??new List<object>())if(p.Text("id")==id)return p.Text("name")??"";
            return "";
        }).ToArray();
        v.actors=ids.Select((id,i)=>link.Look(id,i,Fallback)).ToArray();
    }
    void Lobby(PartyTable.View v){
        var ids=SeatIds();
        Names(v,ids);
        int deals=S.Map("settings").Int("deals",4),seconds=S.Map("settings").Int("turnSeconds",60);
        bool host=link.IsHost;
        var present=(S.List("players")??new List<object>()).Where(p=>!p.Flag("departed")).ToList();
        v.phase="Room "+S.Text("code")+"   /   "+present.Count+" of 4 seats   /   "+deals+" deals";
        v.detail=(host?"You are the host. ":"The host starts the match. ")+(seconds==0?"No time limit":seconds+"s per turn")+
            "\nShare room code "+S.Text("code")+". Your rejoin code is "+S.Text("recoveryCode")+".\n"+
            string.Join("    ",v.names.Select((n,i)=>(i+1)+"  "+n));
        if(host){
            if(present.Count==4)Add(S.Text("phase")=="finished"?"Rematch":"Start",()=>{lobby=false;link.Act("start");});
            if(present.Count<4)Add("Add bot",()=>link.Act("addBot"));
            if(present.Any(p=>p.Flag("bot")))Add("Remove bot",()=>link.Act("removeBot"));
            Add(deals+" deals",()=>link.Act("settings",Args("deals",DealOptions[(Array.IndexOf(DealOptions,deals)+1)%DealOptions.Length])));
            Add(seconds==0?"No time limit":"Turn    "+seconds+"s",()=>link.Act("settings",Args("turnSeconds",TurnOptions[(Array.IndexOf(TurnOptions,seconds)+1)%TurnOptions.Length])));
            Add("Shuffle seats",()=>link.Act("shuffleSeats"));
        }
        if(S.Text("phase")=="finished")Add("Final standings",()=>lobby=false);
        v.leavePlusOne=Add("Leave room",entry.Leave)+1;
    }
    // Rebuild the deal from the room view. Other hands hold placeholders.
    BridgeDeal Snapshot(Dictionary<string,object> d,int me){
        var counts=d.List("counts");
        var hands=new List<string>[4];
        for(int i=0;i<4;i++)hands[i]=i==me?d.Strings("myHand").ToList():Enumerable.Repeat("??",counts==null?0:(int)(double)counts[i]).ToList();
        var original=Enumerable.Range(0,4).Select(i=>i==me?d.Strings("myHand"):Array.Empty<string>()).ToArray();
        var tricks=(d.List("tricksBy")??new List<object>{0d,0d,0d,0d}).Select(x=>(int)(double)x).ToArray();
        var trick=(d.List("trick")??new List<object>()).Select(t=>(t.Int("seat"),t.Text("card")));
        var calls=(d.List("calls")??new List<object>()).Select(c=>(c.Int("seat"),c.Text("call")));
        var deal=new BridgeDeal(hands,original,tricks,new int[4],trick,calls);
        string phase=S.Text("phase");
        deal.Phase=phase=="finished"?"reveal":phase;
        deal.Turn=d.Int("turn",-1);
        var contract=d.Map("contract");
        deal.Contract=contract==null?null:Contract(contract);
        deal.Declarer=contract==null?-1:contract.Int("declarer",-1);
        deal.Called=d.Text("called");
        bool known=d.Has("partner");
        deal.Partner=known?d.Int("partner"):d.Flag("iAmPartner")?me:-1;
        deal.Revealed=known;
        deal.Broken=d.Flag("trumpBroken");
        var lastTrick=d.Map("lastTrick");
        if(lastTrick!=null){
            deal.Last=(lastTrick.List("cards")??new List<object>()).Select(t=>(t.Int("seat"),t.Text("card"))).ToArray();
            deal.Winner=lastTrick.Int("winner",-1);
        }
        return deal;
    }
    // A finished deal from the room's history, with every original hand.
    static BridgeRecord Record(Dictionary<string,object> e,string[] names){
        var hands=Enumerable.Range(0,4).Select(i=>(e.List("hands")?[i] as List<object>)?.Select(c=>c as string).ToArray()??Array.Empty<string>()).ToArray();
        var tricks=(e.List("tricksBy")??new List<object>()).Select(x=>(int)(double)x).ToArray();
        var delta=(e.List("delta")??new List<object>()).Select(x=>(int)(double)x).ToArray();
        var calls=(e.List("calls")??new List<object>()).Select(c=>(c.Int("seat"),c.Text("call")));
        var deal=new BridgeDeal(Enumerable.Range(0,4).Select(_=>new List<string>()).ToArray(),hands,tricks,delta,Array.Empty<(int,string)>(),calls){Phase="reveal"};
        var contract=e.Map("contract");
        if(contract!=null){
            deal.Contract=Contract(contract);deal.Declarer=contract.Int("declarer");
            deal.Partner=e.Int("partner",-1);deal.Called=e.Text("called");deal.Revealed=true;
            deal.Made=e.Int("made")>=e.Int("target");
        }
        int board=e.Int("board");
        string outcome=deal.Contract==null?"All passed":Bid(deal.Contract)+(deal.Made?" made":" defeated")+"   /   "+
            names[deal.Declarer]+(deal.Declarer==deal.Partner?" solo":" + "+names[Math.Max(0,deal.Partner)]);
        string summary=outcome;
        if(deal.Contract!=null)summary+="    /    Called "+Card(deal.Called)+"    /    "+e.Int("made")+" of "+e.Int("target")+" tricks";
        string auction=string.Join("    ",deal.Calls.Select(b=>names[b.seat]+" "+Bid(b.call)));
        string report="Dealer    "+names[(board-1)%4]+"    /    "+outcome;
        if(deal.Contract!=null)report+=$"\nCalled {Card(deal.Called)}    /    {e.Int("made")} of {e.Int("target")} tricks    /    {e.Int("remaining")} unplayed";
        report+="\n"+auction+"\n\n"+string.Join("\n",Enumerable.Range(0,4).Select(i=>
            $"{names[i]}    {deal.Tricks[i]} tricks    +{deal.Delta[i]}    "+string.Join(" ",deal.Original[i].Select(Card))));
        return new BridgeRecord(deal,board,summary,report);
    }
    void Seated(PartyTable.View v){
        var ids=SeatIds();
        Names(v,ids);
        int me=S.Int("mySeat",-1),board=S.Int("board"),deals=S.Int("deals",4);
        v.practiceSeat=Math.Max(0,me);
        v.title+="   /   "+board+" of "+deals;
        var d=S.Map("deal");
        var scores=(S.List("scores")??new List<object>()).Select(x=>(int)(double)x).ToArray();
        if(scores.Length!=4)scores=new int[4];
        var history=(S.List("history")??new List<object>()).Select(e=>Record(e as Dictionary<string,object>,v.names)).ToArray();
        bool finished=S.Text("phase")=="finished";
        if(review>=0&&review<history.Length){
            browser??=new BridgeReview(history,review);
            v.activity=browser;
            v.phase="Deal "+browser.Current.number+"    /    Original hands";
            v.detail=browser.Current.detail;
            Add("Back",()=>{review=-1;browser=null;});
            return;
        }
        review=-1;browser=null;
        long collect=link.Remaining(d?.Long("collectUntil")??0);
        if(d==null||(S.Text("phase")=="reveal"||finished)&&collect<=0&&history.Length>0){
            Results(v,history,scores,finished,board>=deals);
            return;
        }
        Table(v,d,me,scores,collect>0);
    }
    void Results(PartyTable.View v,BridgeRecord[] history,int[] scores,bool finished,bool lastBoard){
        var result=new BridgeResults(history[history.Length-1],scores,finished,lastBoard);
        v.activity=result;
        int Place(int i)=>result.rank[i];
        v.phase=finished?"Winners    "+string.Join(" + ",v.names.Where((_,i)=>Place(i)==1)):result.deal.summary.Split(new[]{"    /    Called"},StringSplitOptions.None)[0];
        v.detail=string.Join("\n",result.order.Select(i=>
            $"{Place(i)}.    {v.names[i]}    "+(finished?"":$"{result.deal.tricks[i]} tricks    +{result.deal.delta[i]}    ")+$"Total {scores[i]}"));
        bool host=link.IsHost;
        // Keep the review buttons where the results renderer expects them.
        if(finished){
            Add("New match",()=>lobby=true);
            if(host)Add("Rematch",()=>link.Act("start"));
            else v.leavePlusOne=Add("Leave room",entry.Leave)+1;
        }else if(host)Add(lastBoard?"Final standings":"Next deal",()=>link.Act("next"));
        else Add("Waiting for the host",()=>{});
        for(int i=0;i<history.Length;i++){int k=i;Add("Review deal "+(i+1),()=>review=k);}
        if(!finished||host)v.leavePlusOne=Add("Leave room",entry.Leave)+1;
    }
    static string PrivateRole(BridgeDeal deal,int seat){
        if(seat==deal.Declarer)return seat==deal.Partner?
            "You called your own card. You are playing solo.":"You are the declarer. Win the contract with your partner.";
        if(seat==deal.Partner)return deal.Revealed?
            "You are the declarer’s partner. Help win the contract.":
            "You hold the called card. You are the secret partner until you play it.";
        return "You are a defender. Stop the declarer from reaching the target.";
    }
    void Table(PartyTable.View v,Dictionary<string,object> raw,int me,int[] scores,bool collecting){
        var d=Snapshot(raw,me);
        string phase=d.Phase;
        bool mine=!collecting&&me>=0&&d.Turn==me&&(raw.Has("legalCalls")||raw.Flag("callable")||raw.Has("legal"));
        string[] opts=Array.Empty<string>();
        if(mine){
            if(phase=="bidding"){
                var calls=raw.Map("legalCalls");
                opts=(calls.Flag("pass")?new[]{"P"}:Array.Empty<string>()).Concat(calls.Strings("bids")).ToArray();
            }else if(phase=="calling")opts=Deck;
            else opts=raw.Strings("legal");
        }
        string step=S.Text("dealStep")+"/"+S.Int("board");
        if(!mine){choice=null;choiceStep=null;}
        else if(choice==null||choiceStep!=step){choice=new BridgeChoice(phase,opts);choiceStep=step;}
        long left=link.Remaining(S.Long("deadline"));
        v.poll=true;
        v.refreshPrivate=mine&&left>=0;
        v.active=collecting?d.Winner:d.Turn;
        v.cards=d.Hands[Math.Max(0,me)].Select(Card).ToArray();
        string Who(int seat)=>seat>=0&&seat<v.names.Length?v.names[seat]:"";
        string status=collecting?Who(d.Winner)+" won":!mine?Who(d.Turn)+" thinking":
            left<0?"Your turn":"Your turn    "+(left+999)/1000+"s";
        long until=collecting?clock()+link.Remaining(raw.Long("collectUntil")):0;
        var table=new BridgeTable(d,Math.Max(0,me),status,until,collecting,clock,scores,null){choice=choice};
        v.activity=table;
        foreach(string op in opts){string o=op;Add(phase=="bidding"?Bid(o):Card(o),()=>Send(phase,o));}
        string auction=string.Join("    ",d.Calls.Select(b=>Who(b.seat)+" "+Bid(b.call)));
        v.secret="Auction    "+auction+"\n"+string.Join("    ",v.names.Select((n,i)=>n+" "+table.scores[i]));
        if(phase=="bidding"||phase=="calling"){
            v.phase=phase=="bidding"?"Auction   /   "+raw.Int("myPoints")+" points":"Call a partner card   /   Your own card means solo";
            v.detail=d.Calls.Count==0?"Opening bid    "+Who(d.Turn):string.Join("    ",d.Calls.Skip(Math.Max(0,d.Calls.Count-5)).Select(b=>Who(b.seat)+" "+Bid(b.call)));
        }else if(d.Contract!=null){
            v.handActions=d.Hands[Math.Max(0,me)].Select(c=>Array.IndexOf(opts,c)).ToArray();
            string partner=d.Revealed?(d.Partner==d.Declarer?"Solo":Who(d.Partner)):"Partner hidden";
            v.phase=Bid(d.Contract)+"    /    "+Who(d.Declarer)+" called "+Card(d.Called)+"    /    "+partner;
            string Show((int seat,string card) c)=>Who(c.seat)+" "+Card(c.card);
            v.detail=collecting&&d.Last!=null?string.Join("    ",d.Last.Select(Show)):"Trick "+(d.Tricks.Sum()+1)+"    "+string.Join("    ",d.Trick.Select(Show));
            if(me>=0)v.secret=PrivateRole(d,me)+"\n"+v.secret;
            var progress=raw.Map("progress");
            if(progress!=null){
                v.secret+=$"\nTarget {progress.Int("target")}    Defenders need {progress.Int("defenderTarget")}    {progress.Int("remaining")} remaining";
                if(progress.Has("declarer"))v.secret+=$"\nDeclarer side {progress.Int("declarer")}    Defenders {progress.Int("defenders")}";
            }
            if(d.Last!=null)v.secret+="\nLast    "+string.Join("    ",d.Last.Select(Show))+"    "+Who(d.Winner)+" won";
        }
        if(me<0)v.detail="Watching    /    "+v.detail;
        v.leavePlusOne=Add("Leave room",entry.Leave)+1;
    }
    void Send(string phase,string op){
        if(phase=="bidding")link.Act("call",Args("call",op));
        else if(phase=="calling")link.Act("callCard",Args("card",op));
        else link.Act("play",Args("card",op));
    }
}
