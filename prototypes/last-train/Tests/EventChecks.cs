using System;
using System.Linq;
using System.Text.Json;

sealed partial class TrainJourney {
    public static void EventChecks(){
        var m=new TrainJourney("cat",new Random(2));
        long t=0;m.now=()=>t;
        PartyTable.View v=null;
        void Check(bool ok,string what){if(!ok)throw new Exception("Event "+what);}
        void Click(string name){
            int slot=Array.IndexOf(v.options,name);
            Check(slot>=0,name+" missing in "+v.phase);
            v=m.Step(slot);
        }
        void Setup(string role,string key){
            m.Start(role);m.Begin();m.eventsOn=true;m.ApplyEvent(key);v=m.Step(-1);
        }
        Setup("inspector","power-cut");
        Check(!v.options.Contains("Walk corridor"),"early check");
        Click("Continue");Check(!v.options.Contains("Check Ollie"),"late check");
        Setup("witness","power-cut");Click("Continue");
        Check(!v.options.Contains("Glimpse")&&m.sights[0]==0,"witness");
        Setup("saboteur","full-moon");Click("Walk corridor");Click("Step right");
        t=15000;Click("Enter cabin");Check(m.phase=="moves"&&m.proposed<0&&!m.walking&&!v.options.Any(x=>x.StartsWith("Attack ")),"stale strike");
        Setup("saboteur","full-moon");t+=14999;Click("Attack Ollie");t++;
        Check(m.proposed==1&&!v.options.Contains("Change target"),"locked strike");
        Setup("speaker","luggage");m.alive[2]=false;
        for(int i=0;i<100;i++){
            var c=m.Luggage(0);
            Check(c.target>0&&c.target!=2&&!TrainNight.Bad(c.excluded)&&m.original.Contains(c.excluded)&&m.original[c.target]!=c.excluded&&m.roles[c.target]!=c.excluded,"truth");
        }
        m.GiveClues();Check(m.reports.Last().Contains("Lost luggage"),"clue");
        Check(m.book.Reports.Single().kind=="clue","private luggage report");
        m.ApplyEvent("snack");Check(m.coins[0]==30&&m.coins[2]==25,"reward");
        Setup("passenger","sealed");m.Debate(1);m.Ballot(1,false);
        Check(!m.ledger.Contains("You")||m.ledger.Contains("You removed"),"public ballot");
        Check(m.log.Last().Contains("You    Ollie")&&m.ledger.StartsWith("Ballots sealed"),"sealed");
        Setup("passenger","quiet");Check(!v.options.Contains("Write letter"),"quiet");
        m.phase="morning";v=m.Step(-1);
        foreach(var limit in new[]{120,280,500}){
            string full=string.Concat(Enumerable.Repeat("🚂",limit));
            Check(Message(full,limit)==full&&Message(full+"!",limit)=="","Code point boundary");
        }
        for(int i=0;i<8;i++){
            Click("Write letter");Click("Ollie");Check(v.countCodePoints&&v.draftLimit==500,"Letter length");v.draft=" Hello\u200b    there ";Click("Send letter");
            Check(!v.detail.Contains("Hello")&&v.secret.Contains("Hello there"),"mail privacy");
        }
        Click("Write letter");Check(!v.options.Contains("Ollie"),"letter throttle");t+=60000;
        v=m.Step(-2);Click("Ollie");Click("Back");
        Click("React");Click("Laugh");Click("React");Check(!v.options.Contains("Wow"),"throttle");
        t+=900;v=m.Step(-2);Click("Wow");t+=8000;v=m.Step(-2);Check(!v.detail.Contains("Wow"),"expired");
        m.ApplyEvent("fog");Check(!m.Step(-1).options.Contains("React"),"fog");
        foreach(string key in Events.Keys){
            Setup("speaker",key);m.Discussion();v=m.Step(-1);
            var speech=m.deadline-t;t=m.deadline;Click("Ollie");
            Check(m.ledger.StartsWith("You pass"),"expired speech");
            var vote=m.deadline-t;t=m.deadline;Click("Double Ollie");
            Check(!m.spent[0]&&m.phase!="vote","expired vote");
            Console.WriteLine(JsonSerializer.Serialize(new{eventCase=true,key,speech,vote,Reactions}));
        }
        m.Start("passenger");v=m.Step(-1);Click("Walk with events");
        Check(m.eventsOn&&m.physical&&m.outbox.Count==0,"reset");
        for(int i=0;i<200;i++){
            var key=m.DrawEvent();Check(key==null||m.lastEvent!=key,"repeat");m.ApplyEvent(key);
        }
        var seen=new System.Collections.Generic.HashSet<string>();
        for(int game=0;game<80;game++){
            m.size=5+game%8;m.Start(game%2==0?"passenger":"inspector");
            v=m.Step(-1);Click("Depart with events");
            for(int step=0;step<300&&m.phase!="end";step++){
                if(m.currentEvent!=null)seen.Add(m.currentEvent);
                if(m.TimedFloor){t=m.deadline;v=m.Step(-2);}
                else v=m.Step(0);
                Check(v.options.Length>0,"stalled input");
            }
            Check(m.phase=="end"&&m.winner!=null,"unfinished");
        }
        Check(seen.SetEquals(Events.Keys),"event coverage");
    }
}
