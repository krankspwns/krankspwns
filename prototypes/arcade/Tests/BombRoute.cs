using System;
using System.Linq;

public sealed partial class PartyTable {
    // Joker Bomb opens from the Last Laugh practice menu and returns to the card game.
    static void CheckJokerBomb(){
        var table=new PartyTable();
        table.OpenOffline(portrait:"panda");
        var home=table.pending;
        View Act(int i){Expect(table.Dispatch(table.pending,i),"Unexpected fallback");return table.pending;}
        View Press(string label){
            int i=Array.IndexOf(table.pending.options,label);
            Expect(i>=0,"Missing "+label+" in "+string.Join(" | ",table.pending.options));
            return Act(i);
        }
        Act(Array.IndexOf(home.routes,"last-laugh"));
        var bomb=Press("Joker Bomb (new)");
        Expect(bomb.game=="joker-bomb"&&bomb.actors[0]=="panda"&&bomb.setup is BombSetup{home:true},"Joker Bomb first screen");
        Expect(PracticeGuide.Find("joker-bomb")!=null&&PracticeGuide.Hint("joker-bomb",bomb.phase,bomb.options,false,false,false)!=null,"Joker Bomb guide");
        bomb=Press("Practice");
        Expect(bomb.names.Length==6&&bomb.setup is BombSetup{home:false,rounds:3},"Joker Bomb lobby");
        Expect(PracticeGuide.Hint("joker-bomb",bomb.phase,bomb.options,false,false,false)!=null,"Joker Bomb lobby hint");
        Expect(bomb.phase.EndsWith("Circus",StringComparison.Ordinal)&&bomb.options[bomb.goldPlusOne-1]=="Start","Circus first, Start in gold");
        Press("Arena: Circus");
        Expect(table.pending.phase.EndsWith("Test ring",StringComparison.Ordinal),"Test ring");
        Press("Arena: Test ring");
        for(int i=0;i<4;i++)Press("Add bot");
        Expect(table.pending.names.Length==10&&!table.pending.options.Contains("Add bot"),"Ten seats at most");
        var live=Press("Start");
        Expect(live.activity is BombScene s&&s.match.arena.id=="circus"&&s.match.players.Length==10&&live.leavePlusOne>0&&live.poll,"Arena opened");
        int end=-1;
        Expect(table.leave.Begin(live,live.leavePlusOne-1),"End match asks first");
        Expect(table.leave.Confirm(live,out end)&&end==live.leavePlusOne-1,"End match confirmed");
        Act(end);
        Expect(table.pending.game=="joker-bomb"&&table.pending.activity==null,"Back to setup");
        var cards=Press("Card game");
        Expect(cards.game=="last-laugh"&&cards.options.Contains("Joker Bomb (new)"),"Back to the card game");
        Expect(table.Dispatch(cards,-3)&&table.pending==home,"Games menu");
        Console.WriteLine("Joker Bomb opens from Last Laugh with its guide, both arenas and up to ten seats, and returns to the card game");
    }
}
