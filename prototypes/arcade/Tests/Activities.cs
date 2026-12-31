using System;

public sealed partial class PartyTable {
    static void CheckRoomChallenges(){
        var table=new PartyTable();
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
