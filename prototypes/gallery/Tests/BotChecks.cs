using System;
using System.Collections.Generic;
using System.Linq;

// Only bot decisions use NextDouble. Deck and test inputs use Next(int).
sealed class GalleryRolls:Random {
    public GalleryRolls(int seed):base(seed){}
    public readonly List<double> rolls=new();
    public override double NextDouble(){
        double roll=base.NextDouble();
        rolls.Add(roll);return roll;
    }
}
public sealed partial class GalleryMatch {
    object TraceBots(){
        var rolls=((GalleryRolls)rng).rolls;
        var trace=new {ring,claims,stances,auditTarget,auditUsed,rolls=rolls.ToArray(),
            sources=docs.Select(d=>d.source).ToArray(),changed};
        rolls.Clear();
        return trace;
    }
}
