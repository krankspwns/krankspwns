using System;
using System.Collections.Generic;
using System.Linq;

public sealed class LastLaugh {
    [UnityEngine.RuntimeInitializeOnLoadMethod(UnityEngine.RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void Register()=>PartyTable.Register("last-laugh",avatar=>new LastLaugh(avatar).Step);

    readonly string[] names={"You","Maple","Pip","Luna","Teddy","Mochi","Ray","Wren","Sage","Lou"};
    readonly string[] actors={"cat","fox","rabbit","owl","bear","panda","frog","dog","lion","koala"};
    readonly int[] losses=new int[10];
    readonly Queue<JokerPage.Draw> history=new();
    bool showHistory;
    int arrangeCount,moveFrom=-1;
    void Swap(int i,int j){
        (names[i],names[j])=(names[j],names[i]);
        (actors[i],actors[j])=(actors[j],actors[i]);
        (losses[i],losses[j])=(losses[j],losses[i]);
    }
    // The hand renderer always reads seat zero. Keep the physical seat number
    // separately so rotating the view does not also rotate who is dealt first.
    int home;
    void Exchange(int i,int j){
        Swap(i,j);
        if(i!=0&&j!=0)return;
        int offset=i+j;
        home=(home+offset)%arrangeCount;
        void Rotate<T>(T[] values){
            Array.Reverse(values,0,offset);
            Array.Reverse(values,offset,arrangeCount-offset);
            Array.Reverse(values,0,arrangeCount);
        }
        Rotate(names);Rotate(actors);Rotate(losses);
    }
    // Only the next deal uses seating edits. Keep the finished round indexed by
    // the people who actually played it, including those sitting out next time.
    string[] finalNames,finalActors;
    int[] finalLosses;
    int nextCount;
    void EditSeats(){
        if(nextCount==0){
            nextCount=round.Hands.Length;
            finalNames=names.Take(nextCount).ToArray();
            finalActors=actors.Take(nextCount).ToArray();
            finalLosses=losses.Take(nextCount).ToArray();
        }
        arrangeCount=nextCount;
        previousSource=previousTarget=-1;pairRank=null;
    }
    void Resize(bool add){
        // The arrays begin at You. Append or remove at the physical end of
        // the clockwise order, skipping You if you occupy the final seat.
        int n=arrangeCount;
        if(add){
            int insert=n-home;
            for(int j=n;j>insert;j--)Swap(j,j-1);
            arrangeCount++;
        }else{
            int remove=home==n-1?n-1:n-1-home;
            for(int j=remove;j<n-1;j++)Swap(j,j+1);
            arrangeCount--;
            home=Math.Min(home,arrangeCount-1);
        }
        if(nextCount>0)nextCount=arrangeCount;
    }
    void ClearResult(){
        nextCount=0;finalNames=finalActors=null;finalLosses=null;
    }
    void ShuffleSeats(int count){
        home=random.Next(count);
        for(int i=count-1;i>1;i--)Swap(i,random.Next(1,i+1));
    }
    readonly Random random=new();
    readonly List<Action> actions=new();
    JokerRound round;
    JokerSlide slide;
    JokerMove move;
    JokerBook book;
    int selected=-1;
    string notice="",pairRank;
    bool expiredDraw;
    int previousSource=-1,previousTarget=-1;
    readonly Func<long> clock;
    long deadline;
    int seconds=40;
    public LastLaugh(string avatar,Func<long> now=null){
        var watch=System.Diagnostics.Stopwatch.StartNew();
        clock=now??(()=>watch.ElapsedMilliseconds);
        PracticeSeats.Equip(actors,avatar);
        chosen=avatar;
        web=RoomLink.Open?.Invoke("hot-joker");
    }
    void SetDeadline(){
        if(round.Loser>=0){losses[round.Loser]++;book.Close();return;}
        deadline=clock()+(round.Taker==0?seconds*1000:random.Next(900,2700));
    }
    void Deal(int count){
        ClearResult();slide=null;
        round=new JokerRound(count,random,firstSeat:(count-home)%count);
        book=new JokerBook();
        history.Clear();showHistory=false;
        if(round.Taker>=0)history.Enqueue(new JokerPage.Draw(0,names[round.Taker]));
        arrangeCount=0;moveFrom=-1;
        previousSource=previousTarget=-1;pairRank=null;
        expiredDraw=false;selected=-1;notice="Opening pairs cleared";
        SetDeadline();
    }
    void Take(int index){
        slide=null;
        int from=round.Source,to=round.Taker;
        expiredDraw=false;previousSource=from;previousTarget=to;
        var pair=pairRank=round.Draw(index);
        selected=-1;
        notice=names[to]+" drew from "+names[from]+(pair==null?"":"   •   Paired "+pair);
        history.Enqueue(new JokerPage.Draw(round.Turn,names[to],names[from],pair));
        if(history.Count>60)history.Dequeue();
        SetDeadline();
    }
    void Arrange(int from=-1,int to=-1){
        if(from>=0&&from==to)return;
        var before=round.Hands[0].ToArray();
        if(from<0)round.ShuffleMine();else round.Move(from,to);
        slide=new JokerSlide(before,round.Hands[0],clock,slide);
    }
    void Select(int slot){
        if(selected<0){selected=slot;return;}
        Arrange(selected,slot);
        selected=-1;
    }
    JokerRoom online;
    BombPractice bomb;
    readonly string chosen;
    readonly RoomLink web;
    public PartyTable.View Step(int index){
        if(online!=null)return online.Step(index);
        if(bomb!=null){
            var shown=bomb.Step(index);
            if(bomb!=null)return shown;
            index=-1;
        }
        // A late press belongs to the old seat. Never replay it on the new turn.
        if(round!=null&&round.Loser<0&&clock()>=deadline){
            bool timeout=round.Taker==0;
            Take(timeout?random.Next(round.Hands[round.Source].Count):round.BotPick());
            if(timeout){expiredDraw=true;notice="Time up   •   "+notice;}
        }else if(index==JokerMove.Commit){
            if(move!=null&&move.to>=0){
                if(arrangeCount>0){
                    Exchange(move.from,move.to);moveFrom=-1;
                }else if(round!=null&&round.CanMove){
                    Arrange(move.from,move.to);
                    selected=move.keep?move.to:-1;
                }
            }
        }else if(index>=0)actions[index]();
        // Show the room straight away, rather than one more practice frame.
        if(online!=null)return online.Step(-2);
        if(bomb!=null)return bomb.Step(-1);
        move=null;
        actions.Clear();
        var labels=new List<string>();
        int Add(string label,Action fn){
            labels.Add(label);actions.Add(fn);return actions.Count-1;
        }
        int count=arrangeCount>0?arrangeCount:round?.Hands.Length??6;
        var view=new PartyTable.View{game="last-laugh",title="LAST LAUGH",
            actors=actors.Take(count).ToArray(),names=names.Take(count).ToArray()};
        if(round!=null&&arrangeCount==0){
            if(nextCount>0){
                view.names=finalNames.ToArray();
                view.actors=finalActors.ToArray();
            }
            view.drawNumber=round.Turn;view.drawNotice=notice;view.pairRank=pairRank;
            view.sourceSeat=previousSource;view.targetSeat=previousTarget;
        }
        if(arrangeCount>0){
            view.activity=move=new JokerMove(count,0,home){held=losses.Take(count).ToArray(),rematch=nextCount>0};
            view.selected=moveFrom;
            view.phase=moveFrom<0?"Seating order":"Swap "+names[moveFrom]+" with another seat";
            view.detail="Select any two players to exchange seats. Losses stay with each traveller.\n"+string.Join("    •    ",names.Take(count));
            if(moveFrom<0){
                Add("Deal",()=>Deal(count));
                Add("Shuffle",()=>ShuffleSeats(count));
                if(count<10)Add("Add bot",()=>Resize(true));
                if(count>3)Add("Remove bot",()=>Resize(false));
                Add("Back",()=>arrangeCount=0);
            }else Add("Cancel",()=>moveFrom=-1);
            foreach(int i in Enumerable.Range(1,count-1).Append(0))Add(names[i],()=>{
                if(moveFrom<0)moveFrom=i;
                else{Exchange(i,moveFrom);moveFrom=-1;}
            });
        }else if(round==null){
            view.activity=new JokerPage(seconds);
            view.phase="Pass the Joker   /   "+seconds+"s per turn";
            view.detail="Draw a hidden card from your neighbour. Matching ranks leave the table. Whoever holds the Joker at the end loses.";
            // The new Last Laugh: a 3D tag game, first so it stays on the first page.
            // The card game stays until it is retired.
            Add("Joker Bomb (new)",()=>bomb=new BombPractice(chosen??actors[0],clock,()=>bomb=null));
            foreach(int n in Enumerable.Range(3,8))Add(n+" players",()=>{home=0;arrangeCount=n;});
            Add("Turn time: "+seconds+"s",()=>seconds=seconds==60?20:seconds+20);
            // Web rooms appear only when the player has a room service address.
            if(web!=null)Add("Online room",()=>online=new JokerRoom(web,RoomLink.SavedName(),chosen??actors[0],()=>online=null));
        }else if(showHistory){
            view.phase="Draw history   /   "+round.Turn+" turns";
            var log=new JokerPage(round.Turn,history.Reverse().ToArray());
            view.activity=log;
            view.drawNotice=null;
            view.detail=log.Detail(0,"");
            Add("Standings",()=>showHistory=false);
        }else if(round.Loser>=0){
            view.active=round.Loser;
            var scores=finalLosses??losses;
            view.activity=new JokerFinal(round,scores,book){nextCount=nextCount};
            view.phase=view.names[round.Loser]+" held the Joker";
            view.detail=string.Join("\n",round.Placed.Concat(new[]{round.Loser}).Select((p,i)=>
                (i+1)+"    "+view.names[p]+"     Losses "+scores[p]));
            Add("Seats",()=>{round=null;ClearResult();});
            Add("Deal again",()=>Deal(nextCount>0?nextCount:count));
            Add("Draw history",()=>{
                showHistory=true;
                // Returning to standings is not another draw.
                previousSource=previousTarget=-1;pairRank=null;
            });
            Add("Rearrange",EditSeats);
        }else{
            var hands=round.Hands;
            var local=new JokerLocalTable(round,book){slide=slide,expired=expiredDraw};
            view.activity=local;
            view.phase="Turn "+(round.Turn+1)+"   /   "+names[round.Taker]+" draw from "+names[round.Source];
            view.active=round.Taker;
            view.cards=hands[0].Select(c=>c=="JK"?c:c.Substring(1)+c[0]).ToArray();
            view.poll=true;
            view.detail=notice;
            if(round.Taker==0){
                local.remaining=Math.Max(0,(deadline-clock()+999)/1000);
                view.detail+="   •   "+local.remaining+"s left";
            }
            if(round.Taker==0){
                view.hiddenCount=hands[round.Source].Count;
                local.pick=new JokerMove(view.hiddenCount,0);
                foreach(int slot in Enumerable.Range(0,hands[round.Source].Count))
                    Add("Card "+(slot+1),()=>Take(slot));
            }
            if(round.CanMove){
                local.move=move=new JokerMove(hands[0].Count,0);
                view.selected=selected;
                view.detail+=selected<0?"   •   Drag a card or tap to move it":"   •   Tap its destination or tap again to cancel";
                view.shuffleAction=Add("Shuffle mine",()=>{Arrange();selected=-1;});
                view.handActions=Enumerable.Range(0,hands[0].Count).Select(slot=>
                    Add((selected<0?"Move ":"To ")+(slot+1),()=>Select(slot))).ToArray();
            }else if(round.Source==0)view.detail+="   •   Your hand is locked for this draw";
        }
        view.options=labels.ToArray();
        return view;
    }
}

// Snapshot only the public information. No hand references or draw identities.
class JokerCircle {
    public readonly int[] counts,pairs,places;
    public JokerMove pick;
    public readonly int taker,source,total;
    public readonly JokerBook book;
    public JokerCircle(JokerRound round,JokerBook book=null){
        this.book=book??new JokerBook();
        this.book.Refresh(round);
        counts=round.Hands.Select(hand=>hand.Count).ToArray();
        pairs=round.Pairs.ToArray();
        total=pairs.Sum();
        places=Enumerable.Range(0,counts.Length).Select(i=>round.Placed.IndexOf(i)+1).ToArray();
        taker=round.Taker;
        source=round.Source;
    }
    public static (float x,float y) Spot(int seat,int size){
        double angle=2*Math.PI*seat/size;
        return (304-211*(float)Math.Sin(angle),545+189*(float)Math.Cos(angle));
    }
}

// Page -1 leaves the table or reveal visible. Only discarded pairs enter this view.
sealed class JokerBook {
    public const int PerRow=5,PerPage=5;
    public int page=-1;
    public bool recent;
    public (int turn,int seat,string rank)[] events=Array.Empty<(int,int,string)>();
    int lastTurn=-1;
    public string[] landed {get;private set;}
    public int owner {get;private set;}=-1;
    // Only a new public discard can be animated, never a card from a hand.
    public float Flight(float age,int index,bool received,bool reduced){
        if(reduced||page>=0||landed==null)return -1;
        float u=(age-(received?1.1f:.42f)-.14f*index)/.56f;
        return u<0||u>=1?-1:u*u*(3-2*u);
    }
    public int EventPages=>Math.Max(1,(events.Length+PerPage-1)/PerPage);
    public void Close(){page=-1;recent=false;}
    public void Toggle(){page=0;recent=!recent;}
    public int total {get;private set;}
    public readonly System.Collections.Generic.List<(int seat,string[][] cards)> rows=new();
    public int Pages=>Math.Max(1,(rows.Count+PerPage-1)/PerPage);
    public void Refresh(JokerRound round){
        if(lastTurn!=round.Turn){
            lastTurn=round.Turn;
            events=round.RecentPairs.Reverse().ToArray();
            owner=events.Length>0&&events[0].turn==lastTurn?events[0].seat:-1;
            landed=owner<0?null:round.Discards[owner].Last().ToArray();
            if(recent)page=Math.Min(page,EventPages-1);
        }
        int count=round.Pairs.Sum();
        if(total==count)return;
        rows.Clear();total=count;
        for(int seat=0;seat<round.Discards.Length;seat++){
            var sets=round.Discards[seat];
            for(int start=0;start<sets.Count;start+=PerRow)
                rows.Add((seat,sets.Skip(start).Take(PerRow).Select(pair=>pair.ToArray()).ToArray()));
        }
    }
}
sealed class JokerFinal {
    public readonly int[] order,losses;
    public int nextCount;
    public readonly JokerBook book;
    public JokerFinal(JokerRound round,int[] scores,JokerBook book){
        if(round.Loser<0)throw new InvalidOperationException("Unfinished round");
        order=round.Placed.Append(round.Loser).ToArray();
        losses=scores.Take(order.Length).ToArray();
        this.book=book;
        book.Refresh(round);
    }
}

// Local-only snapshot in View.activity. The circle and history never need card identities.
sealed class JokerLocalTable : JokerCircle {
    public JokerMove move;
    public JokerSlide slide;
    public long remaining=-1;
    public bool expired;
    // Use public seat indices and discarded ranks only. Never interpolate a drawn card.
    public (string title,string notice,string hint) TurnCopy(PartyTable.View view,int lang){
        string T(string en,string zh,string tw)=>lang==1?zh:lang==2?tw:en;
        string Who(int seat)=>seat==0&&lang!=0?"你":view.names[seat];
        string Draw(int to,int from,bool past){
            if(lang==0)return (to==0?"Draw from ":Who(to)+" draws from ")+Who(from);
            return Who(to)+T(""," 从 "," 從 ")+Who(from)+(past?T(""," 抽了一张牌"," 抽了一張牌"):" 抽牌");
        }
        string title=(lang==0?"Turn "+(view.drawNumber+1):"第 "+(view.drawNumber+1)+" 回合")+"   /   "+Draw(taker,source,false);
        string last=view.drawNotice??"";
        if(lang!=0){
            if(view.drawNumber==0)last=T("","起手对子已移除","起手對子已移除");
            else if(view.targetSeat>=0&&view.sourceSeat>=0){
                last=(expired?T("","时间到   •   ","時間到   •   "):"")+Draw(view.targetSeat,view.sourceSeat,true);
                if(view.pairRank!=null)last+=T("","   •   配成一对 ","   •   配成一對 ")+view.pairRank;
            }
        }
        string hint=view.hiddenCount>0?last:"";
        if(view.hiddenCount>0&&remaining>=0)
            hint+="   •   "+(lang==0?remaining+"s left":T("","剩余 ","剩餘 ")+remaining+" 秒");
        string action="";
        if(move!=null)action=view.selected<0?
            T("Drag a card or tap to move it","拖动或点选手牌来换位","拖動或點選手牌來換位"):
            T("Tap its destination or tap again to cancel","点选目标位置，再点原牌取消","點選目標位置，再點原牌取消");
        else if(source==0)action=T("Your hand is locked for this draw","本次抽牌期间手牌已锁定","本次抽牌期間手牌已鎖定");
        if(action!="")hint=hint==""?action:hint+"   •   "+action;
        return (title,last,hint);
    }
    public readonly (string card,int other,bool received)? last;
    public readonly int startSlot=-1,startCount,arrival=-1;
    public readonly (int seat,string[] hand)[] watch;
    // Retain only the numbered backs around a local pick until it lands.
    public bool HoldPickRow(JokerFlight flight)=>flight.active&&last?.received==true&&
        watch==null&&taker!=0&&startSlot>=0&&startSlot<startCount;
    public const int Rows=3;
    public JokerLocalTable(JokerRound round,JokerBook book=null):base(round,book){
        if(round.Loser>=0)return;
        last=round.LocalDraw;
        if(last.HasValue){
            startSlot=round.LocalSlot;startCount=round.LocalCount;
            if(last.Value.received)arrival=round.Hands[0].IndexOf(last.Value.card);
        }
        if(counts[0]==0&&places[0]>0)
            watch=Enumerable.Range(1,counts.Length-1).Where(i=>counts[i]>0)
                .Select(i=>(i,round.Hands[i].ToArray())).ToArray();
    }
}

// Track only slot positions. A second reorder starts at the visible positions
// of the cards, and neither polling nor changing the selection restarts motion.
sealed class JokerSlide {
    readonly float[] origin;
    readonly Func<long> clock;
    readonly long start;
    public JokerSlide(string[] before,List<string> hand,Func<long> now,JokerSlide previous){
        clock=now;start=clock();
        origin=new float[hand.Count];
        float progress=previous==null?1:Ease(start-previous.start);
        for(int i=0;i<hand.Count;i++){
            int old=Array.IndexOf(before,hand[i]);
            origin[i]=previous==null?old:previous.Slot(old,progress);
        }
    }
    public float Progress(bool reduced)=>reduced?1:Ease(clock()-start);
    public float Slot(int index,float progress)=>origin[index]+(index-origin[index])*progress;
    // Invert the x component of the browser's cubic-bezier(.2,.8,.2,1).
    static float Ease(long elapsed){
        if(elapsed<=0)return 0;
        if(elapsed>=280)return 1;
        float time=elapsed/280f,lo=0,hi=1;
        for(int i=0;i<16;i++){
            float t=(lo+hi)*.5f;
            if(t*(.6f+t*(t-.6f))<time)lo=t;else hi=t;
        }
        float u=(lo+hi)*.5f;
        return u*(2.4f+u*(-1.8f+.4f*u));
    }
}

// Owned by one rendered view. The rules check the draw deadline before accepting a drop.
sealed class JokerMove {
    public const int Commit=-4;
    public readonly int count,first;
    public int[] held;
    public bool rematch;
    public int from {get;private set;}=-1;
    public int to {get;private set;}=-1;
    public bool keep {get;private set;}
    public bool dragging {get;private set;}
    float startX,startY;
    int? finger;
    public readonly int home;
    public JokerMove(int count,int first,int home=-1){this.count=count;this.first=first;this.home=home;}
    public int SeatNumber(int i)=>(i+home)%count+1;
    public static (float x,float y) SeatCenter(int i,int count){
        double a=2*Math.PI*i/count;
        return (640-465*(float)Math.Sin(a),365+237*(float)Math.Cos(a));
    }
    public bool Valid(int slot)=>slot>=first&&slot<count;
    public bool Begin(int slot,float x,float y,int? touchId=null){
        Cancel();
        if(!Valid(slot))return false;
        finger=touchId;
        from=slot;startX=x;startY=y;
        return true;
    }
    // IMGUI can translate a canceled touch into MouseUp. Reject it before
    // testing for a tap or drop, including when another finger takes over.
    public bool Retain(int? touchId,bool interrupted){
        if(from>=0&&!interrupted&&finger==touchId)return true;
        Cancel();
        return false;
    }
    public void Track(float x,float y){
        if(from>=0&&(x-startX)*(x-startX)+(y-startY)*(y-startY)>=64)dragging=true;
    }
    // A covered card is an irreversible choice. A drag cannot turn into a
    // draw, even if the pointer returns to the same card before release.
    public bool FinishPick(int slot){
        bool tapped=Valid(slot)&&from==slot&&!dragging;
        Cancel();
        return tapped;
    }
    public bool Drop(int target){
        if(!dragging||!Valid(target)||target==from){Cancel();return false;}
        to=target;
        dragging=false;
        return true;
    }
    public bool Nudge(int selected,int delta){
        Cancel();
        if(home>=0||first!=0||!Valid(selected)||(delta!=-1&&delta!=1)||!Valid(selected+delta))return false;
        from=selected;to=selected+delta;keep=true;
        return true;
    }
    public void Cancel(){finger=null;from=to=-1;keep=dragging=false;}
}

// The picked card turns in place, holds briefly, then lands. The reverse
// direction conceals the face as it travels to the opponent's seat.
readonly struct JokerFlight {
    public readonly float progress,width,scale;
    public readonly bool active,face;
    public JokerFlight(float age,bool received,bool reduced){
        float u=Math.Clamp(age/(received?1.1f:.42f),0f,1f);
        active=!reduced&&age>=0&&u<1;
        float Ease(float t){t=Math.Clamp(t,0f,1f);return t*t*(3-2*t);}
        float flip=received?Ease(u/.35f):1-Ease(u/.48f);
        width=(float)Math.Abs(Math.Cos(Math.PI*flip));
        face=flip>=.5f;
        progress=received?Ease((u-.45f)/.55f):Ease(u);
        scale=received?1+.18f*Ease(u/.30f)*(1-progress):1;
    }
}

// Preserve the original seats even when a rematch has a different roster.
// Only the public discard rank is carried into history.
sealed class JokerPage
#if UNITY_5_3_OR_NEWER
    : PartyTable.IPracticeLabels, PartyTable.IPracticeCopy
#endif
{
    internal readonly struct Draw {
        readonly int turn;
        readonly string taker,source,pair;
        public Draw(int turn,string taker,string source=null,string pair=null){
            this.turn=turn;this.taker=taker;this.source=source;this.pair=pair;
        }
        public string Line(int language){
            if(language==0)return turn==0?"First draw    "+taker:
                turn+"    "+taker+" drew from "+source+(pair==null?"":"   •   Paired "+pair);
            string Name(string seat)=>seat=="You"?"你":seat;
            if(turn==0)return "首先抽牌    "+Name(taker);
            bool tw=language==2;
            return "第 "+turn+" 回合    "+Name(taker)+(tw?" 從 ":" 从 ")+Name(source)+" 抽牌"+
                (pair==null?"":(tw?"   •   配成一對 ":"   •   配成一对 ")+pair);
        }
    }
    readonly int value;
    readonly string[] log;
    public JokerPage(int seconds){value=seconds;}
    public JokerPage(int turns,Draw[] entries){
        value=turns;
        log=new string[3];
        for(int lang=0;lang<log.Length;lang++)
            log[lang]=string.Join("\n",entries.Select(entry=>entry.Line(lang)));
    }
    public string Title(int lang,string original)=>lang==1?"笑到最后":lang==2?"笑到最後":original;
    public string Phase(int lang,string original){
        if(lang!=1&&lang!=2)return original;
        return log==null?"抽鬼牌   /   每回合 "+value+" 秒":
            (lang==1?"抽牌记录":"抽牌紀錄")+"   /   "+value+" 回合";
    }
    public string Detail(int lang,string original){
        if(log!=null&&lang>=0&&lang<log.Length)return log[lang];
        if(lang==1)return "从相邻玩家手中抽一张暗牌。点数相同的两张牌组成对子并移出牌桌。最后持有鬼牌的人输掉本局。";
        if(lang==2)return "從相鄰玩家手中抽一張暗牌。點數相同的兩張牌組成對子並移出牌桌。最後持有鬼牌的人輸掉本局。";
        return original;
    }
    public string Option(int lang,string action){
        if(lang!=1&&lang!=2)return action;
        if(log!=null)return action=="Standings"?"本局排名":action;
        if(action=="Turn time: "+value+"s")return (lang==1?"回合时间":"回合時間")+"    "+value+" 秒";
        for(int n=3;n<=10;n++)if(action==n+" players")return n+" 人";
        return action;
    }
}
