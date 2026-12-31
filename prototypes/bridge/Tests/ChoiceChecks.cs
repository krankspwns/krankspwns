using System;
using System.Linq;

public sealed partial class BridgeMatch {
    static void CheckChoices(){
        void Require(bool ok,string message){
            if(!ok)throw new Exception(message);
        }
        void CheckPress(BridgeChoice choice,string target){
            int before=choice.index;
            foreach(var invalid in new (int? id,bool cancel,float x)[]{(2,true,0),(3,false,0),(null,false,0),(2,false,8)}){
                choice.BeginPress(target,2,0,0);
                choice.TrackPress(invalid.id,invalid.cancel,invalid.x,0);
                choice.TrackPress(2,false,0,0);
                Require(!choice.FinishPress(target)&&choice.index==before,"Interrupted press");
            }
            foreach(var id in new int?[]{null,0,7}){
                choice.BeginPress(target,id,10,20);
                Require(!choice.FinishPress("other"),"Different target");
                choice.BeginPress(target,id,10,20);
                choice.TrackPress(id,false,13,24);
                Require(choice.FinishPress(target)&&!choice.FinishPress(target),"Single press");
            }
        }
        var deal=new BridgeDeal(1,new Random(2));
        var all=deal.Options().Skip(1).ToArray();
        for(int high=0;high<=all.Length;high++){
            var legal=deal.Options();
            var draft=new BridgeChoice("bidding",legal);
            draft.Select("7N");
            Require(draft.index==-1,"Must choose a level");
            for(int n=7;n>0;n--){
                bool enabled=legal.Any(c=>c[0]=='0'+n);
                Require(draft.CanBid(n)==enabled,"Level availability");
                draft.Level(n);
                if(!enabled)continue;
                foreach(char suit in BridgeChoice.Denoms){
                    string op=n.ToString()+suit;
                    Require(draft.Allows(op)==legal.Contains(op),"Suit availability");
                    draft.Select(op);
                    if(legal.Contains(op))Require(draft.index==Array.IndexOf(legal,op),"Bid dispatch");
                }
            }
            if(high<all.Length)deal.Act(all[high]);
        }
        var lower=new BridgeChoice("bidding",new[]{"P","1H","2C","2H"});
        lower.Level(2);lower.Select("2C");lower.Level(1);
        Require(lower.index==-1,"Invalidated suit");
        lower.Select("1H");lower.Level(2);
        Require(lower.pick=="2H","Retain legal suit");
        var match=new BridgeMatch("fox",new Random(3),()=>0);
        var v=match.Step(-1);
        void Click(string label){v=match.Step(Array.IndexOf(v.options,label));}
        Click("Paced bots");Click("2 deals");
        var bid=((BridgeTable)v.activity).choice;
        bid.Level(7);bid.Select("7N");
        v=match.Step(-2);
        Require(((BridgeTable)v.activity).choice==bid&&v.options[bid.index]=="7NT","Poll lost bid");
        CheckPress(bid,"Pass");
        CheckPress(bid,"Bid 7 No Trump");
        bid.BeginPress("7",1,0,0);
        v=match.Step(bid.index);
        var call=((BridgeTable)v.activity).choice;
        Require(call.phase=="calling"&&call.index==-1,"Old bid carried into call");
        Require(!call.FinishPress("7"),"Press crossed turn");
        CheckPress(call,"Call SA");
        var grid=Enumerable.Range(0,52).Select(i=>BridgeChoice.Call(i/13,i%13)).ToArray();
        Require(grid.Distinct().Count()==52&&grid.First()=="SA"&&grid.Last()=="C2","Call layout");
        foreach(var code in grid){
            call.Select(code);
            Require(v.options[call.index]==Card(code),"Call dispatch");
        }
        call.Select(match.d.Hands[0][0]);
        v=match.Step(call.index);
        var play=((BridgeTable)v.activity).choice;
        var hand=match.d.Hands[0];
        Require(play.index==-1&&play.Tap(hand[0])==-1&&play.Tap(hand[1])==-1,"Premature play");
        Require(play.Tap("ZZ")==-1&&play.pick==hand[1],"Illegal play");
        CheckPress(play,hand[1]);
        CheckPress(play,"Play "+hand[1]);
        int action=play.Tap(hand[1]);
        Require(action>=0&&v.options[action]==Card(hand[1]),"Second tap");
        v=match.Step(action);
        Require(v.activity is not BridgeTable next||next.choice==null||next.choice.index==-1,"Stale selection");
    }
}
