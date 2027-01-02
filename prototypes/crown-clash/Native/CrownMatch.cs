using System;
using System.Linq;
using static CrownRules;

public sealed partial class CrownMatch {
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
    CrownArrange arrangement;
    readonly System.Collections.Generic.List<string> pocket=new System.Collections.Generic.List<string>(7);
    void Place(int index,int slot){
        if(index<0||index>=pocket.Count||slot<0||slot>=7)return;
        var board=cards[0];
        string card=pocket[index];
        pocket.RemoveAt(index);
        if(board[slot]!=null)pocket.Add(board[slot]);
        board[slot]=card;selected=-1;
    }
    void Fill(){
        for(int i=0;i<7;i++)if(cards[0][i]==null)Place(0,i);
    }
    void Drop(CrownArrange hand){
        int from=hand.source,to=hand.target;
        var board=cards[0];
        selected=-1;
        if(from>=7){
            if(!hand.moving)to=Array.IndexOf(board,null);
            Place(from-7,to);
        }else if(board[from]!=null){
            if(!hand.moving||to>=7){
                pocket.Add(board[from]);board[from]=null;
            }else (board[from],board[to])=(board[to],board[from]);
        }
    }
    public CrownMatch(string avatar,Random random=null,Func<long> clock=null){
        var watch=System.Diagnostics.Stopwatch.StartNew();
        now=clock??(()=>watch.ElapsedMilliseconds);
        PracticeSeats.Equip(actors,avatar);
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
        chosen=avatar??actors[0];
        web=clock==null?RoomLink.Open?.Invoke("game"):null;
#if UNITY_WEBGL && !UNITY_EDITOR
        // The website opens on its rooms. Practice is a button there; nothing is dealt yet, so it starts at the settings.
        if(web!=null){setup=true;online=new CrownWebRoom(web,RoomLink.SavedName(),chosen,now,()=>{online=null;setup=true;});}
#endif
#endif
        rng=random??new Random();ResetSession();
    }
    void Deal(){
        seats=Enumerable.Range(0,count).ToArray();
        var deck=Deck(count,jokers);Shuffle(deck,rng);
        foreach(int i in seats){
            cards[i]=deck.Skip(i*7).Take(7).ToArray();
            score[i]=hits[i]=lost[i]=attempts[i]=0;
            if(i==0)continue;
            cards[i]=Arrange(cards[i],rng);
            for(int j=0;j<4;j++)calls[i,j]=rng.Next(5)==0?-1:(i+1+rng.Next(count-1))%count;
        }
        dealStamp=now();
        pocket.Clear();pocket.AddRange(cards[0]);Array.Clear(cards[0],0,7);
        row=selected=-1;picks=0;StartClock();
    }
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
    CrownWebRoom online;
    RoomLink web;
    string chosen;
#endif
    long dealStamp;
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
    PartyTable.RevealPacket OpenBoard(){
        var b=new PartyTable.RevealPacket{seats=seats.ToArray(),row=row+1,faces=new string[7*count],ages=new int[7*count],own=cards[0].ToArray(),
            points=seats.Select(i=>score[i]).ToArray(),calls=(int[,])calls.Clone(),
            losses=seats.Select(i=>Enumerable.Range(0,row+1).Sum(r=>losses[r].Contains(i)?1<<r:0)).ToArray()};
        int[] edges={0,1,2,4,7};
        for(int i=0;i<count;i++)for(int j=0;j<7;j++){
            bool open=j<edges[row+1];
            b.faces[7*i+j]=open?cards[i][j]:"";
            b.ages[7*i+j]=!open?-1:j<edges[row]?1000:0; // this row still has to turn
        }
        bool tie=verdict.losers.Length==0;
        System.Collections.Generic.List<object> Named(bool right)=>tie?new System.Collections.Generic.List<object>():seats.Where(i=>calls[i,row]>=0&&verdict.losers.Contains(calls[i,row])==right).Select(i=>(object)names[i]).ToList();
        b.result=new System.Collections.Generic.Dictionary<string,object>{{"hits",Named(true)},{"misses",Named(false)}};
        b.strike=new PartyTable.StrikePacket{deal=session[0].rounds+(row==3?0:1),code="practice"+dealStamp,penalty=verdict.penalty,mult=factors[mult],
            order=seats.ToArray(),picks=seats.Select(i=>calls[i,row]<0?-1:calls[i,row]).ToArray()};
        return b;
    }
#endif
    public PartyTable.View Step(int action){
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
        if(online!=null)return online.Step(action);
        if(setup&&action==7&&web!=null){
            online=new CrownWebRoom(web,RoomLink.SavedName(),chosen,now,()=>online=null);
            return online.Step(-2);
        }
#endif
        var hand=arrangement;
        if(action!=-2||hand?.submitted==true)arrangement=null;
        var input=callBoard;callBoard=null;
        if(action==-1){setup=false;Deal();}
        else if(!Expire()){
            if(!setup&&row<0&&action==-2&&hand?.submitted==true){
                Drop(hand);
            }else if(guessing&&action==-2&&input!=null&&input.requestedRow>=0)
                SetCall(input.requestedRow,input.requestedTarget);
            else if(action>=0)Choose(action);
        }
        if(row>=0||setup)arrangement=null;
        var v=new PartyTable.View{game="crown-clash",title="CROWN CLASH",names=names.Take(count).ToArray(),actors=actors.Take(count).ToArray(),active=0};
        if(setup){
            v.phase="Practice settings";
            v.detail=$"{count} players including you     /     Jokers {(jokers?"on":"off")}     /     Penalty ×{factors[mult]}";
            v.options=new[]{"Fewer players","More players","Toggle jokers","Change penalty","Deal new hand",
                timers[pace]==0?"Arrange untimed":"Arrange "+timers[pace]+"s","Calls "+windows[window]+"s"};
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
            // Web rooms appear only when the player has a room service address.
            if(web!=null)v.options=v.options.Append("Online room").ToArray();
#endif
        }else if(row<0){
            v.phase="Arrange seven cards";
            v.detail="1   High      2   Low      3–4   Closest to 10.5      5–7   Strongest pattern";
            v.activity=arrangement??=new CrownArrange(cards[0],pocket.ToArray());
            v.poll=true;
            int ready=seats.Count(i=>i!=0&&now()>=botReady[i]);
            v.detail+="    /    Ready "+ready+" of "+count;
            if(arrangeEnd>0)v.detail+="    /    "+Left(arrangeEnd);
            v.cards=cards[0].ToArray();v.selected=selected;
            v.options=v.cards.Select((c,i)=>selected==i?"[ "+c+" ]":c??"—")
                .Concat(new[]{"Lock hand","Auto arrange","Settings"}).Concat(pocket).ToArray();
        }else if(guessing){
            Calls(v);
        }else if(row==4){
            var winners=seats.Where(i=>score[i]==seats.Min(j=>score[j])).ToArray();
            v.phase=winners.Length==count?"Draw":"Winner   /   "+string.Join(" + ",winners.Select(i=>names[i]));
            v.active=winners.Length==1?winners[0]:-1;
            v.detail=string.Join("\n",seats.OrderBy(i=>score[i]).Select(i=>$"{names[i]}     {score[i]} penalty points     {hits[i]} correct calls     {wins[i]} wins"+(i==late?"    Late +1":"")+"    "+session[i].title));
            v.activity=PublicCalls();
            v.secret=SessionReport();
            v.options=new[]{"Deal again","Settings"};
        }else{
            var hands=shownHands;
            var result=verdict;
            v.champions=result.losers.Length==0?Array.Empty<int>():result.champions;
            v.hits=result.losers;v.active=v.hits.Length==0?-1:v.hits[0];
            var show=new CrownShowdown(session[0].rounds+(row==3?0:1),row,result,hands,
                seats.Select(i=>calls[i,row]<0?"Skip":names[calls[i,row]]).ToArray()){sheet=PublicCalls()};
            foreach(int i in seats)show.skippedCalls[i]=calls[i,row]<0;
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
            show.board=OpenBoard();
#endif
            v.activity=show;
            v.phase=titles[row]+"   /   "+(v.active<0?"Tie":string.Join(" + ",v.hits.Select(i=>names[i]))+"  +"+result.penalty);
            var lines=new string[count];
            foreach(int i in seats){
                int pick=calls[i,row];

                string shown=string.Join(" ",hands[i]);
                if(hands[i].Contains("JK"))shown+=" → "+string.Join(" ",result.effective[i]);
                lines[i]=names[i]+(v.hits.Contains(i)?"   LOST":v.hits.Length>0&&result.champions.Contains(i)?"   LEAD":"")+"     "+shown+"   "+result.labels[i]+"     Call: "+(pick<0?"skip":names[pick]);
            }
            v.detail=string.Join("\n",lines);
            v.secret="Late +1    "+names[late]+"\n"+(v.hits.Length==0?"Draw":"Attack tier "+result.Tier+"    "+string.Join(" + ",result.champions.Select(i=>names[i])));
            v.options=new[]{row==3?"Standings":"Reveal next row"};
        }
        return v;
    }
}
