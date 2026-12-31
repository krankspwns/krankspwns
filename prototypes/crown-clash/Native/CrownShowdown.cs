using System;
using System.Linq;

// Public board snapshots. Calls never include another player's hand or predictions.
sealed class CrownCalls {
    public string[] rows,predictions;
    public int current;
}
sealed class CrownShowdown {
    static readonly string[] styles={"dragon","eagle","thunder","comet","meteors","shark","ninja","blackhole","fist",
        "ice","cannon","ufo","katana","kitsune","wolf","cards","kraken","swords"};
    static readonly string[] marks={"burnt","claws","zap","crater","cracked","bitten","sliced","warp","smashed",
        "frozen","hole","beam","katana","foxfire","wolfclaw","cardcut","inked","impaled"};
    public readonly string style,mark;
    public readonly int tier,penalty;
    public readonly int[] targets;
    public readonly string[][] cards;
    public readonly string[] labels,predictions;
    public readonly float cascade;
    public float Contact(int seat){
        if(style!="swords"&&style!="fist"&&style!="ice")return cascade+.395f;
        int index=Array.IndexOf(targets,seat);
        if(index<0)index=targets.Length-1;
        if(style=="ice")return cascade+CrownIce.Start(index)+CrownIce.Shatter(index);
        if(style=="fist")return cascade+CrownHammer.Final(tier)+index*CrownHammer.Interval(tier);
        return cascade+CrownVolley.Impact+index*CrownVolley.Interval;
    }
    public float Delay(int seat)=>cascade*seat/(cards.Length-1);
    public CrownShowdown(int round,int row,CrownRules.Result result,string[][] shown,string[] calls){
        cards=shown;predictions=calls;penalty=result.penalty;
        labels=shown.Select((hand,i)=>hand.Contains("JK")?
            string.Join(" ",result.effective[i])+" "+result.labels[i]:result.labels[i]).ToArray();
        cascade=Math.Min(.7f,(cards.Length-1)*.09f);
        targets=result.losers.Take(3).ToArray();
        tier=targets.Length==0?0:result.Tier;
        if(tier==0)return;
        int index=(round*5+row*3+result.losers.Length)%styles.Length;
        style=styles[index];mark=marks[index];
    }
}
