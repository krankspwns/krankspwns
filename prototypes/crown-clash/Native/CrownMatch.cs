using System;
using System.Linq;
using static CrownRules;

public sealed class CrownMatch {
    [UnityEngine.RuntimeInitializeOnLoadMethod(UnityEngine.RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void Register()=>PartyTable.Register("crown-clash",avatar=>new CrownMatch(avatar).Step);
    readonly string[] actors={"fox","panda","ninja","rabbit","owl","cat","dog","bear","frog","lion","koala","tiger"},names={"You","Mochi","Kira","Pip","Finn","Lex","Jo","Sam","Bo","Kai","Milo","Rio"};
    readonly string[] titles={"High card","Low card","Closest to 10.5","Three-card pattern"};
    int[] seats;
    int count=4,mult=1;
    bool setup,jokers=true;
    readonly double[] factors={.5,1,2,3};
    readonly Random rng;
    readonly int[,] calls=new int[12,4];
    readonly string[][] cards=new string[12][];
    readonly int[] score=new int[12],hits=new int[12];
    int selected,row,picks;
    public CrownMatch(string avatar,Random random=null){
        if(!string.IsNullOrEmpty(avatar))actors[0]=avatar;
        rng=random??new Random();
    }
    void Deal(){
        seats=Enumerable.Range(0,count).ToArray();
        var deck=Deck(count,jokers);Shuffle(deck,rng);
        foreach(int i in seats){
            cards[i]=deck.Skip(i*7).Take(7).ToArray();
            score[i]=hits[i]=0;
            if(i==0)continue;
            cards[i]=Arrange(cards[i],rng);
            for(int j=0;j<4;j++)calls[i,j]=rng.Next(5)==0?-1:(i+1+rng.Next(count-1))%count;
        }
        row=selected=-1;picks=0;
    }
    public PartyTable.View Step(int action){
        if(setup){
            if(action==0)count=Math.Max(2,count-1);
            if(action==1)count=Math.Min(12,count+1);
            if(action==2)jokers=!jokers;
            if(action==3)mult=(mult+1)%factors.Length;
            if(action==4){setup=false;Deal();}
        }
        else if(action==-1)Deal();
        else if((row==4&&action==1)||(row<0&&action==9))setup=true;
        else if(row==4)Deal();
        else if(row<0){
            if(action==7){selected=-1;row=0;}
            else if(action==8){cards[0]=Arrange(cards[0],rng);selected=-1;}
            else if(selected<0)selected=action;
            else{
                var hand=cards[0];
                (hand[action],hand[selected])=(hand[selected],hand[action]);selected=-1;
            }
        }else if(picks<4)calls[0,picks++]=action==count-1?-1:action+1;
        else row++;
        var v=new PartyTable.View{game="crown-clash",title="CROWN CLASH",names=names.Take(count).ToArray(),actors=actors.Take(count).ToArray(),active=0};
        if(setup){
            v.phase="Practice settings";
            v.detail=$"{count} players including you     /     Jokers {(jokers?"on":"off")}     /     Penalty ×{factors[mult]}";
            v.options=new[]{"Fewer players","More players","Toggle jokers","Change penalty","Deal new hand"};
        }else if(row<0){
            v.phase="Arrange seven cards   /   Tap two to swap";
            v.detail="1   High      2   Low      3–4   Closest to 10.5      5–7   Strongest pattern";
            v.cards=cards[0].ToArray();v.selected=selected;
            v.options=v.cards.Select((c,i)=>selected==i?"[ "+c+" ]":c).Concat(new[]{"Lock hand","Auto arrange","Settings"}).ToArray();
        }else if(picks<4){
            v.phase="Call the loser   /   "+titles[picks];
            v.detail=string.Join("\n",Enumerable.Range(0,4).Select(i=>titles[i]+"     "+string.Join("   ",Slice(cards[0],i))));
            v.options=v.names.Skip(1).Append("Skip call").ToArray();
        }else if(row==4){
            var winners=seats.Where(i=>score[i]==score.Min()).ToArray();
            v.phase=winners.Length==count?"Draw":"Winner   /   "+string.Join(" + ",winners.Select(i=>names[i]));
            v.active=winners.Length==1?winners[0]:-1;
            v.detail=string.Join("\n",seats.OrderBy(i=>score[i]).Select(i=>$"{names[i]}     {score[i]} penalty points     {hits[i]} correct calls"));
            v.options=new[]{"Deal again","Settings"};
        }else{
            var hands=cards.Take(count).Select(h=>Slice(h,row)).ToArray();
            var result=Evaluate(row,hands);
            result.penalty=(int)Math.Ceiling(result.penalty*factors[mult]);
            v.hits=result.losers;v.active=v.hits.Length==0?-1:v.hits[0];
            v.phase=titles[row]+"   /   "+(v.active<0?"Tie":string.Join(" + ",v.hits.Select(i=>names[i]))+"  +"+result.penalty);
            var lines=new string[count];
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
