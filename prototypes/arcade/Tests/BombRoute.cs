using System;
using System.Linq;

public sealed partial class PartyTable {
    // Joker Bomb opens from the games menu and returns to it.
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
        var bomb=Act(Array.IndexOf(home.routes,"joker-bomb"));
        Expect(bomb.game=="joker-bomb"&&bomb.actors[0]=="panda"&&bomb.names.Length==6,"Joker Bomb lobby");
        Expect(PracticeGuide.Find("joker-bomb")!=null&&PracticeGuide.Hint("joker-bomb",bomb.phase,bomb.options,false,false,false)!=null,"Joker Bomb guide");
        Expect(bomb.phase.EndsWith("Circus",StringComparison.Ordinal)&&bomb.options[bomb.goldPlusOne-1]=="Start","Circus first, Start in gold");
        Expect(!bomb.options.Any(o=>o.StartsWith("Arena",StringComparison.Ordinal)),"Players see a test map");
        BombArena.TestMaps=true;Act(-2);
        Press("Arena: Circus");
        Expect(table.pending.phase.EndsWith("Test ring",StringComparison.Ordinal),"Test ring");
        Press("Arena: Test ring");
        BombArena.TestMaps=false;Act(-2);
        for(int i=0;i<4;i++)Press("Add bot");
        Expect(table.pending.names.Length==10&&!table.pending.options.Contains("Add bot"),"Ten seats at most");
        var live=Press("Start");
        Expect(live.activity is BombScene s&&s.match.arena.id=="circus"&&s.match.players.Length==10&&live.leavePlusOne>0&&live.poll,"Arena opened");
        int end=-1;
        Expect(table.leave.Begin(live,live.leavePlusOne-1),"End match asks first");
        Expect(table.leave.Confirm(live,out end)&&end==live.leavePlusOne-1,"End match confirmed");
        Act(end);
        Expect(table.pending.game=="joker-bomb"&&table.pending.activity==null,"Back to setup");
        Expect(table.Dispatch(table.pending,-3)&&table.pending==home,"Games menu");
        Console.WriteLine("Joker Bomb opens from the games menu with its guide, both arenas and up to ten seats");
    }
}
