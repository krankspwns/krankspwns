using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;

sealed partial class TrainJourney {
    public static void ClockChecks(){
        long t=100000;
        var m=new TrainJourney("cat",new Random(725)){now=()=>t};
        PartyTable.View v=null;
        void Check(bool value,string what){
            if(!value)throw new Exception(what+" in "+m.phase+" at "+t);
        }
        void Click(string label){
            var i=Array.IndexOf(v.options,label);
            Check(i>=0,"Missing "+label);
            v=m.Step(i);
        }
        void Timeout(){
            Check(v.poll&&m.deadline>t,"No timer");
            t=m.deadline;v=m.Step(-2);
        }
        void Enter(string role){
            m.Start(role);v=m.Step(-1);Click("Timed journey");Click("Continue");
            m.currentEvent=null;Click("Continue");
        }
        foreach(bool fast in new[]{false,true}){
            var durations=new List<long>();
            void Record(){durations.Add(m.deadline-t);}
            m.Start("passenger");v=m.Step(-1);Click(fast?"Quick journey":"Timed journey");
            Record();Timeout();m.currentEvent=null;Record();Timeout();Record();
            m.hidden=new[]{6,7};
            foreach(var move in m.night.moves)move.attack=-1;
            Click("Search cabin");t=m.deadline-1000;Click("Lamp");
            Timeout();Record();Check(m.phase=="responses"&&m.searching==6,"Search lost");
            foreach(var move in m.night.moves)if(move.power=="poison")move.power="pass";
            Click("Search cabin");t+=999;v=m.Step(-2);Check(m.tried.Count==0,"Early search");
            t++;v=m.Step(-2);Check(m.tried.SetEquals(new[]{6}),"Missing part");
            Click("Curtain");t+=2000;v=m.Step(-2);
            Check(m.readyAt==t+3200,"Receiver not assembled");
            t+=3200;v=m.Step(-2);Check(v.detail.Contains("Listening."),"Door travel");
            Timeout();Record();Check(m.phase=="gathering"&&!m.listeningMenu,"Gather");
            Timeout();Record();Timeout();Record();
            do{Timeout();}while(m.BotSpeaking);Record();
            Check(m.phase=="vote","Ballot");
            m.VoteResult(-1);Record();
            m.alive[0]=false;m.VoteResult(0);Record();v=m.Step(-1);
            Click("Last words");Check(v.countCodePoints&&v.draftLimit==120,"Limit");
            v.draft="  Good\u200b  luck  ";v=m.Step(-2);Click("Share once");
            Check(v.detail.Contains("Good luck")&&!v.options.Contains("Last words"),"Public farewell");
            Console.WriteLine(JsonSerializer.Serialize(new{clockCase=true,fast,durations,message=m.log.Last()}));
        }
        foreach(bool fast in new[]{false,true})
        foreach(int seconds in new[]{15,20,30,45})
        foreach(string key in new[]{null,"express","long-tunnel"}){
            Enter("speaker");m.quick=fast;m.currentEvent=key;m.speakSeconds=seconds;
            m.night.gag=-1;m.Discussion();v=m.Step(-1);
            long duration=m.deadline-t;
            Click("Pin suspect");Check(!v.options.Contains("You"),"Self pin");Click("Ollie");
            Check(!v.detail.Contains("Your pin")&&v.secret.Contains("Your pin    Ollie"),"Pin missing");
            Click("Speak");Check(v.countCodePoints&&v.draftLimit==280,"Speech length");v.draft="  Watch\u200b  closely  ";v=m.Step(-2);Click("Speak now");
            Check(m.BotSpeaking&&!v.options.Contains("Speak")&&m.speeches.Count==1,"Unpublished speech");
            while(m.BotSpeaking)Timeout();
            Check(m.phase=="vote"&&!v.options.Contains("Speak")&&m.ledger.StartsWith("You    Watch closely"),"Speech lost");
            Click("Pin suspect");Click("Remove pin");Check(m.pin<0,"Pin stuck");
            Console.WriteLine(JsonSerializer.Serialize(new{speechCase=true,seconds,fast,key,duration,m.ledger}));
        }
        Enter("speaker");m.night.gag=0;m.Discussion();v=m.Step(-1);
        Check(!v.options.Contains("Speak"),"Silence bypass");
        // Local seat first, then living speakers in table order. Expired taps
        // must not advance a second speaker or vote on a newly opened ballot.
        for(int seats=5;seats<=12;seats++)
        foreach(int outSeat in new[]{-1,0,2})
        foreach(int gag in new[]{-1,0,1,2}){
            m.size=seats;Enter("passenger");
            if(outSeat>=0)m.alive[outSeat]=false;
            m.night.gag=gag;m.Discussion();v=m.Step(-1);
            var order=new List<int>();
            if(!m.BotSpeaking){
                order.Add(0);Click("Pass");
            }
            while(m.BotSpeaking){
                int seat=m.speakerSeat;
                order.Add(seat);
                Check(v.active==seat&&!v.options.Contains("Speak")&&v.poll,"Wrong speaker controls");
                Check(m.deadline-t>=1000&&m.deadline-t<2800,"Bot delay");
                Check(m.speeches.Count==order.Count-(order[0]==0?2:1),"Early statement");
                t=m.deadline-1;v=m.Step(-2);
                Check(m.speakerSeat==seat,"Early transition");
                int next=Array.IndexOf(v.options,"Next speaker");
                Check(next>=0,"Missing advance");
                t+=30000;v=m.Step(next);
                Check(m.speeches.Last().text==m.Statement(seat),"Wrong statement");
            }
            Check(m.phase=="vote"&&m.deadline>t&&m.log.Last().EndsWith(m.ledger),"Ballot transition");
            Console.WriteLine(JsonSerializer.Serialize(new{orderCase=true,seats,outSeat,gag,order}));
        }
        m.size=8;Enter("passenger");m.night.gag=-1;m.Discussion();v=m.Step(-1);
        Click("Pass");Click("Next speaker");Check(v.active==2,"Manual advance");
        Click("Write letter");Click("Ollie");v.draft="saved draft";
        Timeout();Check(v.draft=="saved draft"&&m.speakerSeat==3,"Letter lost");
        Click("Back");Click("Pin suspect");Click("Ollie");
        Check(m.pin==1&&!v.options.Contains("Speak"),"Pin during bot statement");
        Enter("passenger");Click("Continue");Click("Search cabin");
        t=m.deadline-1999;Click("Lamp");Check(m.searching<0,"Late search started");
        Timeout();Check(m.phase=="gathering","Receiver stuck");
        Enter("steward");t=m.deadline-100;Click("Walk corridor");Click("Step right");Click("Enter cabin");
        t=m.deadline;Click("Pill Ollie");Check(m.phase=="responses"&&!m.walking&&m.night.moves[0].power=="pass","Stale visit");
        Enter("saboteur");Click("Walk corridor");Click("Step right");Click("Enter cabin");
        Timeout();Check(m.phase=="responses"&&m.night.moves[0].attack==1,"Attack lost");
        Enter("speaker");Click("Write letter");Click("Ollie");v.draft="expired";
        t=m.deadline;Click("Send letter");Check(m.outbox.Count==0&&v.draft==null,"Stale letter");
        Enter("passenger");Click("Continue");Click("Search cabin");t=m.deadline-2000;Click("Lamp");
        Timeout();Check(m.tried.Contains(6),"Exact cutoff");
        for(int game=0;game<32;game++){
            m.size=5+game%8;m.Start(game%2==0?"inspector":"speaker");
            v=m.Step(-1);Click(game%2==0?"Quick journey":"Timed journey");
            for(int tick=0;tick<500&&m.phase!="end";tick++)Timeout();
            Check(m.phase=="end"&&m.winner!=null,"Clock stalled");
        }
    }
}
