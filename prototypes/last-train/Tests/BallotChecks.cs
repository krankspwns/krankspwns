using System;
using System.Linq;

sealed partial class TrainJourney {
    public static void BallotChecks(){
        int ties=0,signals=0,removed=0,hidden=0,open=0;
        void Check(bool ok,string key){if(!ok)throw new Exception("Ballot "+key);}
        for(int seed=0;seed<512;seed++){
            long time=100;
            var m=new TrainJourney("cat",new Random(seed)){size=5+seed%8,now=()=>time};
            m.Start("speaker");m.Begin();
            bool seal=(seed/8)%2==0;
            if(seal){m.eventsOn=true;m.ApplyEvent("sealed");}
            m.night.signal=(seed/16)%2==0;
            m.Debate(1);m.Ballot(1,true);
            void Verify(PartyTable.View v,bool first){
                var ballot=(TrainBallot)v.activity;
                Check(ballot.alignment==null,"early team");
                Check(!v.options.Contains("Journey log"),"live log");
                if(seal){
                    hidden++;
                    Check(ballot.rows==null&&!v.detail.Contains("×2")&&!v.detail.Contains("You    Ollie"),"sealed vote");
                }else{
                    open++;
                    Check(ballot.rows.Select(row=>row.voter).Distinct().Count()==m.size,"electorate");
                    if(first)Check(ballot.rows[0]==("You","Ollie",2),"speaker weight");
                    else Check(ballot.rows[0]==("You","Skip",1),"skip");
                }
            }
            Verify(m.Step(-2),true);
            if(m.phase=="tie"){
                ties++;
                Check(!m.night.signal&&m.candidates.Length>1,"invalid tie");
                var next=m.Step(0);
                Check(next.activity==null&&next.phase=="Runoff"&&!next.options.Any(x=>x.StartsWith("Double ")),"runoff");
                if(seal)Check(!next.detail.Contains("×2"),"runoff disclosure");
                m.Ballot(-1,false);Verify(m.Step(-2),false);
            }
            Check(m.phase=="result","missing result");
            int seat=m.removedSeat;
            if(seat>=0){
                removed++;
                time+=6999;
                var before=m.Step(-2);
                Check(before.poll&&((TrainBallot)before.activity).alignment==null,"6999ms");
                time++;
                var after=(TrainBallot)m.Step(-2).activity;
                Check(after.alignment==(TrainNight.Bad(m.roles[seat])?"Saboteur":"Good"),"7000ms");
                Check((after.rows==null)==seal,"reveal exposed votes");
            }else{
                Check(m.night.signal&&m.outcome.Contains("Signal Stop"),"tie not stopped");
                signals++;
            }
            m.phase="end";m.Step(-2);
            var log=m.Step(0);
            Check(log.phase=="Journey log"&&log.detail.Contains("You    Ollie ×2")&&log.activity==null,"end disclosure");
        }
        Check(ties>0&&signals>0&&removed>0&&open>0&&hidden>0,"coverage");
        Console.Error.WriteLine($"Ballots: {ties} runoffs, {signals} signal stops, {removed} departures, {open} open, {hidden} sealed");
    }
}
