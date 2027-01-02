using System;
using System.Collections.Generic;
using System.Linq;

// Capture only a synthetic private card, never the active traveller's assignment.
sealed partial class TrainJourney {
    internal static PartyTable.View QuestFixture(){
        var demo=new TrainJourney("cat",new Random(419)){size=12};
        demo.Start("passenger");
        demo.quests[0]=new Progress(goals.Single(q=>q.key=="hunter"));
        return demo.Step(-2);
    }
}

// Freeze a separate deal during collection, after the called card is played.
public sealed partial class BridgeMatch {
    internal static PartyTable.View ShuffledOutfit(string avatar,int target){
        var match=new BridgeMatch(avatar,new Random(929),()=>10000);
        for(int i=0;i<100;i++){
            match.Shuffle();
            if(match.seat!=target)continue;
            match.Start(2);
            var v=match.Step(-2);
            v.arcade=true;v.poll=false;
            return v;
        }
        throw new InvalidOperationException("Missing shuffled seat");
    }
    internal static PartyTable.View CollectedTrick(string avatar,bool leading=false){
        long time=10000;
        var match=new BridgeMatch(avatar,new Random(149),()=>time);
        match.Start(2);
        foreach(var bid in new[]{"3N","P","P","P"})match.Move(bid);
        string called=match.d.Hands[0][6];
        match.Move(called);
        match.Move(called);
        if(!leading)for(int i=0;i<3;i++)match.Move(match.d.Options()[0]);
        time+=leading?160:460;
        return match.Step(-2);
    }
}

public sealed partial class PartyTable {
    static void Expect(bool ok,string message){
        if(!ok)throw new InvalidOperationException(message);
    }
    static string PracticeTip(View view)=>PracticeGuide.Hint(view.game,view.phase,view.options,
        view.map?.Length>0,view.handActions!=null,view.draft!=null);
    static View FullBriefing(View live){
        var step=nativeGames["grand-con"](live.actors[0]);
        var view=step(-1);
        for(int n=6;n<12;n++){
            int add=Array.IndexOf(view.options,"More players");
            Expect(add>=0&&view.names.Length==n,"Missing bot slot");
            view=step(add);
            Expect(view.activity is MuseumBriefing roster&&roster.thieves==2&&roster.staff==n-1,"Team count after adding bot");
        }
        Expect(view.names.Length==12&&!view.options.Contains("More players"),"Full roster overflow");
        // The overlay draws twelve portraits independently of the underlying practice stage.
        view.actors=live.actors;
        return view;
    }
    static View NotebookFixture(View live){
        var sample=new View{train=true,game="last-train",title="Practice",phase="Boarding",
            names=live.names,actors=live.actors,secret="Sample card",options=Array.Empty<string>()};
        var book=new TrainNotebook(live.names.Length);
        var entry=book.Person(11);
        entry.mark=TrainNotebook.Mark.Suspect;
        entry.path=true;entry.Write("Seen by the doors");
        book.Write("Compare stories after roll call.");
        var sketch=book.Sketch;
        sketch.Pen(4);sketch.Begin(1,120,120);sketch.Move(1,960,120);sketch.End(1);
        sketch.Pen(2);sketch.Begin(1,200,310);sketch.Move(1,540,120);sketch.Move(1,880,310);sketch.End(1);
        sketch.Pen(0);sketch.Begin(1,300,120);sketch.End(1);
        book.Record(1,"footsteps","Walker A from left\nWalker B from right");
        book.Record(1,"lock","Door locked beside you: Ollie or Sage");
        book.Record(2,"ghostWhisper","From Mochi    Trust    Ollie");
        book.Attach(sample);
        return sample;
    }
    static View GalleryEditFixture(View live,bool opening=false){
        long time=10000;
        var demo=new GalleryMatch(live.actors[0],new Random(812),()=>time);
        var view=demo.Step(-1);
        void Choose(string key){
            int action=Array.IndexOf(view.options,key);
            Expect(action>=0,"Missing timed claim action "+key);
            view=demo.Step(action);
        }
        Choose("Guided pace");
        Choose("12 players");
        if(opening){
            time+=15000;
            view=demo.Step(-2);view.poll=false;
            return view;
        }
        time+=30000;
        view=demo.Step(-2);
        Choose("Add 30 seconds");
        time+=142000;
        view.draft="Check the date on the receipt.";
        Choose("Share claim");
        view.draft=string.Join("\n",Enumerable.Repeat("Compare the dates.",9));
        view.poll=false;
        return view;
    }
    static View GalleryCardFixture(View live){
        var note=new GalleryQuestion();
        note.Write("Which stamp identifies the maker?");
        var exhibit=new GalleryExhibit(0,"PRACTICE"){
            question=note,card=new GalleryDossier(false,Enumerable.Range(1,11).ToArray(),new string[12])
        };
        exhibit.card.Select(11);
        return new View{game="gallery",title="GALLERY    /    SAMPLE",phase="Sample dossier",refreshPrivate=true,
            activity=exhibit,actors=live.actors,names=live.names,options=Array.Empty<string>(),
            secret="Sample clue    /    Workshop ledger\nThe maker recorded two deliveries in April."};
    }
    static bool IsGallerySample(string key)=>key=="gallery-opening"||key=="gallery-edit"||key=="gallery-dossier"||key=="gallery-before"||key=="gallery-calm"||
        key=="gallery-quiet"||key=="gallery-paper";
    static int FlightTime(string key)=>key switch{
        "train-walk"=>1450,"train-load"=>2850,"train-fuse"=>4200,"train-fire"=>4800,
        "train-flight"=>5270,"train-space"=>6300,"train-reveal"=>7500,"train-calm"=>7500,_=>-1
    };
    static bool IsTrainSample(string key)=>key=="train-quests"||key=="train-awards"||FlightTime(key)>=0||key=="train-sealed"||key=="train-open"||key=="train-pick"||key=="train-runoff";
    static View TrainSample(View live,string key){
        int age=FlightTime(key);
        bool hidden=key=="train-sealed"||age>=0;
        string[] names=live.names.Select(n=>n.Replace(" OUT","")).ToArray();
        if(key=="train-quests"){
            var questEntries=names.Select((player,i)=>new TrainQuestRow{
                player=player,key=i%2==0?"clean":"hunter",count=i%2==0?1:0
            }).ToArray();
            return new View{game=live.game,title=live.title,phase="Side quests",train=true,
                names=names,actors=live.actors,options=new[]{"Back"},detail="6 / 12 completed",
                activity=TrainJourney.QuestBoard.From(questEntries)};
        }
        if(key=="train-awards"){
            return new View{game=live.game,title=live.title,phase="Journey awards",train=true,
                names=names,actors=live.actors,options=new[]{"Back"},
                activity=new TrainAwards(names[0]+", "+names[3],names[4],"No award"),
                detail="THIS TABLE    /    2 journeys\n"+string.Join("\n",names.Select((n,i)=>
                    n+"    "+(i<4?2:1)+" wins    Eye "+(i==0||i==3?1:0)+"    Liar "+(i==4?1:0)+"    Guardian 0"))};
        }
        if(key=="train-pick"||key=="train-runoff"){
            bool first=key=="train-pick";
            var vote=new TrainVote(first?Enumerable.Range(0,names.Length).ToArray():new[]{2,7},first);
            var options=new List<string>();
            foreach(int i in vote.seats){
                options.Add(names[i]);
                if(first)options.Add("Double "+names[i]);
            }
            options.AddRange(new[]{"Skip","React","Write letter","Pin suspect"});
            if(first)vote.Toggle();
            vote.Select(first?11:TrainVote.Skip);
            return new View{game=live.game,title=live.title,phase=first?"Vote":"Runoff",train=true,
                names=names,actors=live.actors,detail=first?"Time left    32s":"Only tied travellers enter the runoff.",
                activity=vote,options=options.ToArray()};
        }
        var rows=names.Select((name,i)=>(name,i==0?"Skip":names[1],i==2?2:1)).ToArray();
        return new View{game=live.game,title=live.title,phase="Ballot result",train=true,
            names=names,actors=live.actors,detail=hidden?"Votes open in the final journey log.":"Highest vote total.",
            activity=new TrainBallot(names[1]+" removed",hidden?null:rows,age>=7000?"Saboteur":hidden?null:"Good",
                age<0?null:new TrainDeparture(1,()=>age,0)),
            options=new[]{"Continue","React","Write letter"}};
    }
    static bool IsJokerPrivateSample(string key)=>key=="joker-slide"||key=="joker-landing"||key=="joker-watch"||key=="joker-got"||key=="joker-lost"||key=="joker-flip"||key=="joker-calm";
    static bool IsHuntSample(string key)=>key.StartsWith("hunt-")&&key!="hunt-setup"&&key!="hunt-result";
    // The player check can visit one game on its own: ARCADE_ONLY=grand-con.
    static string onlyRoute;
    static bool IsBombSample(string key)=>key=="bomb-ring"||key=="bomb-holding"||key=="bomb-stands"||key=="bomb-circus"||key=="bomb-jump";
    static bool IsJokerSample(string key)=>key=="joker-final"||key=="joker-pairs"||key=="joker-recent"||IsJokerPrivateSample(key);
    // Only simulated deals can populate the private screenshot fixtures.
    static View JokerPrivateFixture(View live,string key){
        for(int seed=0;seed<32;seed++){
            var round=new JokerRound(live.names.Length,new System.Random(201+seed));
            while(round.Loser<0&&round.Turn<500){
                var rank=round.Draw(round.BotPick());
                if(round.Loser>=0)break;
                if(key=="joker-landing"&&rank==null)continue;
                JokerSlide slide=null;
                if(key=="joker-slide"){
                    if(round.LocalDraw.HasValue||!round.CanMove||round.Hands[0].Count!=3)continue;
                    long ms=0;
                    var before=round.Hands[0].ToArray();
                    round.Move(0,2);
                    slide=new JokerSlide(before,round.Hands[0],()=>ms,null);
                    ms=77;
                }else if(key=="joker-watch"){
                    if(round.Hands[0].Count!=0||round.Hands.Count(h=>h.Count>0)<=JokerLocalTable.Rows)continue;
                }else if(round.Hands[0].Count==0||!round.LocalDraw.HasValue||
                    round.LocalDraw.Value.received!=(key!="joker-lost"))continue;
                if((key=="joker-flip"||key=="joker-calm")&&!round.Hands[0].Contains(round.LocalDraw.Value.card))continue;
                return new View{game=live.game,title=live.title,phase="Practice",detail="",names=live.names,
                    actors=live.actors,active=round.Taker,activity=new JokerLocalTable(round){slide=slide},
                    drawNotice="Practice draw",drawNumber=round.Turn,sourceSeat=-1,targetSeat=key=="joker-landing"?0:-1,
                    pairRank=key=="joker-landing"?rank:null,
                    hiddenCount=round.Taker==0?round.Hands[round.Source].Count:0,
                    cards=round.Hands[0].Select(c=>c=="JK"?c:c.Substring(1)+c[0]).ToArray(),
                    options=Array.Empty<string>(),selected=-1,shuffleAction=-1};
            }
        }
        throw new InvalidOperationException("Missing Last Laugh privacy sample");
    }
    static View JokerFixture(View live,string key){
        if(IsJokerPrivateSample(key))return JokerPrivateFixture(live,key);
        var round=new JokerRound(live.names.Length,new System.Random(723));
        while(round.Loser<0&&round.Turn<2000)round.Draw(round.BotPick());
        Expect(round.Loser>=0,"Joker fixture did not finish");
        var scores=new int[live.names.Length];
        scores[round.Loser]=1;
        var result=new JokerFinal(round,scores,new JokerBook());
        if(key=="joker-pairs")result.book.page=0;
        if(key=="joker-recent")result.book.Toggle();
        return new View{game=live.game,title=live.title,phase="Results",detail="",names=live.names,
            actors=live.actors,active=round.Loser,activity=result,drawNotice="Final draw",
            sourceSeat=-1,targetSeat=-1,options=new[]{"Seats","Deal again","Draw history","Rearrange"}};
    }
    const int FrameOnly=int.MinValue;
    static float DragProfile(FittingDrag drag){
        Expect(drag.Begin(300,210,0,3),"Could not grab model");
        bool moved=drag.Move(300+FittingDrag.Width*5/16,3,out float yaw);
        Expect(moved&&Math.Abs(yaw+Math.PI/2)<.0001,"Incorrect rotation");
        Expect(!drag.Retain(4,false)&&!drag.Move(720,3,out _),"Rotation survived a replaced finger");
        return yaw;
    }
    static bool ChangedPreview(byte[] before,byte[] after){
        if(before==null||after==null||before.Length!=after.Length||before.Length%3!=0)return false;
        int changed=0;
        for(int i=0;i<before.Length;i+=3){
            int delta=0;
            for(int c=i;c<i+3;c++)delta+=Math.Abs(before[c]-after[c]);
            if(delta>30)changed++;
        }
        return changed>before.Length/3000;
    }
    // An isolated visual fixture, never fed back into the match or its scoring.
    static bool IsStrike(string sample)=>sample.StartsWith("clash-")||sample.StartsWith("dragon-")||sample.StartsWith("eagle-")||sample.StartsWith("thunder-")||sample.StartsWith("kraken-")||sample.StartsWith("cards-")||sample.StartsWith("wolf-")||sample.StartsWith("kitsune-")||sample.StartsWith("katana-")||sample.StartsWith("blackhole-")||sample.StartsWith("ninja-")||sample.StartsWith("shark-")||sample.StartsWith("meteors-")||sample.StartsWith("swords-")||sample.StartsWith("hammer-")||sample.StartsWith("ice-")||sample.StartsWith("cannon-")||sample.StartsWith("comet-")||sample.StartsWith("saucer-");
    static View StrikeFixture(View live,string sample){
        if(sample.StartsWith("clash-")){
            int tiedRound=sample switch {"clash-wolf"=>3,"clash-katana"=>2,"clash-ice"=>1,_=>4};
            string[][] tied={new[]{"8C"},new[]{"8D"},new[]{"8H"},new[]{"8S"}};
            var draw=CrownRules.Evaluate(0,tied);
            var duel=new CrownShowdown(tiedRound,0,draw,tied,new[]{"Skip","Skip","Skip","Skip"});
            Expect(duel.clash!=null&&duel.clash.pair==4-tiedRound&&duel.tier==0,"Tie fixture");
            return new View{game=live.game,title="CROWN CLASH    /    VISUAL CHECK",phase="High card   /   Tie",
                names=live.names,actors=live.actors,activity=duel,hits=draw.losers,champions=Array.Empty<int>(),
                active=-1,options=new[]{"Reveal next row"}};
        }
        var (round,style,label)=sample.Split('-')[0] switch {
            "hammer"=>(5,"fist","Titan hammer"),
            "ice"=>(16,"ice","Ice lance"),
            "swords"=>(14,"swords","Sword volley"),
            "saucer"=>(2,"ufo","Orbital strike"),
            "dragon"=>(7,"dragon","Dragon"),
            "eagle"=>(18,"eagle",sample=="eagle-sky"?"Sky Eagle":sample=="eagle-phoenix"?"Phoenix Hawk":"Solar Thunderbird"),
            "thunder"=>(11,"thunder",sample=="thunder-cloud"?"Storm cloud":sample=="thunder-twins"?"Supercell":"Skyfall"),
            "kraken"=>(3,"kraken",sample=="kraken-abyss"?"Abyssal Kraken":sample=="kraken-coral"?"Coral Empress":"Eldritch Leviathan"),
            "cards"=>(10,"cards",sample=="cards-ace"?"Winged Ace":sample=="cards-crown"?"Royal Crown":"Sovereign Joker"),
            "wolf"=>(17,"wolf",sample=="wolf-frost"?"Frostfang":sample=="wolf-blood"?"Bloodmoon":"Eclipse Fenrir"),
            "kitsune"=>(6,"kitsune","Celestial foxfire"),
            "katana"=>(13,"katana","Crossing blades"),
            "blackhole"=>(12,"blackhole","Supermassive singularity"),
            "ninja"=>(1,"ninja","Phantom blades"),
            "shark"=>(17,"shark","Leviathan"),
            "meteors"=>(15,"meteors","Meteor shower"),
            "comet"=>(4,"comet","Supernova"),
            "cannon"=>(9,"cannon","Imperial siege"),
            _=>throw new InvalidOperationException("Unknown fixture")
        };
        bool twins=sample=="dragon-coil"||sample=="meteors-twins"||sample=="meteors-first"||sample=="meteors-second"||sample=="wolf-blood"||sample=="cards-crown"||sample=="kraken-coral"||sample=="thunder-twins"||sample=="eagle-phoenix";
        bool solo=sample=="dragon-rise"||sample=="wolf-frost"||sample=="cards-ace"||sample=="kraken-abyss"||sample=="thunder-cloud"||sample=="eagle-sky";
        string[][] hands={new[]{"AS"},new[]{solo?"KH":"AH"},new[]{twins||solo?"8D":"AD"},new[]{"3C"}};
        int row=style=="shark"?3:0;
        if(row==3)hands=new[]{new[]{"AS","AH","AD"},new[]{"KS","KH","KD"},
            new[]{"QS","QH","QD"},new[]{"3C","6S","8H"}};
        var result=CrownRules.Evaluate(row,hands);
        var show=new CrownShowdown(round,row,result,hands,new[]{"Skip","Skip","Skip","Skip"});
        Expect(show.style==style&&show.tier==(solo?1:twins?2:3)&&show.targets.SequenceEqual(new[]{3}),"Strike fixture");
        return new View{game=live.game,title="CROWN CLASH    /    VISUAL CHECK",phase=(row==3?"Pattern":"High card")+"    /    "+label,
            names=live.names,actors=live.actors,activity=show,hits=result.losers,champions=result.champions,
            active=3,options=new[]{"Reveal next row"}};
    }
    static bool IsResultSample(string key)=>key=="museum-verdict"||key=="museum-tie"||key=="museum-skip"||
        key=="museum-winners"||key=="museum-roles"||key=="museum-history"||key=="museum-history-zh"||key=="museum-history-zht";
    static bool IsMeetingSample(string key)=>IsResultSample(key)||key=="museum-discussion"||key=="museum-ghost-chat"||key=="museum-voting";
    static View MeetingFixture(View live,string key){
        var looks=Enumerable.Range(0,live.names.Length).Select(i=>(i*5+2)%12).ToArray();
        var present=looks.Select((_,i)=>i!=2).ToArray();
        var v=new View{title=live.title,game=live.game,actors=live.actors,names=live.names,phase="Meeting 1    /    Discussion    /    35s"};
        if(IsResultSample(key)){
            bool tie=key=="museum-tie",skip=key=="museum-skip";
            var record=new MuseumVerdict{
                names=live.names,looks=looks,removed=tie||skip?-1:1,
                call=new MuseumReport{caller=live.names[0],number=1,done=4,total=12},
                messages=new[]{"Finn    /    I was in the lobby."},
                votes=tie||skip?null:new[]{(0,1),(1,3),(2,3),(3,1),(4,1),(5,-1)},
                alignment=tie||skip?null:"Thief",reason=tie?"tie":skip?"skip":"voted",
                groups=tie?new[]{(v.names[1],new[]{0,3,4}),("Skip",new[]{1,2,5})}:
                    skip?new[]{("Skip",new[]{0,1,2,3,4,5})}:
                    new[]{(v.names[1],new[]{0,3,4}),(v.names[3],new[]{1,2}),("Skip",new[]{5})}
            };
            if(key=="museum-verdict"||tie||skip){
                v.phase="The museum has spoken    /    6s";
                v.activity=new MuseumBallots{ledger=record,age=2};
                v.options=Array.Empty<string>();
            }else{
                int page=key=="museum-winners"?0:key=="museum-roles"?1:2;
                v.phase=page==0?"The Museum Is Safe":page==1?"Everyone’s Roles":"The Story of the Heist    /    1 of 1";
                v.detail=page==2?"Meeting 1    /    Emergency meeting    /    Finn removed":"All thieves caught";
                v.activity=new MuseumFinale{page=page,team="staff",meetings=1,looks=looks,result=page==2?record:null,
                    roles=new[]{"Medic","Thief","Staff","Staff","Staff","Staff"}};
                v.champions=new[]{0,2,3,4,5};
                v.options=new[]{"Winners","All roles","Meeting history","Play again"}.Where((_,i)=>i!=page).ToArray();
            }
        }else if(key=="museum-voting"){
            v.phase="Meeting 1    /    Voting    /    18s";
            v.detail="Choose a player or Skip. Votes remain sealed until the verdict.";
            v.activity=new MuseumBallots{eligible=true,looks=looks,choice=v.names[1],
                status=present.Select((active,i)=>!active?"Out":i==0?"Voting":"Sealed").ToArray()};
            v.options=v.names.Where((_,i)=>present[i]).Concat(new[]{"Skip","Seal vote / "+v.names[1]}).ToArray();
        }else{
            bool ghost=key=="museum-ghost-chat";
            present[0]=!ghost;
            v.activity=new MuseumDiscussion{looks=looks,present=present,meeting=1,ghosts=ghost,
                heading=ghost?"Only out players can read this chat.":"You reported Lex in the Lobby    /    4 of 12 jobs",
                lines=ghost?new[]{"You    /    I can still finish my jobs."}:new[]{"Finn    /    I was checking the gallery.","You    /    Who went through the lobby?"}};
            v.draft=ghost?"My next job is in the vault.":"I saw someone near the exit.";
            v.draftLimit=280;
            v.options=ghost?new[]{"Send message","Close chat"}:new[]{"Send message","Suspect Finn","Begin vote"};
        }
        return v;
    }
    static void StageTouch(MuseumTouch pad){
        pad.Clear(true);
        pad.BeginFrame();
        pad.Pointer(1,MuseumTouch.X,MuseumTouch.Y,true,true);
        pad.Pointer(2,600,135,true,true);
        pad.EndFrame();
        pad.BeginFrame();
        pad.Pointer(2,640,155,false,true);
        pad.Pointer(1,MuseumTouch.X+32,MuseumTouch.Y-32,false,true);
        pad.EndFrame();
    }
    static bool IsFloorSample(string key)=>key=="museum-markers"||key=="museum-carry"||(key=="museum-guests"||key=="museum-close")||key.StartsWith("museum-statue-")||key=="museum-touch"||key=="museum-cooldown"||key=="museum-signals"||key=="museum-jobs"||key=="museum-guide"||key=="museum-lit"||key=="museum-blackout"||key=="museum-exhibit"||key=="museum-inspect"||key=="museum-ghost"||key=="museum-cctv";
    static View FloorFixture(View live,string key){
        if(key.StartsWith("museum-statue-")){
            bool pulling=key=="museum-statue-pulling";
            var handle=new MuseumGrip{statue=pulling?1:0,helpers=pulling?2:1,progress=pulling?3000:0};
            handle.Drag(pulling?.95f:.85f,true);
            return new View{game=live.game,title=live.title,phase="Move Statue Together",
                activity=new MuseumFloor{grip=handle,use=0},actors=live.actors,names=live.names,options=new[]{"Leave statue"}};
        }
        var source=(MuseumFloor)live.activity;
        var floor=new MuseumFloor{vision=source.vision,guests=source.guests,center=source.center,route=source.route,jobs=source.jobs,prints=source.prints};
        if(key=="museum-guide"||key=="museum-jobs"){
            floor.choices=source.choices;
            floor.selected=source.selected;
            if(key=="museum-jobs"){
                // Stage one completed station without mutating the practice match.
                floor.choices=(MuseumFloor.Destination[])source.choices.Clone();
                var job=floor.choices[1];
                floor.choices[1]=new MuseumFloor.Destination(job.site,true,job.key,job.title);
                floor.jobs=source.jobs.Where(j=>!j.at.Equals(job.at)).ToArray();
            }
            floor.guidePath=source.guidePath;
            floor.guidance=source.guidance;
            floor.manual=source.manual;
        }else if(key=="museum-cctv"){
            floor.cameraStatus="CCTV    /    Sample    /    + carrying";
            floor.feed=MuseumWorld.Rooms.Select((room,i)=>new MuseumFloor.Guest(
                room.at.Offset(120+40*i,160),live.names[i],i,i==1)).ToArray();
        }else if(key=="museum-touch"||key=="museum-lit"||key=="museum-blackout"||key=="museum-exhibit"){
            bool wall=key=="museum-exhibit";
            floor.center=new MuseumWorld.Point(280,wall?150:300);
            floor.vision=key=="museum-blackout"?110:260;
            floor.route=Array.Empty<MuseumWorld.Point>();
            floor.prints=Array.Empty<(MuseumWorld.Point,float)>();
            floor.guests=new[]{new MuseumFloor.Guest(floor.center,"You",4,!wall,own:true)};
            floor.jobs=wall?new[]{(MuseumWorld.Stations[0].at,"!")}:
                new[]{(MuseumWorld.Stations[6].at,"!"),(MuseumWorld.Crates[0].at,"Deliver")};
        }else if(key=="museum-markers"){
            floor.center=new MuseumWorld.Point(260,150);
            floor.vision=260;
            floor.guests=new[]{new MuseumFloor.Guest(floor.center,"You",4,false,own:true)};
            floor.jobs=new[]{(MuseumWorld.Stations[0].at,"!")};
            floor.guidePath=new[]{MuseumWorld.Stations[0].at};
            floor.guidance="Unlock Display / Lobby";
            floor.route=Array.Empty<MuseumWorld.Point>();
            floor.prints=Array.Empty<(MuseumWorld.Point,float)>();
        }else if(key=="museum-cooldown"){
            floor.center=MuseumWorld.Controls[1].at;
            floor.coolingTarget="Gallery";
            floor.attackWait=15;
            floor.cameraWait=8;
            floor.guests=new[]{new MuseumFloor.Guest(floor.center,"You",4,false,own:true),
                new MuseumFloor.Guest(floor.center.Offset(24,0),floor.coolingTarget,2,false)};
            floor.route=Array.Empty<MuseumWorld.Point>();
            floor.jobs=Array.Empty<(MuseumWorld.Point,string)>();
            floor.prints=Array.Empty<(MuseumWorld.Point,float)>();
        }else if(key=="museum-signals"){
            floor.center=new MuseumWorld.Point(70,240);
            floor.vision=260;
            var victim=floor.center.Offset(130,0);
            floor.impact=new MuseumFloor.Signal(victim,100,true);
            floor.ping=new MuseumFloor.Signal(floor.center.Offset(223,30),60,false);
            floor.route=Array.Empty<MuseumWorld.Point>();
            floor.jobs=Array.Empty<(MuseumWorld.Point,string)>();
            floor.prints=Enumerable.Range(0,4).Select(i=>
                (floor.center.Offset(142+i*9+(i%2==0?-3:3),-26),1f)).ToArray();
            floor.guests=new[]{
                new MuseumFloor.Guest(floor.center,"You",1,false,own:true),
                new MuseumFloor.Guest(victim,"Down",2,false,down:true)
            };
        }else if(key=="museum-guests"||key=="museum-close"){
            floor.center=new MuseumWorld.Point(280,300);
            floor.vision=260;
            floor.prints=Array.Empty<(MuseumWorld.Point,float)>();
            floor.guests=new[]{
                new MuseumFloor.Guest(floor.center,"You",0,false,own:true),
                new MuseumFloor.Guest(floor.center.Offset(-45,-90),"Walk",6,false,moving:true),
                new MuseumFloor.Guest(floor.center.Offset(0,key=="museum-close"?-25:-90),"Carrier",3,true),
                new MuseumFloor.Guest(floor.center.Offset(45,-90),"Rest",11,false,down:true)
            };
        }else if(key=="museum-carry"){
            floor.center=new MuseumWorld.Point(280,300);
            floor.vision=260;
            floor.guests=new[]{new MuseumFloor.Guest(floor.center,"You",2,true,own:true)};
        }else if(key=="museum-ghost"){
            floor.center=new MuseumWorld.Point(280,250);
            floor.guests=new[]{
                new MuseumFloor.Guest(floor.center.Offset(-90,0),"Down",3,false,down:true),
                new MuseumFloor.Guest(floor.center,"You",3,false,own:true,ghost:true),
                new MuseumFloor.Guest(floor.center.Offset(90,0),live.names[2],6,true,ghost:true)
            };
        }
        return new View{game=live.game,title=live.title,phase="Museum    /    Visual check",detail=live.detail,
            activity=floor,map=live.map,actors=live.actors,names=live.names,options=new[]{"Sample"}};
    }
    static OfflineRoom OutfitFixture(string avatar,int slot){
        var owned=new OfflineRoom(new[]{GearCatalog.Items[slot].id});
        var view=owned.Step(6);
        for(int i=0;view.actors[0]!=avatar&&i<view.options.Length;i++)view=owned.Step(1);
        Expect(view.actors[0]==avatar,"Expected a free practice character");
        owned.Step(2);
        Expect(owned.SetAccessory(slot),"Fixture rejected owned item");
        return owned;
    }
    static IEnumerable<int> Scenario(Func<View> current,Action<string> capture,Action<string> pose){
        View Read(){
            var v=current();
            Expect(v!=null&&v.options!=null&&(v.options.Length>0||v.poll||(v.activity as GalleryExhibit)?.card?.forging==true),"No interactive view");
            Expect(v.actors?.Length>0&&v.names?.Length==v.actors.Length,"Invalid seats in "+v.game);
            Expect(v.options.All(s=>!string.IsNullOrWhiteSpace(s)),"Empty action in "+v.game);
            return v;
        }
        int Forge(){
            var card=((GalleryExhibit)Read().activity).card;
            Expect(card!=null&&card.forging&&card.Select(card.targets[0])&&card.Confirm(),"Missing private change");
            return -2;
        }
        int Choose(string label){
            var v=Read();
            int slot=Array.IndexOf(v.options,label);
            Expect(slot>=0,"Missing "+label+" in "+v.game+" / "+v.phase);
            return slot;
        }
        var first=Read();
        Expect(first.game=="arcade"&&first.routes?.Length==6,"Missing arcade");
        foreach(string key in new[]{"language-zh","language-zht"}){
            pose(key);
            yield return FrameOnly;
            capture(key);
            Expect(Read()==first&&Choose("Crown Clash")==0&&Choose("Characters")==6,"Language changed route order");
        }
        foreach(var (group,name,id) in new[]{("Characters","Cat","cat"),("Shop","Ghost","ghost"),("Royal Shop","Star Witch","witch")}){
            yield return Choose(group);
            yield return Choose(name);
            var fitting=Read();
            Expect(fitting.fitting>0&&fitting.actors[0]==id,"Wrong fitting model for "+id);
            Expect(fitting.options.Contains("Equip")==(group=="Characters"),"Unexpected access for "+id);
            foreach(string sample in new[]{"idle","profile","walk-a","walk-b","jump-a","jump-b","celebrate","compare","close"}){
                if(id=="witch"&&sample=="compare")break;
                pose(sample);
                yield return FrameOnly;
                capture("fitting-"+id+"-"+sample);
            }
            if(id=="cat")foreach(var item in GearCatalog.Items){
                string key="gear-"+item.id;
                pose(key);
                yield return FrameOnly;
                capture(key);
                Expect(Read()==fitting&&Read().actors[0]==id,"Accessory changed character");
            }
            foreach(string item in id=="cat"?new[]{"hat"}:id=="ghost"?new[]{"shades","firewing"}:new[]{"halo"}){
                if(item=="firewing")yield return Choose("Dragon");
                var currentFit=Read();
                string key="wear-"+currentFit.actors[0]+"-"+item;
                pose(key);
                yield return FrameOnly;
                capture(key);
                Expect(Read()==currentFit,"Try-on changed character");
                if(item=="hat")foreach(string step in new[]{"takeoff","peak"}){
                    string sample=key+"-"+step;
                    pose(sample);
                    yield return FrameOnly;
                    capture(sample);
                    Expect(Read()==currentFit,"Jump changed character");
                }
            }
            yield return -3;
            Expect(Read().actors[0]==first.actors[0],"Preview equipped "+id);
        }
        yield return Choose("Characters");
        yield return Choose("Next");
        string avatar=Read().actors[0];
        Expect(avatar!=first.actors[0],"Selection did not change");
        yield return Choose("Equip");
        foreach(string group in new[]{"Shop","Royal Shop"}){
            yield return Choose(group);
            Expect(!Read().options.Contains("Equip"),"Restricted character can be equipped");
            yield return -3;
        }
        Expect(Read().actors[0]==avatar,"Preview changed equipment");
        capture("arcade");
        foreach(string route in new[]{"crown-clash","last-train","bridge","last-laugh","grand-con","gallery"}){
            if(onlyRoute!=null&&route!=onlyRoute)continue;
            var home=Read();
            int slot=Array.IndexOf(home.routes,route);
            Expect(slot>=0,"No route for "+route);
            yield return slot;
            var v=Read();
            Expect(v.arcade&&v.game==route&&v.actors[0]==avatar,"Route or avatar mismatch in "+route);
            pose("outfit-"+route);
            yield return FrameOnly;
            capture("outfit-"+route);
            if(route=="bridge"){
                pose("outfit-bridge-shuffled");
                yield return FrameOnly;
                capture("outfit-bridge-shuffled");
            }
            foreach(string key in new[]{"example-retry-"+route,"guide-zh-"+route,"guide-zht-"+route,"example-solved-"+route}){
                pose(key);
                yield return FrameOnly;
                capture(key);
            }
            Expect(PracticeTip(v)!=null,"Missing initial hint for "+route);
            pose("hint-"+route);
            yield return FrameOnly;
            capture("hint-"+route);
            // Live practice polls can refresh the deal while the guide is open.
            var beforeLeave=Read();
            pose("leave-"+route);
            yield return FrameOnly;
            capture("leave-"+route);
            Expect(Read()==beforeLeave,"Cancelling leave changed the practice view");
#if UNITY_5_3_OR_NEWER
            // The modal was dismissed after rendering. Capture the table on the next frame.
            yield return FrameOnly;
#endif
            switch(route){
                case "crown-clash":
                    var dealtCards=((CrownArrange)Read().activity).pocket;
                    Expect(dealtCards.Length==7&&Read().cards.All(c=>c==null),"Expected a separate unplaced hand");
                    capture("crown-pocket");
                    for(int i=0;i<7;i++){
                        var tap=(CrownArrange)Read().activity;
                        Expect(tap.Begin(7,262,605,0,21)&&tap.Point(7,262,605,.1f,21,true),"Cannot tap hand");
                        yield return -2;
                        Expect(Read().cards[i]==dealtCards[i],"Placement skipped an empty slot");
                    }
                    for(int repeat=0;repeat<2;repeat++){
                        var gesture=(CrownArrange)Read().activity;
                        Expect(gesture.Begin(0,199,450,0,21),"Cannot press high card");
                        yield return -2;
                        Expect(Read().activity==gesture&&gesture.Point(6,1081,450,.2f,21,true),"Interrupted swap");
                        yield return -2;
                        Expect(Read().cards[0]==dealtCards[repeat==0?6:0]&&Read().cards[6]==dealtCards[repeat==0?0:6]
                            &&Read().selected==-1,"Wrong hand after drag");
                    }
                    yield return Choose("Auto arrange");
                    Expect(Read().cards?.Length==7,"Incomplete deal");
                    capture(route);
                    yield return Choose("Lock hand");
                    Expect(Read().activity is CrownCalls calls&&calls.current==0&&Read().hits==null,"Calls exposed results");
                    capture("crown-calls");
                    Expect(((CrownCalls)Read().activity).Pick(3,2),"Cannot pick the last row first");
                    yield return -2;
                    Expect(((CrownCalls)Read().activity).Pick(2,CrownCalls.Skip),"Cannot skip row three");
                    yield return -2;
                    Expect(Read().activity is CrownCalls grid&&grid.decided==2&&grid.current==0&&
                        grid.targets.SequenceEqual(new[]{-2,-2,-1,2})&&Read().hits==null&&Read().cards==null,"Out-of-order calls");
                    capture("crown-grid");
                    Expect(((CrownCalls)Read().activity).Pick(2,CrownCalls.Skip),"Cannot undo skip");
                    yield return -2;
                    Expect(Read().activity is CrownCalls undone&&undone.current==2&&undone.decided==1&&
                        undone.targets[3]==2&&undone.remaining<=undone.duration,"Clearing skip changed another call");
                    Expect(((CrownCalls)Read().activity).Pick(3,CrownCalls.Skip),"Cannot replace last call");
                    yield return -2;
                    yield return Choose(Read().names[1]);
                    for(int i=1;i<3;i++)yield return Choose("Skip call");
                    if(Read().options.Contains("Reveal now"))yield return Choose("Reveal now");
                    Expect(Read().hits!=null&&Read().champions!=null,"Crown reveal missing");
                    Expect(Read().activity is CrownShowdown show&&show.targets.SequenceEqual(Read().hits.Take(3))&&
                        show.predictions[0]==Read().names[1],"Wrong call or strike targets");
                    capture("crown-showdown");
                    pose("calls-first");
                    yield return FrameOnly;
                    capture("calls-first");
                    foreach(string sample in new[]{"swords-fan","swords-impact","swords-reduced","hammer-charge","hammer-rebound","hammer-crush","hammer-reduced",
                        "ice-draw","ice-frozen","ice-shatter","ice-reduced","cannon-fuse","cannon-opening","cannon-final","cannon-impact","cannon-reduced",
                        "saucer-scan","saucer-lift","saucer-impact","saucer-reduced",
                        "comet-approach","comet-first","comet-blast","comet-reduced",
                        "meteors-shower","meteors-twins","meteors-first","meteors-second","meteors-impact","meteors-reduced",
                        "clash-dragon","clash-wolf","clash-katana","clash-ice","clash-impact","clash-hands","clash-settled","clash-reduced",
                        "dragon-rise","dragon-coil","dragon-charge","dragon-launch","dragon-impact","dragon-climb","dragon-reduced",
                        "eagle-sky","eagle-phoenix","eagle-dive","eagle-bank","eagle-talons","eagle-climb","eagle-reduced",
                        "thunder-cloud","thunder-twins","thunder-overlap","thunder-pillar","thunder-release","thunder-arcs","thunder-reduced",
                        "kraken-rise","kraken-abyss","kraken-coral","kraken-squeeze","kraken-impact","kraken-sink","kraken-reduced",
                        "cards-ace","cards-crown","cards-orbit","cards-slam","cards-impact","cards-fade","cards-reduced",
                        "wolf-frost","wolf-blood","wolf-lunge","wolf-bite","wolf-claws","wolf-fade","wolf-reduced",
                        "kitsune-leap","kitsune-orbit","kitsune-fire","kitsune-impact","kitsune-fade","kitsune-reduced",
                        "katana-draw","katana-split","katana-cross","katana-hold","katana-release","katana-reduced",
                        "blackhole-open","blackhole-pull","blackhole-collapse","blackhole-impact","blackhole-reduced",
                        "ninja-cast","ninja-lock","ninja-cross","ninja-slash","ninja-reduced",
                        "shark-fins","shark-breach","shark-first","shark-second","shark-last","shark-dive","shark-reduced"}){
                        pose(sample);
                        yield return FrameOnly;
                        capture(sample);
                    }
                    for(int i=0;i<3;i++)yield return Choose("Reveal next row");
                    yield return Choose("Standings");
                    pose("calls-final");
                    yield return FrameOnly;
                    capture("calls-final");
                    var board=((CrownCallSheet)Read().activity).board;
                    Expect(board.deals==1&&board.order.Length==4&&board.ranks[0]==1,"Missing Crown session");
                    pose("crown-standings");
                    yield return FrameOnly;
                    capture("crown-standings");
                    pose("crown-session");
                    yield return FrameOnly;
                    capture("crown-session");
                    yield return Choose("Deal again");
                    Expect(Read().activity is CrownArrange cleanHand&&cleanHand.source==-1&&!cleanHand.submitted,"Stale call sheet after redeal");
                    Expect(Read().cards?.Length==7,"Redeal failed");
                    break;
                case "last-train":
                    yield return Choose("Inspector");
                    Expect(Read().secret.StartsWith("Inspector")&&Read().train,"Missing private role");
                    yield return 0;
                    Expect(Read().phase=="Morning roll call","No morning");
                    yield return -3;
                    yield return Choose("Last Train");
                    yield return Choose("Shared night");
                    yield return Choose("12 travellers");
                    yield return Choose("Steward");
                    var boardingCard=Read().secret;
                    Expect(boardingCard.Contains("Side quest")&&!Read().detail.Contains("Side quest"),"Quest privacy");
                    var notebook=Read().notebook;
                    Expect(notebook!=null&&Read().refreshPrivate&&notebook.Person(11).text=="","Missing fresh private notes");
                    foreach(string sample in new[]{"train-quest","train-notebook","train-sketch","train-reports"}){
                        pose(sample);
                        yield return FrameOnly;
                        capture(sample);
                    }
                    Expect(Read().notebook==notebook&&notebook.Person(11).text==""&&Read().secret==boardingCard,"Sample entered practice");
                    yield return Choose("Roles This Journey");
                    Expect(Read().secret==null&&Read().notebook==null&&Read().activity is TrainManifest manifest&&
                        manifest.groups.Select(g=>g.Sum(item=>item.count)).SequenceEqual(new[]{6,3,3}),
                        "Unsafe or incorrect boarding list");
                    foreach(string sample in new[]{"roles-en","roles-zh","roles-zht"}){
                        pose(sample);
                        yield return FrameOnly;
                        capture(sample);
                    }
                    yield return Choose("Back");
                    Expect(Read().phase=="Boarding"&&Read().secret==boardingCard,"Changed boarding card");
                    yield return Choose("Walk every visit");
                    yield return Choose("Walk corridor");
                    yield return Choose("Step right");
                    Expect(Read().activity is TrainPatrol aisle&&!aisle.inside&&aisle.door==1&&aisle.bays.Length==7,"Wrong patrol door");
                    capture("train-aisle");
                    yield return Choose("Enter cabin");
                    Expect(Read().activity is TrainPatrol cabin&&cabin.inside&&!cabin.empty&&cabin.figures.Length==0,"Cabin leaked movement");
                    Expect(Read().notebook==notebook,"Cabin changed private notebook");
                    capture("train-cabin");
                    yield return Choose("Pill Ollie");
                    yield return Choose("Continue");
                    Expect(Read().phase=="Morning roll call"&&Read().actors.Length==12,"Shared night did not resolve");
                    capture(route);
                    Expect(Read().secret.Contains("PUBLIC RECORD")&&Read().secret.Contains("Night 1    "),"Missing public night record");
                    foreach(string sample in new[]{"train-quests","train-awards","train-pick","train-runoff","train-open","train-sealed","train-walk",
                        "train-load","train-fuse","train-fire","train-flight","train-space","train-reveal","train-calm"}){
                        pose(sample);
                        yield return FrameOnly;
                        capture(sample);
                    }
                    break;
                case "bridge":
                    yield return Choose("Turn    60s");
                    yield return Choose("Turn    90s");
                    Expect(Read().options.Contains("No time limit"),"Bridge clock setting");
                    yield return Choose("Paced bots");
                    yield return Choose("2 deals");
                    Expect(Read().activity is BridgeTable bridge&&bridge.hand.Length==13&&bridge.cards.Length==0,"Bridge failed to deal");
                    Expect(((BridgeTable)Read().activity).auction[0]=="...","Missing opening bidder");
                    capture(route);
                    var bidDraft=((BridgeTable)Read().activity).choice;
                    bidDraft.Level(7);
                    bidDraft.Select("7N");
                    yield return -2;
                    Expect(((BridgeTable)Read().activity).choice==bidDraft&&bidDraft.index==Choose("7NT"),"Bridge bid draft");
                    capture("bridge-bid");
                    yield return bidDraft.index;
                    Expect(((BridgeTable)Read().activity).auction.SequenceEqual(new[]{"7NT","Pass","Pass","Pass"}),"Closing bids");
                    var callTable=(BridgeTable)Read().activity;
                    Expect(callTable.highCell==0&&callTable.HighSeat==callTable.declarer,"Contract lost after passes");
                    Expect(callTable.choice.index==-1,"Bid persisted into partner selection");
                    callTable.choice.Select(callTable.hand[0]);
                    yield return -2;
                    Expect(((BridgeTable)Read().activity).choice==callTable.choice&&callTable.choice.index==Choose(Read().cards[0]),"Solo preview");
                    capture("bridge-call");
                    yield return callTable.choice.index;
                    Expect(Read().activity is BridgeTable play&&play.auction==null&&play.tricks.Sum()==0&&
                        play.scores.Sum()==0&&Read().handActions.Length==13,"Bridge opening lead");
                    var leadTable=(BridgeTable)Read().activity;
                    Expect(leadTable.choice.index==-1&&leadTable.choice.Tap(leadTable.hand[0])==-1,"Premature lead");
                    yield return -2;
                    Expect(((BridgeTable)Read().activity).choice==leadTable.choice&&leadTable.choice.index==0,"Lead selection");
                    Expect(leadTable.target==13&&leadTable.remaining==13&&leadTable.declarerWon==null&&
                        leadTable.defendersWon==null&&Read().secret.Contains("You called your own card"),"Solo totals disclosed");
                    var liveLead=Read();
                    capture("bridge-lead");
                    foreach(string sample in new[]{"bridge-flight","bridge-calm","bridge-progress"}){
                        pose(sample);
                        yield return FrameOnly;
                        capture(sample);
                    }
                    Expect(Read()==liveLead,"Collection fixture replaced the live deal");
                    yield return leadTable.choice.Tap(leadTable.hand[0]);
                    for(int remaining=12;Read().activity is BridgeTable;remaining--){
                        Expect(remaining>0&&Read().handActions.Any(i=>i>=0),"Stalled bridge hand");
                        yield return Read().handActions.First(i=>i>=0);
                    }
                    Expect(Read().activity is BridgeResults result&&!result.final&&result.deal.target==13&&
                        result.deal.roles[0]=="Solo declarer"&&result.deal.number==1&&
                        result.ReviewAction(1)==Choose("Review deal 1"),"Missing solo result");
                    capture("bridge-result");
                    yield return Choose("Review deal 1");
                    Expect(Read().activity is BridgeReview book&&book.Current.roles[0]=="Solo declarer"&&
                        book.Current.hands.SelectMany(h=>h).Distinct().Count()==52,"Missing review hands");
                    capture("bridge-review");
                    pose("bridge-history");
                    yield return FrameOnly;
                    capture("bridge-history");
                    yield return Choose("Back");
                    yield return Choose("Next deal");
                    Expect(Read().activity is BridgeTable nextBridge&&nextBridge.choice?.past?.Count==1&&
                        nextBridge.choice.past.Current.number==1,"Missing past deal or live cards disclosed");
                    break;
                case "last-laugh":
                    foreach(int size in new[]{3,10}){
                        if(size==10){
                            yield return -3;
                            yield return Array.IndexOf(Read().routes,route);
                        }
                        yield return Choose(size+" players");
                        var seating=(JokerMove)Read().activity;
                        var previous=Read().names;
                        Expect(seating.Begin(1,0,0,0),"Seat touch failed");
                        seating.Track(10,0);
                        Expect(!seating.Retain(0,true)&&!seating.Drop(size-1),"Canceled touch swapped seats");
                        yield return JokerMove.Commit;
                        Expect(Read().names.SequenceEqual(previous)&&Read().selected<0,"Canceled seat changed the roster");
                        seating=(JokerMove)Read().activity;
                        Expect(seating.Begin(1,0,0),"Seat drag failed");
                        seating.Track(10,0);
                        Expect(seating.Drop(size-1),"Seat drop rejected");
                        yield return JokerMove.Commit;
                        Expect(Read().names[size-1]==previous[1]&&Read().names[1]==previous[size-1]&&
                            Read().actors[0]==avatar,"Seat swap or avatar changed");
                        var swap=(JokerMove)Read().activity;
                        var order=Read().names;
                        Expect(swap.Begin(0,0,0),"Local seat locked");
                        swap.Track(30,10);
                        Expect(swap.Drop(1),"Local seat drop failed");
                        yield return JokerMove.Commit;
                        Expect(((JokerMove)Read().activity).SeatNumber(0)==2&&Read().actors[0]==avatar&&
                            Read().names[0]=="You"&&Read().names[size-1]==order[1],"Seat rotation lost player");
                        if(size==3){
                            var beforeResize=Read();
                            Expect(!beforeResize.options.Contains("Remove bot"),"Below minimum table size");
                            yield return Choose("Add bot");
                            Expect(Read().names.Length==4&&Read().actors[0]==avatar&&
                                Read().options.Take(5).SequenceEqual(new[]{"Deal","Shuffle","Add bot","Remove bot","Back"}),
                                "Incorrect seating controls");
                            capture("joker-bots");
                            yield return Choose("Remove bot");
                            Expect(Read().names.SequenceEqual(beforeResize.names)&&Read().actors.SequenceEqual(beforeResize.actors)&&
                                ((JokerMove)Read().activity).SeatNumber(0)==2,"Table changed after removing extra bot");
                        }else{
                            Expect(!Read().options.Contains("Add bot"),"Above maximum table size");
                            yield return Choose(Read().names[9]);
                            Expect(Read().selected==9,"Missing seat highlight");
                            capture("joker-seating");
                            yield return Choose("Cancel");
                            Expect(Read().selected<0,"Stale seat selection");
                        }
                        yield return Choose("Shuffle");
                        yield return Choose("Deal");
                        var table=Read();
                        Expect(table.names.Length==size&&table.poll&&table.activity is JokerCircle,"Missing Last Laugh seats");
                        var circle=(JokerCircle)table.activity;
                        Expect(circle.counts.Length==size&&circle.counts.Sum()+2*circle.total==53&&
                            circle.counts[0]==table.cards.Length&&circle.taker==table.active&&
                            circle.source!=circle.taker&&circle.counts[circle.source]>0,"Last Laugh circle counts");
                        capture(size==3?"last-laugh-three":route);
                    }
                    foreach(string sample in new[]{"joker-slide","joker-landing","joker-flip","joker-calm","joker-got","joker-lost","joker-watch","joker-final","joker-pairs","joker-recent"}){
                        pose(sample);
                        yield return FrameOnly;
                        capture(sample);
                    }
                    // Joker Bomb, the new Last Laugh: the test ring with four runners, then the circus with ten.
                    yield return -2;
                    yield return -3;
                    yield return Array.IndexOf(Read().routes,route);
                    yield return Choose("Joker Bomb (new)");
                    Expect(Read().game=="joker-bomb"&&Read().actors[0]==avatar,"Missing Joker Bomb setup");
                    Expect(Read().setup is BombSetup{home:true},"Missing Joker Bomb first screen");
                    yield return Choose("Practice");
                    yield return Choose("Remove bot");
                    yield return Choose("Remove bot");
                    capture("bomb-setup");
                    yield return Choose("Arena: Circus");
                    yield return Choose("Start");
                    Expect(Read().activity is BombScene ring&&ring.match.arena.id=="ring"&&ring.match.players.Length==4,"Missing test ring");
                    foreach(string sample in new[]{"bomb-ring","bomb-holding","bomb-stands","bomb-finish"}){
                        pose(sample);
                        yield return sample=="bomb-finish"?-2:FrameOnly;
                        capture(sample=="bomb-finish"?"bomb-result":sample);
                    }
                    Expect(Read().activity==null&&Read().detail.Split('\n').Length==4,"Missing Joker Bomb standings");
                    yield return Choose("Change setup");
                    yield return Choose("Arena: Test ring");
                    foreach(int extra in Enumerable.Range(0,6))yield return Choose("Add bot");
                    yield return Choose("Start");
                    Expect(Read().activity is BombScene tent&&tent.match.arena.id=="circus"&&tent.match.players.Length==10,"Missing circus");
                    foreach(string sample in new[]{"bomb-circus","bomb-jump"}){
                        pose(sample);
                        yield return FrameOnly;
                        capture(sample);
                    }
                    pose("bomb-finish");
                    yield return -2;
                    yield return Choose("Card game");
                    Expect(Read().game==route,"Joker Bomb did not return to the card game");
                    yield return -2;
                    break;
                case "grand-con":
                    // Museum Hide and Seek, the new Grand Con: three test rooms with four players, then the museum with eight.
                    yield return Choose("Museum Hide and Seek (new)");
                    Expect(Read().game=="museum-hide"&&Read().actors[0]==avatar,"Missing Museum Hide and Seek setup");
                    yield return Choose("Two fewer players");
                    capture("hunt-setup");
                    yield return Choose("Start");
                    Expect(Read().activity is HuntScene rooms&&rooms.match.museum.id=="plain"&&rooms.match.players.Length==4,"Missing test rooms");
                    foreach(string sample in new[]{"hunt-rooms","hunt-hidden","hunt-steal","hunt-torch","hunt-alarm","hunt-finish"}){
                        pose(sample);
                        yield return sample=="hunt-finish"?-2:FrameOnly;
                        capture(sample=="hunt-finish"?"hunt-result":sample);
                    }
                    Expect(Read().activity==null&&Read().detail.Split('\n').Length==4,"Missing Museum Hide and Seek tally");
                    yield return Choose("Change setup");
                    yield return Choose("Museum: Test rooms");
                    foreach(int extra in Enumerable.Range(0,2))yield return Choose("Two more players");
                    yield return Choose("Start");
                    Expect(Read().activity is HuntScene night&&night.match.museum.id=="museum"&&night.match.players.Length==8,"Missing museum at night");
                    foreach(string sample in new[]{"hunt-museum","hunt-laser"}){
                        pose(sample);
                        yield return FrameOnly;
                        capture(sample);
                    }
                    pose("hunt-finish");
                    yield return -2;
                    yield return Choose("The Grand Con");
                    Expect(Read().game==route&&Read().phase=="Museum briefing    /    6 players","Museum Hide and Seek did not return to the briefing");
                    foreach(string task in new[]{"Wires","Memory","Scan","Circuit"}){
                        yield return Choose("Practice tasks");
                        yield return Choose(task);
                        var panel=Read().activity as MuseumTasks;
                        Expect(panel!=null&&Read().phase==task,"Missing museum panel "+task);
                        if(task=="Wires"){
                            yield return Choose("Left Diamond");
                            yield return Choose("Right Diamond");
                            Expect(panel.answers.Count(i=>i>=0)==1,"Failed wire connection");
                        }else if(task=="Scan"){
                            var mark=MuseumTasks.Spots[panel.target[0]];
                            Expect(!panel.DragScanner(-1,.4,true)&&!panel.DragScanner(mark.x,mark.y,false),"Scanner accepted external drag");
                            Expect(panel.DragScanner(.5,.5,true)&&panel.DragScanner(mark.x,mark.y,false),"Scanner missed drag");
                            panel.ReleaseScanner();
                            yield return -2;
                            Expect(panel.hits.Count==1,"Missing scan");
                        }else if(task=="Circuit"){
                            int before=panel.answers[0];
                            yield return 0;
                            Expect(panel.answers[0]==(before+1)%4,"Tile failed to rotate");
                        }else yield return Choose("Watch again");
                        capture("museum-"+task.ToLowerInvariant());
                        yield return Choose("Choose task");
                        Expect(Read().phase=="Museum briefing    /    6 players","Practice return");
                    }
                    yield return Choose("90s discussion");
                    Expect(Read().detail.Contains("90 seconds"),"Museum discussion setting");
                    Expect(Read().activity is MuseumBriefing setup&&setup.looks.Length==6&&
                        setup.looks.Distinct().Count()==6&&setup.discussion==90&&setup.medic&&
                        setup.card.look==setup.looks[0],"Museum roster and role");
                    capture("museum-briefing");
                    pose("museum-full");
                    yield return FrameOnly;
                    capture("museum-full");
                    foreach(string script in new[]{"brief-zh","brief-zht"}){
                        pose(script);
                        yield return FrameOnly;
                        capture(script);
                    }
                    yield return Choose("Disable medic");
                    Expect(Read().actors.Distinct().Count()==Read().actors.Length,"Duplicate museum character");
                    yield return Choose("Enable medic");
                    yield return Choose("Enter museum");
                    var map=Read().map;
                    Expect(map!=null&&map.Length>=6,"Missing museum");
                    var directions=(MuseumFloor)Read().activity;
                    directions.requestGuide=Array.FindIndex(directions.choices,c=>c.site==MuseumWorld.Rooms[2]);
                    yield return -2;
                    directions=(MuseumFloor)Read().activity;
                    Expect(directions.manual&&directions.guidance=="Vault"&&directions.route.Length==0&&
                        directions.guidePath.Last().Equals(MuseumWorld.Rooms[2].at.Offset(240,220)),"Vault directions");
                    pose("museum-guide");
                    yield return FrameOnly;
                    capture("museum-guide");
                    pose("museum-jobs");
                    yield return FrameOnly;
                    capture("museum-jobs");
                    Expect(!((MuseumFloor)Read().activity).choices[1].complete,"Fixture completed a live job");
                    ((MuseumFloor)Read().activity).requestGuide=0;
                    yield return -2;
                    Expect(!((MuseumFloor)Read().activity).manual,"Guide reset failed");
                    ((MuseumFloor)Read().activity).target=new MuseumWorld.Point(300,240);
                    yield return -2;
                    Expect(Read().activity is MuseumFloor floor&&floor.route.Length>0&&floor.route.Last().x==300&&floor.route.Last().y==240,"Floor target lost");
                    int gallery=map.Single(tile=>tile.label=="Gallery").actionPlusOne-1;
                    Expect(gallery==Choose("Gallery"),"Map route mismatch");
                    yield return gallery;
                    capture(route);
                    foreach(string locale in new[]{"floor-zh","floor-zht"}){
                        pose(locale);
                        yield return FrameOnly;
                        capture(locale);
                    }
                    foreach(string sample in new[]{"museum-discussion","museum-ghost-chat","museum-voting",
                        "museum-verdict","museum-tie","museum-skip","museum-winners","museum-roles","museum-history","museum-history-zh","museum-history-zht",
                        "museum-inspect","museum-statue-wait","museum-statue-pulling","museum-signals","museum-touch","museum-cooldown","museum-guests","museum-close","museum-carry","museum-ghost","museum-cctv","museum-exhibit","museum-markers","museum-lit","museum-blackout"}){
                        pose(sample);
                        yield return FrameOnly;
                        capture(sample);
                    }
                    break;
                case "gallery":
                    yield return Choose("12 players");
                    if(Read().draft==null)yield return Forge();
                    Expect(Read().draft!=null&&Read().countCodePoints,"Missing claims board");
                    Expect(Read().activity is GalleryExhibit lot&&lot.tile>=0&&lot.tile<8&&lot.verdict==null,"Premature verdict");
                    pose("gallery-opening");
                    yield return FrameOnly;
                    capture("gallery-opening");
                    pose("gallery-dossier");
                    yield return FrameOnly;
                    capture("gallery-dossier");
                    Read().draft="Check the seal";
                    var check=((GalleryExhibit)Read().activity).card;
                    Expect(check!=null&&!check.forging&&check.Select(1)&&check.Confirm(),"Missing private check");
                    yield return -2;
                    Expect(Read().secret.Contains("Original clue")&&Read().draft=="Check the seal"&&
                        ((GalleryExhibit)Read().activity).card==null,"Lost private report or claim draft");
                    yield return Choose("REAL");
                    Expect(Read().draft=="Check the seal"&&((GalleryExhibit)Read().activity).posts.Length==11,"Early publication");
                    yield return Choose("Share claim");
                    Expect(Read().draft==""&&((GalleryExhibit)Read().activity).posts.Last().opinion=="REAL","Missing opinion");
                    capture("gallery-claims");
                    pose("gallery-edit");
                    yield return FrameOnly;
                    capture("gallery-edit");
                    yield return Choose("Start vote");
                    Expect(Read().detail.Contains("Check the seal"),"Lost claim");
                    yield return Choose("Vote FAKE");
                    Expect(Read().options.Contains("Confirm FAKE"),"No ballot preview");
                    yield return Choose("Vote REAL");
                    Expect(!Read().options.Contains("Confirm FAKE")&&Read().activity is GalleryExhibit previewBallot&&
                        previewBallot.locked.Length==12&&!previewBallot.locked.Any(x=>x),"Early vote");
                    capture("gallery-ballot");
                    foreach(string locale in new[]{"ballot-zh","ballot-zht"}){
                        pose(locale);
                        yield return FrameOnly;
                        capture(locale);
                    }
                    yield return Choose("Confirm REAL");
                    Expect(Read().detail.Contains("Original evidence")&&Read().activity is GalleryExhibit reveal&&reveal.verdict!=null,"No reveal");
                    capture(route);
                    var original=((GalleryExhibit)Read().activity).record;
                    foreach(string sample in new[]{"gallery-before","gallery-calm"}){
                        pose(sample);
                        yield return FrameOnly;
                        capture(sample);
                    }
                    Expect(original?.claims[0]=="Check the seal","Missing archived claim");
                    int lotCount=1;
                    while(Read().options.Contains("Next lot")){
                        Expect(++lotCount<=5,"Gallery failed to settle");
                        yield return Choose("Next lot");
                        if(Read().draft==null)yield return Forge();
                        yield return Choose("Start vote");
                        Expect(((GalleryExhibit)Read().activity).posts.All(post=>post.seat!=0),"Unexpected claim");
                        yield return Choose("Vote FAKE");
                        yield return Choose("Confirm FAKE");
                        Expect(Read().champions==null&&((GalleryExhibit)Read().activity).lieTeam==null,"Early team reveal");
                    }
                    yield return Choose("Standings");
                    Expect(Read().activity is GalleryExhibit final&&final.lieTeam.Count(x=>x)==4&&
                        Read().champions.Length>0&&Read().secret==null,"Missing Gallery teams");
                    capture("gallery-standings");
                    foreach(string sample in new[]{"gallery-quiet","gallery-paper"}){
                        pose(sample);
                        yield return FrameOnly;
                        capture(sample);
                    }
                    yield return Choose("Case files");
                    for(int i=1;i<lotCount;i++)yield return Choose("Previous lot");
                    var firstCase=(GalleryExhibit)Read().activity;
                    Expect(firstCase.step==3&&firstCase.truthPoints+firstCase.liePoints==1,"Case inherited final score");
                    capture("gallery-first-case");
                    Expect(((GalleryExhibit)Read().activity).record==original&&original.claims[0]=="Check the seal","Lost first lot");
                    yield return Choose("Back");
                    break;
            }
            yield return -3;
            Expect(Read().game=="arcade"&&Read().actors[0]==avatar&&!Read().arcade,"Broken return from "+route);
        }
    }
}
