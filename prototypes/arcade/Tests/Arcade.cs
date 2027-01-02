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
        foreach(string route in new[]{"joker-bomb","museum-hide","bridge","crown-clash","last-train"}){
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
                if(key=="crown-calls"||key=="train-aisle"||key=="bridge"||key=="bomb-setup"||key=="hunt-setup"){
                    var tip=PracticeTip(table.pending);
                    Expect(tip!=null&&tip.Length<=52,"Missing live phase hint in "+key);
                }
                Expect(seen.Add(key),"Duplicate capture");
                if(key.StartsWith("wear-")||key.StartsWith("gear-")||key.StartsWith("fitting-")||IsStrike(key)||IsTrainSample(key)||IsBombSample(key)||IsHuntSample(key))Expect(key==staged,"Wrong model or sample");
                staged=null;
            }
            foreach(int action in Scenario(()=>table.pending,Capture,sample=>{
                    if(sample.StartsWith("screen-")){staged=sample;return;}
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
                    Expect(sketch.At(200,120)==4&&sketch.At(370,195)==2&&sketch.At(300,120)==0&&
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
            Expect(cues.Contains("crown-clash/Deal")&&cues.Contains("bridge/Deal")&&cues.Contains("bridge/Slide"),"Missing card effects in "+string.Join(",",cues));
            Expect(seen.Count==270&&seen.Count(k=>k.StartsWith("screen-"))==16&&seen.Count(k=>k.StartsWith("hunt-"))==9&&seen.Count(k=>k.StartsWith("bomb-"))==7&&seen.Contains("joker-bomb")&&seen.Contains("museum-hide")&&seen.Contains("train-quests")&&seen.Contains("train-quest")&&seen.Contains("bridge-result")&&seen.Contains("crown-standings")&&seen.Contains("outfit-bridge-shuffled")&&seen.Contains("crown-pocket")&&seen.Count(k=>k.StartsWith("outfit-"))==6&&seen.Count(k=>k.EndsWith("-profile"))==3&&seen.Count(k=>k.StartsWith("wear-"))==6&&seen.Contains("wear-cat-hat-peak")&&seen.Contains("wear-dragon-firewing")&&seen.Count(k=>k.StartsWith("gear-"))==14&&seen.Contains("bridge-flight")&&seen.Contains("bridge-calm")&&seen.Contains("train-reports")&&seen.Contains("train-sketch")&&seen.Contains("train-notebook")&&seen.Contains("crown-grid")&&seen.Count(k=>k.EndsWith("-jump-a")||k.EndsWith("-jump-b"))==6&&seen.Contains("bridge-progress")&&seen.Count(k=>k.StartsWith("roles-"))==3&&seen.Contains("crown-session")&&seen.Count(k=>k.StartsWith("leave-"))==5&&seen.Contains("bridge-review")&&seen.Contains("bridge-history")&&seen.Contains("train-awards")&&seen.Contains("calls-first")&&seen.Contains("calls-final")&&seen.Count(k=>k.StartsWith("guide-"))==10&&seen.Contains("language-zh")&&seen.Contains("language-zht")&&seen.Count(k=>k.StartsWith("hint-"))==5&&seen.Count(k=>k.StartsWith("example-"))==10&&!tutorial.Open&&seen.Contains("train-aisle")&&seen.Contains("train-cabin")&&seen.Count(IsTrainSample)==14&&seen.Contains("bridge-bid")&&seen.Contains("bridge-call")&&seen.Contains("bridge-lead")&&seen.Contains("crown-calls")&&seen.Contains("crown-showdown")&&staged==null,"Missing capture");
        }
        Console.WriteLine("24 five-game practice checks passed with "+actions+" actions");
    }
}
