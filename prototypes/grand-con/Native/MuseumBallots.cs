using System;
using System.Collections.Generic;
using System.Linq;

// This view carries only public seal status and the local player's own selection.
sealed class MuseumBallots {
    public MuseumReport call;
    public long seconds;
    public string[] status;
    public int[] looks;
    public MuseumVerdict ledger;
    public float age;
    public string choice;
    public bool locked,eligible;
}

partial class MuseumMatch {
    const int Unset=-2,Skip=-1;
    int pendingVote=Unset;
    string report;
    MuseumReport meetingCall;
    readonly List<(string text,MuseumVerdict result)> history=new();
    readonly Dictionary<int,int> sealedVotes=new();
    long botVoteAt;

    string MeetingHeader()=>report+"    /    "+publicDone+" of "+publicTotal+" jobs";
    string Choice(int id)=>id==Unset?null:id==Skip?"Skip":names[id];
    void Vote(){
        phase="voting";deadline=now+25000;
        pendingVote=Unset;sealedVotes.Clear();
        botVoteAt=now+650;
    }
    void PollBallots(){
        // The legacy room resolves expired votes before it ticks any bots.
        if(now>=deadline){Resolve();return;}
        if(now>=botVoteAt)
            foreach(var p in Living)
                if(p!=me&&!sealedVotes.ContainsKey(p.id))sealedVotes.Add(p.id,Ballot(p));
        if(Living.All(p=>sealedVotes.ContainsKey(p.id)))Resolve();
    }
    void ShowBallots(PartyTable.View v){
        if(phase=="verdict"){
            v.phase="The museum has spoken    /    "+SecondsLeft(deadline)+"s";
            v.detail=string.Join("\n",chat);
            v.activity=new MuseumBallots{seconds=SecondsLeft(deadline),ledger=history.Last().result,age=(8000+now-deadline)/1000f};
            return;
        }
        bool locked=sealedVotes.ContainsKey(me.id);
        var board=new MuseumBallots{
            call=meetingCall,seconds=SecondsLeft(deadline),
            looks=players.Select(p=>p.look).ToArray(),
            choice=Choice(pendingVote),eligible=me.alive,locked=locked,
            status=players.Select(p=>!p.alive?"Out":sealedVotes.ContainsKey(p.id)?"Sealed":"Voting").ToArray()
        };
        v.activity=board;
        v.detail=MeetingHeader()+"\n"+(locked?"Your vote is sealed. Waiting for the other players.":
            me.alive?"Choose a player or Skip. A tie removes nobody.":"Out of play. Waiting for the votes.");
        if(locked||!me.alive)return;
        foreach(var p in Living)Add(p.name,()=>pendingVote=p.id);
        Add("Skip",()=>pendingVote=Skip);
        if(pendingVote!=Unset)Add("Seal vote / "+board.choice,()=>{
            sealedVotes.Add(me.id,pendingVote);
            PollBallots();
        });
    }
    static (int removed,string reason) Result(IEnumerable<int> votes){
        var groups=votes.GroupBy(v=>v).OrderByDescending(g=>g.Count()).ToArray();
        if(groups.Length>1&&groups[0].Count()==groups[1].Count())return (Skip,"tie");
        if(groups.Length==0||groups[0].Key==Skip)return (Skip,"skip");
        return (groups[0].Key,"voted");
    }
    void Resolve(){
        var votes=new List<int>();var lines=new List<string>();
        foreach(var p in Living){
            int target=sealedVotes.TryGetValue(p.id,out int pick)?pick:Skip;
            votes.Add(target);
            lines.Add(p.name+" voted "+Choice(target));
        }
        var electorate=Living.ToArray();
        var groups=electorate.Select((p,i)=>(p.id,target:votes[i])).GroupBy(b=>b.target)
            .Select(g=>(Choice(g.Key),g.Select(b=>b.id).ToArray())).ToArray();
        var (outId,why)=Result(votes);
        verdict=why=="tie"?"Tie    /    No removal":"Skipped    /    No removal";
        if(outId>=0){
            var q=players[outId];q.known=true;q.alive=false;q.bag=null;
            verdict=q.name+" removed    /    "+(q.thief?"Thief":"Staff");
        }
        var result=new MuseumVerdict{
            call=meetingCall,messages=chat.ToArray(),votes=electorate.Select((p,i)=>(p.id,votes[i])).ToArray(),
            removed=outId,reason=why,alignment=outId<0?null:players[outId].thief?"Thief":"Staff",
            groups=groups,looks=players.Select(p=>p.look).ToArray(),names=players.Select(p=>p.name).ToArray()
        };
        history.Add(("Meeting "+(history.Count+1)+"    /    "+MeetingHeader()+"\n"+
            string.Join("\n",chat)+"\n"+string.Join("\n",lines)+"\n"+verdict,result));
        chat.Clear();chat.AddRange(lines);phase="verdict";deadline=now+8000;
    }
}
