using System;
using System.Linq;

// Public board snapshots. Calls never include another player's hand or predictions.
sealed class CrownCalls {
    public string[] rows,predictions;
    public int current,decided,late;
    public long remaining,duration;
    // Only local choices. A blank is distinct from an explicit skip.
    public const int Blank=-2,Skip=-1;
    public int[] targets;
    public int seats;
    public int[] roomSeats;
    public int roomFirst,roomChat,roomComplete;
    public int PickAction(){
        if(roomSeats==null||requestedRow<0)return -2;
        int column=requestedTarget==Skip?seats-1:requestedTarget-1;
        return roomFirst+requestedRow*seats+column;
    }
    public int requestedRow {get;private set;}=-1;
    public int requestedTarget {get;private set;}
    public bool Pick(int row,int target){
        if(requestedRow>=0||row<0||row>=4||target==0||target<Skip||target>=seats)return false;
        requestedRow=row;requestedTarget=target;
        return true;
    }
}
sealed class CrownShowdown {
    public CrownCallSheet sheet;
    public bool Settled(float age,bool skipped){
        if(tier==0)return skipped||age>=cascade+CrownClash.Lead+CrownClash.End;
        foreach(int seat in targets)if(age<Contact(seat))return false;
        return age>=cascade+.16f;
    }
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
    public readonly CrownKitsune kitsune;
    public readonly CrownWolf wolf;
    public readonly CrownTarot tarot;
    public readonly CrownKraken kraken;
    public readonly CrownThunder thunder;
    public readonly CrownEagle eagle;
    public readonly CrownDragon dragon;
    public readonly CrownClash clash;
    // Integrate the legacy post-freeze speed curve over 1.8 pause lengths.
    public static float Recover(float elapsed,float hit,float pause){
        if(elapsed<=hit)return elapsed;
        float ramp=pause*1.8f,t=elapsed-hit-pause,k=Math.Min(1,Math.Max(0,t/ramp));
        return hit+ramp*(.3f*k+.7f*k*k*k/3)+Math.Max(0,t-ramp);
    }
    public float Contact(int seat){
        int index=Array.IndexOf(targets,seat);
        if(index<0)index=targets.Length-1;
        return cascade+(style switch {
            "eagle"=>eagle.Release(index)+(seat!=targets[index]?.76f:0),
            "dragon"=>dragon.Impact(index)+(seat!=targets[index]?.95f:0),
            "thunder"=>thunder.storms[index].Release+(seat!=targets[index]?1.3f:0),
            "kraken"=>kraken.Impact(index)+(seat!=targets[index]?kraken.Extra:0),
            "cards"=>tarot.Impact(index)+(seat!=targets[index]?tarot.Extra:0),
            "wolf"=>wolf.Impact(index)+(seat!=targets[index]?1.22f+(tier==3?.12f:.09f)*1.84f:0),
            "kitsune"=>kitsune.Impact(index)+(seat!=targets[index]?.84f:0),
            "katana"=>CrownKatana.Impact(tier,index)+(index>=0&&seat!=targets[index]?.65f:0),
            "blackhole"=>CrownBlackHole.Impact+index*CrownBlackHole.Interval+(index>=0&&seat!=targets[index]?1.5f:0),
            "ninja"=>CrownNinja.Impact(tier)+index*CrownNinja.Interval,
            "shark"=>CrownShark.Release(cards[seat].Length)+index*CrownShark.Interval,
            "meteors"=>CrownMeteors.Impact(tier)+index*CrownMeteors.Interval,
            "comet"=>CrownComet.Impact+index*CrownComet.Interval,
            "ufo"=>CrownSaucer.Impact+index*CrownSaucer.Interval,
            "ice"=>CrownIce.Start(index)+CrownIce.Shatter(index),
            "fist"=>CrownHammer.Final(tier)+index*CrownHammer.Interval(tier),
            "swords"=>CrownVolley.Impact+index*CrownVolley.Interval,
            "cannon"=>CrownCannon.Impact(tier)+index*CrownCannon.Interval(tier),
            _=>.395f
        });
    }
    public static float BoardAge(float elapsed,bool reducedMode)=>reducedMode?float.MaxValue:elapsed;
    public float Delay(int seat)=>cascade*seat/(cards.Length-1);
    public CrownShowdown(int round,int row,CrownRules.Result result,string[][] shown,string[] calls){
        cards=shown;predictions=calls;penalty=result.penalty;
        labels=shown.Select((hand,i)=>hand.Contains("JK")?
            string.Join(" ",result.effective[i])+" "+result.labels[i]:result.labels[i]).ToArray();
        cascade=Math.Min(.7f,(cards.Length-1)*.09f);
        targets=result.losers.Take(3).ToArray();
        tier=targets.Length==0?0:result.Tier;
        if(tier==0){
            if(shown.Length>=2)clash=new CrownClash(round,row,shown.Length,
                Array.FindIndex(shown,h=>h.Length>0),Array.FindLastIndex(shown,h=>h.Length>0));
            return;
        }
        int index=(round*5+row*3+result.losers.Length)%styles.Length;
        style=styles[index];mark=marks[index];
        if(style=="eagle")eagle=new CrownEagle(tier,result.champions[0],targets,shown);
        if(style=="dragon")dragon=new CrownDragon(tier,result.champions[0],targets,shown);
        if(style=="thunder")thunder=new CrownThunder(tier,targets,shown);
        if(style=="kraken")kraken=new CrownKraken(tier,targets,shown.Length);
        if(style=="cards")tarot=new CrownTarot(tier,result.champions[0],targets,shown);
        if(style=="wolf")wolf=new CrownWolf(tier,result.champions[0],targets,shown);
        if(style=="kitsune")kitsune=new CrownKitsune(tier,result.champions[0],targets,shown);
    }
}
