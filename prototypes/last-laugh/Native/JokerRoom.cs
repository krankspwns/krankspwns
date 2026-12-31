using System;
using System.Collections.Generic;
using System.Linq;

// A Last Laugh seat in a web room. The unchanged api/hot-joker.js rules stay
// authoritative. This adapter turns the room's view into the same table the
// practice game draws, with the local seat rotated to position zero.
public sealed class JokerRoom {
    static readonly string[] Fallback={"cat","fox","rabbit","owl","bear","panda","frog","dog","lion","koala"};
    static readonly int[] TurnOptions={20,40,60};
    readonly RoomLink link;
    readonly RoomEntry entry;
    readonly List<Action> actions=new();
    readonly JokerBook book=new();
    PartyTable.View last;
    bool showHistory;
    int selected=-1,seatFrom=-1;
    JokerMove move;
    // Local animation evidence the room does not send back.
    string[] previousHand=Array.Empty<string>();
    int pickTurn=-1,pickSlot=-1,pickCount;
    int lostTurn=-1,lostSlot=-1,lostCount;
    public JokerRoom(RoomLink link,string name,string avatar,Action exit){
        this.link=link;
        entry=new RoomEntry(link,"joker","Create a room and share its four-letter code, or join a friend's room.",name,avatar,exit);
    }
    Dictionary<string,object> S=>link.state;
    string Me=>link.seat?.pid;
    int Add(List<string> labels,string label,Action fn){labels.Add(label);actions.Add(fn);return actions.Count-1;}
    static Dictionary<string,object> Args(params (string key,object value)[] pairs)=>pairs.ToDictionary(p=>p.key,p=>p.value);

    public PartyTable.View Step(int index){
        if(index==JokerMove.Commit)Commit();
        else if(index>=0&&index<actions.Count)actions[index]();
        move=null;
        link.Pump();
        TrackHand();
        actions.Clear();
        var labels=new List<string>();
        var view=new PartyTable.View{game="last-laugh",title="LAST LAUGH",poll=true};
        if(entry.Build(view,(l,a)=>Add(labels,l,a),last,"Last Laugh room   /   3–10 players")){}
        else if(S.Text("phase")=="playing")Playing(view,labels);
        else Table(view,labels);
        entry.Finish(view);
        view.options=labels.ToArray();
        last=view;
        return view;
    }
    void Leave()=>entry.Leave();
    // Seats in the room's order, starting from the local player.
    string[] Rotated(string[] order){
        int n=order.Length,m=Math.Max(0,Array.IndexOf(order,Me));
        return Enumerable.Range(0,n).Select(k=>order[(m+k)%n]).ToArray();
    }
    void Seats(PartyTable.View view,string[] ids){
        view.names=ids.Select(id=>link.NameOf(id)).ToArray();
        view.actors=ids.Select((id,i)=>link.Look(id,i,Fallback)).ToArray();
    }
    void Table(PartyTable.View view,List<string> labels){
        bool finished=S.Text("phase")=="finished";
        var present=(S.List("players")??new List<object>()).Where(p=>!p.Flag("departed")).Select(p=>p.Text("id")).ToArray();
        var seatOrder=S.Strings("seatOrder");
        if(seatOrder.Length==0)seatOrder=present;
        int seconds=S.Map("settings").Int("turnSeconds",40);
        bool host=link.IsHost;
        if(finished&&showHistory){
            Seats(view,Rotated(S.Strings("order")));
            view.phase="Draw history   /   "+S.Int("turn")+" turns";
            view.detail=string.Join("\n",History().Reverse());
            Add(labels,"Standings",()=>showHistory=false);
            return;
        }
        if(finished&&seatFrom<0&&S.Strings("order").Length>0&&!editSeats){
            var ids=Rotated(S.Strings("order"));
            Seats(view,ids);
            var round=Snapshot(ids);
            var losses=ids.Select(id=>S.Map("losses").Int(id)).ToArray();
            if(round.Loser>=0){
                view.activity=new JokerFinal(round,losses,book);
                view.active=round.Loser;
                view.phase=view.names[round.Loser]+" held the Joker";
                view.detail=string.Join("\n",round.Placed.Concat(new[]{round.Loser}).Select((p,i)=>(i+1)+"    "+view.names[p]+"     Losses "+losses[p]))+
                    "\nRoom "+S.Text("code")+"   •   Rejoin code "+S.Text("recoveryCode");
            }
            if(host&&present.Length>=3)Add(labels,"Deal again",()=>link.Act("start"));
            Add(labels,"Draw history",()=>showHistory=true);
            Add(labels,"Seats",()=>editSeats=true);
            view.leavePlusOne=Add(labels,"Leave room",Leave)+1;
            return;
        }
        var seats=Rotated(seatOrder);
        Seats(view,seats);
        int count=seats.Length;
        view.activity=move=new JokerMove(count,0,Math.Max(0,Array.IndexOf(seatOrder,Me))){
            held=seats.Select(id=>S.Map("losses").Int(id)).ToArray(),rematch=finished};
        view.selected=seatFrom;
        view.phase=(seatFrom<0?"Room "+S.Text("code")+"   /   "+count+" of 10 seats":"Swap "+view.names[seatFrom]+" with another seat")+"   /   "+seconds+"s per turn";
        view.detail=(host?"You are the host. ":"The host starts the game. ")+"Drag a seat to swap"+(host?" any two players.":" with your own.")+
            "\nShare room code "+S.Text("code")+". Your rejoin code is "+S.Text("recoveryCode")+".";
        if(seatFrom<0){
            if(host&&count>=3)Add(labels,finished?"Deal again":"Start",()=>{editSeats=false;link.Act("start");});
            if(host){
                if(count<10)Add(labels,"Add bot",()=>link.Act("addBot"));
                if(present.Any(id=>(S.List("players")??new List<object>()).Any(p=>p.Text("id")==id&&p.Flag("bot"))))
                    Add(labels,"Remove bot",()=>link.Act("removeBot"));
                Add(labels,"Turn time: "+seconds+"s",()=>link.Act("settings",Args(("turnSeconds",TurnOptions[(Array.IndexOf(TurnOptions,seconds)+1)%TurnOptions.Length]))));
                Add(labels,"Shuffle seats",()=>link.Act("shuffleSeats"));
            }
            if(finished)Add(labels,"Standings",()=>editSeats=false);
            view.leavePlusOne=Add(labels,"Leave room",Leave)+1;
        }else Add(labels,"Cancel",()=>seatFrom=-1);
        // Tapping two seats swaps them. The room checks who may move whom.
        foreach(int i in Enumerable.Range(1,count-1).Append(0))Add(labels,view.names[i],()=>{
            if(seatFrom<0)seatFrom=i;
            else{Swap(seats[seatFrom],seats[i]);seatFrom=-1;}
        });
    }
    bool editSeats;
    void Swap(string a,string b){if(a!=b)link.Act("swapSeats",Args(("a",a),("b",b)));}
    void Commit(){
        if(move==null||move.to<0)return;
        if(S?.Text("phase")=="playing"){
            if(CanMove())link.Act("move",Args(("from",move.from),("to",move.to)));
            selected=move.keep?move.to:-1;
            return;
        }
        var seatOrder=S?.Strings("seatOrder")??Array.Empty<string>();
        if(seatOrder.Length==0)return;
        var seats=Rotated(seatOrder);
        if(move.from<seats.Length&&move.to<seats.Length)Swap(seats[move.from],seats[move.to]);
        seatFrom=-1;
    }
    bool CanMove(){
        var hand=S.Map("me").Strings("hand");
        return S.Text("source")!=Me&&hand.Length>1&&S.Text("taker")!=null;
    }
    // Remember which slot left the local hand, so a lost card can fly from it.
    void TrackHand(){
        if(S?.Text("phase")!="playing"){previousHand=Array.Empty<string>();return;}
        var hand=S.Map("me").Strings("hand");
        var lastDraw=S.Map("me").Map("last");
        int turn=S.Int("turn");
        if(lastDraw.Text("kind")=="lost"&&lastDraw.Int("turn")==turn&&lostTurn!=turn){
            lostTurn=turn;lostSlot=Array.IndexOf(previousHand,lastDraw.Text("card"));lostCount=previousHand.Length;
        }
        previousHand=hand;
    }
    List<(int seat,string text)> LogLines(string[] ids){
        var lines=new List<(int,string)>();
        foreach(var e in S.List("log")??new List<object>()){
            string kind=e.Text("kind");
            if(kind=="deal")lines.Add((0,"First draw    "+link.NameOf(e.Text("taker"))));
            else if(kind=="take"){
                var sets=e.Strings("sets");
                lines.Add((0,e.Int("turn")+"    "+link.NameOf(e.Text("taker"))+" drew from "+link.NameOf(e.Text("source"))+
                    (sets.Length==0?"":"   •   Paired "+string.Join(", ",sets))));
            }
        }
        return lines;
    }
    IEnumerable<string> History()=>LogLines(null).Select(l=>l.text);
    JokerRound Snapshot(string[] ids){
        int n=ids.Length;
        var me=S.Map("me");
        var reveal=S.Map("reveal");
        var hands=new List<string>[n];
        for(int i=0;i<n;i++){
            if(i==0&&ids[0]==Me)hands[i]=me.Strings("hand").ToList();
            else if(reveal!=null&&reveal.ContainsKey(ids[i]))hands[i]=reveal.Strings(ids[i]).ToList();
            else hands[i]=Enumerable.Repeat("??",S.Map("counts").Int(ids[i])).ToList();
        }
        var discards=Enumerable.Range(0,n).Select(_=>new List<string[]>()).ToArray();
        foreach(var set in S.List("sets")??new List<object>()){
            int seat=Array.IndexOf(ids,set.Text("id"));
            if(seat>=0)discards[seat].Add(set.Strings("cards"));
        }
        var placed=S.Strings("placed").Select(id=>Array.IndexOf(ids,id)).Where(i=>i>=0).ToArray();
        int turn=S.Int("turn");
        int taker=Array.IndexOf(ids,S.Text("taker")??"");
        int loser=Array.IndexOf(ids,S.Text("loser")??"");
        (string,int,bool)? draw=null;int slot=-1,count=0;
        var lastDraw=me.Map("last");
        if(lastDraw!=null&&lastDraw.Int("turn")==turn&&turn>0&&loser<0){
            bool got=lastDraw.Text("kind")=="got";
            draw=(lastDraw.Text("card"),Math.Max(0,Array.IndexOf(ids,lastDraw.Text("other"))),got);
            if(got&&pickTurn==turn-1){slot=pickSlot;count=pickCount;}
            if(!got&&lostTurn==turn){slot=lostSlot;count=lostCount;}
        }
        var recent=new List<(int,int,string)>();
        foreach(var e in S.List("log")??new List<object>()){
            var sets=e.Strings("sets");
            int t=e.Int("turn");
            if(sets.Length>0&&t>turn-60)recent.Add((t,Math.Max(0,Array.IndexOf(ids,e.Text("taker"))),sets[sets.Length-1]));
        }
        return new JokerRound(hands,discards,placed,turn,taker,loser,draw,slot,count,recent);
    }
    void Playing(PartyTable.View view,List<string> labels){
        editSeats=false;seatFrom=-1;showHistory=false;
        var ids=Rotated(S.Strings("order"));
        Seats(view,ids);
        var round=Snapshot(ids);
        var local=new JokerLocalTable(round,book);
        view.activity=local;
        view.drawNumber=round.Turn;
        int turn=S.Int("turn");
        var lines=LogLines(ids);
        view.drawNotice=lines.Count>0?lines[lines.Count-1].text:"";
        var lastLog=(S.List("log")??new List<object>()).LastOrDefault();
        view.pairRank=lastLog?.Strings("sets").LastOrDefault();
        if(lastLog?.Text("kind")=="take"){
            view.sourceSeat=Array.IndexOf(ids,lastLog.Text("source"));
            view.targetSeat=Array.IndexOf(ids,lastLog.Text("taker"));
        }
        int takerSeat=round.Taker;
        view.active=takerSeat;
        string takerName=takerSeat>=0?view.names[takerSeat]:"";
        string sourceName=S.Text("source")!=null?link.NameOf(S.Text("source")):"";
        view.phase="Turn "+(turn+1)+"   /   "+takerName+" draw from "+sourceName;
        var hand=S.Map("me").Strings("hand");
        view.cards=hand.Select(c=>c=="JK"?c:c.Substring(1)+c[0]).ToArray();
        view.detail=view.drawNotice;
        long left=link.Remaining(S.Long("deadline"));
        bool mine=S.Text("taker")==Me;
        if(mine&&left>=0)view.detail+="   •   "+(left+999)/1000+"s left";
        if(mine){
            int sourceCount=S.Int("sourceCount");
            view.hiddenCount=sourceCount;
            local.pick=new JokerMove(sourceCount,0);
            for(int slot=0;slot<sourceCount;slot++){
                int s=slot;
                Add(labels,"Card "+(slot+1),()=>{
                    if(link.Act("take",Args(("turn",turn),("index",s)))){pickTurn=turn;pickSlot=s;pickCount=sourceCount;}
                });
            }
        }
        if(CanMove()&&hand.Length>0){
            local.move=move=new JokerMove(hand.Length,0);
            if(selected>=hand.Length)selected=-1;
            view.selected=selected;
            view.detail+=selected<0?"   •   Drag a card or tap to move it":"   •   Tap its destination or tap again to cancel";
            view.shuffleAction=Add(labels,"Shuffle mine",()=>{link.Act("shuffle");selected=-1;});
            view.handActions=Enumerable.Range(0,hand.Length).Select(slot=>Add(labels,(selected<0?"Move ":"To ")+(slot+1),()=>{
                if(selected<0){selected=slot;return;}
                if(selected!=slot)link.Act("move",Args(("from",selected),("to",slot)));
                selected=-1;
            })).ToArray();
        }else{
            selected=-1;
            if(S.Text("source")==Me)view.detail+="   •   Your hand is locked for this draw";
            else if(hand.Length==0&&S.Map("me").Flag("out"))view.detail+="   •   You are safe. Watch the other hands.";
        }
        view.leavePlusOne=Add(labels,"Leave room",Leave)+1;
    }
}
