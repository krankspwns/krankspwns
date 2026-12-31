using System.Linq;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// One draft per local turn. Polling redraws the draft without committing it.
sealed class BridgeChoice {
    public const string Denoms="CDHSN",Suits="SHDC",Ranks="AKQJT98765432";
    public readonly string phase;
    public BridgeReview past;
    readonly string[] legal;
    public int level {get;private set;}
    public int index {get;private set;}=-1;
    public string pick=>index<0?null:legal[index];
    public BridgeChoice(string phase,string[] legal){
        this.phase=phase;
        this.legal=legal;
    }
    public bool CanBid(int number)=>phase=="bidding"&&number>=1&&number<=7&&legal.Any(c=>c[0]=='0'+number);
    public void Level(int number){
        if(!CanBid(number))return;
        string previous=pick;
        level=number;
        if(previous!=null)index=System.Array.IndexOf(legal,level.ToString()+previous[1]);
    }
    public bool Allows(string op)=>!string.IsNullOrEmpty(op)&&op.Length==2&&
        (phase!="bidding"||op[0]=='0'+level)&&legal.Contains(op);
    public void Select(string op){
        if(Allows(op))index=System.Array.IndexOf(legal,op);
    }
    public int Tap(string card){
        if(phase!="playing"||!Allows(card))return -1;
        if(pick==card)return index;
        Select(card);
        return -1;
    }
    public static string Call(int row,int col)=>Suits[row].ToString()+Ranks[col];
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyTable {
    static readonly string[] BridgeSuits={"Clubs","Diamonds","Hearts","Spades","No Trump"};
    bool BridgeOption(Rect rect,string label,bool enabled,bool selected=false){
        if(enabled)return Button(rect,label,selected)&&!waiting;
        Box(rect,new Color(.09f,.16f,.2f));
        Label(rect,label,18,new Color(.58f,.65f,.69f));
        return false;
    }
    void ContractProgress(BridgeTable table){
        void Team(float x,string name,int? tricks,int goal,Color tint){
            Box(new Rect(x,708,484,70),HiddenAllianceRendering.Palette.Felt);
            Label(new Rect(x+8,711,193,38),name,19,tint);
            string progress;
            if(tricks.HasValue){
                int need=goal-tricks.Value;
                string note=need<=0?language.Pick("Target reached","已达标","已達標"):
                    language.Pick(need+" more","还差 "+need+" 墩","還差 "+need+" 墩");
                progress=tricks.Value+" / "+goal+"     "+note;
            }else progress=language.Pick("Goal "+goal+"   ·   Partner hidden","目标 "+goal+" 墩   ·   搭档未公开","目標 "+goal+" 墩   ·   搭檔未公開");
            Label(new Rect(x+201,711,275,38),progress,17,Color.white);
            float pitch=456f/goal;
            for(int i=0;i<goal;i++)
                Box(new Rect(x+14+i*pitch,754,pitch-4,9),i<tricks.GetValueOrDefault()?tint:Ink);
        }
        Team(48,language.Pick("Declarer team","庄家方","莊家方"),table.declarerWon,table.target,Gold);
        Team(748,language.Pick("Defenders","防守方","防守方"),table.defendersWon,14-table.target,new Color(.5f,.94f,.82f));
        Label(new Rect(534,712,212,61),language.Pick(table.remaining+(table.remaining==1?" trick left":" tricks left"),
            "剩余 "+table.remaining+" 墩","剩餘 "+table.remaining+" 墩"),19,Color.white);
    }
    partial void DrawBridgeChoices(ref bool handled){
        if(!(state.activity is BridgeTable table))return;
        handled=true;
        if(table.target>0)ContractProgress(table);
        var choice=table.choice;
        if(choice==null){
            Label(new Rect(60,596,1160,64),table.winner>=0?"Collecting the trick":table.status,23,Gold);
            return;
        }
        int index=choice.index;
        string selected=index<0?null:state.options[index];
        if(choice.phase=="bidding"){
            Label(new Rect(52,563,172,53),"1. Number",20,Gold);
            for(int n=1;n<=7;n++)
                if(BridgeOption(new Rect(230+(n-1)*143,563,134,53),n.ToString(),choice.CanBid(n),choice.level==n))choice.Level(n);
            Label(new Rect(52,629,172,53),"2. Suit",20,Gold);
            for(int i=0;i<5;i++){
                string op=choice.level.ToString()+BridgeChoice.Denoms[i];
                if(BridgeOption(new Rect(230+i*200,629,191,53),BridgeSuits[i],choice.Allows(op),choice.pick==op))choice.Select(op);
            }
            Label(new Rect(52,701,530,63),choice.level==0?"Choose a number, then a suit or No Trump.":"Your team needs "+(choice.level+6)+" tricks.",19,Color.white);
            if(BridgeOption(new Rect(590,701,393,63),index<0?"Confirm bid":"Bid "+selected,index>=0,true))Send(index);
            if(Button(new Rect(995,701,226,63),"Pass")&&!waiting)Send(System.Array.IndexOf(state.options,"Pass"));
        }else if(choice.phase=="calling"){
            for(int row=0;row<4;row++){
                float y=560+row*54;
                Label(new Rect(40,y,124,47),BridgeSuits[3-row],18,row==1||row==2?new Color(1,.57f,.54f):Color.white);
                for(int col=0;col<13;col++){
                    string code=BridgeChoice.Call(row,col);
                    var rect=new Rect(170+col*63,y,57,46);
                    if(Button(rect,code[1]=='T'?"10":code[1].ToString(),choice.pick==code)&&!waiting)choice.Select(code);
                    if(table.hand.Contains(code))Box(new Rect(rect.x+6,y+41,45,4),choice.pick==code?Ink:Gold);
                }
            }
            bool own=index>=0&&table.hand.Contains(choice.pick);
            Label(new Rect(997,562,235,111),index<0?"Underlined cards are yours. Call one to play solo.":own?"Your card. You will play solo.":"The holder becomes your secret partner.",18,Color.white);
            if(BridgeOption(new Rect(1005,684,220,75),index<0?"Choose a card":"Call "+selected,index>=0,true))Send(index);
        }else{
            string hint=state.handActions.Contains(-1)?(table.cards.Length>0?"Follow the led suit.":"Trumps cannot lead until broken."):"Choose any highlighted card.";
            Label(new Rect(58,574,748,61),hint,21,Gold);
            Label(new Rect(58,640,748,66),"Tap a card to select it. Tap it again or press Play.",19,Color.white);
            if(BridgeOption(new Rect(833,604,377,84),index<0?"Select a card":"Play "+selected,index>=0,true))Send(index);
        }
    }
}
#endif
