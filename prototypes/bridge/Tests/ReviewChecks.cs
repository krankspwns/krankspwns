using System;
using System.Linq;

public sealed partial class BridgeMatch {
    static void CheckReview(){
        for(int board=1;board<=4;board++){
            var d=new BridgeDeal(board,new Random(board));
            bool blocked=false;
            try{new BridgeRecord(d,board,"","");}catch(InvalidOperationException){blocked=true;}
            if(!blocked)throw new Exception("Premature hand archive");
            if(board!=1){
                foreach(string bid in d.Options().Skip(1).ToArray())d.Act(bid);
                for(int k=0;k<3;k++)d.Act("P");
                d.Act(d.Hands[board==2?d.Declarer:(d.Declarer+1)%4][0]);
                while(d.Phase=="playing")d.Act(d.Options()[0]);
            }else for(int k=0;k<4;k++)d.Act("P");
            var record=new BridgeRecord(d,board,"","");
            var archive=new BridgeReview(new[]{record},0);
            if(record.dealer!=board-1||archive.Pages!=(board==1?1:2))throw new Exception("Review pages");
            if(board==1&&record.roles.Any(r=>r!="Player")||board==2&&!record.roles.Contains("Solo declarer")||
               board>2&&!record.roles.Contains("Partner"))throw new Exception("Review role");
            for(int k=0;k<d.Calls.Count;k++){
                int cell=record.dealer+k;
                if(cell%4!=d.Calls[k].seat||record.bids[cell]!=Bid(d.Calls[k].call))throw new Exception("Auction alignment");
            }
            var totals=new[]{1,4,4,0};
            var podium=new BridgeResults(record,totals,true,true);
            totals[0]=99;
            if(!podium.rank.SequenceEqual(new[]{3,1,1,4})||!podium.order.SequenceEqual(new[]{1,2,0,3})||
                podium.scores[0]!=1||!podium.Winner(1)||!podium.Winner(2))throw new Exception("Tied champions");
            if(board==1&&Enumerable.Range(0,4).Any(new BridgeResults(record,totals,false,false).Winner))
                throw new Exception("Pass out won points");
            d.Original[0][0]=null;d.Delta[0]=777;
            if(record.hands[0][0]==null||record.delta[0]==777)throw new Exception("History retained live arrays");
            archive.auction=true;archive.page=archive.Pages-1;archive.Select(-1);
            if(!archive.auction)throw new Exception("Invalid navigation");
            archive.Select(0);
            if(archive.auction||archive.page!=0)throw new Exception("Page reset");
        }
    }
}
