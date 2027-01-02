using System;
using System.Linq;
using System.Collections.Generic;

public sealed partial class BridgeMatch {
    [UnityEngine.RuntimeInitializeOnLoadMethod(UnityEngine.RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void Register()=>PartyTable.Register("bridge",avatar=>new BridgeMatch(avatar).Step);
    readonly string[] names={"You","Jade","Kai","Luna"},actors={"rabbit","dragon","tiger","owl"};
    readonly Random rng;
    readonly Func<long> now;
    readonly int[] scores=new int[4];
    readonly List<BridgeRecord> history=new();
    readonly List<(string label,Action act)> buttons=new();
    BridgeDeal d;
    BridgeChoice choice;
    BridgeReview browser;
    int board,limit,seat,seconds=60,review=-1;
    long due,collectUntil,dealtAt;
    readonly List<BridgeBubble> bubbles=new();
    readonly BridgeFlight[] flights=new BridgeFlight[4];
    bool instant,finished;
    string notice;
    static string Card(string c)=>(c[1]=='T'?"10":c[1].ToString())+c[0];
    static string Bid(string c)=>c=="P"?"Pass":c.Replace("N","NT");
    public BridgeMatch(string avatar):this(avatar,new Random(),null){}
    BridgeMatch(string avatar,Random random,Func<long> clock){
        PracticeSeats.Equip(actors,avatar);
        chosen=avatar;
        web=clock==null?RoomLink.Open?.Invoke("bridge"):null;
        rng=random;
        var watch=System.Diagnostics.Stopwatch.StartNew();
        now=clock??(()=>watch.ElapsedMilliseconds);
#if UNITY_WEBGL && !UNITY_EDITOR
        if(web?.seat!=null)online=new BridgeRoom(web,RoomLink.SavedName(),chosen??actors[0],now,()=>online=null);
#endif

    }
    void Add(string label,Action act)=>buttons.Add((label,act));
    void Shuffle(){
        for(int i=3;i>0;i--){
            int j=rng.Next(i+1);
            (names[i],names[j])=(names[j],names[i]);
            (actors[i],actors[j])=(actors[j],actors[i]);
        }
        seat=Array.IndexOf(names,"You");
    }
    void Reset(){
        d=null;board=0;review=-1;finished=false;
        browser=null;history.Clear();Array.Clear(scores,0,4);
    }
    void Start(int count){Reset();limit=count;NextDeal();}
    void NextDeal(){
        d=new BridgeDeal(++board,rng);
        bubbles.Clear();
        dealtAt=now();collectUntil=0;notice=null;Schedule();
    }
    void Schedule(){
        choice=d.Phase!="reveal"&&d.Turn==seat?new BridgeChoice(d.Phase,d.Options()):null;
        if(choice!=null&&history.Count>0)choice.past=new BridgeReview(history.ToArray(),history.Count-1);
        if(d.Phase=="reveal"){
            for(int i=0;i<4;i++)scores[i]+=d.Delta[i];
            string summary=Outcome();
            if(d.Contract!=null)summary+="    /    Called "+Card(d.Called)+"    /    "+d.SideTricks+" of "+d.Target+" tricks";
            history.Add(new BridgeRecord(d,board,summary,Record()));
            return;
        }
        long start=Math.Max(now(),collectUntil);
        due=d.Turn==seat?(seconds==0?long.MaxValue:start+seconds*1000):start+(instant?0:rng.Next(900,2700));
    }
    void Move(string code){
        if(d.Phase=="playing"&&!instant){
            long time=now();
            var hand=d.Hands[seat];
            flights[d.Trick.Count]=d.Turn==seat
                ?new BridgeFlight(BridgeFlight.HandCenter(hand.IndexOf(code),hand.Count),451,time)
                :new BridgeFlight(195+296*d.Turn,530,time);
            if(d.Trick.Count==3)collectUntil=time+BridgeCollection.Duration;
        }
        int actor=d.Turn;
        string before=d.Phase;
        bool shown=d.Revealed,broken=d.Broken;
        d.Act(code);
        long stamp=now();
        bubbles.RemoveAll(b=>stamp-b.start>=1500);
        void Show(int who,string message){
            bubbles.Add(new BridgeBubble(who,message,stamp));
        }
        if(before=="bidding"){
            Show(actor,Bid(code));
            if(d.Phase=="calling")Show(d.Declarer,"Contract "+Bid(d.Contract));
        }else if(before=="playing"){
            if(!shown&&d.Revealed)Show(actor,actor==d.Declarer?"Solo":"Partner revealed!");
            if(!broken&&d.Broken)Show(actor,"Trumps are open!");
            if(d.Trick.Count==0)Show(d.Winner,"Wins the trick!");
        }
        Schedule();
    }
    // A stale click can advance the old turn, never choose for the next one.
    bool Tick(){
        if(d==null||finished||d.Phase=="reveal"||now()<collectUntil)return false;
        if(d.Turn==seat){
            if(now()<=due)return false;
            string op=d.Timeout();
            notice="Time expired    "+(d.Phase=="bidding"?Bid(op):Card(op));
            Move(op);return true;
        }
        if(now()<due)return false;
        Move(d.Bot());return true;
    }
    BridgeRoom online;
    RoomLink web;
    string chosen;
    public PartyTable.View Step(int action){
        if(online!=null)return online.Step(action);
        if(action==-1)Reset();
        bool advanced=Tick();
        if(!advanced&&action>=0&&action<buttons.Count)buttons[action].act();
        // Show the room straight away, rather than one more practice frame.
        if(online!=null)return online.Step(-2);
        if(instant)while(d!=null&&!finished&&d.Phase!="reveal"&&d.Turn!=seat)Move(d.Bot());
        buttons.Clear();
        var v=new PartyTable.View{title="HIDDEN ALLIANCE",game="bridge",practiceSeat=seat,names=names.ToArray(),actors=actors.ToArray()};
        if(d==null)Setup(v);
        else{
            v.title+=$"   /   {board} of {limit}";
            if(review>=0){
                browser??=new BridgeReview(history.ToArray(),review);
                v.activity=browser;
                v.phase="Deal "+browser.Current.number+"    /    Original hands";
                v.detail=browser.Current.detail;Add("Back",()=>{review=-1;browser=null;});
            }else if(d.Phase=="reveal"&&now()>=collectUntil)Results(v);
            else Table(v);
        }
        v.options=buttons.Select(b=>b.label).ToArray();
        return v;
    }
    void Setup(PartyTable.View v){
        v.phase="Singaporean Bridge";
        v.detail="Bid for tricks, call a secret partner and follow suit. Most points wins. The dealer rotates clockwise.\n"+
            string.Join("    ",names.Select((n,i)=>(i+1)+"  "+n));
        foreach(int count in new[]{2,4,6,8})Add(count+" deals",()=>Start(count));
        Add(seconds==0?"No time limit":"Turn    "+seconds+"s",()=>seconds=seconds switch{60=>90,90=>0,0=>30,_=>60});
        Add(instant?"Instant bots":"Paced bots",()=>instant=!instant);
        Add("Shuffle seats",Shuffle);
        // Web rooms appear only when the player has a room service address.
        if(web!=null)Add("Online room",()=>online=new BridgeRoom(web,RoomLink.SavedName(),chosen??actors[0],now,()=>online=null));
    }
    string Outcome()=>d.Contract==null?"All passed":Bid(d.Contract)+(d.Made?" made":" defeated")+"   /   "+
        names[d.Declarer]+(d.Declarer==d.Partner?" solo":" + "+names[d.Partner]);
    static string PrivateRole(BridgeDeal deal,int seat,int lang=0){
        string T(string en,string zh,string tw)=>lang==1?zh:lang==2?tw:en;
        if(seat==deal.Declarer)return seat==deal.Partner?
            T("You called your own card. You are playing solo.","你指定了自己的牌。本局你独自应战。","你指定了自己的牌。本局你獨自應戰。"):
            T("You are the declarer. Win the contract with your partner.","你是庄家。与搭档一起完成定约。","你是莊家。與搭檔一起完成定約。");
        if(seat==deal.Partner)return deal.Revealed?
            T("You are the declarer’s partner. Help win the contract.","你是庄家的搭档。协助庄家完成定约。","你是莊家的搭檔。協助莊家完成定約。"):
            T("You hold the called card. You are the secret partner until you play it.","你持有指定牌。在打出这张牌之前，你是秘密搭档。","你持有指定牌。在打出這張牌之前，你是秘密搭檔。");
        return T("You are a defender. Stop the declarer from reaching the target.","你是防守方。阻止庄家完成定约。","你是防守方。阻止莊家完成定約。");
    }
    string PrivateCard(BridgeTable table,int lang){
        string T(string en,string zh,string tw)=>lang==1?zh:lang==2?tw:en;
        string Player(int i)=>lang!=0&&i==seat?"你":names[i];
        string calls=string.Join("    ",d.Calls.Select(b=>Player(b.seat)+" "+(b.call=="P"?T("Pass","不叫","不叫"):Bid(b.call))));
        string card=T("Auction","叫牌","叫牌")+"    "+calls+"\n"+
            string.Join("    ",table.scores.Select((score,i)=>Player(i)+" "+score));
        if(d.Phase=="bidding"||d.Phase=="calling")return card;
        int played=d.Tricks.Sum();
        card=PrivateRole(d,seat,lang)+"\n"+card+"\n"+T("Target ","目标 ","目標 ")+d.Target+
            T("    Defenders need "," 墩    防守方需要 "," 墩    防守方需要 ")+(14-d.Target)+
            T("    "," 墩    "," 墩    ")+(13-played)+T(" remaining"," 墩未打"," 墩未打");
        if(d.Revealed||d.Partner==seat)
            card+="\n"+T("Declarer side ","庄家方 ","莊家方 ")+d.SideTricks+T("    Defenders ","    防守方 ","    防守方 ")+(played-d.SideTricks);
        if(d.Last!=null)card+="\n"+T("Last    ","上一墩    ","上一墩    ")+
            string.Join("    ",d.Last.Select(c=>Player(c.seat)+" "+Card(c.card)))+"    "+Player(d.Winner)+T(" won"," 胜出"," 勝出");
        return card;
    }
    string Auction()=>string.Join("    ",d.Calls.Select(b=>names[b.seat]+" "+Bid(b.call)));
    string Show((int seat,string card) c)=>names[c.seat]+" "+Card(c.card);
    string Record(){
        string result="Dealer    "+names[(board-1)%4]+"    /    "+Outcome();
        if(d.Contract!=null)result+=$"\nCalled {Card(d.Called)}    /    {d.SideTricks} of {d.Target} tricks    /    {13-d.Tricks.Sum()} unplayed";
        return result+"\n"+Auction()+"\n\n"+string.Join("\n",Enumerable.Range(0,4).Select(i=>
            $"{names[i]}    {d.Tricks[i]} tricks    +{d.Delta[i]}    "+string.Join(" ",d.Original[i].Select(Card))));
    }
    void Results(PartyTable.View v){
        var result=new BridgeResults(history[history.Count-1],scores,finished,board==limit);
        v.activity=result;
        int Place(int i)=>result.rank[i];
        v.phase=finished?"Winners    "+string.Join(" + ",names.Where((_,i)=>Place(i)==1)):Outcome();
        v.detail=string.Join("\n",result.order.Select(i=>
            $"{Place(i)}.    {names[i]}    "+(finished?"":$"{d.Tricks[i]} tricks    +{d.Delta[i]}    ")+$"Total {scores[i]}"));
        if(finished){
            Add("New match",Reset);Add("Rematch",()=>Start(limit));
        }else if(board<limit)Add("Next deal",NextDeal);
        else Add("Final standings",()=>finished=true);
        foreach(int i in Enumerable.Range(0,history.Count))Add("Review deal "+(i+1),()=>review=i);
    }
    void Table(PartyTable.View v){
        long time=now();
        bool collecting=time<collectUntil;
        bool mine=!collecting&&d.Turn==seat;
        v.poll=!mine||seconds>0;
        v.refreshPrivate=mine&&seconds>0;
        v.active=collecting?d.Winner:d.Turn;
        v.cards=d.Hands[seat].Select(Card).ToArray();
        string status=collecting?names[d.Winner]+" won":!mine?names[d.Turn]+" thinking":
            seconds==0?"Your turn":"Your turn    "+Math.Max(0,(due-time+999)/1000)+"s";
        v.activity=new BridgeTable(d,seat,status,collectUntil,collecting,now,scores,notice,instant?null:flights,dealtAt){choice=mine?this.choice:null,bubbles=bubbles.ToArray()};
        var opts=mine?d.Options():Array.Empty<string>();
        foreach(string op in opts)Add(d.Phase=="bidding"?Bid(op):Card(op),()=>{notice=null;Move(op);});
        var table=(BridgeTable)v.activity;
        v.secret=PrivateCard(table,0);
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
        v.SetPrivateCopy(PrivateCard(table,1),PrivateCard(table,2));
#endif
        if(d.Phase=="bidding"||d.Phase=="calling"){
            v.phase=d.Phase=="bidding"?"Auction   /   "+BridgeDeal.Points(d.Hands[seat])+" points":
                "Call a partner card   /   Your own card means solo";
            v.detail=d.Calls.Count==0?"Opening bid    "+names[d.Turn]:string.Join("    ",d.Calls.Skip(Math.Max(0,d.Calls.Count-5)).Select(b=>names[b.seat]+" "+Bid(b.call)));
        }else{
            v.handActions=d.Hands[seat].Select(c=>Array.IndexOf(opts,c)).ToArray();
            string partner=d.Revealed?(d.Partner==d.Declarer?"Solo":names[d.Partner]):"Partner hidden";
            v.phase=Bid(d.Contract)+"    /    "+names[d.Declarer]+" called "+Card(d.Called)+"    /    "+partner;
            v.detail=collecting?string.Join("    ",d.Last.Select(Show)):
                "Trick "+(d.Tricks.Sum()+1)+"    "+string.Join("    ",d.Trick.Select(Show));
        }
        if(notice!=null)v.detail=notice+"    /    "+v.detail;
    }
}
