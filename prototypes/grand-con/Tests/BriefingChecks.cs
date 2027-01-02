using System;
using System.Linq;

partial class MuseumMatch {
    static void BriefingChecks(){
        foreach(int code in new[]{1,2}){
            var words=new MuseumText(code);
            Require(words.Action("Seal vote / Gallery").EndsWith(" / Gallery"),"Translated voter name");
            Require(words.Status("Team sabotage ready in 12s").Contains("12"),"Cooldown lost");
            Require(MuseumWorld.Rooms.All(r=>words.Word(r.name)!=r.name),"Untranslated room");
            var trial=new MuseumTasks("fox",()=>1000,new Random(77));
            var menu=trial.Step(-1);
            for(int i=0;i<4;i++){
                var task=trial.Step(i);
                Require(words.Word(task.phase)!=task.phase&&words.Task(task.detail).Contains("90")&&
                    !words.Task(task.detail).Any(char.IsAsciiLetter),"Task instructions "+task.phase);
                trial.Step(Array.IndexOf(task.options,"Choose task"));
            }
        }
        foreach(bool medic in new[]{false,true})for(int count=5;count<=12;count++){
            var m=new MuseumMatch("cat",()=>100000,new Random(count)){size=count,medicEnabled=medic};
            m.Start();
            var v=m.Step(-1);
            var setup=(MuseumBriefing)v.activity;
            Require(setup.thieves==(count<=6?1:2)&&setup.thieves==m.players.Count(p=>p.thief)&&
                setup.staff==m.players.Count(p=>!p.thief),"Public team totals");
            foreach(int code in new[]{0,1,2}){
                var lang=new MuseumText(code);
                Require(setup.Team(false,lang)==setup.staff+" "+lang.Word("Staff")&&
                    setup.Team(true,lang)==setup.thieves+" "+(code==0&&count>6?"Thieves":lang.Word("Thief")),"Team translation");
            }
            Require(setup.medic==medic&&setup.discussion==60&&setup.looks.Length==count,"Briefing settings");
            Require(setup.looks.Distinct().Count()==count&&setup.looks.All(i=>i>=0&&i<12),"Portrait roster");
            Require(v.options.Contains("Fewer players")== (count>5)&&v.options.Contains("More players")== (count<12),"Size bounds");
            Require(m.players.Count(p=>p.role=="medic")== (medic?1:0),"Medic setting");
            foreach(int seconds in new[]{45,90,60}){
                v=m.Step(Array.IndexOf(v.options,seconds+"s discussion"));
                var change=(MuseumBriefing)v.activity;
                Require(change.discussion==seconds&&change.looks.SequenceEqual(setup.looks)&&change.card.Text==setup.card.Text,"Discussion change redealt roles");
            }
            // Check the same public briefing for each possible local assignment.
            string detail=v.detail;
            foreach(int seat in Enumerable.Range(0,count)){
                var p=m.players;
                (p[0],p[seat])=(p[seat],p[0]);
                var view=m.Render();
                var card=((MuseumBriefing)view.activity).card;
                Require(view.detail==detail&&view.secret==card.Text&&card.look==p[0].look,"Private briefing crossed channels");
                foreach(int code in new[]{1,2}){
                    var labels=new MuseumText(code);
                    Require(labels.Word(card.role)!=card.role&&!labels.Role(card).Any(char.IsAsciiLetter),"Untranslated role");
                    Require(view.options.All(o=>labels.Action(o)!=o),"Untranslated briefing control");
                    Require(view.secret==card.Text&&new MuseumText(0).Role(card)==card.description,"Translated private state");
                    if(card.status!=null)Require(labels.Status(card.status)!=card.status,"Untranslated status");
                }
                Require(card.role.ToLowerInvariant()==p[0].role,"Role title");
                if(p[0].thief){
                    var partner=p.SingleOrDefault(q=>q!=p[0]&&q.thief);
                    Require(card.ally==partner?.name&&card.allyLook==(partner?.look??-1),"Wrong partner");
                    Require(card.description.Contains("only thief")== (count<=6),"Solo thief");
                    Require(card.description.Contains("cover")&&!view.detail.Contains("cover"),"Cover job privacy");
                }else{
                    Require(card.ally==null&&card.allyLook==-1&&card.description.Contains("ghost"),"Staff role disclosure");
                    if(p[0].role=="medic"){
                        Require(card.status.Contains("20 seconds"),"Medic window");
                        p[0].rescued=true;
                        Require(m.PrivatePass().status=="Rescue used.","Medic status");
                        p[0].rescued=false;
                    }
                }
                (p[0],p[seat])=(p[seat],p[0]);
            }
            v=m.Step(Array.IndexOf(v.options,"Enter museum"));
            var floor=(MuseumFloor)v.activity;
            Require(v.refreshPrivate&&floor.card.look==setup.card.look&&floor.card.role==setup.card.role,"Role changed on entry");
        }
    }
}
