#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
// Practice steps played on the scene itself, as in a room: tap a traveller to choose them,
// walk your cabin with the stick, and act with round buttons. No panel covers the travellers.
public sealed partial class PartyTable {
    // "talk", or the power whose target you are choosing.
    string practiceSheet,practiceFor;
    int practicePick=-1;
    Vector2 talkScroll;
    static readonly string[] Corner={"Write letter","React","Pin suspect"};
    bool Carriage=>state.phase.StartsWith("Carriage",StringComparison.Ordinal);
    // Your own cabin in full-screen practice. In upright layouts the night keeps its older page.
    bool PracticeCabin=>state!=null&&!state.localRoom&&state.game=="last-train"&&state.trainPhase is "moves" or "special" or "responses"&&
        !(state.activity is TrainPatrol)&&Time.frameCount-trainLegacyFrame<=2;
    bool PracticeCabinOpen=>PracticeCabin&&practiceSheet==null&&state.phase.StartsWith("Night",StringComparison.Ordinal);
    bool PracticeStage(){
        string key=LegacyKey;
        if(practiceFor!=key){practiceFor=key;practiceSheet=null;practicePick=-1;talkScroll=Vector2.zero;}
        string p=state.trainPhase;
        if(practiceSheet=="talk"){PracticeTalk();return true;}
        if(state.activity is TrainVote vote){PracticeVote(vote);return true;}
        if(state.activity is TrainBallot ballot){
            if(p=="tie"){PracticeTie(ballot);return true;}
            if(ballot.departure!=null&&ballot.departure.Age<9&&!reduce){PracticeFlight(ballot);return true;}
            return PracticeResult(ballot);
        }
        if(state.draft!=null)return false;
        if(p is "moves" or "special" or "responses"&&state.phase.StartsWith("Night",StringComparison.Ordinal)){PracticeNight();return true;}
        if(state.phase=="Listen at the door"){
            DrawListen(state.trainCoin.flips,state.trainCoin.bonus,state.trainCoin.heads,state.balance!=null&&earAt.y>=1);return true;
        }
        // Single-role practice uses "talk" for the same 3D lounge as shared night.
        if((p=="lounge"||p=="talk")&&state.phase=="Lounge"&&state.options.Any(o=>OptionSeat(o)>=0)){PracticeAccuse();return true;}
        if(state.options.Any(o=>OptionSeat(o)>=0)&&(Carriage||state.phase=="Signal reached"||state.phase.StartsWith("Ghost carriage",StringComparison.Ordinal))){PracticeChoose();return true;}
        if(p=="lounge"&&state.phase.EndsWith("is speaking",StringComparison.Ordinal)){
            if(TalkButton())return true;
            Names(state.active,i=>true,_=>{});Bubble(SpokeLast());
            int next=FindChoice("Next speaker");
            if(next>=0&&FootButton(new Rect(342,324,160,44),"Next speaker",0xffda86,0x211709))Send(next);
            return true;
        }
        return false;
    }
    // What a traveller said this round, from the public record.
    string Said(int seat){
        string from=Plain(state.names[seat])+"    ";
        var line=(state.detail??"").Split('\n').FirstOrDefault(l=>l.StartsWith(from,StringComparison.Ordinal));
        return line==null?null:line.Substring(from.Length).Trim();
    }
    int SpokeLast(){
        foreach(string line in (state.detail??"").Split('\n'))for(int i=1;i<state.names.Length;i++)if(line.StartsWith(Plain(state.names[i])+"    ",StringComparison.Ordinal))return i;
        return -1;
    }
    string PersonName(int seat)=>seat==0?"You":Plain(state.names[seat]);
    // A short line over the scene, without covering more than it needs.
    void Caption(float y,string text,int size=14,int ink=0xfff0c4){
        if(string.IsNullOrEmpty(text))return;
        var lines=text.Split('\n');float w=Mathf.Min(620,lines.Max(l=>BoldWidth(l,size))+30),h=lines.Length*(size+5)+10;
        Fill(new Rect(422-w/2,y-h/2,w,h),0x081423,Mathf.Min(14,h/2),.84f);
        for(int i=0;i<lines.Length;i++)Inked(new Rect(422-w/2+8,y-h/2+5+i*(size+5),w-16,size+5),lines[i],size,ink);
    }
    bool FootButton(Rect r,string text,int face,int ink,bool on=true)=>WebButton(r,text,face,ink,15)&&on&&!waiting;
    void Names(int chosen,Func<int,bool> may,Action<int> tap){
        for(int i=0;i<state.names.Length;i++){
            if(state.names[i].EndsWith(" OUT")||!StandingAt(i,out var feet,out float tall))continue;
            bool ok=may(i);
            var tag=NameTag(new Vector2(feet.x,feet.y+6),PersonName(i),13,i==0,chosen==i,ok?1:.5f,state.names.Length>8?72:110);
            if(!ok)continue;
            float half=Mathf.Max(28,tall*.36f);
            if(Press(Rect.MinMaxRect(tag.center.x-half,Mathf.Max(58,feet.y-tall),tag.center.x+half,Mathf.Min(320,feet.y+34))))tap(i);
        }
    }
    void Bubble(int seat){
        string said=seat<0?null:Said(seat);
        if(said!=null&&StandingAt(seat,out var feet,out float tall))Speech(new Vector2(feet.x,feet.y-tall-5),said,150,270,70,56);
    }
    string TalkTitle=>state.phase=="Runoff"?"First vote":"What was said";
    bool TalkButton(){
        if(string.IsNullOrWhiteSpace(state.detail)||!WebButton(new Rect(20,328,126,36),TalkTitle,0x101c2c,0xfff0c4,13))return false;
        practiceSheet="talk";talkScroll=Vector2.zero;return true;
    }
    void PracticeVote(TrainVote vote){
        if(TalkButton())return;
        Names(vote.selected,i=>Array.IndexOf(vote.seats,i)>=0,vote.Select);
        if(state.phase=="Vote")Bubble(vote.selected);
        int action=vote.Action(state);
        bool skip=vote.selected==TrainVote.Skip;float x=vote.speaker?165:220;
        if(FootButton(new Rect(x,324,58,44),"Skip",skip?0xffda86:0x101c2c,skip?0x211709:0xffffff))vote.Select(TrainVote.Skip);
        string text=skip?"Confirm Skip":vote.selected>=0?"Vote Out "+(vote.selected==0?"Yourself":PersonName(vote.selected))+(vote.twice?"  ×2":""):"Tap a traveller or skip";
        if(FootButton(new Rect(x+66,324,vote.speaker?280:339,44),text,action>=0?0xffda86:0x101c2c,action>=0?0x211709:0xfff0c4,action>=0)){Send(action);return;}
        if(vote.speaker&&FootButton(new Rect(519,324,160,44),vote.twice?"Double Vote On":"Use Double Vote",vote.twice?0xffda86:0x5b2a4f,vote.twice?0x211709:0xfff0c4))vote.Toggle();
    }
    void PracticeTie(TrainBallot ballot){
        var totals=new int[state.names.Length];
        foreach(var row in ballot.rows??Array.Empty<(string voter,string target,int weight)>()){int to=SeatNamed(row.target);if(to>=0)totals[to]+=row.weight;}
        int top=totals.Max();
        Names(-1,i=>top==0||totals[i]==top,_=>{});
        for(int i=0;i<totals.Length;i++)if(totals[i]>0&&!state.names[i].EndsWith(" OUT")&&StandingAt(i,out var feet,out float tall)){
            var mark=new Rect(feet.x-15,Mathf.Max(62,feet.y-tall-32),30,25);Fill(mark,0xffdb88,12);Bold(mark,totals[i].ToString(),16,0x191321);
        }
        Fill(new Rect(176,329,284,35),0x140f1a,17,.86f);Bold(new Rect(176,329,284,35),"Only tied players enter the runoff",15,0xfff0c4);
        int again=FindChoice("Vote again");
        if(again>=0&&FootButton(new Rect(470,326,140,42),"Vote Again",0xffda86,0x211709))Send(again);
    }
    void PracticeFlight(TrainBallot ballot){
        string side=ballot.alignment,who=PersonName(ballot.departure.seat);bool good=side=="Good";
        string note=side==null?who+(ballot.departure.seat==0?" leave":" leaves")+" the train":who+"  ·  "+(good?"GOOD":"BAD");
        int size=side==null?16:22;float w=BoldWidth(note,size)+34;
        if(side!=null)Fill(new Rect(421-w/2,335,w+2,38),good?0x57d9a0:0xff7288,10);
        Fill(new Rect(422-w/2,336,w,36),0x140f1a,side==null?14:9,side==null?.86f:1);
        Bold(new Rect(422-w/2,336,w,36),note,size,side==null?0xfff0c4:good?0x8ff5c4:0xff9aa8);
        int next=FindChoice("Continue");
        if(next>=0&&FootButton(new Rect(716,334,116,38),"Continue",0x101c2c,0xfff0c4))Send(next);
    }
    // The room's page after the flight, filled from the practice ballot.
    bool PracticeResult(TrainBallot ballot){
        int out_=ballot.departure?.seat??-1;
        string Id(int i)=>i.ToString();
        var people=new List<object>();
        for(int i=0;i<state.names.Length;i++){
            var p=new Dictionary<string,object>{["id"]=Id(i),["name"]=PersonName(i),["seat"]=(double)(i+1),["alive"]=!state.names[i].EndsWith(" OUT")&&i!=out_};
            if(i==out_&&ballot.alignment!=null)p["alignment"]=ballot.alignment=="Good"?"good":"bad";
            people.Add(p);
        }
        var votes=new List<object>();
        foreach(var row in ballot.rows??Array.Empty<(string voter,string target,int weight)>()){
            int from=SeatNamed(row.voter),to=SeatNamed(row.target);
            var v=new Dictionary<string,object>{["id"]=Id(from),["weight"]=(double)row.weight};if(to>=0)v["targetId"]=Id(to);votes.Add(v);
        }
        var outs=new List<object>();
        if(out_>=0){var o=new Dictionary<string,object>{["id"]=Id(out_)};if(ballot.alignment!=null)o["alignment"]=ballot.alignment=="Good"?"good":"bad";outs.Add(o);}
        var page=new Dictionary<string,object>{["meId"]="0",["round"]=(double)Mathf.Max(1,state.trainRound),["players"]=people,
            ["history"]=new List<object>{new Dictionary<string,object>{["outs"]=outs,["votes"]=votes}},
            ["event"]=new Dictionary<string,object>{["key"]=ballot.rows==null?"sealed":""}};
        var ids=state.trainIds;bool station=liveStation;
        int seconds=int.TryParse((PracticeClock()??"").TrimEnd('s'),out int left)?left:-1;
        try{state.trainIds=Enumerable.Range(0,state.names.Length).Select(Id).ToArray();liveStation=false;return VotePage(page,seconds);}
        finally{state.trainIds=ids;liveStation=station;}
    }
    // The foot and right edge of that page, where a room has "Show Role" and its own round buttons.
    void PracticeResultTools(){
        float y=10;const float step=46;
        if(RailMenu(new Rect(789,y,40,40))){ShowSheet("Settings");return;}y+=step+6;
        if(!string.IsNullOrEmpty(state.secret)){
            if(RoundButton(new Rect(789,y,40,40),ROLE)){privateScroll=Vector2.zero;privateOpen=true;BookPage(0);return;}y+=step;
            if(state.notebook!=null){if(RoundButton(new Rect(789,y,40,40),BOOK)){privateScroll=Vector2.zero;privateOpen=true;BookPage(1);return;}y+=step;}
        }
        foreach(var (action,icon) in new[]{("Write letter",MAIL),("React",FACE)}){
            int k=FindChoice(action);if(k<0)continue;
            if(RoundButton(new Rect(789,y,40,40),icon)){Send(k);return;}y+=step;
        }
        var more=new[]{"Last words","Ghost guess"}.Where(o=>FindChoice(o)>=0).ToArray();
        for(int i=0;i<more.Length;i++)if(FootButton(new Rect(16+i*132,291,124,34),more[i],0x22364f,0xffffff)){Send(FindChoice(more[i]));return;}
        int next=FindChoice("Continue");
        Bold(new Rect(322,346,200,34),"Continue",15,0xffe3a0);
        if(next>=0&&Press(new Rect(0,338,844,52))&&!waiting)Send(next);
    }
    void PracticeAccuse(){
        Names(practicePick,i=>i>0&&FindChoice(state.names[i])>=0,i=>practicePick=practicePick==i?-1:i);
        int k=practicePick<0?-1:FindChoice(state.names[practicePick]),pass=FindChoice("Pass"),speak=FindChoice("Speak");
        float x=speak>=0?165:220;
        if(pass>=0&&FootButton(new Rect(x,324,58,44),"Pass",0x101c2c,0xffffff)){Send(pass);return;}
        if(FootButton(new Rect(x+66,324,speak>=0?280:339,44),k>=0?"Accuse "+PersonName(practicePick):"Tap a traveller to accuse",k>=0?0xffda86:0x101c2c,k>=0?0x211709:0xfff0c4,k>=0)){Send(k);return;}
        if(speak>=0&&FootButton(new Rect(519,324,160,44),"Speak",0x24506a,0xffffff))Send(speak);
    }
    // Who gets the letter, the pin or the guess: the travellers in the room, or a line of them when they are elsewhere.
    void PracticeChoose(){
        var seats=Enumerable.Range(0,state.names.Length).Where(i=>Option(i)>=0).ToArray();
        bool here=state.trainPhase is "gathering" or "morning" or "lounge" or "vote" or "tie"&&seats.All(i=>!state.names[i].EndsWith(" OUT")&&StandingAt(i,out _,out _));
        if(here)Names(-1,i=>Option(i)>=0,i=>Send(Option(i)));
        else{Fill(new Rect(-800,58,2444,732),0x050d20,0,.66f);TravellerRow(seats,i=>Send(Option(i)));}
        string ask=state.phase.EndsWith("address",StringComparison.Ordinal)?"Tap a traveller to write to them":state.phase.EndsWith("pin",StringComparison.Ordinal)?"Tap a traveller to pin them":PracticeText();
        Caption(state.phase.StartsWith("Ghost carriage",StringComparison.Ordinal)?84:326,ask);
        FootRow(state.options.Where(o=>OptionSeat(o)<0).ToArray(),360);
    }
    int Option(int seat)=>FindChoice(state.names[seat])>=0?FindChoice(state.names[seat]):FindChoice(Plain(state.names[seat]));
    void FootRow(string[] options,float middle){
        float total=options.Sum(o=>Mathf.Max(92,BoldWidth(o,14)+30)+8)-8,x=422-total/2,h=36;
        foreach(string o in options){
            var r=new Rect(x,middle-h/2,Mathf.Max(92,BoldWidth(o,14)+30),h);x+=r.width+8;
            if(FootButton(r,o,0x22364f,0xffffff)){Send(FindChoice(o));return;}
        }
    }
    void TravellerRow(int[] seats,Action<int> tap){
        seatedFrame=Time.frameCount;bool station=liveStation;liveStation=false;
        int across=seats.Length>6?(seats.Length+1)/2:seats.Length,rows=seats.Length>across?2:1;
        float step=Mathf.Min(132,780f/Mathf.Max(1,across)),size=rows==2?98:150;
        for(int k=0;k<seats.Length;k++){
            int row=k/across,count=Mathf.Min(across,seats.Length-row*across);
            float x=422+(k%across-(count-1)*.5f)*step,foot=rows==1?255:164+row*118;int seat=seats[k];
            Traveller(seat,x,foot,size);
            NameTag(new Vector2(x,foot+4),PersonName(seat),13,seat==0,false,1,step-6);
            if(Press(new Rect(x-step/2+2,foot-size*.95f,step-4,size*.95f+28))){liveStation=station;tap(seat);return;}
        }
        liveStation=station;
    }
    static int VerbIcon(string verb)=>verb.Split(' ')[0].ToLowerInvariant() switch{
        "attack"=>DAGGER,"walk"=>LEAVE,"listen"=>SCOPE,"heal" or "pill" or "sleeping"=>KIT,"poison"=>15,"check" or "manifest" or "follow"=>LENS,
        "post" or "watch" or "glimpse"=>SCOPE,"guard" or "cover" or "protect" or "lock"=>SHIELD,"change"=>DAGGER,_=>BOLT};
    void PracticeNight(){
        var rest=state.options.Where(o=>Array.IndexOf(Corner,o)<0&&!(o is "Continue" or "Pass" or "No attack" or "Search cabin" or "Walk corridor")).ToArray();
        string Verb(string o){int seat=OptionSeat(o);return seat<0?o:o.Substring(0,o.Length-Plain(state.names[seat]).Length).Trim();}
        if(practiceSheet!=null){
            var targets=rest.Where(o=>OptionSeat(o)>=0&&Verb(o)==practiceSheet).ToArray();
            if(targets.Length==0){practiceSheet=null;return;}
            Fill(new Rect(-800,58,2444,732),0x050d20,0,.7f);
            Caption(76,practiceSheet+": tap a traveller",16);
            TravellerRow(targets.Select(OptionSeat).ToArray(),i=>{string o=targets.First(t=>OptionSeat(t)==i);practiceSheet=null;Send(FindChoice(o));});
            if(practiceSheet!=null&&(FootButton(new Rect(367,346,110,36),"Back",0x22364f,0xffffff)||Event.current.type==EventType.KeyDown&&Event.current.keyCode==KeyCode.Escape))practiceSheet=null;
            return;
        }
        string found=CabinControls();
        float x=20;
        foreach(string verb in rest.Select(Verb).Distinct()){
            float w=Mathf.Max(66,BoldWidth(verb,14)+24);
            if(Signal(x+w/2,118,58,VerbIcon(verb),verb)&&!waiting){
                if(rest.Any(o=>OptionSeat(o)>=0&&Verb(o)==verb))practiceSheet=verb;else Send(FindChoice(verb));
                return;
            }
            x+=w+8;
        }
        if(SignalChoice("Walk corridor",764,184,76,LEAVE,"Corridor"))return;
        string text=PracticeText();
        if(state.trainSearch!=null)text=text.Replace("Choose a cabin action. Skipping saves unused powers.","Walk up to things in your cabin and search for two receiver parts.");
        Caption(70+(text.Split('\n').Length-1)*9,text,13);
        if(found!=null)Caption(312,found);
        string end=new[]{"Continue","Pass","No attack"}.FirstOrDefault(o=>FindChoice(o)>=0);
        if(end!=null&&FootButton(new Rect(352,338,140,40),end,0xffda86,0x211709)){Send(FindChoice(end));return;}
        CabinLook();
    }
    void PracticeTalk(){
        Fill(new Rect(-800,58,2444,732),0x050d20,0,.6f);
        var box=new Rect(112,66,620,312);Tile(box,0x14213a,0x8d7149,18);
        Bold(new Rect(box.x+22,box.y+10,400,30),TalkTitle,18,0xffe3a0,TextAnchor.MiddleLeft);
        var close=new Rect(box.xMax-48,box.y+9,36,36);Glass(close,2);Icon(new Rect(close.x+8,close.y+8,20,20),CROSS);
        if(Press(close)||Event.current.type==EventType.KeyDown&&Event.current.keyCode==KeyCode.Escape){practiceSheet=null;return;}
        string text=PracticeText();var view=new Rect(box.x+22,box.y+50,box.width-44,box.height-62);
        float full=NoteText(14,0xe9e3d2,TextAnchor.UpperLeft,text).CalcHeight(new GUIContent(text),view.width);
        talkScroll=Dragged(view,talkScroll,full);
        GUI.BeginGroup(view);GUI.Label(new Rect(0,-talkScroll.y,view.width,full),text,NoteText(14,0xe9e3d2,TextAnchor.UpperLeft,text));GUI.EndGroup();
    }
}
#endif
