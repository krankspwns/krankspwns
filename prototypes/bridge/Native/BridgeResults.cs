using System.Linq;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

sealed class BridgeResults {
    public readonly BridgeRecord deal;
    public readonly int[] scores,order,rank;
    public readonly bool final,last;
    public BridgeResults(BridgeRecord deal,int[] totals,bool final,bool last){
        this.deal=deal;this.final=final;this.last=last;
        scores=totals.ToArray();
        order=Enumerable.Range(0,4).OrderByDescending(i=>scores[i]).ToArray();
        rank=scores.Select(score=>1+scores.Count(other=>other>score)).ToArray();
    }
    public bool Winner(int seat)=>final?rank[seat]==1:deal.delta[seat]>0;
    public int ReviewAction(int number)=>(final?2:1)+number-1;
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyTable {
    void DrawBridgeResults(BridgeResults result){
        string T(string en,string cn,string tw)=>language.Pick(en,cn,tw);
        var deal=result.deal;
        string Role(string role)=>role switch {
            "Solo declarer"=>T("Solo declarer","独庄","獨莊"),
            "Declarer"=>T("Declarer","庄家","莊家"),
            "Partner"=>T("Partner","同伴","同伴"),
            "Defender"=>T("Defender","防守方","防守方"),
            _=>T("Player","玩家","玩家")
        };
        Box(new Rect(32,307,1216,482),Ink);
        var leaders=result.order.Where(result.Winner).Select(i=>state.names[i]).ToArray();
        string outcome=result.final
            ?(leaders.Length>1?T("Joint champions","并列冠军","並列冠軍"):T("Champion","冠军","冠軍"))
            :deal.contract==null?T("All passed","全部不叫","全部不叫")
            :deal.contract+"   "+(deal.success?T("Contract made","定约成功","定約成功"):T("Defenders win","防守方胜","防守方勝"));
        Label(new Rect(48,311,1184,44),outcome+"    "+string.Join(" + ",leaders),26,Gold);
        string detail=T("Deal ","第 ","第 ")+deal.number+T(""," 局"," 局");
        if(!result.final&&deal.contract!=null){
            string card=(deal.called[1]=='T'?"10":deal.called[1].ToString())+deal.called[0];
            detail+="    /    "+T("Called card","指定牌","指定牌")+" "+card+"    /    "+
                T("Declarer team","庄家方","莊家方")+" "+deal.made+"/"+deal.target;
            if(deal.remaining>0)detail+="    /    "+deal.remaining+T(" unplayed tricks"," 墩未打"," 墩未打");
        }
        Label(new Rect(45,353,1190,33),result.final?T("Final standings","最终排名","最終排名"):detail,19,Color.white);
        void Row(float y,Color ink,string place,string player,string role,string tricks,string gain,string total){
            void Cell(float x,float width,string text)=>Label(new Rect(x,y,width,38),text,19,ink);
            Cell(55,90,place);Cell(145,result.final?780:250,player);
            if(!result.final){Cell(395,220,role);Cell(615,200,tricks);Cell(815,190,gain);}
            Cell(1005,223,total);
        }
        Row(385,Gold,"#",T("Player","玩家","玩家"),T("Role","身份","身分"),T("Tricks","赢墩","贏墩"),
            T("This deal","本局得分","本局得分"),T("Total","总分","總分"));
        for(int j=0;j<4;j++){
            int i=result.order[j];
            float y=426+j*44;
            Box(new Rect(48,y,1184,40),HiddenAllianceRendering.Palette.Felt);
            bool won=result.Winner(i);
            if(won)Box(new Rect(48,y,6,40),Gold);
            Row(y,won?Gold:Color.white,result.rank[i].ToString(),state.names[i],Role(deal.roles[i]),
                deal.tricks[i].ToString(),"+"+deal.delta[i],result.scores[i].ToString());
        }
        Label(new Rect(48,610,190,56),T("Review deal","回顾牌局","回顧牌局"),19,Gold);
        for(int n=1;n<=deal.number;n++)
            if(Button(new Rect(240+(n-1)*125,610,116,56),n.ToString())&&!waiting)Send(result.ReviewAction(n));
        if(result.final){
            if(Button(new Rect(48,695,578,72),T("New match","新比赛","新比賽"))&&!waiting)Send(0);
            if(Button(new Rect(654,695,578,72),T("Rematch","再来一场","再來一場"),true)&&!waiting)Send(1);
        }else if(Button(new Rect(355,695,570,72),result.last?T("Final standings","最终排名","最終排名"):
            T("Next deal","下一局","下一局"),true)&&!waiting)Send(0);
    }
}
#endif
