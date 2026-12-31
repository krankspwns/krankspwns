using System.Linq;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Only public cards and seats enter the trick renderer. A face-down partner stays private.
sealed class BridgeTable {
    public readonly (int seat,string card)[] cards;
    public readonly string status,caption;
    public readonly string[] hand;
    public readonly long collectedAt;
    public readonly System.Func<long> clock;
    public readonly int winner;
    public BridgeTable(BridgeDeal deal,int seat,string status,long collectUntil,bool collecting,System.Func<long> clock){
        this.status=status;this.clock=clock;
        hand=deal.Hands[seat].ToArray();
        cards=collecting?deal.Last:deal.Trick.ToArray();
        winner=collecting?deal.Winner:-1;
        collectedAt=collectUntil-1600;
        if(deal.Phase=="playing"||collecting){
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
    static void BridgeFace(Rect r,string card,bool highlight,bool dim){
        var accent=card[0]=='H'||card[0]=='D'?HiddenAllianceRendering.Palette.Red:Ink;
        string rank=card[1]=='T'?"10":card[1].ToString();
        string suit=card[0] switch{'D'=>"Diam",'H'=>"Heart",'C'=>"Club",_=>"Spade"};
        var paper=HiddenAllianceRendering.Palette.Paper;
        if(dim)paper=Color.Lerp(paper,HiddenAllianceRendering.Palette.Felt,.52f);
        Box(new Rect(r.x+2,r.y+4,r.width,r.height),Ink);
        Box(r,highlight?Gold:paper);
        Box(new Rect(r.x+3,r.y+3,r.width-6,r.height-6),paper);
        Label(new Rect(r.x,r.y+4,r.width,40),rank,29,accent);
        Label(new Rect(r.x,r.y+43,r.width,23),suit,14,accent);
        Box(new Rect(r.x+8,r.y+r.height-10,r.width-16,3),accent);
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
            BridgeFace(rect,code,action>=0,state.handActions!=null&&action<0&&state.options.Length>0);
            if(action>=0&&!waiting&&GUI.Button(rect,GUIContent.none,GUIStyle.none))Send(action);
        }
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
        Label(new Rect(54,512,1170,34),state.detail,17,Color.white);
    }
}
#endif
