using System.Linq;
using System;
using System.Reflection;
using System.Collections.Generic;

namespace UnityEngine {
    public enum RuntimeInitializeLoadType {BeforeSceneLoad}
    public class RuntimeInitializeOnLoadMethodAttribute : Attribute {
        public RuntimeInitializeOnLoadMethodAttribute(RuntimeInitializeLoadType _) {}
    }
}
public sealed partial class PartyTable {
    static void Main(string[] args){
        foreach(var type in typeof(PartyTable).Assembly.GetTypes())
            foreach(var method in type.GetMethods(BindingFlags.NonPublic|BindingFlags.Static))
                if(method.IsDefined(typeof(UnityEngine.RuntimeInitializeOnLoadMethodAttribute)))
                    method.Invoke(null,null);
        if(args.Length==3&&args[0]=="--rooms"){CheckSocket(args[1],args[2]);return;}
        View Form(string key)=>new View{editor=key,editorLabel="Letter",submitPlusOne=1,textLimit=500,options=new[]{"Send"}};
        var first=Form("one");first.RestoreEditor(null);
        Expect(first.draft==""&&first.draftLimit==500&&first.countCodePoints,"Missing room editor");
        first.draft="private 🚂";
        var poll=Form("one");poll.RestoreEditor(first);
        Expect(poll.draft==first.draft,"Lost draft during poll");
        var other=Form("two");other.RestoreEditor(poll);
        Expect(other.draft=="","Draft exposed after recipient change");
        var prompt=new LeavePrompt();
        var room=new View{arcade=true,game="last-train",phase="lobby",options=new[]{"Leave","Leave"},leavePlusOne=2};
        Expect(!prompt.Begin(room,0)&&prompt.Begin(room,1),"Room exit depended on label");
        room.leavePlusOne=1;
        Expect(prompt.Confirm(room,out var slot)&&slot==0&&!prompt.Open,"Stale leave slot");
        Expect(prompt.Begin(room,0),"Missing leave");
        room.phase="night";
        Expect(!prompt.Confirm(room,out _),"Sent stale action in a new phase");
        Expect(prompt.Begin(room,-3)&&!prompt.Confirm(new View{game="arcade",arcade=true},out _),"Exit survived disconnect");
        Expect(!prompt.Begin(new View{game="arcade",arcade=true},-3),"Collection exit blocked");
        CheckRoomChallenges();
        CheckSeats();
        CheckJokerBomb();
        CheckMuseumHide();
        var restored=new PartyTable();
        restored.OpenOffline(portrait:"panda");
        var startView=restored.pending;
        Expect(startView.actors[0]=="panda"&&restored.offline.Accessory==-1,"Incomplete guest restoration");
        foreach(string route in new[]{"last-laugh","bridge","crown-clash","last-train"}){
            Expect(restored.Dispatch(startView,Array.IndexOf(startView.routes,route)),"Restored route");
            var launch=restored.pending;
            Expect(launch.game==route&&launch.actors[launch.practiceSeat]=="panda","Lost portrait in "+route);
            Expect(restored.Dispatch(launch,-3)&&restored.pending==startView,"Portrait return");
        }
        for(int i=0;i<GearCatalog.Items.Length;i++){
            var sandbox=new PartyTable();
            sandbox.OpenOffline();
            sandbox.offline=OutfitFixture("cat",i);
            var home=sandbox.offline.Step(-1);
            Expect(sandbox.PracticeAccessory(home)==i,"Home outfit");
            for(int route=0;route<home.routes.Length;route++){
                Expect(sandbox.Dispatch(home,route)&&sandbox.PracticeAccessory(sandbox.pending)==i,"Practice outfit");
                var practice=sandbox.pending;
                if(practice.game=="bridge"){
                    for(int wearer=0;wearer<4;wearer++){
                        var shuffled=BridgeMatch.ShuffledOutfit("cat",wearer);
                        Expect(shuffled.practiceSeat==wearer&&shuffled.names[wearer]=="You"&&
                            sandbox.PracticeAccessory(shuffled)==i,"Shuffled accessory lost");
                        shuffled.localRoom=true;
                        Expect(sandbox.PracticeAccessory(shuffled)==-1,"Room inherited shuffled outfit");
                        shuffled.localRoom=false;
                        foreach(int invalid in new[]{-1,4,(wearer+1)%4}){
                            shuffled.practiceSeat=invalid;
                            Expect(sandbox.PracticeAccessory(shuffled)==-1,"Accessory moved to another player");
                        }
                    }
                }
                practice.localRoom=true;
                Expect(sandbox.PracticeAccessory(practice)==-1,"Room inherited practice inventory");
                practice.localRoom=false;
                Expect(sandbox.Dispatch(practice,-3)&&sandbox.pending==home,"Outfit return");
            }
            Expect(sandbox.offline.SetAccessory(-1)&&sandbox.PracticeAccessory(home)==-1,"Unequip");
        }
        // The museum task launcher and the museum match share the Grand Con view.
        foreach(var entry in nativeGames){
            var view=entry.Value(null)(-1);
            Expect(PracticeGuide.Find(view.game)!=null,"Missing practice guide for "+entry.Key);
        }
        var original=new byte[3000];
        var next=new byte[3000];
        Array.Fill(next,(byte)9);
        Expect(!ChangedPreview(original,next),"Noise passed");
        next[0]=100;
        Expect(!ChangedPreview(original,next),"One pixel passed");
        next[3]=100;
        Expect(ChangedPreview(original,next),"Missed motion");
        int actions=0;
        for(int repeat=0;repeat<24;repeat++){
            var table=new PartyTable();
            table.OpenOffline();
            var guestInventory=table.offline;
            var seen=new HashSet<string>();
            var cues=new HashSet<string>();
            string staged=null;
            var tutorial=new PracticeGuide();
            View beforeTutorial=null,beforeShuffle=null;
            void Capture(string key){
                if(key.StartsWith("outfit-")){
                    Expect(staged==key&&table.PracticeAccessory(table.pending)==0,"Missing practice hat");
                    if(key=="outfit-bridge-shuffled"){
                        Expect(table.pending.practiceSeat==3&&beforeShuffle!=null,"Missing rotated outfit");
                        table.pending=beforeShuffle;beforeShuffle=null;
                    }
                    table.offline=guestInventory;
                    Expect(!table.offline.OwnsAccessory(0),"Fixture changed guest inventory");
                }
                if(key.StartsWith("leave-")){
                    Expect(key==staged&&table.leave.Valid(table.pending),"Missing leave prompt");
                    table.leave.Cancel();
                    Expect(!table.leave.Confirm(table.pending,out _),"Cancelled exit fired");
                }
                if(key.StartsWith("guide-"))Expect(staged==key&&beforeTutorial==table.pending,"Guide changed practice");
                if(key.StartsWith("example-")){
                    Expect(key==staged&&table.pending==beforeTutorial,"Example changed table");
                    if(key.StartsWith("example-solved-"))tutorial.Close();
                }
                if(key.StartsWith("language-"))Expect(key==staged,"Language was not staged");
                if(key.StartsWith("hint-"))Expect(key==staged&&!tutorial.Open,"Guide still open");
                if(key=="crown-calls"||key=="train-aisle"||key=="bridge"||key=="last-laugh"||
                    key=="museum-briefing"||key=="gallery-ballot"){
                    var tip=PracticeTip(table.pending);
                    Expect(tip!=null&&tip.Length<=52,"Missing live phase hint in "+key);
                }
                Expect(seen.Add(key),"Duplicate capture");
                if(key.StartsWith("wear-")||key.StartsWith("gear-")||key.StartsWith("fitting-")||IsStrike(key)||IsFloorSample(key)||IsMeetingSample(key)||IsJokerSample(key)||IsTrainSample(key)||IsGallerySample(key)||IsBombSample(key)||IsHuntSample(key))Expect(key==staged,"Wrong model or sample");
                staged=null;
            }
            foreach(int action in Scenario(()=>table.pending,Capture,sample=>{
                if(sample.StartsWith("hunt-")){
                    Expect(HuntStage.Apply(table.pending.activity as HuntScene,sample),"Museum Hide and Seek stage "+sample);
                    if(sample!="hunt-finish")staged=sample;
                    return;
                }
                if(sample.StartsWith("bomb-")){
                    Expect(BombStage.Apply(table.pending.activity as BombScene,sample),"Joker Bomb stage "+sample);
                    if(sample!="bomb-finish")staged=sample;
                    return;
                }
                if(sample.StartsWith("outfit-")){
                    Expect(table.PracticeAccessory(table.pending)==-1,"Unexpected guest gear");
                    table.offline=OutfitFixture(table.pending.actors[0],0);
                    if(sample=="outfit-bridge-shuffled"){
                        beforeShuffle=table.pending;
                        table.pending=BridgeMatch.ShuffledOutfit(table.offline.SelectedAvatar,3);
                    }
                    staged=sample;return;
                }
                if(sample=="train-quest"){
                    var demo=TrainJourney.QuestFixture();
                    Expect(demo.notebook!=table.pending.notebook&&demo.secret.Contains("Saboteur Hunter")&&
                        demo.secret.Contains("Scored at journey end")&&!demo.detail.Contains("Hunter"),"Unsafe quest fixture");
                    staged=sample;return;
                }
                if(sample=="train-notebook"||sample=="train-sketch"||sample=="train-reports"){
                    var demo=NotebookFixture(table.pending);
                    Expect(demo.notebook!=table.pending.notebook&&demo.notebook.Person(11).path&&
                        demo.notebook.Person(11).mark==TrainNotebook.Mark.Suspect,"Notebook isolation");
                    var reports=demo.notebook.Reports;
                    Expect(reports.Select(r=>r.night).SequenceEqual(new[]{1,1,2})&&reports[2].kind=="ghostWhisper"&&
                        table.pending.notebook.Reports.Count==0,"Report sample isolation");
                    var sketch=demo.notebook.Sketch;
                    Expect(sketch.At(200,120)==4&&sketch.At(370,215)==2&&sketch.At(300,120)==0&&
                        !table.pending.notebook.Sketch.CanUndo,"Sample drawing entered practice");
                    var field=typeof(View).GetField("notebook",System.Reflection.BindingFlags.NonPublic|System.Reflection.BindingFlags.Instance);
                    Expect(field!=null&&Attribute.IsDefined(field,typeof(NonSerializedAttribute)),"Serializable notebook");
                    staged=sample;return;
                }
                if(sample.StartsWith("roles-")){
                    var list=(TrainManifest)table.pending.activity;
                    int code=sample=="roles-en"?0:sample=="roles-zh"?1:2;
                    list.group=code;
                    var info=TrainManifest.Describe(list.Selected,code);
                    Expect(list.Selected==list.groups[code][0].key&&info.rule.Length>0,"Missing selected power");
                    staged=sample;return;
                }
                if(sample.StartsWith("leave-")){
                    Expect(table.leave.Begin(table.pending,-3),"Missing practice exit");
                    staged=sample;return;
                }
                if(sample=="bridge-flight"||sample=="bridge-calm"){
                    var view=BridgeMatch.CollectedTrick(table.pending.actors[0],true);
                    var lead=(BridgeTable)view.activity;
                    var flight=lead.flights.Single();
                    var p=flight.Progress(lead.clock(),sample=="bridge-calm");
                    Expect(lead.cards.Single().seat==0&&flight.x==436&&lead.partner==0&&
                        (sample=="bridge-calm"?p==1:p>.75f&&p<.95f),"Bridge lead timing");
                    staged=sample;return;
                }
                if(sample=="bridge-progress"){
                    var fixture=BridgeMatch.CollectedTrick(table.pending.actors[0]);
                    var collected=(BridgeTable)fixture.activity;
                    for(int i=0;i<4;i++){
                        var stack=new BridgeCollection(i,collected.winner,collected.clock()-collected.collectedAt,false);
                        Expect(stack.angle==i*4-6&&stack.scale==1&&stack.x==1021.5f+i*2,"Missing trick stack");
                    }
                    Expect(collected.cards.Length==4&&collected.target==9&&collected.remaining==12&&
                        collected.declarerWon+collected.defendersWon==1&&collected.winner>=0,"Missing trick progress");
                    staged=sample;return;
                }
                if(sample=="bridge-history"){
                    var book=(BridgeReview)table.pending.activity;
                    Expect(!book.auction&&book.Current.bids.SequenceEqual(new[]{"7NT","Pass","Pass","Pass"}),"Wrong reviewed bids");
                    book.auction=true;
                    staged=sample;return;
                }
                if(sample=="crown-standings"){
                    var sheet=(CrownCallSheet)table.pending.activity;
                    var totals=Enumerable.Range(0,sheet.Count).Select(i=>sheet.Points(i,true)).ToArray();
                    var rows=sheet.board.latest;
                    Expect(rows.Length==4&&rows.Select(r=>r.points).SequenceEqual(totals.OrderBy(p=>p)),"Wrong deal order");
                    bool drawn=totals.Min()==totals.Max();
                    foreach(var row in rows){
                        int rank=drawn?0:1+totals.Count(points=>points<totals[row.seat]);
                        Expect(row.points==totals[row.seat]&&row.rank==rank&&row.wins==(rank==1?1:0),"Incorrect deal rank or win");
                    }
                    staged=sample;return;
                }
                if(sample=="crown-session"){
                    var sheet=(CrownCallSheet)table.pending.activity;
                    foreach(var entry in sheet.board.order)
                        Expect(entry.points==sheet.Points(entry.seat,true),"Session and first deal disagree");
                    staged=sample;return;
                }
                if(sample=="calls-first"||sample=="calls-final"){
                    var sheet=(table.pending.activity as CrownShowdown)?.sheet??table.pending.activity as CrownCallSheet;
                    Expect(sheet!=null&&sheet.rows==(sample=="calls-first"?1:4)&&sheet.Count==4,"Missing calls");
                    Expect(sheet.Target(0,0)==1&&sheet.Target(0,3)==-1,"Lost calls");
                    for(int seat=0;seat<sheet.Count;seat++)for(int r=0;r<4;r++){
                        if(sheet.Target(seat,r)<0)continue;
                        bool pending=sheet.Result(seat,r,true)==CrownCallSheet.Outcome.Pending;
                        Expect(pending==(r>=sheet.rows),"Future row exposed or past row missing");
                    }
                    staged=sample;return;
                }
                if(sample.StartsWith("ballot-")){
                    var ballot=(GalleryExhibit)table.pending.activity;
                    int code=sample=="ballot-zh"?1:2;
                    Expect(ballot.selection==0&&!ballot.locked.Any(x=>x)&&ballot.posts.Last().text=="Check the seal",
                        "Changing language must retain the selection and player claim");
                    Expect(GalleryText.Word(code,ballot.seller)!=ballot.seller&&
                        ballot.posts.All(post=>post.seat==0?post.Body(code)=="Check the seal":post.Body(code)!=post.text),
                        "Missing seller or bot translation, or altered local claim");
                    Expect(table.pending.options.All(key=>ballot.Option(code,key)!=key),"Missing ballot label");
                    staged=sample;return;
                }
                if(sample.StartsWith("floor-")){
                    var live=(MuseumFloor)table.pending.activity;
                    int code=sample=="floor-zh"?1:2;
                    Expect(live.Phase(code,table.pending.phase)!=table.pending.phase,"Missing floor phase");
                    foreach(string option in table.pending.options)
                        Expect(live.Option(code,option)!=option&&live.Option(0,option)==option,"Missing floor label for "+option);
                    staged=sample;return;
                }
                if(sample=="museum-full"){
                    var full=FullBriefing(table.pending);
                    Expect(full.names.Length==12&&table.pending.names.Length==6,"Full roster changed practice");
                    staged=sample;return;
                }
                if(sample.StartsWith("brief-")){
                    var labels=new MuseumText(sample=="brief-zh"?1:2);
                    Expect(table.pending.activity is MuseumBriefing&&table.pending.options.All(s=>labels.Action(s)!=s),
                        "Briefing label missing");
                    staged=sample;return;
                }
                if(sample.StartsWith("language-")){
                    var language=new TableLanguage(sample=="language-zh"?1:2);
                    var options=table.pending.options;
                    Expect(options.All(key=>language.Caption(key)!=key)&&
                        options.Select(language.Caption).Distinct().Count()==options.Length,"Ambiguous translation");
                    Expect(language.Caption(options[0])==(language.index==1?"王冠对决":"王冠對決"),"Wrong script");
                    staged=sample;return;
                }
                if(sample.StartsWith("hint-")){
                    Expect(sample=="hint-"+table.pending.game&&table.pending==beforeTutorial,"Hint changed practice");
                    staged=sample;return;
                }
                if(sample.StartsWith("guide-")){
                    var lang=new TableLanguage(sample.StartsWith("guide-zh-")?1:2);
                    var ex=tutorial.Active;
                    Expect(lang.Guide(ex.prompt)!=ex.prompt&&lang.Guide(ex.reason)!=ex.reason,"Missing example");
                    Expect(tutorial.Answer==(ex.correct+1)%3&&tutorial.Solved==0,"Retry changed");
                    var tip=PracticeTip(table.pending);
                    Expect(lang.Guide(tip)!=tip,"Missing practice hint");
                    staged=sample;return;
                }
                if(sample.StartsWith("example-")){
                    bool retry=sample=="example-retry-"+table.pending.game;
                    if(retry){
                        beforeTutorial=table.pending;
                        tutorial.Show(table.pending.game);
                        tutorial.Go(0);
                    }
                    int answer=tutorial.Active.correct;
                    tutorial.Choose(retry?(answer+1)%3:answer);
                    Expect(tutorial.Solved==(retry?0:1),"Example retry failed");
                    staged=sample;return;
                }
                if(IsGallerySample(sample)){
                    var art=(GalleryExhibit)table.pending.activity;
                    if(sample=="gallery-opening"){
                        var view=GalleryEditFixture(table.pending,true);
                        var opening=(GalleryExhibit)view.activity;
                        Expect(opening.step==0&&opening.round==1&&opening.OpeningFraction==.5f&&
                            opening.seller!=null&&view.detail.StartsWith(opening.seller)&&opening.verdict==null&&
                            opening.record==null&&opening.question!=art.question&&art.step==1,"Incorrect Gallery opening");
                        staged=sample;return;
                    }
                    if(sample=="gallery-edit"){
                        var fixture=GalleryEditFixture(table.pending);
                        var edit=(GalleryExhibit)fixture.activity;
                        Expect(edit.secondsLeft==8&&edit.editSeconds==2&&edit.extended&&edit.posted&&
                            fixture.draft.Split('\n').Length==9&&PracticeTip(fixture)!=null,"Timed edit state");
                        Expect(art.secondsLeft==0&&art.editSeconds==0&&table.pending.draft=="","Fixture changed live deadline");
                        staged=sample;return;
                    }
                    if(sample=="gallery-dossier"){
                        var demo=(GalleryExhibit)GalleryCardFixture(table.pending).activity;
                        Expect(demo.question!=art.question&&demo.card!=art.card&&demo.card.selected==11&&
                            art.question.Text==""&&art.card.selected==-1,"Dossier fixture affected player");
                        staged=sample;return;
                    }
                    bool final=sample=="gallery-quiet"||sample=="gallery-paper";
                    Expect(art.card==null&&(final?art.lieTeam!=null:art.record!=null&&art.verdict.HasValue),"Gallery sample phase");
                    staged=sample;return;
                }
                if(IsTrainSample(sample)){
                    var visual=TrainSample(table.pending,sample);
                    if(visual.activity is TrainJourney.QuestBoard results){
                        Expect(visual.secret==null&&results.completed==6&&results.rows.Length==12&&
                            results.rows[5].player==visual.names[10]&&results.rows[6].player==visual.names[1],"Quest ordering");
                        staged=sample;return;
                    }
                    if(visual.activity is TrainAwards medals){
                        Expect(visual.secret==null&&medals.recipients.Length==3&&medals.recipients[0].Contains(", ")&&
                            medals.recipients[2]=="No award"&&visual.detail.Split('\n').Length==13,"Incorrect awards fixture");
                        staged=sample;return;
                    }
                    if(visual.activity is TrainVote vote){
                        int index=vote.Action(visual);
                        Expect(index>=0&&visual.options[index]==(sample=="train-pick"?"Double "+visual.names[11]:"Skip"),"Vote confirmation");
                        Expect(vote.seats.Length==(sample=="train-pick"?12:2)&&visual.secret==null,"Candidate count or role leak");
                        staged=sample;
                        return;
                    }
                    var ballot=(TrainBallot)visual.activity;
                    Expect(visual.secret==null&&table.pending.phase=="Morning roll call","Train fixture disclosure");
                    int age=FlightTime(sample);
                    if(age>=0)Expect(ballot.departure.seat==1&&Math.Abs(ballot.departure.Age*1000-age)<.01&&
                        ballot.rows==null&&ballot.alignment==(age>=7000?"Saboteur":null),"Flight disclosure");
                    else Expect(sample=="train-sealed"?ballot.rows==null&&ballot.alignment==null:
                        ballot.rows.Length==12&&ballot.rows[2].weight==2&&ballot.rows[0].target=="Skip","Train sample");
                    staged=sample;
                }else if(IsJokerSample(sample)){
                    var visual=JokerFixture(table.pending,sample);
                    if(IsJokerPrivateSample(sample)){
                        var local=(JokerLocalTable)visual.activity;
                        // Empty hands can share Array.Empty<string>(). Check every populated hand instead.
                        var live=(JokerLocalTable)table.pending.activity;
                        Expect(!visual.poll&&live!=local&&(visual.cards.Length==0||visual.cards!=table.pending.cards),"Private fixture leaked");
                        if(local.watch!=null)foreach(var row in local.watch)
                            Expect(row.hand!=table.pending.cards&&(live.watch==null||live.watch.All(other=>other.hand!=row.hand)),"Shared spectator hand");
                        if(sample=="joker-landing")Expect(visual.targetSeat==0&&local.book.owner==0&&
                            visual.pairRank!=null&&local.book.landed.Contains(local.last.Value.card)&&
                            Math.Abs(local.book.Flight(1.38f,0,true,false)-.5f)<.001f&&
                            local.book.Flight(1.38f,1,true,false)>0,"Wrong public pair flight");
                        if(sample=="joker-slide")Expect(!local.last.HasValue&&visual.cards.Length==3&&
                            Math.Abs(local.slide.Slot(2,local.slide.Progress(false))-1.6f)<.001f,"Wrong reorder pose");
                        else if(sample=="joker-watch")Expect(local.watch.Length>3&&visual.cards.Length==0,"Observer pages");
                        else Expect(local.watch==null&&local.last.Value.received==(sample!="joker-lost"),"Wrong draw note");
                        staged=sample;
                        return;
                    }
                    var result=(JokerFinal)visual.activity;
                    if(sample=="joker-recent")Expect(result.book.recent&&result.book.events.Length>0&&
                        result.book.events.All(e=>e.rank!="JK"),"Missing public pair events");
                    Expect(table.pending.activity is JokerCircle&&result.book.total==26&&
                        result.order.Last()==visual.active&&result.book.Pages>=2&&
                        result.book.page==(sample=="joker-final"?-1:0),"Joker reveal or pair pages");
                    staged=sample;
                }else if(IsMeetingSample(sample)){
                    var visual=MeetingFixture(table.pending,sample);
                    Expect(table.pending.activity is MuseumFloor&&!visual.poll,"Meeting mutated live floor");
                    if(visual.activity is MuseumFinale finale){
                        if(sample.StartsWith("museum-history-")){
                            int code=sample.EndsWith("-zh")?1:2;
                            string transcript=finale.Detail(code,visual.detail);
                            Expect(transcript.Contains("I was in the lobby.")&&transcript.Contains(new MuseumText(code).Word("Skip"))&&
                                !transcript.Contains(new MuseumText(code).Word("Medic")),"History copy or role leak");
                        }
                        Expect(visual.champions.Length==5&&!visual.champions.Contains(1)&&finale.roles[1]=="Thief","Wrong winners");
                        Expect((finale.result!=null)==sample.StartsWith("museum-history")&&finale.looks.Length==6,"Missing history or portraits");
                    }else if(IsResultSample(sample)){
                        var record=((MuseumBallots)visual.activity).ledger;
                        Expect(record.groups.SelectMany(g=>g.seats).OrderBy(i=>i).SequenceEqual(Enumerable.Range(0,6)),"Missing votes");
                        Expect(sample=="museum-verdict"?record.removed==1&&record.alignment=="Thief":
                            record.removed<0&&record.alignment==null&&record.reason==sample.Substring(7),"Wrong verdict");
                    }else if(sample=="museum-voting"){
                        Expect(visual.activity is MuseumBallots b&&b.ledger==null&&b.looks.Length==6&&b.status[2]=="Out"&&
                            visual.draft==null&&!visual.options.Contains(visual.names[2]),"Invalid ballot privacy");
                    }else{
                        var board=(MuseumDiscussion)visual.activity;
                        Expect(board.looks.Distinct().Count()==6&&board.ghosts==(sample=="museum-ghost-chat"),"Wrong discussion roster");
                        Expect(board.lines.Any(s=>s.Contains("Finn"))!=board.ghosts,"Chat crossed channels");
                    }
                    staged=sample;
                }else if(IsFloorSample(sample)){
                    var visual=FloorFixture(table.pending,sample);
                    var floor=(MuseumFloor)visual.activity;
                    Expect(!visual.poll&&floor!=table.pending.activity&&((MuseumFloor)table.pending.activity).feed==null,"Fixture leaked");
                    if(sample.StartsWith("museum-statue-")){
                        bool paired=sample=="museum-statue-pulling";
                        Expect(floor.grip.Strong&&floor.grip.helpers==(paired?2:1)&&floor.grip.progress==(paired?3000:0),"Statue sample");
                        Expect(visual.options.Length==1&&visual.options[0]=="Leave statue"&&visual.map==null,"Unrelated statue actions");
                        Expect(((MuseumFloor)table.pending.activity).grip==null,"Sample started a live hold");
                    }else if(sample=="museum-guide"){
                        Expect(floor.manual&&floor.guidePath.Length>0&&floor.choices.Length>=7,"Guide picker missing");
                        Expect(floor.choices[floor.selected].site==MuseumWorld.Rooms[2],"Selected room missing");
                    }else if(sample=="museum-jobs"){
                        Expect(floor.choices[1].complete&&!floor.choices[2].complete,"Mixed tray states missing");
                        Expect(floor.choices[5].title=="Move Exhibit"&&floor.choices[6].title=="Move Statue","Job order");
                    }else if(sample=="museum-cctv"){
                        Expect(floor.feed.Length==6&&floor.feed[1].bag,"Camera count or carried exhibit");
                        for(int i=0;i<6;i++)Expect(MuseumWorld.Rooms[i].Has(floor.feed[i].pos),"Wrong camera");
                    }else if(sample=="museum-markers"){
                        Expect(floor.Bearing(-Math.PI/2,out double heading,out int meters)&&Math.Abs(heading)<.001&&meters==12&&
                            floor.Chevrons(new MuseumFloor.Chevron[90],0,true)==10,"Station compass");
                        Expect(floor.Marker(0,0,true,out var beacon)&&beacon.near&&beacon.title=="Unlock Display"&&
                            floor.center.Distance(beacon.at)==120,"Station label outside capture");
                    }else if(sample=="museum-lit"||sample=="museum-blackout"){
                        Expect(floor.vision==(sample=="museum-lit"?260:110),"Wrong vision radius");
                        Expect(floor.guests[0].bag&&floor.jobs[1].symbol=="Deliver","Delivery missing");
                        var plan=new MuseumFloor.Projection(floor.center,true);
                        Expect(plan.X(floor.jobs[1].at)==32.5f&&plan.Y(floor.jobs[1].at)==165,"Ring outside capture");
                    }else if(sample=="museum-touch"){
                        var pad=new MuseumTouch();
                        StageTouch(pad);
                        Expect(pad.Walking&&pad.stick.x==.5&&pad.stick.y==-.5&&
                            Math.Abs(pad.pitch-.1)<.001&&Math.Abs(pad.turn-.26)<.001,"Museum two-finger input");
                    }else if(sample=="museum-cooldown"){
                        Expect(floor.cameraWait==8&&floor.attackWait==15&&floor.coolingTarget=="Gallery","Museum cooldown badges");
                    }else if(sample=="museum-signals"){
                        var plan=new MuseumFloor.Projection(floor.center,true);
                        Expect(floor.prints.Length==4&&floor.TrailAlpha(3,0)==.8f&&floor.TrailAlpha(3,18)==0&&
                            floor.TapRing(0,false).alpha>.9f&&floor.TapRing(.7f,false)==default,"Trail or destination timing");
                        var ring=floor.ImpactRing(0,false);
                        Expect(Math.Abs(ring.scale-1.25f)<.001&&ring.alpha>.91&&floor.ImpactRing(1.2f,false)==default,"Impact timing");
                        Expect(plan.left==0&&plan.X(floor.impact.at)==200&&plan.Y(floor.impact.at)==95,"Witness framing");
                        Expect(plan.X(floor.ping.at)==293&&plan.Y(floor.ping.at)==125,"Ping outside capture");
                    }else if(sample=="museum-guests"||sample=="museum-close"){
                        var visible=floor.guests.Where(floor.ShowVisitor).ToArray();
                        bool close=sample=="museum-close";
                        Expect(visible.Count(floor.Named)==(close?1:2),"Guest name filtering");
                        Expect(floor.Opacity(visible[1])==(close?.5:1),"Carrier coverage");
                        Expect(visible.Length==3&&visible[0].moving&&visible[1].bag&&visible[2].down,"Guest framing");
                    }else if(sample=="museum-carry"){
                        var pose=new MuseumHands();
                        pose.Sample(floor,0,false);
                        Expect(pose.visible&&pose.carrying&&pose.look==2&&pose.Bob==0,"Missing first-person carry");
                    }else if(sample=="museum-ghost"){
                        Expect(floor.guests[0].down&&floor.guests[1].ghost&&floor.guests[2].bag,"Ghost pose");
                        Expect(floor.guests[0].look==floor.guests[1].look,"Changed identity");
                    }else Expect(floor.feed==null&&floor.guests.Length>0,"Missing local guests");
                    staged=sample;
                }else if(IsStrike(sample)){
                    var visual=StrikeFixture(table.pending,sample);
                    Expect(visual.actors.Length==4&&visual.hits.Length==(sample.StartsWith("clash-")?0:1),"Crown sample");
                    if(sample.StartsWith("clash-")){
                        var draw=(CrownShowdown)visual.activity;
                        Expect(draw.penalty==0&&draw.mark==null&&visual.champions.Length==0&&visual.active==-1,"Tie penalty");
                    }
                    if(sample.StartsWith("dragon-")){
                        var attack=(CrownShowdown)visual.activity;
                        float hit=attack.Contact(3)-attack.cascade;
                        Expect(attack.mark=="burnt"&&Math.Abs(hit-(attack.tier==1?2.10227f:attack.tier==2?1.86529f:1.85860f))<.0001f,"Dragon timing");
                    }
                    if(sample.StartsWith("eagle-")){
                        var attack=(CrownShowdown)visual.activity;
                        float release=attack.tier==1?1.4748f:attack.tier==2?1.5448f:1.6416f;
                        Expect(attack.mark=="claws"&&Math.Abs(attack.Contact(3)-release-.27f)<.0001f,"Eagle timing");
                    }
                    if(sample.StartsWith("thunder-")){
                        var attack=(CrownShowdown)visual.activity;
                        float release=attack.tier==1?2.32f:attack.tier==2?2.70f:2.89f;
                        Expect(attack.mark=="zap"&&Math.Abs(attack.Contact(3)-release-.27f)<.0001f,"Storm timing");
                    }
                    if(sample.StartsWith("kraken-")){
                        var attack=(CrownShowdown)visual.activity;
                        Expect(attack.mark=="inked"&&Math.Abs(attack.Contact(3)-1.58f)<.0001f,"Kraken timing");
                    }
                    if(sample.StartsWith("cards-")){
                        var attack=(CrownShowdown)visual.activity;
                        Expect(attack.mark=="cardcut"&&Math.Abs(attack.Contact(3)-1.33f)<.0001f,"Tarot timing");
                    }
                    if(sample.StartsWith("wolf-")){
                        var attack=(CrownShowdown)visual.activity;
                        Expect(attack.mark=="wolfclaw"&&Math.Abs(attack.Contact(3)-1.42f)<.0001f,"Wolf timing");
                    }
                    if(sample.StartsWith("kitsune-")){
                        var attack=(CrownShowdown)visual.activity;
                        Expect(attack.mark=="foxfire"&&Math.Abs(attack.Contact(3)-1.55f)<.0001f,"Kitsune timing");
                    }
                    if(sample.StartsWith("katana-")){
                        var attack=(CrownShowdown)visual.activity;
                        Expect(attack.mark=="katana"&&Math.Abs(attack.Contact(3)-2.63f)<.0001f,"Katana timing");
                    }
                    if(sample.StartsWith("blackhole-")){
                        var attack=(CrownShowdown)visual.activity;
                        Expect(attack.mark=="warp"&&Math.Abs(attack.Contact(3)-2.09f)<.0001f,"Black hole timing");
                    }
                    if(sample.StartsWith("ninja-")){
                        var attack=(CrownShowdown)visual.activity;
                        Expect(attack.mark=="sliced"&&Math.Abs(attack.Contact(3)-3.6228f)<.0001f,"Ninja timing");
                    }
                    if(sample.StartsWith("shark-")){
                        var attack=(CrownShowdown)visual.activity;
                        Expect(attack.mark=="bitten"&&attack.cards[3].Length==3&&attack.Contact(3)>5,"Shark hand");
                    }
                    staged=sample;
                }else if(sample.StartsWith("wear-")){
                    var fitting=table.pending;
                    string key=sample=="wear-cat-hat-takeoff"||sample=="wear-cat-hat-peak"?"wear-cat-hat":sample;
                    Expect(fitting.fitting>0&&GearCatalog.Items.Any(item=>key=="wear-"+fitting.actors[0]+"-"+item.id),
                        "Wrong character for accessory");
                    staged=sample;
                }else if(sample.StartsWith("gear-")){
                    Expect(table.pending.fitting>0&&GearCatalog.Items.Any(item=>"gear-"+item.id==sample),"Wrong fitting accessory");
                    staged=sample;
                }else{
                    if(sample=="profile")DragProfile(new FittingDrag());
                    staged="fitting-"+table.pending.actors[0]+"-"+sample;
                }
            })){
                if(action==FrameOnly){Expect(staged!=null,"Missing pose");continue;}
                Expect(staged==null,"Uncaptured pose");
                if(action==-3&&table.menu!=null)
                    Expect(table.leave.Begin(table.pending,action)&&table.leave.Confirm(table.pending,out var exit)&&exit==-3,"Practice exit failed");
                var previous=table.pending;
                Expect(table.Dispatch(table.pending,action),"Unexpected desktop fallback");
                var sound=default(TablePreferences);
                var cue=sound.Cards(previous,table.pending,false);
                if(cue!=TablePreferences.CardSound.None)cues.Add(table.pending.game+"/"+cue);
                Expect(sound.Cards(previous,table.pending,true)==TablePreferences.CardSound.None,"Covered card cue");
                actions++;
            }
            Expect(cues.Contains("crown-clash/Deal")&&cues.Contains("bridge/Deal")&&cues.Contains("bridge/Slide")&&
                cues.Contains("last-laugh/Deal"),"Missing card effects in "+string.Join(",",cues));
            Expect(seen.Count==326&&seen.Count(k=>k.StartsWith("hunt-"))==9&&seen.Count(k=>k.StartsWith("bomb-"))==7&&seen.Contains("joker-bots")&&seen.Contains("train-quests")&&seen.Contains("train-quest")&&seen.Contains("bridge-result")&&seen.Contains("crown-standings")&&seen.Contains("joker-slide")&&seen.Contains("outfit-bridge-shuffled")&&seen.Contains("joker-landing")&&seen.Contains("crown-pocket")&&seen.Count(k=>k.StartsWith("outfit-"))==7&&seen.Contains("museum-markers")&&seen.Count(k=>k.EndsWith("-profile"))==3&&seen.Count(k=>k.StartsWith("wear-"))==6&&seen.Contains("wear-cat-hat-peak")&&seen.Contains("wear-dragon-firewing")&&seen.Count(k=>k.StartsWith("gear-"))==14&&seen.Contains("museum-carry")&&seen.Contains("bridge-flight")&&seen.Contains("bridge-calm")&&seen.Contains("train-reports")&&seen.Contains("train-sketch")&&seen.Contains("train-notebook")&&seen.Contains("crown-grid")&&seen.Contains("gallery-edit")&&seen.Contains("museum-touch")&&seen.Contains("museum-cooldown")&&seen.Count(k=>k.EndsWith("-jump-a")||k.EndsWith("-jump-b"))==6&&seen.Contains("bridge-progress")&&seen.Count(k=>k.StartsWith("roles-"))==3&&seen.Contains("crown-session")&&seen.Contains("gallery-first-case")&&seen.Contains("museum-full")&&seen.Count(k=>k.StartsWith("leave-"))==6&&seen.Contains("joker-recent")&&seen.Contains("joker-flip")&&seen.Contains("joker-calm")&&seen.Contains("bridge-review")&&seen.Contains("bridge-history")&&seen.Contains("train-awards")&&seen.Contains("calls-first")&&seen.Contains("calls-final")&&seen.Contains("ballot-zh")&&seen.Contains("ballot-zht")&&seen.Contains("floor-zh")&&seen.Contains("floor-zht")&&seen.Contains("museum-history-zh")&&seen.Contains("museum-history-zht")&&seen.Contains("brief-zh")&&seen.Contains("brief-zht")&&seen.Count(k=>k.StartsWith("guide-"))==12&&seen.Contains("language-zh")&&seen.Contains("language-zht")&&seen.Count(k=>k.StartsWith("hint-"))==6&&seen.Count(k=>k.StartsWith("example-"))==12&&!tutorial.Open&&seen.Contains("museum-close")&&seen.Contains("museum-guests")&&seen.Count(IsGallerySample)==7&&seen.Contains("train-aisle")&&seen.Contains("train-cabin")&&seen.Count(IsTrainSample)==14&&seen.Contains("joker-seating")&&seen.Count(IsJokerPrivateSample)==7&&seen.Contains("joker-final")&&seen.Contains("joker-pairs")&&seen.Contains("last-laugh-three")&&seen.Contains("last-laugh")&&seen.Contains("bridge-bid")&&seen.Contains("bridge-call")&&seen.Contains("bridge-lead")&&seen.Contains("museum-briefing")&&seen.Contains("crown-calls")&&seen.Contains("crown-showdown")&&seen.Contains("gallery-claims")&&seen.Contains("gallery-ballot")&&staged==null,"Missing capture");
        }
        Console.WriteLine("24 six-game practice checks passed with "+actions+" actions");
    }
}
