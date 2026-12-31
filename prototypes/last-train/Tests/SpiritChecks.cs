using System;
using System.Linq;
using System.Text.Json;

sealed partial class TrainJourney {
    public static void SpiritChecks(){
        long t=0;
        var m=new TrainJourney("cat",new Random(203));m.now=()=>t;
        PartyTable.View v=null;
        void Check(bool ok,string what){if(!ok)throw new Exception("Spirit "+what);}
        void Click(string action){
            int i=Array.IndexOf(v.options,action);Check(i>=0,action+" in "+v.phase);v=m.Step(i);
        }
        void Ghost(){
            m.Start("passenger");m.Begin();m.alive[0]=false;m.phase="morning";m.ledger="Out";v=m.Step(-1);
        }
        Ghost();Click("Ghost whisper");Click("Ollie");Check(!v.options.Contains("Ollie"),"self subject");
        Click("Mochi");Click("Trust");Check(!v.options.Contains("Ghost whisper"),"spent");
        m.DeliverMessages();Check(m.reports.Last().Contains("delivered"),"survivor");
        Check(!m.book.Reports.Any(),"sender confirmation recorded");
        Click("Ghost climb");Click("Start climb");
        Check(v.activity==m.climb&&v.activity!=null,"course");
        t=13000;v=m.Step(-2);Check(v.activity!=null,"time alone");
        Click("Back");Click("Resume climb");
        var peak=m.climb.course.route.Last();
        m.climb.player.Place(peak.x,peak.y+.5,peak.z);
        for(int i=0;i<10;i++)m.climb.Step(.016,0,0,false);
        v=m.Step(-2);Click("Ollie");
        Check(v.secret.Contains("Signal    Ollie    "+Title(m.roles[1]))&&!v.detail.Contains("Signal"),"private reveal");
        Check(m.book.Reports.Single().kind=="ghostReveal","signal report");
        Console.WriteLine(JsonSerializer.Serialize(new{spirit=true,m.roles,words=TrainMatch.Words,role=m.roles[1]}));
        Click("Ghost climb");Click("Start climb");m.climb.summit=true;t+=11999;v=m.Step(-2);
        Check(v.poll&&!v.options.Contains("Mochi"),"early reveal");t++;v=m.Step(-2);
        Check(!v.options.Contains("Ollie")&&!v.options.Contains("You")&&v.options.Contains("Mochi"),"one per role");
        Click("Mochi");Click("Predict ballot");Click("Nobody");Click("Stake 10");
        Check(m.coins[0]==15&&!v.options.Contains("Predict ballot"),"hold");
        m.SettlePrediction(-1);Check(m.coins[0]==35,"win");
        Ghost();Click("Predict ballot");Click("Ollie");Click("Stake 5");m.SettlePrediction(2);
        Check(m.coins[0]==20,"loss");
        Click("Ghost climb");Click("Start climb");Click("Back");Check(!v.options.Contains("Ghost whisper"),"forfeit");
        Ghost();Click("Ghost whisper");Click("Ollie");Click("Just a word");Click("Wait");m.alive[1]=false;
        m.DeliverMessages();Check(m.reports.Last().Contains("left before dawn"),"failed delivery");
    }
}
