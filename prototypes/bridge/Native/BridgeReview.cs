using System;
using System.Linq;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Never retain a live BridgeDeal or read a later board's hands from the table.
sealed class BridgeRecord {
    public readonly int number,dealer,target,made,remaining;
    public readonly string contract;
    public readonly bool success;
    public readonly string summary,detail,called;
    public readonly string[][] hands;
    public readonly string[] roles,bids;
    public readonly int[] tricks,delta;
    public BridgeRecord(BridgeDeal deal,int board,string heading,string report){
        if(deal.Phase!="reveal")throw new InvalidOperationException("Deal still in play");
        number=board;dealer=(board-1)%4;summary=heading;detail=report;called=deal.Called;
        contract=deal.Contract?.Replace("N","NT");
        if(contract!=null){
            target=deal.Target;made=deal.SideTricks;remaining=13-deal.Tricks.Sum();success=deal.Made;
        }
        hands=deal.Original.Select(h=>h.ToArray()).ToArray();
        tricks=deal.Tricks.ToArray();delta=deal.Delta.ToArray();
        roles=Enumerable.Range(0,4).Select(i=>deal.Contract==null?"Player":
            i==deal.Declarer?(i==deal.Partner?"Solo declarer":"Declarer"):
            i==deal.Partner?"Partner":"Defender").ToArray();
        bids=new string[((dealer+deal.Calls.Count+3)/4)*4];
        for(int k=0;k<deal.Calls.Count;k++){
            string bid=deal.Calls[k].call;
            bids[dealer+k]=bid=="P"?"Pass":bid.Replace("N","NT");
        }
    }
}

sealed class BridgeReview {
    readonly BridgeRecord[] deals;
    public int index {get;private set;}
    public bool auction;
    public int page;
    public BridgeRecord Current=>deals[index];
    public int Count=>deals.Length;
    public const int PageSize=28;
    public int Pages=>(Current.bids.Length+PageSize-1)/PageSize;
    public BridgeReview(BridgeRecord[] records,int start){
        deals=records;
        Select(start);
    }
    public void Select(int requested){
        if(requested<0||requested>=deals.Length)return;
        index=requested;auction=false;page=0;
    }
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyTable {
    BridgeReview openBridgeReview;
    partial void DrawBridgeReview(ref bool handled){
        if(state.activity is BridgeResults result){
            handled=true;DrawBridgeResults(result);return;
        }
        var live=state.activity as BridgeTable;
        var book=state.activity as BridgeReview;
        if(!privateOpen)openBridgeReview=null;
        if(live!=null){
            var past=live.choice?.past;
            if(privateOpen&&openBridgeReview!=null&&openBridgeReview!=past){
                // The clock advanced while the viewer was open.
                privateOpen=false;openBridgeReview=null;
            }
            if(past==null)return;
            if(!privateOpen){
                if(!waiting&&Button(new Rect(1000,76,235,49),"Past deals")){
                    privateOpen=true;openBridgeReview=past;
                }
                return;
            }
            if(openBridgeReview!=past)return;
            book=past;
        }
        if(book==null)return;
        handled=true;
        var record=book.Current;
        Box(new Rect(32,307,1216,482),Ink);
        Label(new Rect(46,310,1188,40),"Deal "+record.number+" / "+book.Count+"    •    "+record.summary,21,Gold);
        if(live!=null)Label(new Rect(987,76,250,46),live.status,18,Gold);
        if(book.auction)DrawBridgeHistory(book);
        else for(int i=0;i<4;i++){
            float y=355+i*84;
            Box(new Rect(45,y,1190,81),HiddenAllianceRendering.Palette.Felt);
            Label(new Rect(49,y+2,245,25),state.names[i]+(i==record.dealer?"   /   Dealer":""),18,Gold);
            Label(new Rect(49,y+27,245,24),record.roles[i],16,Color.white);
            Label(new Rect(49,y+51,245,25),record.tricks[i]+" tricks    +"+record.delta[i]+" pts",16,Color.white);
            for(int j=0;j<13;j++){
                string code=record.hands[i][j];
                BridgeFace(new Rect(305+j*71,y+4,62,73),code,code==record.called,false);
            }
        }
        if(BridgeOption(new Rect(48,712,234,60),"Previous deal",book.index>0,false))book.Select(book.index-1);
        if(BridgeOption(new Rect(294,712,234,60),"Next deal",book.index+1<book.Count,false))book.Select(book.index+1);
        if(Button(new Rect(540,712,334,60),book.auction?"Original hands":"Bidding history"))book.auction=!book.auction;
        if(Button(new Rect(886,712,344,60),live==null?"Back":"Return to turn",true)&&!waiting){
            if(live==null)Send(0);
            else{openBridgeReview=null;privateOpen=false;}
        }
    }
    void DrawBridgeHistory(BridgeReview book){
        var record=book.Current;
        for(int i=0;i<4;i++)
            Label(new Rect(52+295*i,354,290,34),state.names[i]+(record.dealer==i?"   /   Dealer":""),19,Gold);
        int offset=book.page*BridgeReview.PageSize;
        for(int j=0;j<BridgeReview.PageSize&&offset+j<record.bids.Length;j++){
            string call=record.bids[offset+j];
            var slot=new Rect(52+j%4*295,392+j/4*36,290,33);
            Box(slot,HiddenAllianceRendering.Palette.Felt);
            if(call!=null)Label(slot,call,18,call=="Pass"?Color.white:Gold);
        }
        if(book.Pages<=1)return;
        if(BridgeOption(new Rect(224,648,270,48),"Earlier bids",book.page>0,false))book.page--;
        Label(new Rect(500,648,280,48),(book.page+1)+" / "+book.Pages,18,Gold);
        if(BridgeOption(new Rect(786,648,270,48),"Later bids",book.page+1<book.Pages,false))book.page++;
    }
}
#endif
