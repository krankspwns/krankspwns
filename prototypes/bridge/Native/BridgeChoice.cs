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
    string BridgeSuit(int index)=>index switch{
        0=>language.Pick("Clubs","梅花","梅花"),
        1=>language.Pick("Diamonds","方块","方塊"),
        2=>language.Pick("Hearts","红心","紅心"),
        3=>language.Pick("Spades","黑桃","黑桃"),
        _=>language.Pick("No Trump","无将","無將")
    };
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
            Label(new Rect(60,596,1160,64),table.winner>=0?language.Pick("Collecting the trick","正在收墩","正在收墩"):table.status,23,Gold);
            return;
        }
        int index=choice.index;
        string selected=index<0?null:state.options[index];
        if(choice.phase=="bidding"){
            Label(new Rect(52,563,172,53),language.Pick("1. Number","1. 阶数","1. 階數"),20,Gold);
            for(int n=1;n<=7;n++)
                if(BridgeOption(new Rect(230+(n-1)*143,563,134,53),n.ToString(),choice.CanBid(n),choice.level==n))choice.Level(n);
            Label(new Rect(52,629,172,53),language.Pick("2. Suit","2. 花色","2. 花色"),20,Gold);
            for(int i=0;i<5;i++){
                string op=choice.level.ToString()+BridgeChoice.Denoms[i];
                if(BridgeOption(new Rect(230+i*200,629,191,53),BridgeSuit(i),choice.Allows(op),choice.pick==op))choice.Select(op);
            }
            index=choice.index;
            Label(new Rect(52,701,530,63),choice.level==0?
                language.Pick("Choose a number, then a suit or No Trump.","先选阶数，再选花色或无将。","先選階數，再選花色或無將。"):
                language.Pick($"Your team needs {choice.level+6} tricks.",$"你方需要赢得 {choice.level+6} 墩。",$"你方需要贏得 {choice.level+6} 墩。"),19,Color.white);
            if(BridgeOption(new Rect(590,701,393,63),index<0?language.Pick("Confirm bid","确认叫牌","確認叫牌"):
                language.Pick("Bid ","叫 ","叫 ")+choice.level+" "+BridgeSuit(BridgeChoice.Denoms.IndexOf(choice.pick[1])),index>=0,true))Send(index);
            if(Button(new Rect(995,701,226,63),language.Pick("Pass","不叫","不叫"))&&!waiting)Send(System.Array.IndexOf(state.options,"Pass"));
        }else if(choice.phase=="calling"){
            for(int row=0;row<4;row++){
                float y=560+row*54;
                Label(new Rect(40,y,124,47),BridgeSuit(3-row),18,row==1||row==2?new Color(1,.57f,.54f):Color.white);
                for(int col=0;col<13;col++){
                    string code=BridgeChoice.Call(row,col);
                    var rect=new Rect(170+col*63,y,57,46);
                    if(Button(rect,code[1]=='T'?"10":code[1].ToString(),choice.pick==code)&&!waiting)choice.Select(code);
                    if(table.hand.Contains(code))Box(new Rect(rect.x+6,y+41,45,4),choice.pick==code?Ink:Gold);
                }
            }
            index=choice.index;selected=index<0?null:state.options[index];
            bool own=index>=0&&table.hand.Contains(choice.pick);
            Label(new Rect(997,562,235,111),index<0?
                language.Pick("Underlined cards are yours. Call one to play solo.","下划线表示你的牌。选自己的牌将单独作战。","底線表示你的牌。選自己的牌將單獨作戰。"):
                own?language.Pick("Your card. You will play solo.","这是你的牌，你将单独作战。","這是你的牌，你將單獨作戰。"):
                language.Pick("The holder becomes your secret partner.","持牌者将成为你的秘密搭档。","持牌者將成為你的秘密搭檔。"),18,Color.white);
            if(BridgeOption(new Rect(1005,684,220,75),index<0?language.Pick("Choose a card","选择一张牌","選擇一張牌"):language.Pick("Call ","指定 ","指定 ")+selected,index>=0,true))Send(index);
        }else{
            string hint=state.handActions.Contains(-1)?(table.cards.Length>0?
                language.Pick("Follow the led suit.","必须跟出首张牌的花色。","必須跟出首張牌的花色。"):
                language.Pick("Trumps cannot lead until broken.","将牌尚未打出，不能首出将牌。","將牌尚未打出，不能首出將牌。")):
                language.Pick("Choose any highlighted card.","选择任意亮起的牌。","選擇任意亮起的牌。");
            Label(new Rect(58,574,748,61),hint,21,Gold);
            Label(new Rect(58,640,748,66),language.Pick("Tap a card to select it. Tap it again or press Play.",
                "点选一张牌，再点一次或按出牌。","點選一張牌，再點一次或按出牌。"),19,Color.white);
            if(BridgeOption(new Rect(833,604,377,84),index<0?language.Pick("Select a card","选牌","選牌"):language.Pick("Play ","出牌 ","出牌 ")+selected,index>=0,true))Send(index);
        }
    }
}
#endif
