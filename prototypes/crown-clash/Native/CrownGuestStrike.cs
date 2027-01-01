#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
using System;
using System.Linq;

public sealed partial class PartyTable {
    [Serializable] public sealed class StrikePacket {
        public int deal,penalty,age,coins,miss,streak;
        public int[] order,picks;
        public string code;
        public double mult;
        public string[] hits,misses;
    }
    sealed class GuestStrike {
        // The same strike aimed at the detailed grid and at the green table.
        public readonly CrownShowdown show,table;
        public readonly CrownSeats.Spot[] spots;
        public readonly int[] hits,leaders;
        public readonly CrownArena.Plan plan;
        public readonly CrownArena.Result score;
        public readonly StrikePacket packet;
        public readonly float born,end;
        public float start {get;private set;}
        float over=float.PositiveInfinity;
        public float heard;
        public int Row=>row-1;
        readonly int deal,row;
        readonly string[] names;
        readonly int[] order,seats;
        GuestStrike(View v,StrikePacket packet,CrownRules.Result result,string[][] hands,string[] calls,CrownArena.Result arena,CrownArena.Plan reveal){
            var board=v.reveal;
            names=v.names;order=packet.order;seats=board.seats;
            deal=packet.deal;row=board.row;
            this.packet=packet;score=arena;plan=reveal;
            // A phone that hears late joins part-way through, as on the web.
            born=heard=board.received-Math.Min(1200,packet.age)*.001f;
            start=born+(float)plan.end*.001f;
            hits=result.losers;leaders=hits.Length==0?Array.Empty<int>():result.champions;
            show=new CrownShowdown(deal,row-1,result,hands,calls);
            try{
                CrownSeats.table=spots=CrownSeats.Spots(seats,names.Length,row-1);
                table=new CrownShowdown(deal,row-1,result,hands,calls);
            }finally{CrownSeats.table=null;}
            for(int i=0;i<seats.Length;i++)show.skippedCalls[seats[i]]=packet.picks[i]==-1;
            end=hits.Length==0?show.cascade+CrownClash.Lead+CrownClash.End:
                Math.Max(hits.Max(i=>show.Contact(i)),hits.Max(i=>table.Contact(i)))+1.5f;
        }
        // Cards turn, then the attack, the verdict card, a look at the torn cards, and the next row's title.
        public enum Stage { Reveal,Attack,Verdict,After,Next,Done }
        public const float Card=3.2f,Title=1.9f;
        public float Verdict=>Math.Min(start+end,over);
        public float Leave=>Math.Max(born+(float)plan.end*.001f+9,Verdict+Card);
        public Stage At(float now)=>now<Math.Min(start,Verdict)?Stage.Reveal:now<Verdict?Stage.Attack:now<Verdict+Card?Stage.Verdict:
            now<Leave?Stage.After:now<Leave+Title?Stage.Next:Stage.Done;
        public void SkipReveal(float now)=>start=Math.Min(start,now);
        public void Skip(float now)=>over=Math.Min(Verdict,now);
        // Reduced motion: the cards show at once and the verdict follows after a beat.
        public void Calm(float now){over=Math.Min(over,Math.Max(now,born+.95f));start=Math.Min(start,over);}
        public bool Playing(float now,bool reduced)=>!reduced&&now>=start&&now<Verdict;
        // The sounds due between two moments.
        public System.Collections.Generic.IEnumerable<string> Cues(float from,float to,bool reduced){
            bool Due(float t)=>t>from&&t<=to;
            if(!reduced){
                foreach(var s in CrownArena.Sounds(plan))if(born+s.t*.001f<start&&Due(born+(float)s.t*.001f))yield return s.name;
                foreach(var s in Strike)if(start+s.t<Verdict&&Due(start+s.t))yield return s.name;
            }
            if(Due(Verdict+.25f))yield return score.tie?"tie":Array.IndexOf(hits,0)>=0?"youlose":"names";
            if(!score.tie&&Array.IndexOf(hits,0)<0&&Due(Verdict+.7f))yield return "safe";
            if(Due(Leave))yield return "whoosh";
            if(row==4&&Due(Leave+.45f))yield return "final";
        }
        (float t,string name)[] strike;
        public (float t,string name)[] Strike=>strike??=MakeStrike();
        (float t,string name)[] MakeStrike(){
            var list=new System.Collections.Generic.List<(float,string)>();
            if(table.tier==0){
                float meet=table.cascade+CrownClash.Lead;
                list.Add((.05f,"roar"));list.Add((meet,"swoop"));list.Add((meet+CrownClash.Travel,"clash"));
                list.Add((meet+CrownClash.Travel+CrownClash.Peace,"tie"));
                return list.ToArray();
            }
            string key=":"+table.style+":"+table.tier;
            float first=table.targets.Min(i=>table.Contact(i));
            list.Add((.05f,"charge"+key+":700"));
            if(Array.IndexOf(CrownSound.Voiced,table.style)>=0)list.Add((.35f,"voice"+key));
            list.Add((Math.Max(.4f,first-.45f),"cast"+key));
            foreach(int i in table.targets){list.Add((table.Contact(i),"impact"));list.Add((table.Contact(i)+.02f,"boom"));}
            list.Add((first+.12f,"aftermath"+key));
            return list.ToArray();
        }
        // Who named this seat as the loser, once the row is scored.
        public System.Collections.Generic.List<int> Callers(int seat){
            var found=new System.Collections.Generic.List<int>();
            for(int i=0;i<seats.Length;i++)if(packet.picks[i]>=0&&seats[packet.picks[i]]==seat)found.Add(seats[i]);
            return found;
        }
        // One line of commentary, picked as the web picks it.
        public string Comment(){
            string Who(int i)=>names[i];
            var ent=score.entries;
            if(score.tie)return "Dead heat! Nobody takes a penalty.";
            if(packet.streak>=3&&hits.Length==1)return Who(hits[0])+" has now lost Row "+row+" "+packet.streak+" times. Ouch!";
            if(score.row==3){
                var best=ent.OrderByDescending(e=>Array.IndexOf(CrownArena.Hands,e.hand)).First();
                if(best.hand=="triple")return Who(best.id)+" shows Three of a Kind!";
                if(best.hand=="sflush")return Who(best.id)+" lands a Straight Flush!";
                if(best.hand=="royal")return Who(best.id)+" shows a Royal Flush!";
            }
            if(score.row==2){
                var perfect=ent.FirstOrDefault(e=>e.total==10.5);
                var bust=ent.Where(e=>e.bust).ToArray();
                if(perfect!=null)return Who(perfect.id)+" hits exactly 10.5!";
                if(bust.Length>0)return bust.Length==1?Who(bust[0].id)+" went bust!":"Bust! "+string.Join(", ",bust.Select(e=>Who(e.id)))+" went over 10.5.";
            }
            if(score.row<2){
                var star=ent.Where(e=>e.val==(score.row==0?14:2)).ToArray();
                if(star.Length>1)return star.Length+(score.row==0?" Aces":" twos")+" on the table! The penalty multiplies.";
                if(star.Length==1)return Who(star[0].id)+(score.row==0?" plays an Ace.":" drops a 2.")+" The penalty doubles!";
            }
            if(ent.Any(e=>e.joker))return "A Joker joins the fight!";
            if(score.penalty>=4)return "×"+score.penalty+" penalty! That will hurt.";
            if(hits.Length>1)return string.Join(", ",hits.Select(Who))+" share the pain.";
            var lost=score.Find(hits[0]);
            string face=lost.effective[0].Substring(0,lost.effective[0].Length-1);
            return score.row==0?Who(lost.id)+"'s "+face+" is the lowest card.":score.row==1?Who(lost.id)+"'s "+face+" is the highest card.":
                score.row==2?Who(lost.id)+" is furthest from 10.5 with "+lost.total.ToString(System.Globalization.CultureInfo.InvariantCulture)+".":
                Who(lost.id)+"'s "+CrownArena.Text("gh_"+lost.hand,0)+" is the weakest hand.";
        }
        public static GuestStrike Bind(View v,GuestStrike prior,RevealPacket before=null){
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
            if(prior!=null&&prior.deal==p.deal&&prior.row==board.row&&prior.packet.code==p.code){
                // Completed rows are immutable. Never restart a skipped strike on a poll.
                return prior.names.SequenceEqual(v.names)&&prior.order.SequenceEqual(p.order)&&
                    prior.seats.SequenceEqual(board.seats)?prior:null;
            }
            // Someone who was already at the table sees the whole show however late the news arrives.
            if(p.age>=(before==null?1500:9000))return null;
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
            // The reveal order follows the room's own list, so every phone turns the same card next.
            var arena=CrownArena.Score(r,p.order.Select(Seat).ToArray(),p.order.Select(i=>hands[i]).ToArray(),p.mult>0?p.mult:1);
            arena.penalty=p.penalty;
            var up=new System.Collections.Generic.List<int>();
            if(before!=null&&before.row==r&&before.seats.SequenceEqual(board.seats))
                for(int i=0;i<n;i++)if(Enumerable.Range(first,width).All(j=>!string.IsNullOrEmpty(before.faces[7*i+j])))up.Add(Seat(i));
            var reveal=CrownArena.PlanReveal(arena,p.code??"",p.deal,p.mult>0?p.mult:1,up);
            return new GuestStrike(v,p,result,Display(hands,Array.Empty<string>()),Display(calls,""),arena,reveal);
        }
    }
    // The held strike survives a visit to the chat or a score sheet, so it is never replayed.
    GuestStrike guestStrike,heldStrike;
    RevealPacket lastBoard;
}
#endif
