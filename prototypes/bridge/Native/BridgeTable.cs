using System.Linq;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Only public cards and seats enter the trick renderer. A face-down partner stays private.
sealed class BridgeTable {
    public BridgeChoice choice;
    public readonly (int seat,string card)[] cards;
    public readonly string status,caption,notice;
    public readonly string[] hand;
    public readonly long collectedAt;
    public readonly System.Func<long> clock;
    public readonly int winner,dealer;
    public readonly int[] tricks,scores;
    public readonly string[] auction;
    // A player holding the called card can see totals on their private card only.
    public readonly int target,remaining;
    public readonly int? declarerWon,defendersWon;
    // Keep whole rounds aligned with the seats, even when the dealer rotates.
    static string[] RecentCalls(BridgeDeal deal,int dealer){
        int next=dealer+deal.Calls.Count;
        int rows=(next+(deal.Phase=="bidding"?1:0)+3)/4;
        int start=System.Math.Max(0,rows-4)*4;
        var cells=new string[rows*4-start];
        for(int i=System.Math.Max(start,dealer);i<next;i++){
            string op=deal.Calls[i-dealer].call;
            cells[i-start]=op=="P"?"Pass":op.Replace("N","NT");
        }
        if(deal.Phase=="bidding")cells[next-start]="...";
        return cells;
    }
    public BridgeTable(BridgeDeal deal,int seat,string status,long collectUntil,bool collecting,System.Func<long> clock,int[] scores,string notice){
        this.notice=notice;
        this.status=status;this.clock=clock;
        dealer=deal.Calls.Count==0?deal.Turn:deal.Calls[0].seat;
        tricks=deal.Tricks.ToArray();
        this.scores=scores.ToArray();
        // The rules have already scored the final trick while its animation runs.
        if(collecting&&deal.Phase=="reveal")
            for(int i=0;i<4;i++)this.scores[i]-=deal.Delta[i];
        if(deal.Phase=="bidding"||deal.Phase=="calling")auction=RecentCalls(deal,dealer);
        hand=deal.Hands[seat].ToArray();
        cards=collecting?deal.Last:deal.Trick.ToArray();
        winner=collecting?deal.Winner:-1;
        collectedAt=collectUntil-1600;
        if(deal.Phase=="playing"||collecting){
            target=deal.Target;
            remaining=13-tricks.Sum();
            if(deal.Revealed){
                declarerWon=deal.SideTricks;
                defendersWon=13-remaining-declarerWon;
            }
            int number=deal.Tricks.Sum()+(collecting?0:1);
            string trump=deal.Contract[1]=='N'?"No trump":deal.Broken?"Trump open":"Trump closed";
            caption=$"Trick {number}    /    {trump}    /    Target {deal.Target}";
        }else caption=deal.Phase=="calling"?"Name the partner card":"Auction    /    "+deal.Calls.Count+" calls";
    }
}

#if UNITY_5_3_OR_NEWER
namespace HiddenAllianceRendering {
    internal static class Palette {
        public static readonly Color Felt=new Color(.035f,.23f,.22f);
        public static readonly Color Paper=new Color(1,.97f,.88f);
        public static readonly Color Red=new Color(.73f,.09f,.15f);
    }
}
public sealed partial class PartyTable {
    void BridgeFace(Rect r,string card,bool highlight,bool dim){
        var paper=HiddenAllianceRendering.Palette.Paper;
        if(dim)paper=Color.Lerp(paper,HiddenAllianceRendering.Palette.Felt,.52f);
        DrawFace(r,card,highlight?Gold:Ink,paper,true);
    }
    void DrawAuction(BridgeTable table){
        for(int i=0;i<4;i++){
            float x=828+100*i;
            Box(new Rect(x,399,98,23),Ink);
            Label(new Rect(x,399,98,23),state.names[i]+(i==table.dealer?" (D)":""),15,i==table.dealer?Gold:Color.white);
        }
        for(int i=0;i<table.auction.Length;i++){
            var cell=new Rect(828+100*(i%4),423+21*(i/4),98,20);
            string bid=table.auction[i];
            if(bid==null)continue;
            bool turn=bid=="...";
            Box(cell,turn?Gold:new Color(0,0,0,.2f));
            Label(cell,bid,15,turn?Ink:bid=="Pass"?Color.white:Gold);
        }
    }
    void DrawBridgeScores(BridgeTable table){
        for(int i=0;i<4;i++){
            float x=50+296*i;
            Box(new Rect(x,515,290,31),Ink);
            int count=table.tricks[i];
            string score=state.names[i]+"   /   "+table.scores[i]+" pts";
            if(table.auction==null)score+="   /   "+count+(count==1?" trick":" tricks");
            else if(i==table.dealer)score+="   /   Dealer";
            Label(new Rect(x,515,290,31),score,16,i==state.active?Gold:Color.white);
        }
    }
    partial void DrawBridgeHand(ref bool drawn){
        if(!(state.activity is BridgeTable table)||privateOpen)return;
        drawn=true;
        Box(new Rect(38,366,1204,186),HiddenAllianceRendering.Palette.Felt);
        Label(new Rect(49,370,770,30),table.status,19,Gold);
        Label(new Rect(823,370,405,30),table.caption,17,Color.white);
        int n=state.cards.Length;
        float pitch=Mathf.Min(75,756f/Mathf.Max(1,n));
        for(int i=0;i<n;i++){
            string code=table.hand[i];
            int action=state.handActions==null?-1:state.handActions[i];
            var rect=new Rect(438+(i-n*.5f)*pitch,409+(action<0?5:0),pitch-4,85);
            if(table.choice?.phase=="playing"&&table.choice.pick==code){
                rect.y-=7;
                Box(new Rect(rect.x-2,rect.y-2,rect.width+4,rect.height+4),Gold);
            }
            BridgeFace(rect,code,action>=0,state.handActions!=null&&action<0&&state.options.Length>0);
            if(action>=0&&!waiting&&GUI.Button(rect,GUIContent.none,GUIStyle.none)){
                int selected=table.choice.Tap(code);
                if(selected==action)Send(action);
            }
        }
        if(table.auction!=null)DrawAuction(table);
        float progress=table.winner<0||reduce?0:Mathf.SmoothStep(0,1,(table.clock()-table.collectedAt-950)/650f);
        int winIndex=System.Array.FindIndex(table.cards,p=>p.seat==table.winner);
        for(int k=0;k<table.cards.Length;k++){
            int i=(k+winIndex+1)%table.cards.Length;
            var play=table.cards[i];
            float x=849+92*i;
            Label(new Rect(x-9,401,90,24),state.names[play.seat],16,play.seat==table.winner?Gold:Color.white);
            x=Mathf.Lerp(x,849+92*winIndex,progress);
            BridgeFace(new Rect(x,428,69,79),play.card,play.seat==table.winner,false);
        }
        if(table.notice!=null)Label(new Rect(54,512,1170,34),table.notice,17,Color.white);
        else DrawBridgeScores(table);
    }
}
#endif
