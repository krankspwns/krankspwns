using System;
using System.Linq;

sealed partial class TrainJourney {
    public static void ListeningChecks(){
        var m=new TrainJourney("cat",new Random(50));
        long time=0;m.now=()=>time;
        void Check(bool ok){if(!ok)throw new Exception("Listening invariant");}
        m.Start("passenger");m.Begin();
        var previous=m.hidden;
        m.Begin();Check(!m.hidden.Intersect(previous).Any());
        m.hidden=new[]{6,9};
        var v=m.Step(-1);
        void Click(string text){
            int slot=Array.IndexOf(v.options,text);
            if(slot<0)throw new Exception("Missing "+text);
            v=m.Step(slot);
        }
        Click("Search cabin");Click("Lamp");
        time=1999;Check(m.Step(-2).poll&&m.tried.Count==0);
        time++;v=m.Step(-2);Check(!v.options.Contains("Lamp")&&m.tried.Count==1);
        Click("Right");time+=549;Check(m.Step(-2).poll);time++;v=m.Step(-2);
        Click("Tin");time+=2000;v=m.Step(-2);Check(v.poll);
        time+=3199;Check(m.Step(-2).poll);time++;v=m.Step(-2);
        Check(!v.poll);Click("Back");
        m.night.walks.Clear();m.night.walks.Add((7,1));m.night.walks.Add((2,7));m.night.walks.Add((7,2));
        m.ListenAtDawn();
        Check(m.reports.Last().Contains("Walker A from left\nWalker B from right\nWalker A from left"));
        Check(!m.reports.Last().Contains(m.Name(7)));
        var heard=m.book.Reports.Single();
        Check(heard.kind=="footsteps"&&heard.message=="Walker A from left\nWalker B from right\nWalker A from left");
        m.Start("medic");m.Begin();
        m.flips=2;v=m.Step(-1);Click("Listen");
        for(int i=0;i<15;i++)Click("Rub "+i+" / 15");
        Check(m.bonus==1&&v.options.Contains("Flip"));
        m.flips=3;v=m.Step(-1);
        for(int i=0;i<25;i++)Click("Rub "+i+" / 25");
        Check(m.bonus==2&&v.options.Contains("Flip"));
        m.flips=4;Check(!m.Step(-1).options.Any(s=>s=="Flip"||s.StartsWith("Rub")));
        m.heads=true;v=m.Step(-1);
        for(int i=0;i<5000&&m.progress<8;i++)v.balance(.016f,m.needle+.4f*m.speed>.50f);
        Check(m.progress>=8);
        m.night.walks.Clear();m.night.walks.Add((7,1));m.night.moves[1].power="lock";
        m.ListenAtDawn();
        Check(m.reports.Last().Contains("Possible origins: "+m.Name(7)+", "+m.Name(6))&&!m.reports.Last().Contains(m.Name(5)));
        Check(m.reports.Last().Contains("Door locked: "+m.Name(1)));
        Check(m.book.Reports.Last().kind=="lock"&&m.book.Reports.Last().message=="Door locked: "+m.Name(1));
        m.Begin();Check(!m.heads&&m.progress==0&&m.flips==0&&!m.listeningMenu);
    }
}
