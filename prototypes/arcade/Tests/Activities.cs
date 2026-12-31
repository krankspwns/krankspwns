using System;

public sealed partial class PartyTable {
    static void CheckRoomReveals(PartyTable table){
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
                    reports=new[]{new JournalReport{night=1,kind="check",message=message}}}};
            table.BindRoomActivity(view);
            return view;
        }
        var original=new[]{0,1,2,3,4,5};
        var book=Journal(1,original).notebook;
        book.Write("Private");
        book.Person(2).Write("Window");
        book.Person(2).mark=TrainNotebook.Mark.Trust;
        var sketch=book.Sketch;
        Expect(Journal(1,original).notebook.Reports.Count==1,"Duplicate deliveries");
        Expect(Journal(1,original,false).notebook==null,"Private panel replaced");
        Expect(Journal(1,new[]{0,2,2}).notebook==null,"Ambiguous seats");
        var resumed=Journal(1,new[]{0,2,3,4,5},true,"Changed").notebook;
        Expect(resumed.text=="Private"&&resumed.Sketch==sketch&&resumed.Reports[0].message=="Changed","Lost journey");
        Expect(resumed.Person(1).text=="Window"&&resumed.Person(1).mark==TrainNotebook.Mark.Trust&&
            resumed.Person(2).text=="","Notes changed passenger");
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
