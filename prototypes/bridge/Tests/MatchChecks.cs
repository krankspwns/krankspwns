using System;
using System.Linq;

public sealed partial class BridgeMatch {
    public static void TestTable(){
        CheckChoices();CheckReview();
        long time=1000;
        var random=new Random(384);
        var m=new BridgeMatch("fox",new Random(163),()=>time);
        var v=m.Step(-1);
        int collections=0,deals=0,hidden=0;
        void Check(bool ok,string key){
            if(!ok)throw new Exception(key+" in "+v.phase);
        }
        void Click(string label){
            int index=Array.IndexOf(v.options,label);
            Check(index>=0,"Missing "+label);
            v=m.Step(index);
        }
        for(int winner=0;winner<4;winner++)for(int index=0;index<4;index++){
            float lastScale=1;
            for(int ms=0;ms<=1600;ms++){
                var pose=new BridgeCollection(index,winner,ms,false);
                var calm=new BridgeCollection(index,winner,ms,true);
                Check(calm.x==883.5f+92*index&&calm.y==467.5f&&calm.scale==1&&calm.angle==0&&calm.opacity==1,"Calm collection");
                Check(pose.scale<=lastScale&&pose.scale>.279f&&pose.opacity>=.25f&&pose.opacity<=1,"Collection fade");
                lastScale=pose.scale;
                if(ms==0)Check(pose.x==calm.x&&pose.y==calm.y,"Trick origin");
                if(ms==460)Check(pose.x==1021.5f+2*index&&pose.y==467.5f+2*index&&pose.angle==index*4-6,"Trick stack");
                if(ms==1600)Check(pose.x==286+296*winner&&pose.y==530&&pose.angle==0&&pose.opacity==.25f,"Wrong pile");
            }
        }
        var flight=new BridgeFlight(200,451,1050);
        Check(flight.Progress(1049,false)==0&&flight.Progress(1470,false)==1&&flight.Progress(1050,true)==1,"Play limits");
        Check(BridgeFlight.Deal(660,12,false)==0&&BridgeFlight.Deal(1080,12,false)==1&&
            BridgeFlight.Deal(1,12,true)==1,"Last card deal");
        for(int ms=0;ms<420;ms++){
            Check(flight.Progress(1050+ms,false)<=flight.Progress(1051+ms,false),"Reverse flight");
        }
        var demo=new BridgeMatch("cat",new Random(149),()=>time);
        demo.Start(2);
        foreach(var bid in new[]{"3N","P","P","P"})demo.Move(bid);
        string called=demo.d.Hands[0][6];
        Check(demo.bubbles.Last().text=="Contract 3NT"&&demo.bubbles.Last().seat==0,"Contract seat");
        var pass=demo.bubbles[1];
        Check(pass.seat==1&&pass.text=="Pass"&&pass.Frame(time,false).alpha==0&&
            pass.Frame(time+225,false).scale>1&&pass.Frame(time+375,false).scale==1&&
            pass.Frame(time+1350,false).alpha==.5f&&pass.Frame(time+1500,false).alpha==0&&
            pass.Frame(time,true)==(1f,1f,0f),"Call timing");
        demo.Move(called);
        Check(demo.bubbles.Count==5,"Private holder leaked");
        time+=1500;
        demo.Move(called);
        var lead=(BridgeTable)demo.Step(-2).activity;
        Check(lead.bubbles.Single().text=="Solo"&&lead.bubbles[0].seat==0,"Solo reveal");
        Check(lead.flights.Single().x==436&&lead.partner==0&&lead.counts[0]==12,"Own source");
        time+=210;
        float mid=lead.flights[0].Progress(time,false);
        Check(mid>.8f&&mid<1&&((BridgeTable)demo.Step(-2).activity).flights[0].Progress(time,false)==mid,"Poll restarted motion");
        for(int j=1;j<4;j++)demo.Move(demo.d.Options()[0]);
        var end=(BridgeTable)demo.Step(-2).activity;
        Check(end.bubbles.Last().seat==demo.d.Winner&&end.bubbles.Last().text=="Wins the trick!"&&
            lead.bubbles.Length==1,"Winner feedback");
        demo.Start(2);
        Check(demo.bubbles.Count==0,"Stale notices");
        foreach(var bid in new[]{"1S","P","P","P"})demo.Move(bid);
        string trump=demo.d.Hands[1].First(c=>c[0]=='S');
        demo.Move(trump);
        Check(!demo.d.Revealed&&demo.bubbles.Count==5,"Early reveal");
        while(!demo.d.Revealed&&demo.d.Phase=="playing"){
            string[] legal=demo.d.Options();
            demo.Move(legal.Contains(trump)?trump:legal[0]);
        }
        Check(demo.bubbles.Count(b=>b.text=="Partner revealed!"&&b.seat==1)==1&&
            demo.bubbles.Count(b=>b.text=="Trumps are open!")==1,"Public partner and trump");
        Check(end.flights.Length==4&&lead.flights.Length==1&&end.flights[3].x==1083&&
            end.flights[3].Progress(time,false)==0&&end.flights[3].Progress(time+950,false)==1,"Fourth card collection");
        // Three passes then every ascending bid forces the scrolling window.
        for(int dealer=0;dealer<4;dealer++){
            var deal=new BridgeDeal(dealer+1,new Random(148));
            var bids=deal.Options().Skip(1).ToArray();
            foreach(string op in Enumerable.Repeat("P",3).Concat(bids).Concat(Enumerable.Repeat("P",3)).Append("end")){
                var grid=new BridgeTable(deal,0,"",0,false,()=>0,new int[4],null);
                Check(grid.target==0&&grid.declarerWon==null&&grid.defendersWon==null,"Auction progress");
                Check(grid.dealer==dealer&&grid.auction.Length<=16&&grid.auction.Length%4==0,"Auction bounds");
                var expected=Enumerable.Repeat<string>(null,dealer).Concat(deal.Calls.Select(c=>Bid(c.call))).ToList();
                if(deal.Phase=="bidding")expected.Add("...");
                while(expected.Count%4!=0)expected.Add(null);
                Check(grid.auction.SequenceEqual(expected.Skip(Math.Max(0,expected.Count-16))),"Auction rotation");
                var top=deal.Calls.LastOrDefault(c=>c.call!="P");
                if(top.call==null)Check(grid.highCell==-1&&grid.HighSeat==-1,"Phantom bid");
                else Check(grid.HighSeat==top.seat&&grid.auction[grid.highCell]==Bid(top.call),"Highest bid after pass");
                if(op!="end")deal.Act(op);
            }
        }
        for(int dealer=0;dealer<4;dealer++)
        for(int holder=0;holder<4;holder++){
            var deal=new BridgeDeal(dealer+1,new Random(721));
            foreach(string bid in new[]{"1N","P","P","P"})deal.Act(bid);
            deal.Act(deal.Hands[holder][0]);
            foreach(bool revealed in new[]{false,true}){
                deal.Revealed=revealed;
                for(int viewer=0;viewer<4;viewer++){
                    string role=PrivateRole(deal,viewer);
                    Check(viewer==dealer?role.Contains(holder==dealer?"solo":"declarer"):
                        viewer==holder?role.Contains(revealed?"declarer’s partner":"secret partner"):
                        role.Contains("defender"),"Private team guidance");
                    var table=new BridgeTable(deal,viewer,"",0,false,()=>0,new int[4],null);
                    Check(table.calledSlot==(!revealed&&viewer==holder&&viewer!=dealer?0:-1),"Called card marker privacy");
                    foreach(int lang in new[]{1,2}){
                        string copy=PrivateRole(deal,viewer,lang);
                        Check(copy.Contains("秘密")==(!revealed&&viewer==holder&&viewer!=dealer),"Translated partner privacy");
                        Check(copy.Contains(lang==1?"独自":"獨自")==(viewer==dealer&&viewer==holder),"Translated solo");
                    }
                    Check(table.partner==(revealed?holder:-1)&&table.HighSeat==-1&&
                        table.declarerWon.HasValue==revealed,"Private role exposed on public table");
                }
            }
        }
        Check(m.seconds==60,"Default time");
        Click("Turn    60s");Click("Turn    90s");Click("2 deals");
        time+=500000;v=m.Step(-2);Check(!v.poll&&v.options.Contains("7NT"),"Unlimited");
        v=m.Step(-1);Click("No time limit");Click("2 deals");
        time+=30000;v=m.Step(-2);Check(v.options.Contains("7NT"),"Exact deadline");
        time++;Click("7NT");Check(m.d.Calls.Single().call=="P"&&v.options.Length==0,"Stale bid");
        Check(m.due>=time+900&&m.due<time+2700,"Bot delay");
        time=m.due-1;v=m.Step(-2);Check(m.d.Calls.Count==1,"Early bot");
        v=m.Step(-1);
        for(int i=0;i<12;i++){
            Click("Shuffle seats");
            Check(v.practiceSeat==m.seat&&v.actors[m.seat]=="fox"&&v.names[m.seat]=="You","Equipped avatar");
            if(i==6)Click("Paced bots");
            int count=2*(1+i%4);
            Click(count+" deals");
            int completed=0;
            for(int step=0;step<2500&&!m.finished;step++){
                var d=m.d;
                if(time<m.collectUntil){
                    Check(v.poll&&v.options.Length==0&&m.collectUntil-time==1600,"Collect lock");
                    var collection=(BridgeTable)v.activity;
                    Check(collection.remaining==13-d.Tricks.Sum()&&collection.target==d.Target&&
                        collection.declarerWon==(d.Revealed?(int?)d.SideTricks:null)&&
                        collection.defendersWon==(d.Revealed?(int?)(d.Tricks.Sum()-d.SideTricks):null),"Collection progress privacy");
                    Check(collection.tricks.SequenceEqual(d.Tricks)&&collection.auction==null,"Won trick counts");
                    for(int k=0;k<4;k++)Check(collection.scores[k]==m.scores[k]-(d.Phase=="reveal"?d.Delta[k]:0),"Early result");
                    Check(collection.choice==null&&Enumerable.Range(0,4).All(k=>v.secret.Contains(m.names[k]+" "+collection.scores[k])),"Early private score");
                    Check(collection.cards.SequenceEqual(d.Last)&&collection.winner==d.Winner,"Collection view");
                    time=m.collectUntil-1;v=m.Step(-2);
                    Check(v.options.Length==0&&v.detail.Contains(Card(d.Last[0].card)),"Winning trick");
                    time++;v=m.Step(-2);collections++;continue;
                }
                if(d.Phase=="reveal"){
                    deals++;completed++;
                    var score=m.scores.ToArray();
                    v=m.Step(-2);
                    var result=(BridgeResults)v.activity;
                    Check(!result.final&&result.last==(completed==count)&&result.deal.number==completed,"Deal stage");
                    Check(result.order.Select(i=>result.scores[i]).SequenceEqual(score.OrderByDescending(x=>x)),"Score order");
                    for(int player=0;player<4;player++){
                        Check(result.Winner(player)==(d.Contract!=null&&((player==d.Declarer||player==d.Partner)==d.Made)),"Deal side");
                        Check(result.rank[player]==1+score.Count(points=>points>score[player]),"Place");
                    }
                    if(d.Contract!=null)Check(result.deal.target==d.Target&&result.deal.made==d.SideTricks&&
                        result.deal.remaining==13-d.Tricks.Sum()&&result.deal.success==d.Made,"Contract summary");
                    for(int n=1;n<=completed;n++)Check(v.options[result.ReviewAction(n)]=="Review deal "+n,"Deal nav");
                    Click("Review deal "+completed);
                    var book=(BridgeReview)v.activity;
                    Check(book.Count==completed&&book.Current.number==completed&&book.Current.called==d.Called,"Review identity");
                    Check(book.Current.hands.SelectMany(h=>h).SequenceEqual(d.Original.SelectMany(h=>h)),"Review cards");
                    Check(book.Current.tricks.SequenceEqual(d.Tricks)&&book.Current.delta.SequenceEqual(d.Delta),"Review points");
                    book.Select(0);Check(book.Current.number==1,"First deal");
                    book.Select(completed-1);
                    foreach(var hand in d.Original)
                        Check(v.detail.Contains(string.Join(" ",hand.Select(Card))),"Original hand");
                    Click("Back");Check(score.SequenceEqual(m.scores)&&m.history.Count==completed,"Idempotent score");
                    Click(completed==count?"Final standings":"Next deal");continue;
                }
                Check(v.practiceSeat==m.seat,"Equipment changed seats during play");
                Check(v.cards.SequenceEqual(d.Hands[m.seat].Select(Card)),"Own hand");
                var table=(BridgeTable)v.activity;
                Check(table.tricks.SequenceEqual(d.Tricks)&&table.scores.SequenceEqual(m.scores),"Public score strip");
                Check(table.hand.SequenceEqual(d.Hands[m.seat])&&table.cards.SequenceEqual(d.Trick),"Rendered cards");
                Check(!v.options.Any(s=>s.StartsWith("Review deal")),"Live history");
                foreach(int lang in new[]{1,2}){
                    string copy=m.PrivateCard(table,lang);
                    Check(copy.Contains("叫牌")&&copy.Contains("你 "),"Private auction");
                    Check(copy.Contains(lang==1?"庄家方 ":"莊家方 ")==(d.Phase=="playing"&&(d.Revealed||m.seat==d.Partner)),"Private totals");
                    Check(copy.Contains("上一墩")== (d.Last!=null),"Last trick");
                }
                Check(table.calledSlot==(m.seat!=d.Declarer?d.Hands[m.seat].IndexOf(d.Called):-1),"Live hand marker");
                if(d.Phase=="playing"){
                    Check(table.remaining==13-d.Tricks.Sum()&&table.target==d.Target,"Contract goal");
                    Check(table.counts.SequenceEqual(d.Hands.Select(h=>h.Count))&&table.declarer==d.Declarer&&
                        table.partner==(d.Revealed?d.Partner:-1),"Public seat labels");
                    if(d.Revealed)Check(table.declarerWon==d.SideTricks&&table.defendersWon==d.Tricks.Sum()-d.SideTricks,"Team trick totals");
                    else Check(table.declarerWon==null&&table.defendersWon==null,"Hidden team progress leaked");
                    string role=PrivateRole(d,m.seat);
                    Check(v.secret.StartsWith(role)&&!v.detail.Contains(role)&&!v.phase.Contains(role),"Private role location");
                    bool known=d.Revealed||m.seat==d.Partner;
                    Check(v.secret.Contains("Declarer side")==known,"Team count privacy");
                    if(!d.Revealed){Check(v.phase.Contains("Partner hidden"),"Hidden partner");hidden++;}
                }
                if(d.Turn!=m.seat){
                    Check(v.options.Length==0&&v.poll,"Waiting");
                    time=m.due;v=m.Step(-2);
                }else{
                    Check(v.options.Length==d.Options().Length,"Available moves");
                    var past=table.choice.past;
                    Check(completed==0?past==null:past.Count==completed&&past.Current.number<m.board,"Current deal in history");
                    if(past!=null){
                        past.Select(0);past.auction=true;
                        var again=(BridgeTable)m.Step(-2).activity;
                        Check(again.choice==table.choice&&again.choice.past==past&&past.auction&&past.Current.number==1,"Lost archive during poll");
                    }
                    if(i<3){time=m.due+1;v=m.Step(0);}
                    else v=m.Step(random.Next(v.options.Length));
                }
            }
            Check(m.finished&&completed==count,"Complete match");
            foreach(int j in Enumerable.Range(0,4))
                Check(v.phase.Contains(m.names[j])==(m.scores[j]==m.scores.Max()),"Shared place");
            var finale=(BridgeResults)v.activity;
            Check(finale.final&&finale.last&&v.options[1]=="Rematch","Finale actions");
            for(int n=1;n<=count;n++)Check(v.options[finale.ReviewAction(n)]=="Review deal "+n,"Final nav");
            for(int player=0;player<4;player++)Check(finale.Winner(player)==(m.scores[player]==m.scores.Max()),"Final winner");
            Click("Review deal 1");Click("Back");Click("New match");
            Check(m.history.Count==0&&m.scores.Sum()==0,"Reset");
        }
        Check(deals==60&&hidden>0&&collections>0,"Coverage");
        Console.Error.WriteLine($"{deals} table deals, {collections} collections, {hidden} hidden partner views");
    }
}
