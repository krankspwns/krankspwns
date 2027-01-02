#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
using System;
using System.Linq;

public sealed partial class PartyTable {
    [Serializable] public sealed class StrikePacket {
        public int deal,penalty,age;
        public int[] order,picks;
        // Practice only.
        [NonSerialized] public string code;
        [NonSerialized] public double mult;
    }
    sealed class GuestStrike {
        public readonly CrownShowdown show;
        public readonly int[] hits,leaders;
        public readonly float start;
        public float end,shift;
        public readonly (float x,float y)[] spots;
        public bool skipped;
        readonly int deal,row;
        readonly string[] names;
        public readonly int[] order;
        readonly int[] seats;
        GuestStrike(View v,StrikePacket packet,CrownRules.Result result,string[][] hands,string[] calls){
            var board=v.reveal;
            names=v.names;order=packet.order;seats=board.seats;
            deal=packet.deal;row=board.row;
            // Catch up with the room's clock, by no more than 1.2 seconds, so every screen shows it together.
            start=board.received-Math.Min(packet.age,1200)*.001f;
            hits=result.losers;leaders=hits.Length==0?Array.Empty<int>():result.champions;
            spots=StrikeSpots.layout?.Invoke(packet.order.Select(i=>seats[i]).OrderBy(seat=>Array.IndexOf(seats,seat)).ToArray(),row-1);
            StrikeSpots.spots=spots;
            try{show=new CrownShowdown(deal,row-1,result,hands,calls){sharedSharkClock=true};}finally{StrikeSpots.spots=null;}
            for(int i=0;i<seats.Length;i++)show.skippedCalls[seats[i]]=packet.picks[i]==-1;
            end=hits.Length==0?show.cascade+CrownClash.Lead+CrownClash.End:
                hits.Max(i=>show.Contact(i))+1.5f;
        }
        public bool Playing(float now,bool reduced)=>!reduced&&!skipped&&now-start+shift<end;
        public static GuestStrike Bind(View v,GuestStrike prior){
            var board=v.reveal;
            var p=board.strike;
            int n=board.seats.Length,r=board.row-1;
            if(p==null||r<0||p.deal<=0||p.deal>int.MaxValue/6||p.age<0||
               p.order?.Length!=n||p.picks?.Length!=n||
               p.penalty<0||p.penalty>10000)return null;
            int used=0;
            for(int i=0;i<n;i++){
                int seat=p.order[i],target=p.picks[i];
                if(seat<0||seat>=n||(used&(1<<seat))!=0||
                   target< -2||target==i||target>=n)return null;
                used|=1<<seat;
            }
            if(prior!=null&&prior.deal==p.deal&&prior.row==board.row){
                // Completed rows are immutable. Never restart a skipped strike on a poll.
                return prior.names.SequenceEqual(v.names)&&prior.order.SequenceEqual(p.order)&&
                    prior.seats.SequenceEqual(board.seats)?prior:null;
            }
            if(p.age>=6000)return null;
            int first=r<3?r:4,width=r<2?1:r==2?2:3;
            var hands=new string[n][];
            var calls=new string[n];
            for(int i=0;i<n;i++){
                hands[i]=new string[width];
                Array.Copy(board.faces,7*i+first,hands[i],0,width);
                calls[i]=p.picks[i]==-2?"—":p.picks[i]==-1?"Skip":v.names[board.seats[p.picks[i]]];
            }
            var result=CrownRules.Evaluate(r,hands);
            // The room decides penalties and losers. Reconstruct leaders only
            // from fully public faces and keep tied attackers in table order.
            int[] losses=p.order.Where(i=>(board.losses[i]&(1<<r))!=0).ToArray();
            if(!losses.OrderBy(i=>i).SequenceEqual(result.losers)||(losses.Length==0)!=(p.penalty==0))return null;
            // Compute on the playing roster only. Project into displayed seat
            // coordinates once, after evaluating wildcards, ties and calls.
            int Seat(int i)=>board.seats[i];
            result.losers=losses.Select(Seat).ToArray();
            result.penalty=p.penalty;
            result.champions=p.order.Where(i=>Array.IndexOf(result.champions,i)>=0).Select(Seat).ToArray();
            T[] Display<T>(T[] values,T empty){
                var displayed=new T[v.names.Length];
                Array.Fill(displayed,empty);
                for(int i=0;i<n;i++)displayed[Seat(i)]=values[i];
                return displayed;
            }
            result.labels=Display(result.labels,"");
            result.effective=Display(result.effective,Array.Empty<string>());
            return new GuestStrike(v,p,result,Display(hands,Array.Empty<string>()),Display(calls,""));
        }
    }
    GuestStrike guestStrike;
}
#endif
