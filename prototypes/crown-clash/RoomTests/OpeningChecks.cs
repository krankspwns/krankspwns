using System;
using System.Linq;
// The timeline behind opening a row: it must end, keep its order, and never repeat on a poll.
public sealed partial class PartyTable {
    public static int CheckOpenings(){
        int checkedRows=0;
        void Check(bool ok,string what){if(!ok)throw new Exception("Row opening: "+what);}
        foreach(int players in new[]{2,4,7,12})for(int seed=0;seed<40;seed++){
            long time=0;
            var match=new CrownMatch("cat",new Random(seed),()=>time+=5);
            View v=match.Step(-1);
            for(int guard=0;guard<60&&!(v.activity is CrownShowdown);guard++){
                if(v.options==null)break;
                if(Array.IndexOf(v.options,"Reveal now")>=0){v=match.Step(0);continue;}
                if(v.activity is CrownCalls c){v=match.Step(c.seats-1);continue;}
                if(v.activity is CrownArrange a){
                    if(guard==0&&players!=4){
                        v=match.Step(9);
                        for(int i=0;i<12;i++)v=match.Step(0);   // down to two
                        for(int i=2;i<players;i++)v=match.Step(1);
                        v=match.Step(4);continue;
                    }
                    v=match.Step(a.pocket.Length>0?8:7);continue;
                }
                v=match.Step(-2);
            }
            GuestStrike held=null;
            for(int row=0;row<4;row++){
                var show=v.activity as CrownShowdown;
                Check(show?.board!=null,"practice row has no board");
                var b=show.board;
                Check(b.seats.Length==players&&b.row==row+1&&b.Valid(v.names.Length),"board is not valid");
                b.received=100;
                var g=GuestStrike.Bind(new View{names=v.names,reveal=b},held);
                Check(g!=null&&g!=held,"strike did not bind");
                Check(GuestStrike.Bind(new View{names=v.names,reveal=b},g)==g,"a poll restarted the strike");
                Check(g.Row==row&&g.packet.penalty==show.penalty&&g.hits.OrderBy(i=>i).SequenceEqual(show.targets.Concat(v.hits).Distinct().OrderBy(i=>i)),"result differs");
                Check(g.plan.order.Length==players,"a card never turns");
                GuestStrike.Stage last=GuestStrike.Stage.Reveal;
                for(float t=100;t<140;t+=.05f){var s=g.At(t);Check(s>=last,"stages ran backwards");last=s;}
                Check(last==GuestStrike.Stage.Done,"never ended");
                foreach(int i in g.hits)Check(g.table.Contact(i)<g.end,"hit lands after the verdict");
                var cues=g.Cues(float.NegativeInfinity,float.PositiveInfinity,false).ToArray();
                Check(cues.Length>=players+3&&cues.All(CrownSound.Known),"unknown sound: "+string.Join(",",cues.Where(c=>!CrownSound.Known(c))));
                Check(g.Comment().Length>5,"no comment");
                foreach(int i in b.seats){var s=g.spots[i];Check(s.x>20&&s.x<1260&&s.y>60&&s.y<560&&s.width>60,"seat "+i+" is off the table");}
                g.SkipReveal(100.2f);g.Skip(100.3f);
                Check(g.At(100.3f)==GuestStrike.Stage.Verdict,"skip did not reach the verdict");
                held=g;checkedRows++;
                if(row<3)v=match.Step(0);
            }
        }
        return checkedRows;
    }
}
