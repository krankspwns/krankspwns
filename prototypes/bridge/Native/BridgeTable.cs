using System.Linq;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Only public cards and seats enter the trick renderer. A face-down partner stays private.
sealed class BridgeTable {
    public BridgeChoice choice;
    public BridgeBubble[] bubbles=System.Array.Empty<BridgeBubble>();
    public readonly (int seat,string card)[] cards;
    public readonly string status,caption,notice;
    public readonly string[] hand;
    // Local hand only. Never attach this marker to a seat or a flying card.
    public readonly int calledSlot=-1;
    public readonly long collectedAt,dealtAt;
    public readonly BridgeFlight[] flights;
    public readonly int[] counts;
    public readonly int declarer,partner;
    public readonly System.Func<long> clock;
    public readonly int winner,dealer;
    public readonly int[] tricks,scores;
    public readonly string[] auction;
    public readonly int highCell=-1;
    public int HighSeat=>highCell<0?-1:highCell%4;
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
    public BridgeTable(BridgeDeal deal,int seat,string status,long collectUntil,bool collecting,System.Func<long> clock,int[] scores,string notice,
        BridgeFlight[] plays=null,long dealtAt=0){
        this.dealtAt=plays==null?-2000:dealtAt;
        counts=deal.Hands.Select(h=>h.Count).ToArray();
        declarer=deal.Phase=="bidding"?-1:deal.Declarer;
        partner=deal.Revealed?deal.Partner:-1;
        this.notice=notice;
        this.status=status;this.clock=clock;
        dealer=deal.Calls.Count==0?deal.Turn:deal.Calls[0].seat;
        tricks=deal.Tricks.ToArray();
        this.scores=scores.ToArray();
        // The rules have already scored the final trick while its animation runs.
        if(collecting&&deal.Phase=="reveal")
            for(int i=0;i<4;i++)this.scores[i]-=deal.Delta[i];
        if(deal.Phase=="bidding"||deal.Phase=="calling"){
            auction=RecentCalls(deal,dealer);
            // Three consecutive passes close the auction, so the high bid is
            // always inside the four most recent rows, even after rotation.
            if(deal.Contract!=null)highCell=System.Array.LastIndexOf(auction,deal.Contract.Replace("N","NT"));
        }
        hand=deal.Hands[seat].ToArray();
        if(seat!=deal.Declarer&&!deal.Revealed&&deal.Called!=null)
            calledSlot=System.Array.IndexOf(hand,deal.Called);
        cards=collecting?deal.Last:deal.Trick.ToArray();
        flights=plays==null?new BridgeFlight[cards.Length]:plays.Take(cards.Length).ToArray();
        winner=collecting?deal.Winner:-1;
        collectedAt=collectUntil-BridgeCollection.Duration;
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
    void BridgeFace(Rect r,string card,bool highlight,bool dim,float opacity=1){
        var paper=HiddenAllianceRendering.Palette.Paper;
        if(dim)paper=Color.Lerp(paper,HiddenAllianceRendering.Palette.Felt,.52f);
        DrawFace(r,card,highlight?Gold:Ink,paper,true,opacity);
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
            if(i==table.highCell)Box(new Rect(cell.x+8,cell.yMax-2,cell.width-16,2),Gold);
            if(bid=="Pass")bid=language.Pick("Pass","不叫","不叫");
            Label(cell,bid,15,turn?Ink:table.auction[i]=="Pass"?Color.white:Gold);
        }
    }
    void DrawBridgeScores(BridgeTable table){
        for(int i=0;i<4;i++){
            float x=50+296*i;
            Box(new Rect(x,515,290,31),Ink);
            int count=table.tricks[i];
            string role=i==table.declarer?(i==table.partner?"Solo":"Declarer"):
                table.partner<0?"":i==table.partner?"Partner":"Defender";
            string score=state.names[i]+"  "+table.scores[i]+" pts";
            if(role!="")score+="  "+role;
            if(table.auction==null){
                score+="  "+table.counts[i]+" left";
                float pile=BridgeCollection.PileX(i);
                for(int j=0;j<System.Math.Min(count,6);j++){
                    float left=pile-9-4*j;
                    Box(new Rect(left,519,18,23),Gold);
                    Box(new Rect(left+2,521,14,19),new Color(.09f,.27f,.33f));
                }
                Label(new Rect(pile+10,515,42,31),count.ToString(),17,Gold);
            }else if(i==table.dealer)score+="   /   Dealer";
            Label(new Rect(x,515,table.auction==null?205:290,31),score,14,i==state.active?Gold:Color.white);
        }
    }
    partial void DrawBridgeHand(ref bool drawn){
        if(!(state.activity is BridgeTable table)||privateOpen)return;
        drawn=true;
        Box(new Rect(38,366,1204,186),HiddenAllianceRendering.Palette.Felt);
        Label(new Rect(49,370,770,30),table.notice==null?table.status:
            table.status+"    /    "+table.notice,19,Gold);
        string caption=table.caption;
        if(table.HighSeat>=0){
            string title=table.declarer<0?language.Pick("Highest bid","当前最高叫牌","目前最高叫牌"):
                language.Pick("Contract","定约","定約");
            caption=title+"    "+table.auction[table.highCell]+"    /    "+state.names[table.HighSeat];
        }
        Label(new Rect(823,370,405,30),caption,17,Color.white);
        int n=state.cards.Length;
        long time=table.clock();
        for(int j=table.bubbles.Length-1;j>=0;j--){
            var bubble=table.bubbles[j];
            var frame=bubble.Frame(time,reduce);
            if(frame.alpha<=0)continue;
            int row=0;
            for(int k=j+1;k<table.bubbles.Length;k++)
                if(table.bubbles[k].seat==bubble.seat)row++;
            if(row>=3)continue;
            float x=640+(bubble.seat-1.5f)*1.95f*SeatScale*800/7.1f;
            float width=170*frame.scale;
            var rect=new Rect(x-width/2,224-38*row-frame.lift,width,32);
            var tint=bubble.text=="Pass"?Color.white:bubble.text=="Wins the trick!"?
                new Color(.6f,1,.73f):Gold;
            tint.a=frame.alpha;
            Box(rect,tint);
            Box(new Rect(rect.x+2,rect.y+2,width-4,28),new Color(.06f,.1f,.16f,frame.alpha));
            Label(rect,bubble.text,Mathf.RoundToInt(16*frame.scale),tint);
        }
        float pitch=BridgeFlight.Pitch(n);
        for(int i=0;i<n;i++){
            string code=table.hand[i];
            int action=state.handActions==null?-1:state.handActions[i];
            var rect=new Rect(BridgeFlight.HandCenter(i,n)-(pitch-4)*.5f,409+(action<0?5:0),pitch-4,85);
            if(table.auction!=null){
                float arrival=BridgeFlight.Deal(time-table.dealtAt,i,reduce);
                if(arrival<=0)continue;
                if(arrival<1){
                    var center=rect.center-Vector2.up*(60*(1-arrival));
                    rect.size*=.6f+.4f*arrival;
                    rect.center=center;
                }
            }
            bool selected=table.choice?.phase=="playing"&&table.choice.pick==code;
            if(selected)rect.y-=7;
            if(i==table.calledSlot){
                // Keep the gold selection border visible inside the violet outline.
                float pad=selected?4:2;
                Box(new Rect(rect.x-pad,rect.y-pad,rect.width+2*pad,rect.height+2*pad),new Color(.79f,.62f,.93f));
            }
            if(selected){
                Box(new Rect(rect.x-2,rect.y-2,rect.width+4,rect.height+4),Gold);
            }
            BridgeFace(rect,code,action>=0,state.handActions!=null&&action<0&&state.options.Length>0);
            if(action>=0&&table.choice!=null&&BridgePress(table.choice,rect,code,hand:true)){
                int tappedAction=table.choice.Tap(code);
                if(tappedAction==action)Send(action);
            }
        }
        if(table.auction!=null)DrawAuction(table);
        DrawBridgeScores(table);
        int winIndex=System.Array.FindIndex(table.cards,p=>p.seat==table.winner);
        for(int k=0;k<table.cards.Length;k++){
            int i=(k+winIndex+1)%table.cards.Length;
            var play=table.cards[i];
            float x=849+92*i;
            Label(new Rect(x-9,401,90,24),state.names[play.seat],16,play.seat==table.winner?Gold:Color.white);
            var pose=new BridgeCollection(i,table.winner,time-table.collectedAt,reduce);
            var flight=table.flights[i];
            float p=flight.Progress(time,reduce);
            var slot=new Rect(0,0,69,79);
            slot.center=new Vector2(pose.x,pose.y);
            if(p<1){
                var center=Vector2.Lerp(new Vector2(flight.x,flight.y),slot.center,p);
                slot.size*=.55f+.45f*p;
                slot.center=center;
            }
            var matrix=GUI.matrix;
            GUIUtility.RotateAroundPivot(pose.angle,slot.center);
            GUIUtility.ScaleAroundPivot(Vector2.one*pose.scale,slot.center);
            BridgeFace(slot,play.card,play.seat==table.winner,false,pose.opacity);
            GUI.matrix=matrix;
        }
    }
}
#endif
