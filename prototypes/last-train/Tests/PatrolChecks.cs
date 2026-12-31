using System;
using System.Linq;
using System.Text.Json;

sealed partial class TrainJourney {
    public static void PatrolChecks(){
        var m=new TrainJourney("fox",new Random(127));
        long time=0;m.now=()=>time;
        string[] jobs={"passenger","speaker","trainee","careful","inspector"};
        foreach(int count in new[]{5,8,12})
        foreach(bool fast in new[]{false,true})
        foreach(int round in new[]{1,2}){
            time=0;m.size=count;m.Start("speaker");m.Depart(true,false);
            m.quick=fast;m.round=round;
            for(int i=1;i<count;i++)m.roles[i]=jobs[(i-1)%jobs.Length];
            m.walking=true;
            for(time=0;time<=35000;time+=250){
                m.concealed=time%500==0;
                m.door=(int)(time/250)%count;
                m.inside=time%3250==0;
                var nearby=m.Nearby(time).Select(x=>new{seat=x.seat+1,x.dir,x.ally}).ToArray();
                var positions=Enumerable.Range(1,count-1).Select(i=>m.Location(i,time).seat+1).ToArray();
                Console.WriteLine(JsonSerializer.Serialize(new{scouts=true,count,fast,round,time,m.roles,
                    m.inside,m.concealed,m.door,positions,nearby}));
            }
            m.walking=false;
            if(m.Nearby(9000).Any())throw new Exception("Aisle visible from home");
            m.phase="responses";
            if(m.Live.Any(i=>i!=0&&m.Location(i,9000).seat>=0))throw new Exception("Scout leaked into responses");
        }
    }
}
