#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
// Offline practice in the same full-screen look as a room: the live scene, round buttons at the top,
// and one dock at the foot with what is happening and every choice the rules offer.
public sealed partial class PartyTable {
    Vector2 dockScroll;
    float dockTop=300;
    string dockKey;
    static string Plain(string name)=>name.EndsWith(" OUT")?name.Substring(0,name.Length-4):name;
    // The seat an option is about: "Ollie", "Attack Ollie", "Double Ollie".
    int OptionSeat(string option){
        for(int i=0;i<state.names.Length;i++){string n=Plain(state.names[i]);if(option==n||option.EndsWith(" "+n))return i;}
        return -1;
    }
    string PracticeTitle(){
        string p=state.trainPhase,t=state.phase.Replace("    /    "," · ");
        if(t.StartsWith("Carriage · "))return t.Substring(11) switch{"react"=>"React","address"=>"Write a letter","compose"=>"Write a letter","pin"=>"Pin a suspect","speech"=>"Your turn to speak","farewell"=>"Your last words",_=>t};
        if(t.StartsWith("Ghost carriage · "))return t.Substring(17) switch{"to"=>"Whisper to a traveller","subject"=>"Whisper about whom?","predict"=>"Who leaves next?",_=>"Ghost carriage"};
        return p switch{
            "settling"=>"Close your eyes.","gathering"=>"To the observation lounge","morning"=>"Morning roll call",
            _=>state.phase switch{"Lounge"=>"Observation lounge","Vote"=>"Who leaves the train?","Runoff"=>"Runoff vote","Tied ballot"=>"Tied vote","Ballot result"=>"Ballot results",_=>t}};
    }
    bool PracticePage(){
        string p=state.trainPhase;
        if(state.localRoom||state.names==null||state.names.Length==0||state.options==null||state.map?.Length>0&&!(state.activity is TrainPatrol)||state.cards?.Length>0||state.briefing!=null||
           p is "lobby" or "briefing" or "boarding" or "manifest"||p==null&&state.personalRole==null||state.phase=="Choose your role"||
           !(state.activity==null||state.activity is TrainVote||state.activity is TrainBallot||state.activity is TrainPatrol||state.activity is TrainAwards||state.activity is TrainJourney.QuestBoard))return false;
        trainLegacyFrame=Time.frameCount;
        bool menu=p is "size" or "role",end=p=="end";
        Fill(new Rect(-800,-400,2444,1190),0x0b1420);
        wholePage=Spill>0||Wing>0;
        var live=TrainLive(FullView);
        liveStation=live!=null;
        if(live)GUI.DrawTexture(FullView,live,ScaleMode.StretchToFill);
        else for(int i=0;i<10;i++)Fill(new Rect(0,i*39,844,39),0x1c2f4c,0,.5f-i*.045f);
        for(int i=0;i<12;i++)Fill(new Rect(-Wing,-Spill,844+2*Wing,70-i*5),0x060c1d,0,.07f);
        if(menu||state.activity is TrainAwards||state.activity is TrainJourney.QuestBoard||p=="history")Fill(FullView,0x050d20,0,.66f);
        string key=LegacyKey+state.phase+state.options.Length;
        if(dockKey!=key){dockKey=key;dockScroll=Vector2.zero;}
        if(live&&p=="result"&&state.activity is TrainBallot done&&(reduce||done.departure==null||done.departure.Age>=9)){PracticeStage();return true;}
        Edge(-1);if(PracticeTop())return true;Edge(0);
        if(p=="role"){PracticeRoles();return true;}
        if(end&&state.activity==null){PracticeEnd();return true;}
        if(state.activity is TrainJourney.QuestBoard quests){PracticeQuests(quests);return true;}
        if(state.activity is TrainAwards awards)PracticeAwards(awards);
        if(state.activity is TrainPatrol patrol){PracticeCorridor(patrol);return true;}
        if(live&&PracticeStage())return true;
        if(!live&&state.phase.StartsWith("Ghost carriage",StringComparison.Ordinal)&&state.options.Any(o=>OptionSeat(o)>=0)){PracticeChoose();return true;}
        if(live&&!Carriage&&state.trainPhase is "gathering" or "morning" or "lounge"&&state.draft==null)
        {
            var taken=new List<Rect>();
            for(int i=0;i<state.names.Length;i++)if(!state.names[i].EndsWith(" OUT")&&StandingAt(i,out var feet,out _)&&feet.y<dockTop-20){
                float w=BoldWidth(PersonName(i),12)+18;var tag=new Rect(feet.x-w/2,feet.y+2,w,21);
                if(taken.Any(t=>t.Overlaps(tag)))continue;taken.Add(tag);
                NameTag(new Vector2(feet.x,feet.y+2),PersonName(i),12,i==0,i==state.active&&i>0&&state.phase.EndsWith("is speaking"),1,96);
            }
        }
        Edge(1);PracticeDock();
        return true;
    }
    // Menu, letters and reactions on the left; the title; notebook, role and clock on the right.
    bool PracticeTop(){
        bool started=!string.IsNullOrEmpty(state.secret);
        if(RailMenu(new Rect(12,10,42,42))){ShowSheet("Settings");return true;}
        float x=62;
        foreach(var (action,icon) in new[]{("Write letter",MAIL),("React",FACE),("Pin suspect",SCOPE)}){
            int k=FindChoice(action);if(k<0)continue;
            if(RoundButton(new Rect(x,11,40,40),icon)){Send(k);return true;}
            x+=46;
        }
        string title=PracticeTitle();float w=Mathf.Clamp(BoldWidth(title,15)+36,150,330);
        var pill=new Rect(422-w/2,11,w,40);
        Fill(pill,0xcfa75c,11,.75f);Fill(new Rect(pill.x+1,pill.y+1,pill.width-2,pill.height-2),0x12233a,10,.95f);Inked(pill,title,15);
        float right=832;
        string clock=PracticeClock();
        if(clock!=null){
            float cw=Mathf.Max(58,BoldWidth(clock,15)+20);right-=cw;
            Fill(new Rect(right,11,cw,40),0xcfa75c,11,.55f);Fill(new Rect(right+1,12,cw-2,38),0x12233a,10,.95f);
            Inked(new Rect(right,11,cw,40),clock,15,int.TryParse(clock.TrimEnd('s'),out int left)&&left<=5?0xff8185:0xffffff);right-=6;
        }
        if(!started)return false;
        if(state.notebook!=null){right-=40;if(RoundButton(new Rect(right,11,40,40),BOOK)){privateOpen=true;BookPage(1);return true;}right-=6;}
        right-=40;if(RoundButton(new Rect(right,11,40,40),ROLE)){privateScroll=Vector2.zero;privateOpen=true;BookPage(0);return true;}
        return false;
    }
    string PracticeClock(){
        string t=state.notebookClock;if(string.IsNullOrWhiteSpace(t))return null;
        int at=t.IndexOf("Time left    ",StringComparison.Ordinal);if(at<0)at=t.IndexOf("Next speaker    ",StringComparison.Ordinal);
        if(at<0)return null;
        return t.Substring(at).Split(new[]{"    "},StringSplitOptions.None)[1].Trim();
    }
    // What the rules say, without the clock that is already at the top.
    string PracticeText(){
        string text=state.detail??"";
        string clock=state.notebookClock;
        if(!string.IsNullOrEmpty(clock)&&text.StartsWith(clock+"\n",StringComparison.Ordinal)){
            text=text.Substring(clock.Length+1);int moon=clock.IndexOf("Attack    ",StringComparison.Ordinal);
            if(moon>=0)text="Attack window: "+clock.Substring(moon+10)+" left.\n"+text;
        }
        if(state.trainPhase=="lounge"&&FindChoice("Listen")>=0&&FindChoice("Speak")<0&&state.phase=="Lounge")text="You have left the train. You can still listen to the lounge.";
        // "Name    first    second" reads as "Name: first · second".
        return string.Join("\n",text.Replace("    /    "," · ").Split('\n').Select(line=>{
            int cut=line.IndexOf("    ",StringComparison.Ordinal);
            return cut<0?line:line.Substring(0,cut)+(cut==0?"":": ")+line.Substring(cut+4).Replace("    "," · ");
        })).Trim();
    }
    void PracticeDock(){
        var vote=state.activity as TrainVote;var ballot=state.activity as TrainBallot;
        bool draft=state.draft!=null,flight=ballot?.departure!=null&&ballot.departure.Age<9&&!reduce;
        string text=PracticeText();
        // The dock can also contain player messages. Translate only the fixed prompts.
        if(text is "Everyone is still aboard." or "Name a suspect or pass.")text=Say(text);
        var wide=new Rect(106,0,632,0);
        // Measure: text, ballots, a writing box, then the choices wrapped into rows.
        var style=NoteText(14,0xe9e3d2,TextAnchor.UpperCenter,text);
        float full=text.Length==0||flight?0:style.CalcHeight(new GUIContent(text),wide.width-36);
        float said=Mathf.Min(full,state.trainPhase=="history"?238:state.activity is TrainAwards?50:ballot!=null||draft||vote!=null?35:state.options.Length>12?40:84);
        float votes=ballot==null?0:flight?24:26+(ballot.rows==null?30:Mathf.Ceil(ballot.rows.Length/4f)*29);
        var items=new List<(int option,int seat,string text,float w)>();
        for(int k=0;k<state.options.Length;k++){
            string o=state.options[k];
            if(o is "Write letter" or "React" or "Pin suspect"&&state.phase.IndexOf("Carriage",StringComparison.Ordinal)<0)continue;
            int seat=OptionSeat(o);
            if(vote!=null&&(seat>=0||o is "Skip" or "Skip vote"))continue;
            o=o.Replace("    ","  ");if(o is "Gg" or "Wp" or "Gl" or "Rip")o=o.ToUpperInvariant();
            items.Add((k,seat,o,Mathf.Max(seat>=0?104:92,BoldWidth(o,14)+(seat>=0?50:30))));
        }
        if(vote!=null){
            var ballots=vote.seats.Select(s=>(-10-s,s,s==0?"You":Plain(state.names[s]),Mathf.Max(96,BoldWidth(s==0?"You":Plain(state.names[s]),14)+50))).ToList();
            ballots.Add((-9,-1,"Skip",76f));
            items.InsertRange(0,ballots);
        }
        var rows=new List<List<(int option,int seat,string text,float w)>>{new()};
        float used=0;
        foreach(var it in items){
            if(used>0&&used+it.w>wide.width-28){rows.Add(new());used=0;}
            rows[^1].Add(it);used+=it.w+8;
        }
        if(items.Count==0)rows.Clear();
        float confirm=vote==null?0:42,write=draft?48:0,lean=state.balance!=null?74:0;
        float tall=14+said+(said>0?8:0)+(votes>0?votes+6:0)+write+lean+rows.Count*40+confirm+8;
        var dock=new Rect(wide.x,382-tall,wide.width,tall);if(Event.current.type==EventType.Repaint)dockTop=dock.y;
        // Only writing and reading pages get a panel. Otherwise the line and its buttons sit on the scene.
        bool panel=draft||state.trainPhase is "size" or "history" or "awards";
        if(panel){Fill(new Rect(dock.x-1,dock.y-1,dock.width+2,dock.height+2),0xa88a55,17,.55f);Fill(dock,0x0d1a30,16,.95f);}
        else if(said>0){
            float line=Mathf.Min(dock.width,text.Split('\n').Max(l=>BoldWidth(l,14))+40);
            Fill(new Rect(dock.center.x-line/2,dock.y+5,line,said+12),0x081423,14,.8f);
        }
        float y=dock.y+12;
        if(said>0){
            var view=new Rect(dock.x+18,y,dock.width-36,said);
            dockScroll=Dragged(view,dockScroll,full);
            GUI.BeginGroup(view);GUI.Label(new Rect(0,-dockScroll.y,view.width,full),text,NoteText(14,0xe9e3d2,TextAnchor.UpperCenter,text));GUI.EndGroup();
            if(full>said+2){float h=Mathf.Max(14,said*said/full);Fill(new Rect(dock.xMax-10,y+(said-h)*Mathf.Clamp01(dockScroll.y/(full-said)),3,h),0xcfa75c,1.5f,.8f);}
            y+=said+8;
        }
        if(ballot!=null){
            bool bad=ballot.alignment=="Saboteur";
            Inked(new Rect(dock.x+12,y-2,dock.width-24,22),(ballot.title=="You removed"?"You left the train":ballot.title)+(ballot.alignment==null?"":"  ·  "+ballot.alignment),16,ballot.alignment==null?0xffe3a0:bad?0xff9aa8:0x8ff5c4);
            if(!flight){
                if(ballot.rows==null)Words(new Rect(dock.x+12,y+22,dock.width-24,26),"Sealed ballots. They open in the final journey log.",13,0xbfc9da);
                else for(int i=0;i<ballot.rows.Length;i++){
                    var row=ballot.rows[i];float cell=(dock.width-28)/4;
                    var r=new Rect(dock.x+14+i%4*cell,y+24+i/4*29,cell-6,25);
                    Fill(r,0x0b1628,8,.9f);if(row.weight==2)Fill(new Rect(r.x,r.y,3,25),0xffc655,1.5f);
                    int from=SeatNamed(row.voter),to=SeatNamed(row.target);
                    if(from>=0)Portrait(r.x+14,r.y+12.5f,20,from);
                    Inked(new Rect(r.x+27,r.y,r.width*.5f-31,25),Plain(row.voter),11,0xdfe5ee,TextAnchor.MiddleLeft);
                    Inked(new Rect(r.x+r.width*.5f-4,r.y,16,25),row.weight==2?"×2":"→",11,0xe3b04b);
                    Inked(new Rect(r.x+r.width*.5f+14,r.y,r.width*.5f-18,25),Plain(row.target),11,to<0?0x93a1b4:0xffe3a0,TextAnchor.MiddleLeft);
                }
            }
            y+=votes+6;
        }
        if(lean>0){
            bool held=GUI.RepeatButton(new Rect(dock.center.x-105,y+30,210,36),GUIContent.none,GUIStyle.none)||Input.GetKey(KeyCode.Space);
            if(Event.current.type==EventType.Repaint){var (needle,done)=state.balance(Time.unscaledDeltaTime,held);earAt=new Vector2(needle,done);}
            float bx=dock.center.x-200;
            Fill(new Rect(bx,y+4,400,12),0x0a1120,6);Fill(new Rect(bx+152,y+4,96,12),0x2f9e66,3,earAt.x>=.38f&&earAt.x<=.62f?1:.6f);
            Fill(new Rect(bx+400*earAt.x-3,y,6,20),0xffe3a0,3);
            Fill(new Rect(bx,y+22,400,4),0x0a1120,2);if(earAt.y>.01f)Fill(new Rect(bx,y+22,400*earAt.y,4),0x7fe0b3,2);
            Fill(new Rect(dock.center.x-105,y+30,210,36),held?0xc9922f:0xe3b04b,11);Inked(new Rect(dock.center.x-105,y+30,210,36),earAt.y>=1?"Sharp ears tonight":"Hold to lean in",15,0x241a10);
            y+=lean;
        }
        if(draft){
            var field=new Rect(dock.x+14,y,dock.width-28,40);
            Fill(field,0xe7ce92,10,.8f);Fill(new Rect(field.x+1,field.y+1,field.width-2,field.height-2),0x070f22,9);
            if(state.draft.Length==0)Words(new Rect(field.x+10,field.y,300,40),state.draftLabel??"Your message",14,0x718091,TextAnchor.MiddleLeft);
            GUI.SetNextControlName("PracticeDraft");
            state.draft=GUI.TextField(new Rect(field.x+14,field.y+1,field.width-90,38),state.draft,state.draftLimit*(state.countCodePoints?2:1),NoteText(15,0xffffff,TextAnchor.MiddleLeft,state.draft));
            int length=state.draft.Length;
            if(state.countCodePoints)state.draft=PartyText.Limit(state.draft,state.draftLimit,out length);
            Words(new Rect(field.xMax-74,field.y,64,40),length+" / "+state.draftLimit,11,0x9eaabc,TextAnchor.MiddleRight);
            y+=write;
        }
        foreach(var row in rows){
            float total=row.Sum(i=>i.w)+8*(row.Count-1),x=dock.center.x-total/2;
            foreach(var it in row){
                var r=new Rect(x,y,it.w,34);x+=it.w+8;
                bool picked=vote!=null&&(it.option==-9&&vote.selected==TrainVote.Skip||it.option<=-10&&vote.selected==it.seat);
                bool main=it.option>=0&&it.seat<0&&it.text is "Continue" or "Next speaker" or "Vote again" or "Send letter" or "Speak now" or "Share once" or "Lock guess" or "Flip"||picked;
                Fill(new Rect(r.x,r.y+2,r.width,r.height),0x030612,11,.5f);
                Fill(r,main?0xffe2a0:0x50637f,11);Fill(new Rect(r.x+1,r.y+1,r.width-2,r.height-2),main?0xe3b04b:0x22364f,10);
                if(it.seat>=0)Portrait(r.x+18,r.y+17,26,it.seat);
                Inked(it.seat>=0?new Rect(r.x+34,r.y,r.width-42,34):r,it.text,14,main?0x241a10:0xffffff);
                if(!Press(r))continue;
                if(it.option==-9)vote.Select(TrainVote.Skip);
                else if(it.option<=-10)vote.Select(it.seat);
                else{Send(it.option);return;}
            }
            y+=40;
        }
        if(vote!=null){
            int action=vote.Action(state);float cw=vote.speaker?150:0;
            if(vote.speaker){
                var d=new Rect(dock.x+14,y,cw-8,36);Fill(d,vote.twice?0xffe2a0:0x50637f,11);Fill(new Rect(d.x+1,d.y+1,d.width-2,34),vote.twice?0xe3b04b:0x22364f,10);
                Inked(d,"Double vote",14,vote.twice?0x241a10:0xffffff);if(Press(d))vote.Toggle();
            }
            var c=new Rect(dock.x+14+cw,y,dock.width-28-cw,36);
            Fill(c,action<0?0x3a4a61:0x8ff5c4,11);Fill(new Rect(c.x+1,c.y+1,c.width-2,34),action<0?0x1a2b42:0x2f9e66,10);
            Inked(c,action<0?"Choose a traveller":vote.selected==TrainVote.Skip?"Confirm skip":"Vote for "+(vote.selected==0?"yourself":Plain(state.names[vote.selected]))+(vote.twice?"  ×2":""),15,action<0?0x93a1b4:0xffffff);
            if(action>=0&&Press(c)){Send(action);return;}
        }
    }
    // The corridor as in a room: walk with the stick, act with the round buttons.
    void PracticeCorridor(TrainPatrol patrol){
        string text=PracticeText();
        var left=System.Text.RegularExpressions.Regex.Match(text,@"(\d+)(?:\.\d)?s · Door");
        string outside=(patrol.inside?"Inside":"Outside")+(left.Success?" "+left.Groups[1].Value+"s":"")+(patrol.hidden?" · Hidden":"")+(patrol.Danger?"  •  Movement nearby":"");
        float w=BoldWidth(outside,13)+22;
        Fill(new Rect(422-w/2,60,w,25),patrol.Danger?0x7c2338:0x081423,10,.86f);Inked(new Rect(422-w/2,60,w,25),outside,13);
        if(!SignalChoice("Hide",45,237,58,MASK,"Hide",false))SignalChoice("Show yourself",45,237,58,25,"Reveal",false);
        var acts=state.options.Where(o=>!(o is "Step left" or "Step right" or "Hide" or "Show yourself" or "Leave cabin" or "Return home")).ToArray();
        bool home=patrol.door==0&&!patrol.inside,used=acts.Length>0;
        for(int i=0;i<acts.Length&&i<3;i++){
            string o=acts[i];
            int icon=o=="Plant bomb"?BOMB:o=="Dust for traces"?BRUSH:o.StartsWith("Attack")||o=="Mark door"?DAGGER:o.StartsWith("Check")?LENS:o=="Enter cabin"?LEAVE:o.StartsWith("Heal")||o.StartsWith("Pill")||o.StartsWith("Poison")?KIT:SHIELD;
            if(SignalChoice(o,i==0?738:738-i*104,i==0?184:206,i==0?76:54,icon,o))return;
        }
        if(SignalChoice("Leave cabin",738,used?100:184,used?46:76,LEAVE,"Leave"))return;
        if(SignalChoice("Return home",home&&!used?738:800,home&&!used?184:300,home&&!used?76:46,HOME,"Return"))return;
        if(!patrol.inside)NightStick(new Vector2(78,345),34,nightPush);
        Inked(new Rect(222,336,400,24),(patrol.door+1).ToString("00")+" · "+(patrol.door==0?"You":Plain(state.names[patrol.door])),18);
        Inked(new Rect(222,360,400,18),home?"Your cabin":patrol.inside?patrol.empty?"The cabin is empty":"Inside the cabin":text.Contains("No eligible action")?"Nothing to do at this door":used?"Your power works here":"Walk with the stick",12,0xfff0d2);
    }
    int SeatNamed(string name){for(int i=0;i<state.names.Length;i++)if(Plain(state.names[i])==Plain(name))return i;return -1;}
    void PracticeRoles(){
        Words(new Rect(60,58,724,24),PracticeText(),13,0xbfc9da);
        var roles=state.options.Where(o=>o!="Change size").ToArray();
        int cols=roles.Length>14?7:Mathf.Min(7,roles.Length);float step=108,left=422-cols*step/2;
        float rows=Mathf.Ceil(roles.Length/(float)cols),high=Mathf.Min(122,258/rows);
        for(int i=0;i<roles.Length;i++){
            var r=new Rect(left+i%cols*step,86+i/cols*high,step-8,high-8);float art=Mathf.Min(74,r.height-22);
            Tile(r,0x162742,0x6a5a40,11);PaintRole(roles[i].ToLowerInvariant(),new Rect(r.center.x-art/2,r.y+3,art,art));
            Inked(new Rect(r.x+2,r.yMax-21,r.width-4,19),roles[i],12,0xffe3a0);
            if(Press(r)){Send(FindChoice(roles[i]));return;}
        }
        if(FindChoice("Change size")>=0)Choice(new Rect(347,347,150,34),"Change size","Change size",0x22364f,0xffffff,14);
    }
    void PracticeEnd(){
        bool bad=state.trainWinner=="bad";
        var lines=(state.detail??"").Split('\n');
        Icon(new Rect(16,56,46,46),bad?MASK:SHIELD);
        Inked(new Rect(68,56,420,32),bad?"The Saboteurs win!":"The good team wins!",26,bad?0xff9aa8:0x8ff5c4,TextAnchor.MiddleLeft);
        string extra=string.Join("   ",lines.Skip(state.names.Length));
        Inked(new Rect(68,86,430,18),extra.Length>0?extra.Replace("    ",": "):bad?"The train belongs to them now.":"All Saboteurs are out.",13,0xffffff,TextAnchor.MiddleLeft);
        var main=new[]{("Play again","Another Journey",18),("Change table","Change Table",ROLE),("Journey awards","Journey Awards",TICKET),("Side quests","Side Quests",LENS),("Journey log","Journey Log",BOOK),("Back","Leave Practice",LEAVE)};
        var panel=new Rect(640,58,192,12+main.Count(m=>FindChoice(m.Item1)>=0)*39);
        Tile(panel,0x0c1423,0x775735);float y=panel.y+7;
        foreach(var (action,name,icon) in main){
            int k=FindChoice(action);if(k<0)continue;
            var r=new Rect(panel.x+8,y,176,35);y+=39;bool gold=action=="Play again";
            Fill(r,gold?0xcfa75c:0x3d4b61,10);Fill(new Rect(r.x+1,r.y+1,174,33),gold?0x131c2e:0x263449,9);
            Icon(new Rect(r.x+7,r.y+4,27,27),icon);Inked(new Rect(r.x+38,r.y,132,35),name,14,gold?0xffe3a0:0xffffff);
            if(Press(r)){Send(k);return;}
        }
        int n=state.names.Length,cols=n<=8?4:6;float step=(n<=8?616f:820f)/cols,top=384-Mathf.Ceil(n/(float)cols)*45;
        for(int i=0;i<n;i++){
            var r=new Rect(12+i%cols*step,top+i/cols*45,step-6,40);
            bool won=state.trainWinners!=null&&i<state.trainWinners.Length&&state.trainWinners[i];
            int cut=i<lines.Length?lines[i].LastIndexOf("    ",StringComparison.Ordinal):-1;string role=cut<0?"":lines[i].Substring(cut+4);
            Fill(new Rect(r.x-1,r.y-1,r.width+2,r.height+2),i==0?0xf4c976:won?0x4f9f7c:0x44506a,10,i==0?1:.8f);Fill(r,0x0b1526,9,.93f);
            Portrait(r.x+20,r.y+20,30,i);
            Inked(new Rect(r.x+39,r.y+4,r.width-42,17),i==0?"You":Plain(state.names[i]),13,0xffffff,TextAnchor.MiddleLeft);
            Inked(new Rect(r.x+39,r.y+20,r.width-42,15),role,11,BadRole(role.ToLowerInvariant())?0xff9e97:0x9fe3c6,TextAnchor.MiddleLeft);
        }
    }
    void PracticeQuests(TrainJourney.QuestBoard board){
        Inked(new Rect(120,62,604,24),board.completed+" of "+board.rows.Length+" completed",16,0xffe3a0);
        var view=new Rect(40,92,764,246);int lines=(board.rows.Length+1)/2;
        dockScroll=Dragged(view,dockScroll,lines*52);
        GUI.BeginGroup(view);
        for(int i=0;i<board.rows.Length;i++){
            var row=board.rows[i];var r=new Rect(i%2*384,i/2*52-dockScroll.y,378,47);
            bool done=TrainJourney.QuestBoard.Done(row);var goal=TrainJourney.QuestBoard.Describe(row,0);
            Fill(r,done?0x4f9f7c:0x44506a,11,.8f);Fill(new Rect(r.x+1,r.y+1,r.width-2,r.height-2),done?0x143328:0x14213a,10);
            int seat=SeatNamed(row.player);if(seat>=0)Portrait(r.x+23,r.y+23,32,seat);
            Inked(new Rect(r.x+44,r.y+5,270,19),goal.title+"  ·  "+Plain(row.player),13,0xffffff,TextAnchor.MiddleLeft);
            Words(new Rect(r.x+43,r.y+24,328,17),goal.rule,11,0xbfc9da,TextAnchor.MiddleLeft);
            string score=TrainJourney.QuestBoard.Score(row);float w=BoldWidth(score,11)+16;
            Fill(new Rect(r.xMax-w-8,r.y+6,w,18),0x0b1526,9);Inked(new Rect(r.xMax-w-8,r.y+6,w,18),score,11,done?0x8ff5c4:0xffe3a0);
        }
        GUI.EndGroup();
        int back=state.options.Length>0?0:-1;
        if(back>=0&&WebButton(new Rect(347,346,150,34),"Back to results",0x22364f,0xffffff,14)&&!waiting)Send(back);
    }
    void PracticeAwards(TrainAwards awards){
        medalArt??=Resources.Load<Texture2D>("TrainArt/medals");
        for(int i=0;i<3;i++){
            var r=new Rect(117+i*206,64,198,186);Tile(r,0x14213a,0x8d7149,15);
            if(medalArt)GUI.DrawTextureWithTexCoords(new Rect(r.center.x-34,r.y+10,68,68),medalArt,new Rect(i/3f,0,1/3f,1));
            Inked(new Rect(r.x+6,r.y+82,186,24),honoursLabels[i],17,0xffe3a0);
            Words(new Rect(r.x+6,r.y+105,186,18),honoursRules[i],11,0xbfc9da);
            string who=awards.recipients[i];
            GUI.Label(new Rect(r.x+10,r.y+128,178,50),who,NoteText(14,0xffffff,TextAnchor.UpperCenter,who));
        }
    }
}
#endif
