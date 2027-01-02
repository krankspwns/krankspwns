using System;
using System.Linq;

partial class MuseumMatch {
    static void DeadlineChecks(){
        foreach(int seconds in new[]{45,60,90})foreach(int size in new[]{5,8,12})
        foreach(bool submitted in new[]{false,true}){
            long time=30000;
            var m=new MuseumMatch("cat",()=>time,new Random(size));
            m.size=size;m.Start();m.phase="live";m.discussionSeconds=seconds;m.Meeting(m.me,null);
            time+=seconds*1000-1;
            var v=m.Step(-2);
            Require(m.phase=="discussion"&&v.activity is MuseumDiscussion d&&d.seconds==1,"Final discussion second");
            v.draft="after close";
            int send=Array.IndexOf(v.options,"Send message");
            Require(send>=0,"Missing message action");
            time++;v=m.Step(send);
            Require(m.phase=="voting"&&v.draft==null&&!m.chat.Any(line=>line.Contains("after close")),"Late discussion message");
            v=m.Step(Array.IndexOf(v.options,"Finn"));
            int seal=Array.IndexOf(v.options,"Seal vote / Finn");
            Require(seal>=0,"Missing vote action");
            if(submitted)m.Step(seal);
            // No poll during the bot response window, as when the app is suspended.
            time=m.deadline+(submitted?5000:0);
            v=m.Step(submitted?-2:seal);
            Require(m.phase=="verdict"&&m.sealedVotes.Count==(submitted?1:0),"Bot voted after the deadline");
            var result=((MuseumBallots)v.activity).ledger;
            Require(result.votes.Length==size&&result.reason=="skip"&&result.removed==Skip,"Missing votes must skip");
            Emit(new{delayed=size,submitted,seconds,ballots=result.votes.Select(q=>q.target),duration=m.deadline-time});
        }
    }
    static void BallotChecks(){
        DeadlineChecks();
        Require(MuseumVerdict.Escort(0,false)==(-80f,.9f,0f),"Escort entry");
        Require(MuseumVerdict.Escort(1.6f,false)==(0f,1f,1f)&&MuseumVerdict.Escort(0,true)==(0f,1f,1f),"Escort end");
        var half=MuseumVerdict.Escort(.8f,false);
        Require(half.alpha==1&&Math.Abs(half.offset+4.31f)<.1f,"Escort easing");
        for(int count=5;count<=12;count++){
            long time=20000;
            var m=new MuseumMatch("cat",()=>time,new Random(count));
            m.size=count;m.Start();m.phase="live";m.Meeting(m.me,null);
            time=m.deadline;
            var v=m.Step(-2);
            Require(m.phase=="voting"&&m.deadline==time+25000,"Voting deadline");
            Require(v.activity is MuseumBallots fresh&&fresh.choice==null&&!fresh.locked&&fresh.status.Length==count,"Fresh ballot");
            Require(((MuseumBallots)v.activity).looks.SequenceEqual(m.players.Select(p=>p.look)),"Voting portraits");
            v=m.Step(Array.IndexOf(v.options,"Finn"));
            int stale=Array.IndexOf(v.options,"Seal vote / Finn");
            Require(stale>=0,"Missing confirmation");
            time=m.deadline-1;
            v=m.Step(-2);
            var pending=(MuseumBallots)v.activity;
            Require(pending.choice=="Finn"&&!pending.locked&&pending.status.Count(s=>s=="Sealed")==count-1,"Vote status");
            Require(pending.ledger==null&&pending.call.victim==null&&pending.call.number==1,"Premature result");
            foreach(int code in new[]{1,2}){
                string prompt=new MuseumText(code).Ballot(pending,v.detail);
                Require(prompt.Contains("You")&&!prompt.Contains("Finn")&&!prompt.Contains(" voted "),"Translation leaked vote");
            }
            Require(v.options[stale]=="Seal vote / Finn"&&!v.detail.Contains(" voted "),"Leaked choices");
            var votes=m.players.Skip(1).Select(p=>m.sealedVotes[p.id]).ToArray();
            time++;
            v=m.Step(stale);
            Require(m.phase=="verdict"&&v.detail.StartsWith("You voted Skip")&&m.deadline==time+8000,"Late vote accepted");
            var ledger=((MuseumBallots)v.activity).ledger;
            Require(ledger.votes.Length==count&&ledger.votes[0]==(0,Skip),"Late ballot in translated result");
            foreach(var ballot in ledger.votes)
                Require(ledger.groups.Single(g=>g.seats.Contains(ballot.seat)).target==m.Choice(ballot.target),"Translated ballot mismatch");
            Require(ledger.groups.Sum(g=>g.seats.Length)==count&&ledger.groups.Any(g=>g.target=="Skip"&&g.seats.Contains(0)),"Verdict ledger");
            Require(ledger.looks.SequenceEqual(m.players.Select(p=>p.look))&&ledger.names.SequenceEqual(m.players.Select(p=>p.name)),"Verdict identity");
            Require(ledger.groups.SelectMany(g=>g.seats).OrderBy(i=>i).SequenceEqual(Enumerable.Range(0,count)),"Missing voter");
            Require(ledger.removed<0?ledger.alignment==null:ledger.alignment==(m.players[ledger.removed].thief?"Thief":"Staff"),"Alignment disclosure");
            Require(!m.sealedVotes.ContainsKey(0)&&m.history.Count==1,"Counted unsealed pick");
            Emit(new{timeoutBallot=count,votes,removed=Array.FindIndex(m.players,p=>!p.alive),m.verdict});
            time+=7999;v=m.Step(-2);
            Require(m.phase=="verdict"&&!v.options.Contains("Continue"),"Early verdict exit");
            time++;m.Step(-2);
            Require(m.phase=="live"||m.phase=="finished","Verdict timeout");
        }
        // All compact group layouts, including one voter per candidate and unanimous skips.
        for(int mask=0;mask<2048;mask++){
            var layout=new System.Collections.Generic.List<(string,int[])>();
            int run=1;
            for(int i=0;i<12;i++){
                if(i==11||(mask&(1<<i))!=0){layout.Add(("Group",new int[run]));run=1;}
                else run++;
            }
            var record=new MuseumVerdict{groups=layout.ToArray()};
            int height=0;
            for(int i=0;i<layout.Count;i+=3)height+=record.RowHeight(i);
            Require(height<=395,"Ledger covers controls");
        }
    }
}
