#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
public sealed partial class PartyTable {
    string savedKey;
    TrainBalance roomMeter;
    TrainClimb roomCourse;

    partial void BindRoomActivity(View next){
        // A poll or temporary return to the table retains the current attempt.
        // A different room, night or course must never inherit its progress.
        if(savedKey!=next.activityKey){
            roomCourse=null;roomMeter=null;savedKey=next.activityKey;
        }
        if(next.game!="last-train"||string.IsNullOrEmpty(savedKey))return;
        if(next.roomActivity=="climb"){
            roomCourse??=new TrainClimb((uint)next.courseSeed);
            next.activity=roomCourse;
        }else if(next.roomActivity=="balance"){
            roomMeter??=new TrainBalance(new System.Random());
            next.balance=roomMeter.Step;
        }
    }
}
#endif
