using System;
using System.Linq;

sealed partial class TrainJourney {
    public static void HonoursChecks(){
        var m=new TrainJourney("cat",new Random(90)){size=8};
        m.Start("speaker");
        m.roles=new[]{"speaker","forger","saboteur","passenger","medic","guard","passenger","inspector"};
        m.round=3;m.CountChoice(0,1,2);m.CountChoice(4,2,1);m.CountChoice(2,1,1);
        m.CountChoice(0,-1,1);m.CountChoice(3,4,1);
        m.stats[7].saves=m.stats[5].saves=1;
        m.winner="Travellers win";m.phase="end";
        var view=m.Step(-2);
        if(m.stats[1].heat!=3||m.stats[0].eye!=1||!m.sharp.SequenceEqual(new[]{0,4})||
            !m.liars.SequenceEqual(new[]{2})||!m.guardians.SequenceEqual(new[]{5,7}))throw new Exception("Awards");
        m.Step(Array.IndexOf(view.options,"Play again"));
        if(m.medals!=null||m.honours!=null||m.stats.Any(s=>s.heat+s.eye+s.saves>0)||m.PublicRecord()!="")
            throw new Exception("Stale awards");
        m.eventsOn=true;m.currentEvent="sealed";
        m.winner="Saboteurs win";m.phase="end";
        view=m.Step(-2);
        var awards=m.Step(Array.IndexOf(view.options,"Journey awards"));
        if(awards.detail!=m.honours||m.standings[0].journeys!=2||m.standings[0].wins!=1||
            m.standings[0].eye!=1||m.medals.recipients[0]!="No award")throw new Exception("Rematch");
        var night=new TrainNight(new[]{"medic","brave","passenger","guard","saboteur"},Enumerable.Range(0,5).ToArray());
        night.attack=2;
        night.moves[0].power="heal";night.moves[0].target=2;
        night.moves[1].power="cover";night.moves[1].target=2;
        if(!night.Resolve().Contains(2)||night.saver!=-1)throw new Exception("Overdose credited");
        night.moves[0].power=night.moves[1].power="pass";
        night.moves[3].power="guard";night.moves[3].target=2;
        if(!night.Resolve().Contains(3)||night.saver!=3)throw new Exception("Guard credit");
        night.moves[2].power="lock";
        if(night.Resolve().Length!=0||night.saver!=2)throw new Exception("Lock priority");
    }
}
