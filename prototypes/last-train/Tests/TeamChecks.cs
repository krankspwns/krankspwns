using System;
using System.Linq;
using System.Text.Json;
using static TrainNight;

sealed partial class TrainJourney {
    public static void TeamChecks(){
        var m=new TrainJourney("fox",new Random(307));
        long time=100000;
        m.now=()=>time;
        void Check(bool ok,string label){
            if(!ok)throw new Exception("Team choice: "+label);
        }
        foreach(int count in new[]{6,8,10,12}){
            m.size=count;
            foreach(string role in Special.Append("saboteur")){
                foreach(int delay in new[]{-1,0,350,1000,4200,14000}){
                    m.Start(role);
                    m.Depart(delay>=0,false);
                    time+=Math.Max(0,delay);
                    var v=m.Step(-1);
                    void Click(string label){
                        int i=Array.IndexOf(v.options,label);
                        Check(i>=0,label);v=m.Step(i);
                    }
                    Check(v.secret.Contains("Team votes")&&v.secret.Contains("You    /    Pending")&&!v.detail.Contains("Team votes"),"private choices");
                    Check(m.TeamVotes(1,time).Contains("你    /    待决定")&&m.TeamVotes(2,time).Contains("你    /    待決定"),"localized pending");
                    var bots=m.rotation.Where(i=>i!=0).ToArray();
                    var powers=bots.Select(i=>(m.night.moves[i].power,m.night.moves[i].target)).ToArray();
                    var targets=m.Live.Where(i=>!Bad(m.roles[i])).Take(2).ToArray();
                    void Choose(int target){
                        var before=bots.Select(i=>m.night.moves[i].attack).ToArray();
                        if(target<0)Click("No attack");
                        else if(!m.physical)Click("Attack "+m.Name(target));
                        else{m.door=target;m.ChooseDoor("scout");v=m.Step(-2);}
                        Check(m.proposedByPlayer&&m.night.moves[0].attack==target,"human submission");
                        for(int j=0;j<bots.Length;j++){
                            int i=bots[j];
                            var move=m.night.moves[i];
                            Check((move.power,move.target)==powers[j],"power changed");
                            Console.WriteLine(JsonSerializer.Serialize(new{teamCase=true,count,seat=i,delay,target,
                                before=before[j],after=move.attack,bots}));
                        }
                    }
                    Choose(targets[0]);Click("Change target");Choose(targets[1]);
                    Click("Change target");Choose(-1);
                    Check(v.secret.Contains("You    /    Skip"),"explicit skip");
                    Check(m.TeamVotes(1,time).Contains("你    /    跳过")&&m.TeamVotes(2,time).Contains("你    /    跳過"),"localized skip");
                    m.Settle();
                    if(!m.physical)Check(m.night.attack<0,"direct skip");
                    v=m.Step(-2);
                    Check(m.TeamVotes(2,time).StartsWith("\n襲擊目標")&&!m.TeamVotes(1,time).Contains("队伍投票"),"localized result");
                    Check(!v.secret.Contains("Team votes")&&v.secret.Contains("Attack target"),"settled choice");
                }
            }
        }
        m.size=8;m.Start("passenger");m.Depart(false,false);
        Check(!m.Step(-1).secret.Contains("Team votes"),"other team leak");
        m.Start("saboteur");m.Depart(true,false);
        var partner=m.rotation[1];
        var original=m.night.moves[partner].attack;
        time=m.PatrolStart(partner);
        Check(m.Step(-2).secret.Contains(m.Name(partner)+"    /    Pending    Door "+(partner+1)),"private ally position");
        m.walking=true;m.door=partner;
        Check(m.Nearby(time).Any(x=>x.ally==partner),"ally identification");
        m.walking=false;
        long at=m.PatrolStart(partner)+Math.Abs(m.Offset(partner,original))*PatrolStep;
        Check(!m.Selected(partner,at-1)&&m.Selected(partner,at),"arrival boundary");
        m.alive[0]=false;
        Check(!m.Step(-2).secret.Contains("Team votes"),"eliminated leak");
        m.Start("saboteur");m.Depart(false,false);m.ApplyEvent("full-moon");
        var choices=m.night.moves.Select(x=>x.attack).ToArray();
        time+=15000;
        var expired=m.Step(-2);
        Check(!expired.options.Contains("No attack")&&expired.options.Contains("Team power"),"closed window");
        m.Step(Array.IndexOf(expired.options,"Team power"));
        Check(m.night.moves.Select(x=>x.attack).SequenceEqual(choices),"late cancellation");
    }
}
