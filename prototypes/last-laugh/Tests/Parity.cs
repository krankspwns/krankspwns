using System;
using System.Linq;
using System.Collections.Generic;
using System.Text.Json;

class Parity {
    static void Check(bool ok){if(!ok)throw new Exception("Practice invariant failed");}
    static void Emit(object obj)=>Console.WriteLine(JsonSerializer.Serialize(obj));
    static void CheckSlides(){
        long time=0;
        int poses=0;
        for(int count=2;count<=14;count++){
            string[] initial=JokerRound.Cards().Take(count-1).Append("JK").ToArray();
            var reversed=initial.Reverse().ToList();
            time=0;
            var first=new JokerSlide(initial,reversed,()=>time,null);
            float previous=0;
            for(time=0;time<=280;time++){
                float u=first.Progress(false);
                Check(u>=previous&&u<=1&&first.Progress(true)==1);
                if(time==77)Check(Math.Abs(u-.8f)<.00002f);
                previous=u;
                for(int i=0;i<count;i++){
                    float pos=first.Slot(i,u);
                    if(time==0)Check(pos==count-1-i);
                    if(time==280)Check(pos==i);
                    poses++;
                }
            }
            time=77;
            var next=new JokerSlide(reversed.ToArray(),initial.ToList(),()=>time,first);
            for(int i=0;i<count;i++)Check(next.Slot(i,0)==first.Slot(count-i-1,first.Progress(false)));
            time+=280;Check(next.Progress(false)==1);
        }
        Console.Error.WriteLine($"{poses} reorder positions checked");
    }
    static void Main(){
        CheckSlides();
        foreach(bool receivedCard in new[]{true,false}){
            float previous=0;
            for(int ms=0;ms<=1200;ms++){
                float t=ms/1000f;
                var flight=new JokerFlight(t,receivedCard,false);
                Check(flight.active==(ms<(receivedCard?1100:420)));
                Check(!new JokerFlight(t,receivedCard,true).active);
                Check(flight.width>=0&&flight.width<=1&&flight.scale>=1&&flight.scale<=1.181f);
                Check(flight.progress>=previous&&flight.progress<=1);
                previous=flight.progress;
                if(ms==0)Check(flight.face!=receivedCard&&flight.progress==0);
                if(receivedCard&&ms==440)Check(flight.face&&flight.progress==0&&flight.scale>1.17f);
                if(!flight.active)Check(flight.progress==1&&flight.face==receivedCard);
            }
        }
        for(int size=3;size<=10;size++)for(int i=0;i<size;i++){
            var (x,y)=JokerCircle.Spot(i,size);
            Check(x-51>=31&&x+53<=577&&y-37>=314&&y+41<=779);
            Check(Math.Abs(x-304)>=156||Math.Abs(y-545)>=100);
            if(i==0)Check(x==304&&y==734);
            for(int j=0;j<i;j++){
                var (a,b)=JokerCircle.Spot(j,size);
                Check(Math.Abs(x-a)>=104||Math.Abs(y-b)>=78);
            }
        }
        int observed=0,received=0,lost=0,hidden=0,matched=0,multiple=0;
        var rng=new Random(9367);
        for(int game=0;game<240;game++){
            int count=3+game%8;
            var deck=JokerRound.Cards().OrderBy(_=>rng.Next()).ToArray();
            var r=new JokerRound(count,rng,deck);
            var events=new System.Collections.Generic.List<(int turn,int seat,string rank)>();
            var book=new JokerBook();
            Emit(new {deck,count,r.Taker,r.Pairs,r.Discards,r.Hands});
            while(r.Loser<0){
                Check(r.Turn<2000);
                int move=-1;
                if(r.CanMove){
                    move=r.Hands[0].Count-1;
                    r.Move(0,move);
                }else{
                    try{r.ShuffleMine();throw new Exception("Locked hand shuffled");}
                    catch(InvalidOperationException){}
                }
                var before=new JokerLocalTable(r);
                Check((before.watch!=null)==(r.Hands[0].Count==0));
                if(before.watch!=null){
                    observed++;
                    if(before.watch.Length>JokerLocalTable.Rows)multiple++;
                    Check(before.watch.Select(row=>row.seat).SequenceEqual(
                        Enumerable.Range(1,count-1).Where(i=>r.Hands[i].Count>0)));
                    foreach(var row in before.watch)Check(row.hand.SequenceEqual(r.Hands[row.seat]));
                    Check(before.watch.SelectMany(row=>row.hand).Count(c=>c=="JK")==1);
                }
                if(r.Turn==0)Check(!before.last.HasValue);
                Check(before.book.total==before.total);
                Check(before.book.rows.All(row=>row.cards.Length>0&&row.cards.Length<=JokerBook.PerRow));
                for(int i=0;i<count;i++)
                    Check(before.book.rows.Where(row=>row.seat==i).SelectMany(row=>row.cards).SelectMany(pair=>pair)
                        .SequenceEqual(r.Discards[i].SelectMany(pair=>pair)));
                Check(before.counts.Sum()+2*before.total==53);
                Check(before.source==r.Source&&before.taker==r.Taker);
                for(int i=0;i<count;i++){
                    Check(before.counts[i]==r.Hands[i].Count);
                    Check(before.places[i]==r.Placed.IndexOf(i)+1);
                }
                int pick=r.BotPick();
                string card=r.Hands[r.Source][pick];
                string pair=r.Draw(pick,out int insert);
                var after=new JokerLocalTable(r,book);
                if(pair!=null){
                    events.Add((r.Turn,before.taker,pair));
                    Check(book.owner==before.taker&&book.landed.SequenceEqual(r.Discards[before.taker].Last()));
                    Check(book.landed.Contains(card)&&!book.landed.Contains("JK"));
                    bool fromHand=before.taker==0&&r.Loser<0;
                    float start=fromHand?1.1f:.42f;
                    Check(book.Flight(start-.01f,0,fromHand,false)<0);
                    Check(book.Flight(start+.07f,0,fromHand,false)>0&&book.Flight(start+.07f,1,fromHand,false)<0);
                    Check(book.Flight(start+.42f,1,fromHand,false)>.49f&&book.Flight(start+.71f,1,fromHand,false)<0);
                    Check(book.Flight(start+.2f,0,fromHand,true)<0);
                    book.page=0;Check(book.Flight(start+.2f,0,fromHand,false)<0);book.Close();
                }else Check(book.owner==-1&&book.landed==null&&book.Flight(.6f,0,false,false)<0);
                Check(book.events.SequenceEqual(events.Where(e=>e.turn>r.Turn-60).Reverse()));
                Check(book.events.All(e=>e.rank!="JK"&&e.rank.Length<=2));
                book.Toggle();Check(book.page==0&&book.recent&&book.EventPages>=1);
                book.Close();Check(!book.recent&&book.page==-1);
                if(r.Loser>=0||before.source!=0&&before.taker!=0){
                    Check(!after.last.HasValue&&after.arrival==-1&&after.startSlot==-1&&after.startCount==0);
                    hidden++;
                }else{
                    var note=after.last.Value;
                    Check(note.card==card&&note.received==(before.taker==0));
                    Check(note.other==(before.taker==0?before.source:before.taker));
                    Check(after.startSlot==pick&&after.startCount==before.counts[before.source]);
                    Check(after.arrival==(note.received&&pair==null?insert:-1));
                    if(note.received)received++;else lost++;
                    if(pair!=null)matched++;
                }
                bool retain=after.last?.received==true&&after.watch==null&&after.taker!=0;
                Check(after.HoldPickRow(new JokerFlight(.44f,true,false))==retain);
                Check(after.HoldPickRow(new JokerFlight(1.099f,true,false))==retain);
                Check(!after.HoldPickRow(new JokerFlight(1.1f,true,false)));
                Check(!after.HoldPickRow(new JokerFlight(0,true,true)));
                if(before.watch!=null)foreach(var row in before.watch)Check(row.hand.Length==before.counts[row.seat]);
                if(r.Loser>=0)Check(after.watch==null);
                Check(before.total==before.pairs.Sum());
                Check(before.total+(pair==null?0:1)==r.Pairs.Sum());
                if(r.Loser>=0)Check(r.Pairs.Sum()==26);
                Emit(new {move,pick,insert,pair,r.Pairs,r.Discards,r.Hands,r.Taker,r.Source,r.Placed,r.Loser});
            }
        }
        Check(observed>0&&received>0&&lost>0&&hidden>0&&matched>0&&multiple>0);
        Console.Error.WriteLine($"{observed} observer views ({multiple} paged), {received} received, {lost} lost, {matched} paired, {hidden} withheld");
        for(int count=3;count<=10;count++){
            var deck=JokerRound.Cards();
            var baseline=new JokerRound(count,new Random(11),deck);
            for(int j=0;j<count;j++){
                var point=JokerMove.SeatCenter(j,count);
                Check(point.y>=111&&point.y<=631&&point.x>=106&&point.x<=1174);
                for(int k=0;k<j;k++){
                    var other=JokerMove.SeatCenter(k,count);
                    Check(Math.Abs(point.x-other.x)>=180||Math.Abs(point.y-other.y)>=87);
                }
                int first=(count-j)%count;
                var shifted=new JokerRound(count,new Random(11),deck,first);
                for(int seat=0;seat<count;seat++){
                    int physical=(seat+j)%count;
                    Check(shifted.Hands[seat].SequenceEqual(baseline.Hands[physical]));
                    Check(shifted.Pairs[seat]==baseline.Pairs[physical]);
                }
                var lobby=new LastLaugh("fox");
                lobby.Step(-1);
                var before=lobby.Step(count-3);
                var pointer=(JokerMove)before.activity;
                Check(pointer.Begin(j,0,0));pointer.Track(100,0);
                Check(pointer.Drop(0)==(j!=0));
                var after=lobby.Step(JokerMove.Commit);
                var layout=(JokerMove)after.activity;
                Check(layout.home==j&&after.actors[0]=="fox");
                for(int i=0;i<count;i++){
                    int physical=layout.SeatNumber(i)-1;
                    int original=physical==0?j:physical==j?0:physical;
                    Check(after.names[i]==before.names[original]&&after.actors[i]==before.actors[original]);
                }
                string[] Physical(PartyTable.View seatView){
                    var seats=(JokerMove)seatView.activity;
                    int controls=seatView.options.Length-seats.count;
                    var labels=seatView.options.Take(controls).ToArray();
                    Check(labels[0]=="Deal"&&labels[1]=="Shuffle"&&labels.Last()=="Back");
                    Check(labels.Contains("Add bot")== (seats.count<10)&&labels.Contains("Remove bot")== (seats.count>3));
                    Check(labels.Distinct().Count()==controls&&seatView.names[0]=="You"&&seatView.actors[0]=="fox");
                    return Enumerable.Range(0,seats.count).OrderBy(seats.SeatNumber).Select(k=>seatView.names[k]).ToArray();
                }
                var physicalOrder=Physical(after);
                if(count<10){
                    var bigger=lobby.Step(Array.IndexOf(after.options,"Add bot"));
                    Check(Physical(bigger).Take(count).SequenceEqual(physicalOrder));
                    after=lobby.Step(Array.IndexOf(bigger.options,"Remove bot"));
                    Check(Physical(after).SequenceEqual(physicalOrder));
                }
                if(count>3){
                    var smaller=lobby.Step(Array.IndexOf(after.options,"Remove bot"));
                    int lastBot=Array.FindLastIndex(physicalOrder,name=>name!="You");
                    Check(Physical(smaller).SequenceEqual(physicalOrder.Where((name,k)=>k!=lastBot)));
                    after=lobby.Step(Array.IndexOf(smaller.options,"Add bot"));
                    if(j==count-1){
                        var change=lobby.Step(Array.IndexOf(after.options,"You"));
                        after=lobby.Step(Array.IndexOf(change.options,physicalOrder[lastBot]));
                    }
                    Check(Physical(after).SequenceEqual(physicalOrder));
                }
                var pick=lobby.Step(Array.IndexOf(after.options,"You"));
                Check(pick.selected==0);
                var undo=lobby.Step(Array.IndexOf(pick.options,after.names[first]));
                Check(undo.names.SequenceEqual(before.names)&&undo.actors.SequenceEqual(before.actors)&&undo.selected==-1);
            }
        }
        long now=0;
        var table=new LastLaugh("fox",()=>now);
        var v=table.Step(-1);
        var held=new System.Collections.Generic.Dictionary<string,int>();
        int moves=0,expired=0;
        var gesture=new JokerMove(4,0);
        Check(!gesture.Begin(-1,0,0)&&!gesture.Begin(4,0,0));
        Check(gesture.Begin(2,20,10));
        gesture.Track(24,14);Check(!gesture.dragging);
        gesture.Track(28,10);Check(gesture.dragging);
        gesture.Cancel();Check(!gesture.Drop(1));
        Check(gesture.Begin(2,0,0));gesture.Track(8,0);Check(!gesture.Drop(-1));
        foreach(var next in new (int? id,bool interrupted)[]{(7,true),(null,false),(8,false),(null,true)}){
            Check(gesture.Begin(1,10,10,7)&&gesture.Retain(7,false));
            gesture.Track(10,40);
            Check(!gesture.Retain(next.id,next.interrupted)&&!gesture.dragging&&gesture.from==-1);
            Check(!gesture.Retain(7,false)&&!gesture.Drop(2));
        }
        Check(gesture.Begin(1,0,0,0)&&gesture.Retain(0,false));
        gesture.Track(40,0);Check(gesture.Drop(2));
        Check(gesture.Begin(1,0,0)&&gesture.Retain(null,false)&&!gesture.Retain(0,false));
        foreach(var contact in new int?[]{null,0,13}){
            Check(gesture.Begin(1,10,10,contact));
            gesture.Track(14,13);
            Check(gesture.Retain(contact,false)&&gesture.FinishPick(1)&&!gesture.FinishPick(1));
            Check(gesture.Begin(2,10,10,contact)&&!gesture.FinishPick(3));
            Check(gesture.Begin(2,10,10,contact)&&!gesture.FinishPick(-1));
            Check(gesture.Begin(2,10,10,contact));
            gesture.Track(18,10);gesture.Track(10,10);
            Check(!gesture.FinishPick(2));
            Check(gesture.Begin(2,10,10,contact)&&!gesture.Retain(contact,true)&&!gesture.FinishPick(2));
        }
        Check(!gesture.Nudge(0,-1)&&!gesture.Nudge(3,1)&&!gesture.Nudge(1,2));
        for(int i=0;i<80;i++){
            v=table.Step(8);
            int seconds=new[]{60,20,40}[i%3];
            Check(v.phase.Contains(seconds+"s per turn"));
            var setup=(JokerPage)v.activity;
            foreach(int lang in new[]{1,2}){
                Check(setup.Phase(lang,v.phase).Contains(seconds+" 秒"));
                Check(setup.Option(lang,v.options[8]).EndsWith(seconds+" 秒"));
                for(int n=3;n<=10;n++)Check(setup.Option(lang,v.options[n-3])==n+" 人");
                Check(setup.Detail(lang,v.detail).Contains("鬼牌"));
            }
            v=table.Step(i%8);
            var seats=(JokerMove)v.activity;
            Check(seats.Begin(0,0,0)&&!seats.Nudge(1,1));
            Check(seats.Begin(1,0,0));seats.Track(20,10);Check(!seats.Drop(-1));
            var order=v.names.ToArray();
            var actors=v.actors.ToArray();
            int end=order.Length-1;
            Check(seats.Begin(1,0,0,5));seats.Track(10,0);
            Check(!seats.Retain(5,true)&&!seats.Drop(end));
            v=table.Step(JokerMove.Commit);
            Check(v.names.SequenceEqual(order)&&v.actors.SequenceEqual(actors));
            seats=(JokerMove)v.activity;
            Check(seats.Begin(1,0,0));seats.Track(10,0);Check(seats.Drop(end));
            v=table.Step(JokerMove.Commit);
            Check(v.names[end]==order[1]&&v.names[1]==order[end]&&v.names[0]==order[0]);
            Check(v.actors[end]==actors[1]&&v.actors[1]==actors[end]&&v.actors[0]==actors[0]);
            v=table.Step(JokerMove.Commit);
            Check(v.names[end]==order[1]);
            string oldName=v.names[1];
            Check(v.pairRank==null&&v.sourceSeat==-1&&v.targetSeat==-1);
            v=table.Step(Array.IndexOf(v.options,v.names[1]));
            v=table.Step(Array.IndexOf(v.options,v.names[2]));
            Check(v.names[2]==oldName);
            v=table.Step(1);
            Check(v.names.Distinct().Count()==3+i%8);
            v=table.Step(0);
            for(int n=0;v.cards!=null&&n<2000;n++){
                Check(v.actors[0]=="fox"&&v.names.Length==3+i%8);
                Check(v.poll&&v.drawNumber==n);
                var circle=(JokerLocalTable)v.activity;
                Check((circle.move!=null)==(v.handActions!=null));
                Check(circle.slide==null);
                if(circle.source==0)Check(circle.move==null);
                Check((circle.watch!=null)==(v.cards.Length==0));
                if(circle.watch!=null)Check(v.options.Length==0&&v.handActions==null&&v.hiddenCount==0);
                Check(circle.last.HasValue==(n>0&&(v.sourceSeat==0||v.targetSeat==0)));
                Check(v.secret==null&&!v.detail.Contains("JK"));
                Check(circle.taker==v.active&&circle.source!=v.active&&circle.counts[0]==v.cards.Length);
                Check(v.hiddenCount==(v.active==0?circle.counts[circle.source]:0));
                Check(v.hiddenCount==v.options.TakeWhile(o=>o.StartsWith("Card ")).Count());
                Check((v.hiddenCount>0)==(v.active==0));
                Check((v.shuffleAction>=0)==(v.handActions!=null));
                if(n==0)Check(v.sourceSeat==-1&&v.targetSeat==-1&&v.pairRank==null);
                else{
                    Check(v.sourceSeat>=0&&v.targetSeat>=0&&v.sourceSeat!=v.targetSeat);
                    Check(!v.drawNotice.Contains("JK"));
                    if(v.pairRank!=null)Check(v.drawNotice.Contains("Paired "+v.pairRank));
                }
                var en=circle.TurnCopy(v,0);
                Check(en.notice==v.drawNotice&&en.hint==(v.hiddenCount>0?v.detail:v.detail.Substring(v.drawNotice.Length).Trim(' ','•')));
                foreach(int lang in new[]{1,2}){
                    var copy=circle.TurnCopy(v,lang);
                    Check(copy.title.StartsWith("第 "+(n+1)+" 回合")&&!copy.notice.Contains("JK"));
                    Check(copy.hint.Contains(" 秒")== (circle.taker==0));
                    Check(copy.notice.Contains(lang==1?"时间到":"時間到")==v.drawNotice.StartsWith("Time up"));
                    if(circle.source==0)Check(copy.hint.Contains(lang==1?"锁定":"鎖定"));
                    if(v.pairRank!=null)Check(copy.notice.EndsWith(v.pairRank));
                }
                bool human=v.active==0;
                Check((circle.pick?.count??0)==v.hiddenCount);
                if(human&&i%3==1){
                    Check(circle.pick.Begin(0,0,0,4)&&!circle.pick.Retain(5,false)&&!circle.pick.FinishPick(0));
                    Check(circle.pick.Begin(0,0,0,4)&&circle.pick.Retain(4,false)&&circle.pick.FinishPick(0));
                    v=table.Step(0);Check(!v.detail.Contains("Time up"));continue;
                }
                string before=v.phase;
                now+=human?seconds*1000-1:899;
                v=table.Step(-2);
                Check(v.phase==before);
                if(v.handActions!=null){
                    var old=v.cards;
                    var canceled=((JokerLocalTable)v.activity).move;
                    Check(canceled.Begin(0,0,0,11));canceled.Track(16,0);
                    Check(!canceled.Retain(12,false)&&!canceled.Drop(1));
                    v=table.Step(JokerMove.Commit);
                    Check(v.cards.SequenceEqual(old)&&v.selected<0);
                    v=table.Step(v.handActions[0]);
                    Check(v.selected==0);
                    v=table.Step(v.handActions.Last());
                    Check(v.cards.Last()==old.First()&&v.selected<0);
                    var motion=((JokerLocalTable)v.activity).slide;
                    Check(motion.Slot(old.Length-1,0)==0&&motion.Slot(0,0)==1);
                    v=table.Step(-2);
                    Check(((JokerLocalTable)v.activity).slide==motion);
                    var drag=((JokerLocalTable)v.activity).move;
                    Check(drag.Begin(old.Length-1,0,0));drag.Track(0,10);Check(drag.Drop(0));
                    v=table.Step(JokerMove.Commit);
                    Check(v.cards.SequenceEqual(old)&&v.selected<0);
                    v=table.Step(v.handActions[0]);
                    Check(((JokerLocalTable)v.activity).move.Nudge(0,1));
                    v=table.Step(JokerMove.Commit);
                    Check(v.selected==1&&v.cards[1]==old[0]);
                    Check(((JokerLocalTable)v.activity).move.Nudge(1,-1));
                    v=table.Step(JokerMove.Commit);
                    Check(v.selected==0&&v.cards.SequenceEqual(old));
                    v=table.Step(v.shuffleAction);
                    Check(v.selected==-1&&v.cards.OrderBy(c=>c).SequenceEqual(old.OrderBy(c=>c)));
                    var shuffled=((JokerLocalTable)v.activity).slide;
                    for(int k=0;k<old.Length;k++)Check(shuffled.Slot(k,0)==Array.IndexOf(old,v.cards[k]));
                    moves++;
                }
                var late=((JokerLocalTable)v.activity).move;
                bool delay=!human&&late!=null;
                if(delay){
                    late.Begin(0,0,0);late.Track(20,0);Check(late.Drop(1));expired++;
                }
                var snapshot=v.cards;
                now+=human?1:1801;
                v=table.Step(delay?JokerMove.Commit:human&&i%2==0?0:-2);
                if(delay)Check(v.cards.SequenceEqual(snapshot));
                Check(v.phase!=before);
                if(human&&v.cards!=null)Check(v.detail.Contains("Time up"));
                string after=v.phase;
                if(v.cards!=null)Check(table.Step(-2).phase==after);
            }
            Check(v.phase.EndsWith("held the Joker"));
            var result=(JokerFinal)v.activity;
            string loser=v.names[v.active];
            held[loser]=held.GetValueOrDefault(loser)+1;
            for(int seat=0;seat<v.names.Length;seat++)Check(result.losses[seat]==held.GetValueOrDefault(v.names[seat]));
            Check(result.order.Last()==v.active&&result.losses[v.active]>0&&result.order.Distinct().Count()==3+i%8);
            Check(result.book.page==-1&&result.book.total==26);
            var gone=result.book.rows.SelectMany(row=>row.cards).SelectMany(pair=>pair).ToArray();
            Check(gone.Length==52&&gone.Distinct().Count()==52&&!gone.Contains("JK"));
            result.book.page=result.book.Pages-1;
            Check(((JokerFinal)table.Step(-2).activity).book.page==result.book.page);
            v=table.Step(2);
            Check(v.phase.StartsWith("Draw history")&&!v.detail.Contains("JK")&&v.detail.Split('\n').Length<=60);
            var page=(JokerPage)v.activity;
            var original=v.detail;
            Check(v.drawNotice==null&&page.Detail(0,"")==original);
            foreach(int lang in new[]{1,2}){
                var lines=page.Detail(lang,v.detail).Split('\n');
                Check(lines.Length==Math.Min(60,v.drawNumber+1)&&lines[0].StartsWith("第 "+v.drawNumber+" 回合"));
                Check(lines.All(line=>!line.Contains("JK")&&!line.Contains("drew from")));
                Check(page.Option(lang,v.options[0])=="本局排名");
            }
            v=table.Step(0);
            Check(v.pairRank==null&&v.sourceSeat==-1&&v.targetSeat==-1);
            var finished=v;
            v=table.Step(3);
            Check(v.activity is JokerMove seatsAgain&&seatsAgain.rematch);
            v=table.Step(Array.IndexOf(v.options,"You"));
            v=table.Step(Array.IndexOf(v.options,v.names[1]));
            Check(v.names[0]=="You"&&v.actors[0]=="fox");
            v=table.Step(Array.IndexOf(v.options,v.names.Length==10?"Remove bot":"Add bot"));
            var lineup=v;
            var seatsNext=(JokerMove)v.activity;
            for(int k=0;k<v.names.Length;k++)Check(seatsNext.held[k]==held.GetValueOrDefault(v.names[k]));
            v=table.Step(Array.IndexOf(v.options,"Back"));
            var same=(JokerFinal)v.activity;
            Check(v.names.SequenceEqual(finished.names)&&v.actors.SequenceEqual(finished.actors)&&v.active==finished.active&&
                v.detail==finished.detail&&same.losses.SequenceEqual(result.losses)&&same.order.SequenceEqual(result.order)&&
                same.nextCount==lineup.names.Length);
            v=table.Step(2);
            Check(v.detail==original&&((JokerPage)v.activity).Detail(2,"")==page.Detail(2,""));
            v=table.Step(0);
            v=table.Step(3);
            Check(v.names.SequenceEqual(lineup.names)&&v.actors.SequenceEqual(lineup.actors));
            v=table.Step(Array.IndexOf(v.options,"Back"));
            if(i==79){
                v=table.Step(1);
                Check(v.names.SequenceEqual(lineup.names)&&v.actors.SequenceEqual(lineup.actors)&&v.cards!=null);
            }else v=table.Step(0);
        }
        Check(moves>0&&expired>0);
        Console.Error.WriteLine($"{moves} hand moves and {expired} expired drops");
    }
}
