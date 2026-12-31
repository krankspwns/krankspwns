using System;

public sealed partial class PartyTable {
    static void CheckRoomChallenges(){
        var table=new PartyTable();
        View Poll(string key,string mode){
            var view=new View{game="last-train",roomActivity=mode,activityKey=key,courseSeed=17};
            table.BindRoomActivity(view);
            return view;
        }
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
