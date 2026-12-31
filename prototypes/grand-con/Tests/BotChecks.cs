using System;
using System.Linq;
using static MuseumWorld;

partial class MuseumMatch {
    sealed class BotRandom:Random {
        public readonly System.Collections.Generic.List<double> rolls=new();
        public BotRandom():base(914){}
        public override double NextDouble(){double r=base.NextDouble();rolls.Add(r);return r;}
    }
    static void BotChecks(){
        var rng=new BotRandom();
        var m=new MuseumMatch("fox",()=>0,rng);
        for(int k=0;k<800;k++){
            if(k%8==0){m.size=5+(k/8)%8;m.Start();}
            var bot=m.players[1+k%(m.size-1)];
            bot.pos=k%7==6?new Point(550,260):Rooms[k%7].at.Offset(120,110);
            foreach(var p in m.players)p.alive=p==bot||rng.Next(5)>0;
            bot.suspect=k%3==0?m.players.First(p=>p!=bot).id:-1;
            rng.rolls.Clear();
            var text=m.Statement(bot);int target=m.Ballot(bot);
            foreach(int language in new[]{1,2}){
                var translated=m.Statement(bot,language);
                Require(translated!=text&&!translated.Contains("Thief"),"Bot statement localization");
                if(!bot.thief&&bot.suspect>=0)Require(translated.Contains(m.names[bot.suspect]),"Missing witnessed name");
                else Require(translated.Contains(new MuseumText(language).Word(Room(bot.pos))),"Incorrect alibi room");
            }
            Emit(new{bot=bot.id,x=bot.pos.x,y=bot.pos.y,bot.suspect,text,target,rng.rolls,
                people=m.players.Select(p=>new{p.id,p.name,p.alive,p.thief})});
        }
        m.size=6;m.Start();m.phase="live";m.now=20000;
        foreach(var p in m.players){p.role="staff";p.pos=new Point(240,240);p.think=0;}
        var thief=m.players[1];thief.role="thief";
        var medic=m.players[2];medic.role="medic";
        var distant=m.players[3];distant.pos=new Point(1260,150);
        m.Knock(thief,m.me);
        Require(thief.suspect==-1&&medic.suspect==1&&distant.suspect==-1,"Witness isolation");
        m.Think(medic);
        Require(m.me.alive&&medic.rescued&&m.bodies.Count==0,"Bot rescue");
        m.Knock(thief,m.me);m.Think(medic);
        Require(m.phase=="live","Repeated action before 650ms");
        m.now+=650;m.Think(medic);
        Require(m.phase=="discussion"&&m.report.Contains("reported You")&&m.chat.Count==m.Living.Count(),"Bot report and alibis");
        foreach(string line in m.chat){
            Require(m.meetingCall.Display(line,0)==line&&m.meetingCall.Display(line,1)!=line,"Bot transcript");
            string pasted="You    /    "+line;
            Require(m.meetingCall.Display(pasted,2)==pasted,"Player quote rewritten");
        }
        m.Start();m.phase="live";
        foreach(var p in m.players){p.role="staff";p.pos=new Point(1260,150);}
        thief=m.players[1];thief.role="thief";thief.attack=0;thief.pos=new Point(240,240);
        m.attack=0;m.sabotageReady=m.now+5000;
        Require(!m.ThiefAction(thief)&&thief.path==null,"Pursued unseen player");
        m.me.pos=new Point(305,240);
        Require(m.ThiefAction(thief)&&thief.path?.Count>0&&m.me.alive,"Visible pursuit");
        thief.pos=m.me.pos;
        Require(m.ThiefAction(thief)&&!m.me.alive,"Close attack");
    }
}
