using System;
using System.Linq;

sealed partial class TrainJourney {
    public static void BallotChecks(){
        int ties=0,signals=0,removed=0,hidden=0,open=0;
        void Check(bool ok,string key){if(!ok)throw new Exception("Ballot "+key);}
        Check(TrainDeparture.Walk(.5f)==0&&TrainDeparture.Walk(2.25f)==1,"walk window");
        Check(TrainDeparture.Hop(2.35f)==0&&TrainDeparture.Hop(3.1f)==1,"hop window");
        Check(TrainDeparture.Rise(4.7f)==0&&TrainDeparture.Recoil(4.7f)==1,"firing instant");
        Check(TrainDeparture.Drift(5.75f)==0&&TrainDeparture.Drift(7.3f)==1,"space window");
        for(int tick=4701;tick<=5750;tick++){
            float age=tick/1000f;
            double distance=4.4*(1-Math.Exp(-(tick-4700)*.0023));
            Check(Math.Abs(TrainDeparture.Rise(age)-distance)<.00001,"legacy flight curve");
        }
        for(int seed=0;seed<512;seed++){
            long time=100;
            var m=new TrainJourney("cat",new Random(seed)){size=5+seed%8,now=()=>time};
            m.Start("speaker");m.Begin();
            bool seal=(seed/8)%2==0;
            if(seal){m.eventsOn=true;m.ApplyEvent("sealed");}
            m.night.signal=(seed/16)%2==0;
            m.Debate(1);
            var voting=m.Step(-2);
            var draft=(TrainVote)voting.activity;
            Check(draft.Action(voting)<0&&draft.seats.SequenceEqual(m.Live),"empty draft");
            draft.SelectSlot(draft.seats.Length);
            Check(draft.Action(voting)<0,"invalid shortcut");
            draft.Cycle(-1);Check(draft.selected==draft.seats.Last(),"reverse start");
            for(int i=0;i<draft.seats.Length;i++){
                draft.Cycle(1);
                Check(draft.selected==draft.seats[i]&&!m.spent[0],"keyboard selection");
            }
            draft.SelectSlot(1);
            draft.Toggle();
            int confirm=draft.Action(voting);
            foreach(TrainVote.Control kind in Enum.GetValues(typeof(TrainVote.Control))){
                foreach(int? contact in new int?[]{null,0,11}){
                    void Down()=>draft.Begin(voting,kind,confirm,contact,12,18);
                    bool Up()=>draft.Finish(voting,kind,confirm);
                    Down();draft.Track(contact,true,12,18,false);Check(!Up(),"cancelled vote");
                    Down();draft.Track(3,false,12,18,false);Check(!Up(),"new finger");
                    Down();draft.Track(contact,false,20,18,true);Check(!Up(),"dragged vote");
                    Down();Check(!draft.Finish(voting,kind,confirm+1),"changed target");
                    Down();draft.Track(contact,false,14,20,true);Check(Up()&&!Up(),"one tap");
                }
            }
            Check(draft.Action(voting)==confirm&&!m.spent[0],"premature Speaker vote");
            draft.Select(TrainVote.Skip);
            Check(voting.options[draft.Action(voting)]=="Skip"&&!m.spent[0],"boosted skip");
            foreach(int candidate in m.Live){
                draft.Select(candidate);
                Check(voting.options[draft.Action(voting)]=="Double "+m.Name(candidate),"double mapping");
            }
            draft.Select(1);
            draft.Begin(voting,TrainVote.Control.Confirm,confirm,1,0,0);
            var pin=m.Step(Array.IndexOf(voting.options,"Pin suspect"));
            Check(pin.activity==null&&draft.Action(pin)<0,"menu leaked vote");
            voting=m.Step(Array.IndexOf(pin.options,"Back"));
            Check(!draft.Finish(voting,TrainVote.Control.Confirm,confirm),"stale release after menu");
            Check(voting.activity==draft&&draft.selected==1&&draft.twice&&!m.spent[0],"menu lost draft");
            voting=m.Step(-2);
            Check(voting.activity==draft,"poll lost draft");
            var ballotView=m.Step(draft.Action(voting));
            Check(m.spent[0]&&draft.Action(ballotView)<0,"Speaker consumption");
            void Verify(PartyTable.View v,bool first){
                var ballot=(TrainBallot)v.activity;
                Check(ballot.alignment==null,"early team");
                if(m.phase=="tie"||m.removedSeat<0)Check(ballot.departure==null,"spurious launch");
                else Check(ballot.departure.seat==m.removedSeat&&ballot.departure.Age==0,"wrong departing seat");
                Check(!v.options.Contains("Journey log"),"live log");
                Check(v.secret.Contains("PUBLIC RECORD")&&!v.secret.Contains("Attack:"),"public history");
                Check(v.secret.Contains("You    Ollie ×2")==!seal,"history sealing");
                if(!first)Check(v.secret.Contains("Runoff "),"runoff history");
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
                var second=(TrainVote)next.activity;
                Check(next.phase=="Runoff"&&second!=draft&&second.Action(next)<0&&!second.speaker,"runoff");
                Check(second.seats.SequenceEqual(m.candidates),"runoff seats");
                second.Select(m.size);second.Toggle();
                Check(second.selected==TrainVote.None&&!second.twice&&draft.Action(next)<0,"invalid runoff choice");
                if(seal)Check(!next.detail.Contains("×2"),"runoff disclosure");
                second.Select(TrainVote.Skip);Verify(m.Step(second.Action(next)),false);
            }
            Check(m.phase=="result","missing result");
            int seat=m.removedSeat;
            if(seat>=0){
                removed++;
                var flight=((TrainBallot)m.Step(-2).activity).departure;
                time+=4700;
                Check(Math.Abs(flight.Age-TrainDeparture.Fire)<.00001,"launch");
                time+=1050;
                var space=((TrainBallot)m.Step(-2).activity).departure;
                Check(space.Age>=TrainDeparture.Space&&space.Age==flight.Age,"poll restarted flight");
                time+=1249;
                var before=m.Step(-2);
                Check(before.poll&&((TrainBallot)before.activity).alignment==null,"6999ms");
                Check(before.secret.Contains("Alignment pending"),"early history result");
                time++;
                Check(!m.Step(-2).secret.Contains("Alignment pending"),"stale history result");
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
        long clock=0;
        var timedVote=new TrainJourney("cat",new Random(3)){now=()=>clock};
        timedVote.Start("speaker");timedVote.Begin();timedVote.eventsOn=true;timedVote.Debate(1);
        var active=timedVote.Step(-2);
        var stale=(TrainVote)active.activity;
        stale.Select(1);stale.Toggle();clock=timedVote.deadline;
        timedVote.Step(stale.Action(active));
        Check(!timedVote.spent[0]&&timedVote.log.Any(x=>x.Contains("You    Skip")),"expired vote");
        timedVote.Start("passenger");timedVote.Begin();timedVote.alive[0]=false;timedVote.Debate(-1);
        var watching=timedVote.Step(-2);
        Check(watching.activity==null&&watching.options.Contains("Watch"),"spectator vote");
        Check(ties>0&&signals>0&&removed>0&&open>0&&hidden>0,"coverage");
        Console.Error.WriteLine($"Ballots: {ties} runoffs, {signals} signal stops, {removed} departures, {open} open, {hidden} sealed");
    }
}
