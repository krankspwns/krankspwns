using System;
using System.Linq;
using System.Collections.Generic;
using static MuseumWorld;

partial class MuseumMatch {
    readonly List<string> labels=new();
    void Add(string name,Action action){labels.Add(name);actions.Add(action);}
    int Route(string label,Point pt,Action act,int range=48){
        if(CanInteract(pt,range)){
            Add(label,()=>{me.path=null;grip=null;me.hold=-1;act();});
            return labels.Count-1;
        }
        Add("Go: "+label,()=>Go(me,pt));
        return -1;
    }
    void Open(Job job){
        me.camera=0;
        current=job;
        puzzle=new MuseumTasks(roster[0],()=>now,random);
        puzzle.Begin(job.site.kind,job.repairUntil);
    }
    HuntPractice hunt;
    PartyTable.View Step(int index){
        // Museum Hide and Seek, the new Grand Con, opens from the briefing and returns to it.
        if(hunt!=null){
            var shown=hunt.Step(index);
            if(hunt!=null)return shown;
            now=clock();
            return Render();
        }
        long time=clock(),elapsed=time-now;now=time;
        string previous=phase;
        bool wasAlive=me.alive;
        bool inPuzzle=puzzle!=null;
        string chosen=index>=0&&index<labels.Count?labels[index]:null;
        var target=index==-2?floor?.target:null;
        walked=false;
        if(index==-2)ReadGuide();
        if(index==-2&&target==null)MoveOnFloor(elapsed);else floor=null;
        if(!practice)Tick(elapsed);
        if(target is Point destination&&phase=="live"&&previous=="live"&&puzzle==null){
            pingAt=destination;pingUntil=now+700;
            notice=null;Go(me,destination);
        }
        if(previous!=phase||wasAlive!=me.alive||inPuzzle!=(puzzle!=null)){CloseChat();index=-2;}
        if(puzzle!=null){
            if(current?.done==true){puzzle=null;notice="Another player finished this job";}
            else if(current!=null&&current.repairUntil!=0&&current.repairUntil!=sabotageEnd){
                puzzle=null;notice="That outage ended";
            }
            else{
                var v=puzzle.Step(index);
                if(practice){
                    if(v.phase!="Museum practice")return v;
                    practice=false;
                }else if(!puzzle.Stopped){
                    v.options=v.options.Select(s=>s=="Choose task"?"Cancel":s).ToArray();
                    return v;
                }else if(puzzle.Expired)notice="Time expired. Reopen the job to retry.";
                else if(puzzle.Complete){
                    if(!Near(me,current.site.at))notice="Move closer and reopen the job";
                    else if(current.repairUntil!=0){
                        ClearSabotage();notice=current.site.kind==0?"Power restored":"Door unlocked";
                    }else{
                        current.done=true;notice="Task complete";
                    }
                }
                puzzle=null;
            }
        }else if(index>=0&&chosen!=null){
            // Recheck eligibility after movement, cooldowns and bot actions.
            Render();
            int slot=labels.IndexOf(chosen);
            notice=null;
            if(slot>=0)actions[slot]();
            if(hunt!=null)return hunt.Step(-1);
            if(puzzle!=null){
                var opened=puzzle.Step(-1);
                if(!practice)opened.options[opened.options.Length-1]="Cancel";
                return opened;
            }
            if(phase=="live")Won();
        }
        if(previous!=phase||wasAlive!=me.alive)CloseChat();
        return Render();
    }
    PartyTable.View Render(){
        labels.Clear();actions.Clear();
        var card=phase=="finished"?null:PrivatePass();
        var v=new PartyTable.View{title="THE GRAND CON   /   PLAYTEST",game="grand-con",actors=roster.Take(size).ToArray(),
            names=players.Select(p=>p.name+(p.known?" OUT":"")).ToArray(),phase=phase,poll=phase!="briefing"&&phase!="finished",
            secret=card?.Text};
        if(phase=="briefing"){
            v.activity=new MuseumBriefing{looks=players.Select(p=>p.look).ToArray(),card=card,
                discussion=discussionSeconds,medic=medicEnabled};
            v.phase="Museum briefing    /    "+size+" players";
            v.detail="Check your private card. Staff must finish jobs or catch every thief. Thieves win at equal numbers.\nTap the floor or use WASD or arrows. Select an action on arrival. Ghost staff can finish their jobs.";
            Add("Enter museum",()=>{Spawn();lastMeeting=now;phase="live";});
            Add("Practice tasks",()=>{practice=true;current=null;puzzle=new MuseumTasks(roster[0],()=>now,random);});
            v.detail+="\nMeeting discussion    /    "+discussionSeconds+" seconds";
            foreach(int seconds in new[]{45,60,90})Add(seconds+"s discussion",()=>discussionSeconds=seconds);
            Add(medicEnabled?"Disable medic":"Enable medic",()=>{medicEnabled=!medicEnabled;Start();});
            if(size>5)Add("Fewer players",()=>{size--;Start();});
            if(size<12)Add("More players",()=>{size++;Start();});
            Add("Museum Hide and Seek (new)",()=>hunt=new HuntPractice(roster[0],clock,()=>hunt=null));
        }else if(!me.alive&&ghostOpen&&phase!="finished"){
            Compose(v);Add("Close chat",HideGhostChat);
        }else if(phase=="live")Live(v);
        else if(phase=="finished")ShowFinale(v);
        else{
            string time=Math.Max(0,SecondsLeft(deadline))+"s";
            v.phase="Meeting "+(history.Count+(phase=="verdict"?0:1))+"    /    "+phase+"    /    "+time;
            if(phase=="discussion"){
                if(me.alive){
                    Compose(v);
                    foreach(var p in Living.Where(p=>p!=me))Add("Suspect "+p.name,()=>Post("I suspect "+p.name,false));
                }else v.detail="Out of play. Use ghost chat to speak to other ghosts.";
                v.detail=MeetingHeader()+"\n"+v.detail;
                if(now-lastMeeting>=10000)Add("Begin vote",Vote);
                else v.phase+="    /    Voting opens in "+SecondsLeft(lastMeeting+10000)+"s";
            }else ShowBallots(v);
        }
        if(grip==null&&!me.alive&&!ghostOpen&&phase!="finished"&&phase!="briefing")Add("Ghost chat",()=>ghostOpen=true);
        if(v.activity is MuseumFloor plan&&plan.grip==null){
            plan.card=card;
            v.refreshPrivate=true;
        }
        v.options=labels.ToArray();return v;
    }
    void Live(PartyTable.View v){
        if(grip!=null){
            grip.progress=pulls[grip.statue];grip.helpers=Helpers(grip.statue);
            v.phase="Move Statue Together";
            v.activity=floor=new MuseumFloor{grip=grip,use=0};
            Add("Leave statue",()=>{grip.Release();grip=null;});
            return;
        }
        var visible=players.Where(p=>p!=me&&p.alive==me.alive&&Sees(me,p.pos)).ToArray();
        var tiles=new List<PartyTable.MapItem>();
        foreach(var r in Rooms.Concat(Doors)){
            var tile=new PartyTable.MapItem{x=(float)r.at.x,y=(float)r.at.y,w=r.w,h=r.h,label=""};
            if(Rooms.Contains(r)){
                tile.label=r.name;tile.actionPlusOne=labels.Count+1;
                Add(r.name,()=>Go(me,r.at.Offset(120,110)));
            }else if(world.closed==r)tile.label="X";
            tiles.Add(tile);
        }
        var guests=new List<MuseumFloor.Guest>();
        void Marker(Point pt,Player person,bool down=false){
            string text=down?"Down":person.name;
            tiles.Add(new PartyTable.MapItem{x=(float)pt.x,y=(float)pt.y,label=text});
            guests.Add(new MuseumFloor.Guest(pt,text,person.look,!down&&person.bag!=null,
                !down&&person==me,!down&&!me.alive,down,!down&&(person.path?.Count>0||(person==me&&walked))));
        }
        foreach(var p in visible)Marker(p.pos,p);
        if(!me.alive)foreach(var b in bodies.Where(b=>b.victim==me))Marker(b.at,b.victim,true);
        var prints=new List<(Point,float)>();
        if(me.alive)foreach(var track in tracks.Where(t=>now-t.time<18000&&Sees(me,t.at))){
            float opacity=1-(now-track.time)/18000f;
            for(int step=0;step<4;step++){
                var d=track.direction;
                prints.Add((track.at.Offset(d.x*step*9+(step%2==0?-3:3),d.y*step*9),opacity));
            }
        }
        var markers=new List<(Point,string)>();
        foreach(var job in me.jobs.Concat(recovery).Where(j=>!j.done))
            markers.Add((job.site.at,job.dest==null?"!":"↗"));
        for(int i=0;i<Statues.Length;i++)if(pulls[i]<6000)markers.Add((Statues[i].at,"II"));
        if(me.bag!=null)markers.Add((me.bag.dest.at,"Deliver"));
        Marker(me.pos,me);
        bool showEvent=witnessedUntil>now&&(me.alive||targeted);
        v.phase=Room(me.pos)+"    /    Last count "+publicDone+" of "+publicTotal+(me.alive?"":"    /    Ghost");
        string nearby=string.Join(", ",visible.Select(p=>p.name));
        bool holding=me.hold>=0&&now-me.heldAt<1500&&pulls[me.hold]<6000;
        string destination=me.bag!=null?Room(me.bag.dest.at):me.path?.Count>0?Room(me.path.Last()):null;
        v.detail="Nearby    "+nearby+
            "\n"+(me.bag!=null?"Deliver to "+destination:destination!=null?"Walking to "+destination:"Choose a destination or job.")+
            (sabotageEnd>now?"\n"+(world.closed?.name??"Lights")+" disabled    "+SecondsLeft(sabotageEnd)+"s":"")+
            (holding?"\nHolding statue with "+Helpers(me.hold)+" of 2 players":"")+
            (showEvent?"\n"+witnessed:"")+
            (notice==null?"":"\n"+notice);
        string coolingTarget=null;
        long nextAttack=Math.Max(attack,me.attack);
        int camera=-1,attackAction=-1,steal=-1;
        if(me.alive){
            foreach(var b in bodies.Where(b=>Sees(me,b.at))){
                Marker(b.at,b.victim,true);
                Route("Report "+b.victim.name,b.at,()=>Meeting(me,b),58);
                if(me.role=="medic"&&!me.rescued&&now-b.time<20000)Route("Revive "+b.victim.name,b.at,()=>Revive(me,b));
            }
            if(me.emergency&&now-lastMeeting>=15000)Route("Emergency",Controls[0].at,()=>{me.emergency=false;Meeting(me,null);},55);
            if(me.cameraReady<=now)camera=Route("CCTV",Controls[1].at,()=>{me.camera=now+25000;me.cameraReady=now+33000;},55);
            if(me.thief){
                if(me.bag==null)
                    foreach(var p in visible.Where(p=>!p.thief&&CanInteract(p.pos,40))){
                        if(now<nextAttack){
                            if(me.camera<=now)coolingTarget=p.name;
                            break;
                        }
                        if(attackAction<0)attackAction=labels.Count;
                        Add("Knock out "+p.name,()=>Knock(me,p));
                    }
                if(sabotageReady<=now){
                    Add("Lights out",()=>Sabotage(null));
                    foreach(var d in Doors)Add("Lock "+d.name,()=>Sabotage(d));
                }
                if(me.bag==null&&thefts<2)foreach(var c in Crates.Skip(1).Take(2))
                    steal=Math.Max(steal,Route("Steal in "+Room(c.at),c.at,()=>{thefts++;me.bag=new Job(c,Crates[5]);}));
            }
        }
        v.map=tiles.ToArray();
        v.activity=floor=new MuseumFloor{center=me.pos,vision=Vision(me),shutter=world.closed,
            coolingTarget=coolingTarget,attackWait=coolingTarget==null?0:SecondsLeft(nextAttack),
            cameraWait=me.alive&&me.camera<=now&&now<me.cameraReady&&CanInteract(Controls[1].at,55)?SecondsLeft(me.cameraReady):0,
            nearby=nearby,destination=destination,delivery=me.bag!=null,ghost=!me.alive,done=publicDone,total=publicTotal,
            outage=sabotageEnd>now?world.closed?.name??"Lights":null,outageSeconds=sabotageEnd>now?SecondsLeft(sabotageEnd):0,
            pulling=holding?Helpers(me.hold):0,notification=notice,
            attacker=showEvent?witnessAttacker:null,victim=showEvent?witnessVictim:null,
            ping=pingUntil>now?new MuseumFloor.Signal(pingAt,now-pingUntil+700,false):default,
            impact=showEvent?new MuseumFloor.Signal(impactAt,now-witnessedUntil+5000,true):default,
            guests=guests.OrderByDescending(g=>g.down).ThenBy(g=>g.pos.y).ToArray(),
            jobs=markers.ToArray(),prints=prints.ToArray(),route=me.path?.ToArray()??Array.Empty<Point>()};
        GuideFloor();
        if(me.alive&&me.camera>now){
            floor.feed=Living.Where(p=>OnCamera(me,p.pos)).Select(p=>new MuseumFloor.Guest(p.pos,p.name,p.look,p.bag!=null)).ToArray();
            floor.cameraSeconds=SecondsLeft(me.camera);
            floor.cameraStatus="CCTV    /    "+SecondsLeft(me.camera)+"s    /    "+
                (showEvent?witnessed:"Move to exit    /    + carrying");
        }
        floor.report=labels.FindIndex(s=>s.StartsWith("Report ",StringComparison.Ordinal));
        if(!me.alive&&me.thief)return;
        int firstJob=labels.Count;
        if(me.bag!=null)Route("Deliver",me.bag.dest.at,()=>Deliver(me));
        else foreach(var j in me.jobs.Where(j=>!j.done)){
            var site=j.site;
            string where=" / "+Room(site.at);
            if(j.dest!=null){
                Route("Move exhibit"+where,site.at,()=>me.bag=j);
            }else Route(site.name+where,site.at,()=>Open(j));
        }
        foreach(int i in Enumerable.Range(0,2))if(pulls[i]<6000)
            Route("Statue / "+Room(Statues[i].at),Statues[i].at,()=>grip=new MuseumGrip{statue=i,next=now+550});
        // Recovery jobs can share the Vault station. Keep their action labels
        // stable so rechecking a stale click cannot open the next puzzle.
        for(int i=0;i<recovery.Count;i++){
            var reset=recovery[i];
            if(reset.done)continue;
            string label=i==0?"Reset display":"Reset display "+(i+1);
            Route(label+" / "+Room(reset.site.at),reset.site.at,()=>Open(reset));
        }
        if(sabotageEnd>now){
            var repair=Repair();
            Route(repair.site.name,repair.site.at,()=>Open(repair));
        }
        int jobAction=labels.FindIndex(firstJob,s=>!s.StartsWith("Go: ",StringComparison.Ordinal));
        floor.use=floor.report>=0?floor.report:jobAction>=0?jobAction:attackAction>=0?attackAction:steal>=0?steal:camera;
    }
}
