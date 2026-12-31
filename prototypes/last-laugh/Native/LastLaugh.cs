using System;
using System.Collections.Generic;
using System.Linq;

public sealed class LastLaugh {
    [UnityEngine.RuntimeInitializeOnLoadMethod(UnityEngine.RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void Register()=>PartyTable.Register("last-laugh",avatar=>new LastLaugh(avatar).Step);

    readonly string[] names={"You","Maple","Pip","Luna","Teddy","Mochi"};
    readonly string[] actors={"cat","fox","rabbit","owl","bear","panda"};
    readonly int[] losses=new int[6];
    readonly Random random=new();
    readonly List<Action> actions=new();
    JokerRound round;
    int selected=-1;
    string notice="";
    public LastLaugh(string avatar){
        if(!string.IsNullOrEmpty(avatar))actors[0]=avatar;
    }
    void Deal(int count){
        round=new JokerRound(count,random);
        selected=-1;notice="Opening pairs cleared";
        if(round.Loser>=0)losses[round.Loser]++;
    }
    void Take(int index){
        int from=round.Source,to=round.Taker;
        var pair=round.Draw(index);
        selected=-1;
        notice=names[to]+" drew from "+names[from]+(pair==null?"":"   •   Paired "+pair);
        if(round.Loser>=0)losses[round.Loser]++;
    }
    void Select(int slot){
        if(selected<0){selected=slot;return;}
        round.Move(selected,slot);
        selected=-1;
    }
    public PartyTable.View Step(int index){
        if(index>=0)actions[index]();
        actions.Clear();
        var labels=new List<string>();
        int Add(string label,Action fn){
            labels.Add(label);actions.Add(fn);return actions.Count-1;
        }
        int count=round?.Hands.Length??6;
        var view=new PartyTable.View{game="last-laugh",title="LAST LAUGH",
            actors=actors.Take(count).ToArray(),names=names.Take(count).ToArray()};
        if(round==null){
            view.phase="Pass the Joker";
            view.detail="Draw a hidden card from your neighbour. Matching ranks leave the table. Whoever holds the Joker at the end loses.";
            foreach(int n in Enumerable.Range(3,4))Add(n+" players",()=>Deal(n));
        }else if(round.Loser>=0){
            view.active=round.Loser;
            view.phase=names[round.Loser]+" held the Joker";
            view.detail=string.Join("\n",round.Placed.Concat(new[]{round.Loser}).Select((p,i)=>
                (i+1)+"    "+names[p]+"     Losses "+losses[p]));
            Add("Seats",()=>round=null);
            Add("Deal again",()=>Deal(count));
        }else{
            var hands=round.Hands;
            view.names=view.names.Select((name,i)=>name+"   "+(hands[i].Count==0?"Out":hands[i].Count.ToString())).ToArray();
            view.phase="Turn "+(round.Turn+1)+"   /   "+names[round.Taker]+" draw from "+names[round.Source];
            view.active=round.Taker;
            view.cards=hands[0].Select(c=>c=="JK"?c:c.Substring(1)+c[0]).ToArray();
            view.detail=notice;
            if(round.Taker==0){
                foreach(int slot in Enumerable.Range(0,hands[round.Source].Count))
                    Add("Card "+(slot+1),()=>Take(slot));
            }else Add("Continue",()=>Take(round.BotPick()));
            if(round.CanMove){
                view.selected=selected;
                view.detail+=selected<0?"   •   Tap a card to move it":"   •   Tap its destination or tap again to cancel";
                Add("Shuffle mine",()=>{round.ShuffleMine();selected=-1;});
                view.handActions=Enumerable.Range(0,hands[0].Count).Select(slot=>
                    Add((selected<0?"Move ":"To ")+(slot+1),()=>Select(slot))).ToArray();
            }else if(round.Source==0)view.detail+="   •   Your hand is locked for this draw";
        }
        view.options=labels.ToArray();
        return view;
    }
}
