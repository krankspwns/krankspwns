using System;
using System.Linq;

partial class MuseumMatch {
    static void BriefingChecks(){
        foreach(bool medic in new[]{false,true})for(int count=5;count<=12;count++){
            var m=new MuseumMatch("cat",()=>100000,new Random(count)){size=count,medicEnabled=medic};
            m.Start();
            var v=m.Step(-1);
            var setup=(MuseumBriefing)v.activity;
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
