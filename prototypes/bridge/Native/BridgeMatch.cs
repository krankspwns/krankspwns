using System;
using System.Linq;

public sealed class BridgeMatch {
    [UnityEngine.RuntimeInitializeOnLoadMethod(UnityEngine.RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void Register()=>PartyTable.Register("bridge",avatar=>new BridgeMatch(avatar).Step);
    readonly string[] names={"You","Jade","Kai","Luna"},actors={"rabbit","dragon","tiger","owl"};
    readonly Random rng=new();
    readonly int[] scores=new int[4];
    BridgeDeal d;
    int board,limit;
    static string Card(string c)=>(c[1]=='T'?"10":c[1].ToString())+c[0];
    static string Bid(string c)=>c=="P"?"Pass":c.Replace("N","NT");
    public BridgeMatch(string avatar){if(!string.IsNullOrEmpty(avatar))actors[0]=avatar;}
    public PartyTable.View Step(int action){
        var v=new PartyTable.View{title="HIDDEN ALLIANCE",game="bridge",names=names,actors=actors};
        if(action<0||d?.Phase=="reveal"&&board==limit){
            d=null;board=0;Array.Clear(scores,0,4);
            v.phase="Singaporean Bridge";
            v.detail="Bid for tricks, call a secret partner and follow suit. Most points wins.";
            v.options=new[]{"2 deals","4 deals","6 deals","8 deals"};return v;
        }
        if(d==null)limit=2*(action+1);
        if(d==null||d.Phase=="reveal")d=new BridgeDeal(++board,rng);
        else d.Act(d.Options()[action]);
        while(d.Phase!="reveal"&&d.Turn!=0)d.Act(d.Bot());
        v.title+=$"   /   {board} of {limit}";
        if(d.Phase=="reveal"){
            for(int i=0;i<4;i++)scores[i]+=d.Delta[i];
            v.phase=d.Contract==null?"All passed":Bid(d.Contract)+(d.Made?" made":" defeated")+"   /   "+
                names[d.Declarer]+(d.Declarer==d.Partner?" solo":" + "+names[d.Partner]);
            v.detail=string.Join("\n",Enumerable.Range(0,4).OrderByDescending(i=>scores[i]).Select(i=>
                $"{names[i]}     {d.Tricks[i]} tricks     +{d.Delta[i]}     Total {scores[i]}"));
            v.options=new[]{board==limit?"New match":"Next deal"};return v;
        }
        v.active=0;v.cards=d.Hands[0].Select(Card).ToArray();
        var opts=d.Options();
        v.options=opts.Select(c=>d.Phase=="bidding"?Bid(c):Card(c)).ToArray();
        v.detail=d.Calls.Count==0?"Choose your opening bid":string.Join("    ",d.Calls.Skip(Math.Max(0,d.Calls.Count-5)).Select(b=>names[b.seat]+" "+Bid(b.call)));
        if(d.Phase=="bidding")v.phase="Auction   /   "+BridgeDeal.Points(d.Hands[0])+" points";
        else if(d.Phase=="calling")v.phase="Call a partner card   /   Your own card means solo";
        else{
            v.handActions=d.Hands[0].Select(c=>Array.IndexOf(opts,c)).ToArray();
            v.phase=Bid(d.Contract)+"   /   "+names[d.Declarer]+" called "+Card(d.Called)+"   /   "+
                (d.Revealed?names[d.Partner]:d.Partner==0?"You hold the call":"Partner hidden");
            string Show((int seat,string card) c)=>names[c.seat]+" "+Card(c.card);
            v.detail=(d.Last==null?"":"Last   "+string.Join("   ",d.Last.Select(Show))+"   •   "+names[d.Winner]+" won\n")+
                "Trick "+(d.Tricks.Sum()+1)+"   "+string.Join("   ",d.Trick.Select(Show));
        }
        return v;
    }
}
