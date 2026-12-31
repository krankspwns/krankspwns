using System;

public sealed partial class PartyTable {
    static void CheckGuestStrikes(PartyTable table){
        View Verdict(int deal){
            var board=new RevealPacket{row=1,seats=new[]{0,1,2,3},points=new[]{2,0,2,0},losses=new[]{1,0,1,0},
                faces=new string[28],ages=new int[28],received=10,
                strike=new StrikePacket{deal=deal,penalty=2,age=250,order=new[]{3,2,1,0},picks=new[]{1,-2,-1,0}}};
            Array.Fill(board.ages,-1);
            for(int i=0;i<4;i++){
                board.faces[7*i]=new[]{"2S","AS","2H","AH"}[i];
                board.ages[7*i]=1000;
            }
            return new View{localRoom=true,game="crown-clash",names=new[]{"A","B","C","D"},
                options=new[]{"Reveal next"},reveal=board};
        }
        var styles=new System.Collections.Generic.HashSet<string>();
        for(int d=1;d<=18;d++){
            var v=Verdict(d);
            table.BindCrownRoom(v);
            var strike=table.guestStrike;
            Expect(strike!=null&&strike.show.penalty==2&&strike.show.tier==2&&strike.show.cards[0].Length==1&&
                strike.hits[0]==2&&strike.leaders[0]==3&&strike.show.predictions[3]=="A","Wrong guest verdict");
            Expect(strike.show.skippedCalls[2]&&!strike.show.skippedCalls[1]&&
                CrownShowdown.AttackName(strike.show.style,strike.show.tier,2).Length>0,"Guest title or skipped call");
            styles.Add(strike.show.style);
            Expect(strike.Playing(10,false)&&!strike.Playing(10,true)&&!strike.Playing(100,false),"Strike timing");
            strike.skipped=true;
            v.reveal.received=11;v.reveal.strike.age=1250;table.BindCrownRoom(v);
            Expect(table.guestStrike==strike&&!strike.Playing(11,false),"Skipped guest strike replayed");
        }
        Expect(styles.Count==18,"Missing guest style");
        var named=Verdict(26);
        named.names[1]="Skip";
        table.BindCrownRoom(named);
        var view=table.guestStrike.show;
        Expect(view.predictions[0]=="Skip"&&!view.skippedCalls[0]&&view.skippedCalls[2],"Name mistaken for skip");
        for(int d=1;d<=18;d++){
            var guest=Verdict(30+d);
            guest.names=new[]{"Watcher","A","Watcher","B","C","D","Watcher"};
            guest.reveal.seats=new[]{1,3,4,5};
            table.BindCrownRoom(guest);
            var effect=table.guestStrike;
            Expect(effect!=null&&effect.hits.Length==2&&effect.hits[0]==4&&effect.hits[1]==1&&
                effect.leaders[0]==5&&effect.leaders[1]==3&&effect.show.predictions[5]=="A"&&
                effect.show.skippedCalls[4]&&!effect.show.skippedCalls[3]&&effect.show.predictions[1]=="B"&&effect.show.cards[1][0]=="2S","Guest seat mapping");
            foreach(int observer in new[]{0,2,6})
                Expect(effect.show.cards[observer].Length==0&&effect.show.predictions[observer]=="","Observer has a hand");
            guest.reveal.seats=new[]{0,3,4,5};
            table.BindCrownRoom(guest);
            Expect(table.guestStrike==null,"Stale guest roster reused");
        }
        var tie=Verdict(19);
        tie.names=new[]{"Observer","A","B","C","D","Observer"};
        tie.reveal.seats=new[]{1,2,3,4};
        tie.reveal.faces[0]="AD";tie.reveal.faces[14]="AC";
        tie.reveal.losses=new int[4];tie.reveal.strike.penalty=0;
        table.BindCrownRoom(tie);
        Expect(table.guestStrike.show.clash.first==1&&table.guestStrike.show.clash.last==4&&table.guestStrike.hits.Length==0,"Room tie");
        foreach(var corrupt in new Action<RevealPacket>[]{
            b=>b.strike.age=1500,b=>b.strike.order[1]=3,b=>b.strike.picks[0]=0,
            b=>b.losses[0]=0,b=>b.strike.penalty=0,b=>b.strike=null}){
            var v=Verdict(20);corrupt(v.reveal);table.BindCrownRoom(v);
            Expect(table.guestStrike==null&&v.activity==v.reveal,"Invalid guest strike displaced board");
        }
        Console.WriteLine("18 guest strikes, tie, table order, skip, expiry and invalid verdicts passed");
    }
    static void CheckRoomReveals(PartyTable table){
        CheckGuestStrikes(table);
        int count=0;
        for(int size=2;size<=12;size++)for(int row=0;row<=4;row++){
            var board=new RevealPacket{row=row,seats=new int[size],points=new int[size],losses=new int[size],
                faces=new string[size*7],ages=new int[size*7],received=10};
            for(int i=0;i<size;i++){
                board.seats[i]=size-i-1;
                board.losses[i]=(1<<row)-1;
                for(int j=0;j<7;j++){
                    int k=i*7+j;
                    bool up=RevealPacket.Group(j)<row;
                    board.faces[k]=up?(j==6?"JK":"10S"):"";
                    board.ages[k]=up?0:-1;
                    Expect(board.Flip(k,10,false)==0&&board.Flip(k,11,false)==(up?1:0)&&
                        board.Flip(k,10,true)==(up?1:0),"Hidden face, timing or reduced motion");
                    if(up){
                        board.ages[k]=600;
                        Expect(board.Flip(k,10,false)==1,"Replayed public card");
                    }
                    count++;
                }
            }
            var v=new View{game="crown-clash",localRoom=true,names=new string[size],options=new[]{"Table chat"},reveal=board};
            table.BindCrownRoom(v);
            Expect(v.activity==board,"Valid reveal rejected");
            board.seats[0]=board.seats[1];Expect(!board.Valid(size),"Repeated seat");
            board.seats[0]=size-1;
            board.faces[6]=row<3?"AS":"invalid";board.ages[6]=0;
            Expect(!board.Valid(size),"Future or malformed card");
        }
        Console.WriteLine(count+" guest Crown reveal positions checked across 2–12 seats");
    }
    static void CheckRoomChallenges(){
        var table=new PartyTable();
        CheckRoomReveals(table);
        View PublicSheet(){
            return new View{game="crown-clash",phase="Table predictions",localRoom=true,
                options=new[]{"Back to table"},names=new[]{"Spectator","A","B","C"},
                publicCalls=new PublicCallsPacket{seats=new[]{1,2,3},late=new[]{1,0,1},
                    targets=new[]{1,2,-1,-2, 0,-1,2,0, -2,0,1,-1},
                    lossMasks=new[]{6,0},penalties=new[]{4,0}}};
        }
        var publicView=PublicSheet();
        table.BindCrownRoom(publicView);
        var sheet=(CrownCallSheet)publicView.activity;
        Expect(sheet.Seat(0)==1&&sheet.Seat(2)==3&&sheet.Count==3,"Spectator counted in results");
        Expect(sheet.Points(0,true)==1&&sheet.Points(1,true)==4&&sheet.Points(2,true)==5,"Multiple late seats or shared loss");
        Expect(sheet.Target(0,2)==CrownCalls.Skip&&sheet.Target(0,3)==CrownCalls.Blank&&
            sheet.Result(0,0,true)==CrownCallSheet.Outcome.Hit&&sheet.Result(1,0,true)==CrownCallSheet.Outcome.Miss&&
            sheet.Result(0,1,true)==CrownCallSheet.Outcome.Tie&&sheet.Result(1,2,true)==CrownCallSheet.Outcome.Pending,
            "Wrong public call status");
        foreach(var corrupt in new Action<View>[]{
            x=>x.phase="dealt",x=>x.publicCalls.targets[0]=0,x=>x.publicCalls.lossMasks[0]=8,
            x=>x.publicCalls.late[1]=2,x=>x.publicCalls.seats[0]=2,x=>x.publicCalls.penalties[1]=1}){
            var badSheet=PublicSheet();corrupt(badSheet);table.BindCrownRoom(badSheet);
            Expect(badSheet.activity==null,"Unsafe public call packet");
        }
        View Predictions(int size){
            var seats=new int[size];
            for(int i=1;i<size;i++)seats[i]=i+12-size;
            return new View{game="crown-clash",localRoom=true,names=new string[12],options=new string[5+4*size],
                prediction=new PredictionPacket{first=5,chatPlusOne=5,remaining=700,duration=1200,complete=1,
                    seats=seats,targets=new[]{-1,-2,size-1,-2}}};
        }
        for(int size=2;size<=12;size++)for(int row=0;row<4;row++)for(int column=0;column<size;column++){
            var seat=Predictions(size);
            table.BindCrownRoom(seat);
            var grid=(CrownCalls)seat.activity;
            Expect(grid.current==1&&grid.decided==2&&grid.roomSeats[size-1]==11&&grid.roomChat==4&&
                grid.roomComplete==1&&seat.options.Length==5,"Active seat or shortcut mismatch");
            int target=column==size-1?CrownCalls.Skip:column+1;
            Expect(grid.Pick(row,target)&&!grid.Pick(row,target)&&grid.PickAction()==5+row*size+column,
                "Room call row, skip or opponent routing");
        }
        foreach(var bad in new Action<PredictionPacket>[]{
            p=>p.seats[1]=0,p=>p.targets[0]=0,p=>p.targets[2]=3,p=>p.remaining=0,p=>p.first++,
            p=>p.complete=4,p=>p.chatPlusOne=6}){
            var seat=Predictions(3);bad(seat.prediction);table.BindCrownRoom(seat);
            Expect(seat.activity==null,"Unsafe room prediction packet");
        }
        View CrownSeat(){
            var moves=new int[112];
            moves[0*8+7]=7;moves[0*8+5]=10;
            moves[7*8+1]=1;moves[7*8+0]=11;
            return new View{game="crown-clash",phase="dealt",localRoom=true,
                options=new string[11],cards=new[]{"AS","","","","","",""},
                crown=new CrownPacket{pocket=new[]{"2S","3S","4S","5S","6S","7S"},buttons=8,moves=moves}};
        }
        int Gesture(int from,int to){
            var seat=CrownSeat();
            table.BindCrownRoom(seat);
            var hand=(CrownArrange)seat.activity;
            Expect(seat.options.Length==8&&!hand.Begin(1,0,0,0,null),"Empty slot or hidden shortcuts");
            Expect(hand.Begin(from,0,0,0,null)&&hand.Point(to,from==to?0:100,0,.15f,null,true),"Guest card release");
            return hand.ReleaseAction();
        }
        Expect(Gesture(7,7)==0&&Gesture(0,0)==6&&Gesture(0,14)==6&&Gesture(0,7)==6,"Room tap or return");
        Expect(Gesture(0,5)==9&&Gesture(7,0)==10&&Gesture(7,3)==-1,"Wrong room move index");
        var invalid=CrownSeat();invalid.crown.moves[0]=12;table.BindCrownRoom(invalid);
        Expect(invalid.activity==null,"Invalid room move");
        var unrelated=CrownSeat();unrelated.localRoom=false;table.BindCrownRoom(unrelated);
        Expect(unrelated.activity==null,"Guest packet in practice");
        View Journal(int id,int[] slots,bool enabled=true,string message="Sample"){
            var view=new View{game="last-train",phase="night",localRoom=true,secret="Role",names=new string[slots.Length],
                journal=new JournalPacket{journey=id,seconds=9,enabled=enabled,cabins=slots,
                    reports=new[]{new JournalReport{night=1,kind="check",message=message,facts=new[]{"Guest","good","dust"}}}}};
            table.BindRoomActivity(view);
            return view;
        }
        var endView=new View{game="last-train",localRoom=true,phase="night",options=new[]{"Back to results"},
            questRows=new[]{new TrainQuestRow{player="Lee",key="crowd",count=2}}};
        table.BindRoomActivity(endView);
        Expect(endView.activity==null,"Early quest results");
        endView.phase="Side quests";
        table.BindRoomActivity(endView);
        Expect(endView.activity is TrainJourney.QuestBoard results&&results.completed==1,"Missing room quests");
        var original=new[]{0,1,2,3,4,5};
        View Team(int journey,int night,int incoming,string phase="night"){
            var v=Journal(journey,original);
            v.phase=phase;
            v.options=new[]{"Team chat"};
            v.journal.teamRound=night;
            v.journal.incoming=incoming;
            v.journal.teamLog="Private";
            v.journal.teamPlusOne=phase=="night"?1:0;
            table.BindRoomActivity(v);
            return v;
        }
        Expect(Team(1,1,2).options[0]=="Team chat (2)","Missing team badge");
        var opened=Team(1,1,2,"Team chat");
        Expect(table.UnreadTeam(opened)==2,"Opening editor marked messages read");
        table.ReadTeam(opened);
        Expect(Team(1,1,2).options[0]=="Team chat","Read badge after poll");
        Expect(Team(1,1,3).options[0]=="Team chat (1)","New teammate message");
        Expect(table.UnreadTeam(Team(1,2,2))==2,"Night crossover");
        Expect(table.UnreadTeam(Team(2,1,2))==2,"Journey crossover");
        Expect(!HasTeam(Team(2,1,2,"morning")),"Daytime team tab");
        var book=Journal(1,original).notebook;
        book.Write("Private");
        book.Person(2).Write("Window");
        book.Person(2).mark=TrainNotebook.Mark.Trust;
        var sketch=book.Sketch;
        Expect(Journal(1,original).notebook.Reports.Count==1,"Duplicate deliveries");
        Expect(Journal(1,original,false).notebook==null,"Private panel replaced");
        Expect(Journal(1,new[]{0,2,2}).notebook==null,"Ambiguous seats");
        var resumed=Journal(1,new[]{0,2,3,4,5},true,"Changed").notebook;
        Expect(resumed.Reports[0].Text(1)=="Guest 的查验结果为好人。有灰尘痕迹。"&&
            resumed.Reports[0].Text(2)=="Guest 的查驗結果為好人。有灰塵痕跡。","Guest report localization");
        Expect(resumed.text=="Private"&&resumed.Sketch==sketch&&resumed.Reports[0].message=="Changed","Lost journey");
        Expect(resumed.Person(1).text=="Window"&&resumed.Person(1).mark==TrainNotebook.Mark.Trust&&
            resumed.Person(2).text=="","Notes changed passenger");
        var guest=Journal(1,original);
        Expect(guest.PrivateText(2)==guest.secret,"Old card fallback");
        const string head="inspector\nTeam votes   /   🌙";
        const string tail="\nTeam   /   Night 1   /   check   /   Sample";
        guest.secret=head+"\nNight 1   /   check   /   Sample"+tail;
        guest.journal.cardRole="inspector";
        guest.journal.cardStart=head.Length;
        table.BindRoomActivity(guest);
        Expect(guest.PrivateText(0)==guest.secret&&guest.PrivateText(1).StartsWith("检查员")&&
            guest.PrivateText(2).Contains("第 1 夜   /   查驗   /   Guest 的查驗結果為好人。")&&
            guest.PrivateText(2).EndsWith(tail),"Translated guest clue or team text");
        guest.secret+="\nLetter";
        Expect(guest.PrivateText(1).EndsWith(tail+"\nLetter"),"Lost appended letter");
        guest.secret="Other panel";
        Expect(guest.PrivateText(2)==guest.secret,"Stale private text");
        var mismatch=Journal(1,original);
        mismatch.secret=head+"\nNight 1   /   check   /   Other";
        mismatch.journal.cardRole="inspector";
        mismatch.journal.cardStart=head.Length;
        table.BindRoomActivity(mismatch);
        Expect(mismatch.PrivateText(1)==mismatch.secret,"Mismatched report replaced another panel");
        var medic=Journal(1,original);
        const string supplies="medic\nHeal used   /   Poison available";
        var pendingQuest=TrainJourney.QuestBoard.GuestCard("clean",-1,0);
        medic.secret=supplies+pendingQuest+tail;
        medic.journal.reports=Array.Empty<JournalReport>();
        medic.journal.cardRole="medic";medic.journal.cardStart=supplies.Length;
        medic.journal.questKey="clean";medic.journal.questCount=-1;
        table.BindRoomActivity(medic);
        Expect(medic.PrivateText(2).StartsWith("醫生\n治療已用   /   毒藥可用")&&
            medic.PrivateText(2).Contains("旅程結束時計算")&&medic.PrivateText(1).EndsWith(tail),"Guest pending quest");
        medic.journal.questKey="nose";
        table.BindRoomActivity(medic);
        Expect(medic.PrivateText(1).EndsWith(pendingQuest+tail),"Mismatched quest replaced");
        var ally=Journal(1,original);
        var teamPacket=ally.journal;
        teamPacket.sent=2;teamPacket.cardRole="saboteur";teamPacket.reports=Array.Empty<JournalReport>();
        teamPacket.teamStatus="Team votes\nYou   /   Skip";
        teamPacket.teamZh="队伍投票\n你   /   跳过";teamPacket.teamTw="隊伍投票\n你   /   跳過";
        const string message="\nSkip   Team votes 🌙";
        teamPacket.teamLog="Team only    /    2 of 6 sent\n"+teamPacket.teamStatus+message;
        ally.secret="saboteur\n"+teamPacket.teamStatus;
        teamPacket.cardStart=ally.secret.Length;
        ally.secret+=message;
        table.BindRoomActivity(ally);
        Expect(ally.PrivateText(1)=="破坏者\n"+teamPacket.teamZh+message&&
            teamPacket.TeamText(2)=="僅隊友可見    /    已傳送 2 / 6\n"+teamPacket.teamTw+message,"Translated team projection");
        teamPacket.sent=3;
        Expect(teamPacket.TeamText(1)==teamPacket.teamLog,"Mismatched team count");
        var fresh=Journal(2,original).notebook;
        Expect(fresh.text==""&&fresh.Person(2).text==""&&fresh.Sketch!=sketch,"Notes crossed journeys");
        table.BindRoomActivity(new View());
        Expect(Journal(2,original).notebook!=fresh,"Rejoined with another guest's book");
        View Poll(string key,string mode){
            var view=new View{game="last-train",roomActivity=mode,activityKey=key,courseSeed=17};
            table.BindRoomActivity(view);
            return view;
        }
        // The roster can shrink when a player leaves. Cabin numbers stay fixed.
        var packet=new PatrolPacket{at=1,remaining=7500,available=new[]{true,false,true,true,true,true,true,true},
            nearby=new[]{new Sighting{seat=8,dir=-1},new Sighting{seat=3,dir=1,ally=true},
                new Sighting{seat=5},new Sighting{seat=0},new Sighting{seat=2,dir=5}}};
        View Patrol(string phase="night"){
            var v=new View{game="last-train",phase=phase,roomActivity="patrol",patrol=packet,
                actors=new[]{"fox","cat","bear","owl","dog","duck","bat"}};
            table.BindRoomActivity(v);
            return v;
        }
        var aisle=Patrol();
        var p=(TrainPatrol)aisle.activity;
        Expect(p.size==8&&p.budget==.5f&&aisle.map.Length==8&&aisle.map[1].label.Contains("×"),"Changed cabin order");
        Expect(p.figures.Length==2&&p.figures[0]==(-1,-1,(string)null)&&p.figures[1]==(2,1,"Ally")&&p.Danger,"Unsafe sightings");
        packet.visiting=true;
        Expect(Patrol().activity is TrainPatrol room&&room.inside&&!room.empty&&!room.Danger&&room.figures.Length==0,"Occupied cabin leak");
        packet.visiting=false;packet.empty=true;
        Expect(Patrol().activity is TrainPatrol empty&&empty.inside&&empty.empty&&empty.figures.Length==0,"Empty cabin leak");
        Expect(Patrol("Paused").activity==null,"Paused hall");
        packet.at=9;Expect(Patrol().activity==null,"Invalid cabin");
        packet.at=1;packet.remaining=0;Expect(Patrol().activity==null,"Expired patrol");
        Console.WriteLine("Room patrol seat order, bounds, visibility and expiry passed");
        var run=(TrainClimb)Poll("run","climb").activity;
        run.Step(.016,1,0,false);
        Poll("run",null);
        Expect(ReferenceEquals(run,Poll("run","climb").activity),"Climb restarted on resume");
        Expect(!ReferenceEquals(run,Poll("new","climb").activity),"Climb crossed room boundary");
        var form=Poll("coin","balance");
        var meter=(TrainBalance)form.balance.Target;
        for(int i=0;i<5000&&meter.progress<8;i++){
            if(i%30==0)form=Poll("coin","balance");
            form.balance(.016f,meter.needle+.4f*meter.speed>.50f);
        }
        Expect(meter.progress>=8&&ReferenceEquals(meter,form.balance.Target),"Balance lost on poll");
        Expect(Poll("next","balance").balance(0,false).progress==0,"Balance leaked into another night");
        Console.WriteLine("Room climb resume, poll continuity, balance and challenge resets passed");
    }
}
