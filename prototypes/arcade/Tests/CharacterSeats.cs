using System;
using System.Collections.Generic;
using System.Linq;

public sealed partial class PartyTable {
    static void CheckSeats(){
        var equipped=new HashSet<string>();
        for(int n=0;n<20;n++){
            var table=new PartyTable();
            table.OpenOffline();
            View Act(int i){
                Expect(table.Dispatch(table.pending,i),"Unexpected fallback");
                return table.pending;
            }
            View Pick(string label){
                int i=Array.IndexOf(table.pending.options,label);
                Expect(i>=0,"Missing "+label);
                return Act(i);
            }
            var preview=Pick("Characters");
            for(int j=0;j<n;j++)preview=Pick("Next");
            var id=preview.actors[0];
            Expect(equipped.Add(id),"Repeated character");
            void Unique(View v,int count){
                Expect(v.actors[0]==id&&v.actors.Length==count&&v.actors.Distinct().Count()==count,
                    v.game+" seating failed for "+id+" at "+v.actors.Length+" seats");
            }
            var home=Pick("Equip");
            Unique(home,4);
            for(int i=0;i<home.routes.Length;i++){
                var view=Act(i);
                switch(home.routes[i]){
                    case "crown-clash":
                        Pick("Settings");
                        for(int j=4;j<12;j++)Pick("More players");
                        Unique(Pick("Deal new hand"),12);break;
                    case "last-train":
                        Unique(view,6);Pick("Shared night");Unique(Pick("12 travellers"),12);break;
                    case "bridge":Unique(view,4);break;
                    case "joker-bomb":
                        view=Pick("Practice");
                        for(int j=6;j<10;j++)Pick("Add bot");
                        Unique(Pick("Start"),10);break;
                    case "museum-hide":
                        for(int j=6;j<12;j+=2)Pick("Two more players");
                        Unique(Pick("Start"),12);break;
                    default:throw new InvalidOperationException("Untested practice route");
                }
                Unique(Act(-3),4);
            }
        }
        Console.WriteLine("20 free characters passed all five tables at maximum capacity and both train modes");
    }
}
