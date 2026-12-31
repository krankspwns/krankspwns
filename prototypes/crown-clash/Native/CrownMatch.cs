using System;
using System.Linq;
using static CrownRules;

public sealed class CrownMatch {
    [UnityEngine.RuntimeInitializeOnLoadMethod(UnityEngine.RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void Register()=>PartyTable.Register("crown-clash",avatar=>new CrownMatch(avatar).Step);
    readonly string[] actors={"fox","panda","ninja","rabbit"},names={"You","Mochi","Kira","Pip"};
    readonly string[] titles={"High card","Low card","Closest to 10.5","Three-card pattern"};
    readonly int[] seats={0,1,2,3};
    readonly Random rng;
    readonly int[,] calls=new int[4,4];
    readonly string[][] cards=new string[4][];
    readonly int[] score=new int[4],hits=new int[4];
    int selected,row,picks;
    public CrownMatch(string avatar,Random random=null){
        if(!string.IsNullOrEmpty(avatar))actors[0]=avatar;
        rng=random??new Random();
    }
    void Deal(){
        var deck=Deck();Shuffle(deck,rng);
        foreach(int i in seats){
            cards[i]=deck.Skip(i*7).Take(7).ToArray();
            score[i]=hits[i]=0;
            if(i==0)continue;
            cards[i]=Arrange(cards[i],rng);
            for(int j=0;j<4;j++)calls[i,j]=rng.Next(5)==0?-1:(i+1+rng.Next(3))%4;
        }
        row=selected=-1;picks=0;
    }
    public PartyTable.View Step(int action){
        if(action==-1||row==4)Deal();
        else if(row<0){
            if(action==7){selected=-1;row=0;}
            else if(action==8){cards[0]=Arrange(cards[0],rng);selected=-1;}
            else if(selected<0)selected=action;
            else{
                var hand=cards[0];
                (hand[action],hand[selected])=(hand[selected],hand[action]);selected=-1;
            }
        }else if(picks<4)calls[0,picks++]=action==3?-1:action+1;
        else row++;
        var v=new PartyTable.View{game="crown-clash",title="CROWN CLASH",names=names,actors=actors,active=0};
        if(row<0){
            v.phase="Arrange seven cards   /   Tap two to swap";
            v.detail="1   High      2   Low      3–4   Closest to 10.5      5–7   Strongest pattern";
            v.cards=cards[0].ToArray();v.selected=selected;
            v.options=v.cards.Select((c,i)=>selected==i?"[ "+c+" ]":c).Concat(new[]{"Lock hand","Auto arrange"}).ToArray();
        }else if(picks<4){
            v.phase="Call the loser   /   "+titles[picks];
            v.detail=string.Join("\n",seats.Select(i=>titles[i]+"     "+string.Join("   ",Slice(cards[0],i))));
            v.options=names.Skip(1).Append("Skip call").ToArray();
        }else if(row==4){
            var winners=seats.Where(i=>score[i]==score.Min()).ToArray();
            v.phase=winners.Length==4?"Draw":"Winner   /   "+string.Join(" + ",winners.Select(i=>names[i]));
            v.active=winners.Length==1?winners[0]:-1;
            v.detail=string.Join("\n",seats.OrderBy(i=>score[i]).Select(i=>$"{names[i]}     {score[i]} penalty points     {hits[i]} correct calls"));
            v.options=new[]{"Deal again"};
        }else{
            var hands=cards.Select(h=>Slice(h,row)).ToArray();
            var result=Evaluate(row,hands);
            v.hits=result.losers;v.active=v.hits.Length==0?-1:v.hits[0];
            v.phase=titles[row]+"   /   "+(v.active<0?"Tie":string.Join(" + ",v.hits.Select(i=>names[i]))+"  +"+result.penalty);
            var lines=new string[4];
            foreach(int i in seats){
                int pick=calls[i,row];
                if(v.hits.Contains(i))score[i]+=result.penalty;
                if(v.hits.Contains(pick))hits[i]++;
                string shown=string.Join(" ",hands[i]);
                if(hands[i].Contains("JK"))shown+=" → "+string.Join(" ",result.effective[i]);
                lines[i]=names[i]+"     "+shown+"   "+result.labels[i]+"     Call: "+(pick<0?"skip":names[pick]);
            }
            v.detail=string.Join("\n",lines);
            v.options=new[]{row==3?"Standings":"Reveal next row"};
        }
        return v;
    }
}
