using System;
using System.Linq;

// Public board snapshots. Calls never include another player's hand or predictions.
sealed class CrownCalls {
    public readonly CrownPress press=new CrownPress();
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
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
    // Practice: the same public board an online room sends.
    public PartyTable.RevealPacket board;
#endif
    public bool Settled(float age,bool skipped){
        if(tier==0)return skipped||age>=cascade+CrownClash.Lead+CrownClash.End;
        foreach(int seat in targets)if(age<Contact(seat))return false;
        return age>=cascade+.16f;
    }
    static readonly string[] styles={"dragon","eagle","thunder","comet","meteors","shark","ninja","blackhole","fist",
        "ice","cannon","ufo","katana","kitsune","wolf","cards","kraken","swords"};
    // Legacy src/i18n.js, grouped by style, then tier and language.
    static readonly string[,,] titles={
        { // dragon
            {"Jade Dragon", "翡翠龙", "翡翠龍"},
            {"Elder Dragon", "烈焰古龙", "烈焰古龍"},
            {"Celestial Dragon", "星穹神龙", "星穹神龍"},
        },
        { // eagle
            {"Sky Talon", "天鹰爪", "天鷹爪"},
            {"Phoenix Hawk", "烈焰凤鹰", "烈焰鳳鷹"},
            {"Solar Thunderbird", "苍穹雷鸟", "蒼穹雷鳥"},
        },
        { // thunder
            {"Thunderstrike", "雷霆一击", "雷霆一擊"},
            {"Supercell Storm", "超级雷暴", "超級雷暴"},
            {"Cataclysmic Skyfall", "天罚灭世雷", "天罰滅世雷"},
        },
        { // comet
            {"Starfall", "彗星坠落", "彗星墜落"},
            {"Hyper Comet", "极光彗星", "極光彗星"},
            {"Supernova Starfall", "超新星坠落", "超新星墜落"},
        },
        { // meteors
            {"Meteor Storm", "流星雨", "流星雨"},
            {"Molten Barrage", "熔岩陨星雨", "熔岩隕星雨"},
            {"Planetary Cataclysm", "灭世星陨", "滅世星隕"},
        },
        { // shark
            {"Riptide", "巨鲨突袭", "巨鯊突襲"},
            {"Apex Megalodon", "巨齿狂鲨", "巨齒狂鯊"},
            {"Abyssal Leviathan", "深渊利维坦", "深淵利維坦"},
        },
        { // ninja
            {"Shadow Strike", "暗影突袭", "暗影突襲"},
            {"Crimson Shinobi", "绯红影忍", "緋紅影忍"},
            {"Eclipse Grandmaster", "蚀月剑圣", "蝕月劍聖"},
        },
        { // blackhole
            {"Black Hole", "黑洞", "黑洞"},
            {"Binary Quasar", "双星类星体", "雙星類星體"},
            {"Supermassive Singularity", "超大质量奇点", "超大質量奇點"},
        },
        { // fist
            {"War Hammer", "战锤", "戰錘"},
            {"Runic War Hammer", "符文雷锤", "符文雷錘"},
            {"Titan Worldbreaker", "泰坦碎界锤", "泰坦碎界錘"},
        },
        { // ice
            {"Frost Lance", "冰枪", "冰槍"},
            {"Glacier Spire", "冰川尖塔", "冰川尖塔"},
            {"Absolute Zero Nova", "绝对零度新星", "絕對零度新星"},
        },
        { // cannon
            {"Cannon Barrage", "重炮轰击", "重砲轟擊"},
            {"Royal Broadside", "皇家双炮齐射", "皇家雙砲齊射"},
            {"Imperial Siege", "帝国毁灭炮阵", "帝國毀滅砲陣"},
        },
        { // ufo
            {"Tractor Beam", "牵引光束", "牽引光束"},
            {"Alien Dreadnought", "星际无畏舰", "星際無畏艦"},
            {"Galactic Mothership", "银河母舰编队", "銀河母艦編隊"},
        },
        { // katana
            {"Moon Slash", "月斩", "月斬"},
            {"Twin-Moon Cross Slash", "双月十字斩", "雙月十字斬"},
            {"Dimension Judgment Cut", "次元裁决斩", "次元裁決斬"},
        },
        { // kitsune
            {"Foxfire", "狐火", "狐火"},
            {"Crimson Nine-Tails", "绯红九尾狐", "緋紅九尾狐"},
            {"Celestial Inari Sovereign", "星穹稻荷神狐", "星穹稻荷神狐"},
        },
        { // wolf
            {"Moonfang", "月牙狼", "月牙狼"},
            {"Bloodmoon Alpha", "血月狼王", "血月狼王"},
            {"Eclipse Fenrir", "蚀月芬里尔", "蝕月芬里爾"},
        },
        { // cards
            {"Ace Cyclone", "王牌旋风", "王牌旋風"},
            {"Royal Flush Cyclone", "皇家同花风暴", "皇家同花風暴"},
            {"Grand Joker Domain", "至尊鬼牌领域", "至尊鬼牌領域"},
        },
        { // kraken
            {"Kraken", "深海巨妖", "深海巨妖"},
            {"Coral Empress Kraken", "珊瑚海妖克拉肯", "珊瑚海妖克拉肯"},
            {"Abyssal Leviathan Maw", "深渊巨眼魔渊", "深淵巨眼魔淵"},
        },
        { // swords
            {"Blade Rain", "剑雨", "劍雨"},
            {"Seraphic Spear Rain", "炽天使圣枪雨", "熾天使聖槍雨"},
            {"Sovereign Excalibur", "圣剑王者裁决", "聖劍王者裁決"},
        },
    };
    public static string AttackName(string key,int level,int language){
        int index=Array.IndexOf(styles,key);
        if(index<0||level<1||level>3)return "";
        return titles[index,level-1,language==1||language==2?language:0];
    }
    public readonly bool[] skippedCalls;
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
    // The felt shares hit stops. The older detailed view keeps its individual clocks.
    public bool sharedSharkClock;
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
            "shark"=>CrownShark.Release(cards[seat].Length)+index*(CrownShark.Interval+(sharedSharkClock?CrownShark.Hold:0)),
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
        skippedCalls=new bool[shown.Length];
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
