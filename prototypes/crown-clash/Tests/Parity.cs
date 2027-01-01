using System;
using System.Linq;
using System.Text.Json;
using static CrownRules;

partial class Parity {
    static void Check(bool ok){if(!ok)throw new Exception("Crown practice mismatch");}
    static void Main(){
        Check(CrownShowdown.AttackName(null,0,0)==""&&CrownShowdown.AttackName("dragon",4,0)=="");
        foreach(string key in "dragon eagle thunder comet meteors shark ninja blackhole fist ice cannon ufo katana kitsune wolf cards kraken swords".Split(' '))
            for(int level=1;level<=3;level++){
                var names=Enumerable.Range(0,3).Select(lang=>CrownShowdown.AttackName(key,level,lang)).ToArray();
                Check(CrownShowdown.AttackName(key,level,-1)==names[0]);
                Console.WriteLine(JsonSerializer.Serialize(new {key,level,names}));
            }
        CheckSound();
        CrownMatch.CheckClocks();
        CrownMatch.CheckSheets();
        CheckVolley();
        CheckHammer();
        CheckIce();
        CheckCannons();
        CheckSaucer();
        CheckComet();
        CheckMeteors();
        CheckNinja();
        CheckBlackHole();
        CheckKatana();
        CheckKitsune();
        CheckWolf();
        CheckTarot();
        CheckKraken();
        CheckThunder();
        CheckEagle();
        CheckDragon();
        CheckClash();
        CheckSharks();
        CheckArena();
        CrownMatch.CheckDoubleHit();
        CrownMatch.CheckSession();
        CheckSocial();
        var rng=new Random(20);
        void Test(int row,string[][] hands){
            var r=Evaluate(row,hands);
            var show=new CrownShowdown(1,row,r,hands,new string[hands.Length]);
            Check(show.targets.SequenceEqual(r.losers.Take(3))&&!show.targets.Intersect(r.champions).Any());
            Check(show.Delay(0)==0&&Math.Abs(show.Delay(hands.Length-1)-Math.Min(.7,.09*(hands.Length-1)))<.00001);
            Console.WriteLine(JsonSerializer.Serialize(new {show.style,show.mark,row,hands,r.losers,r.effective,r.penalty,r.champions,r.Tier}));
        }
        Test(3,new[]{"AS 2S 3S","10C JC QC","5S 5C 5D","2D 4S 6C"}.Select(s=>s.Split(' ')).ToArray());
        Test(2,new[]{"10S 4H","9C 5C","8H 6H","7S 8S"}.Select(s=>s.Split(' ')).ToArray());
        for(int n=0;n<500;n++){
            var deck=Deck();Shuffle(deck,rng);
            var hands=Enumerable.Range(0,4).Select(i=>deck.Skip(i*7).Take(7).ToArray()).ToArray();
            Console.WriteLine(JsonSerializer.Serialize(new {hand=hands[0],quality=Quality(hands[0])}));
            for(int row=0;row<4;row++){
                var h=hands.Select(a=>Slice(a,row)).ToArray();
                Test(row,h);
                if(n==0)Test(row,h.Select(_=>h[0]).ToArray());
            }
        }
        Test(2,new[]{new[]{"JK","JK"},new[]{"2C","8H"}});
        Test(3,new[]{new[]{"JK","10D","JK"},new[]{"AS","AS","KH"}});
        for(int size=2;size<=12;size++)for(int mode=0;mode<8;mode++){
            bool wild=mode%2==0;
            var pack=Deck(size,wild);
            int decks=size>7?2:1;
            Check(pack.Length==decks*(wild?53:52)&&pack.Count(c=>c=="JK")== (wild?decks:0));
            Shuffle(pack,rng);
            for(int j=0;j<4;j++)Test(j,Enumerable.Range(0,size).Select(i=>Slice(pack.Skip(i*7).Take(7).ToArray(),j)).ToArray());
            var table=new CrownMatch("cat",new Random(size));
            table.Step(-1);table.Step(9);
            for(int j=0;j<Math.Abs(size-4);j++)table.Step(size<4?0:1);
            if(!wild)table.Step(2);
            for(int j=0;j<mode/2;j++)table.Step(3);
            var hand=table.Step(4);
            Check(hand.actors.Length==size&&hand.cards.Length==7&&(wild||!((CrownArrange)hand.activity).pocket.Contains("JK")));
            var phase=table.ReadyForTest();
            for(int j=0;j<4;j++){Check(phase.options.Length==size&&phase.activity is CrownCalls c&&c.current==j&&
                    c.predictions[j]=="Choose"&&phase.options.Take(size-1).SequenceEqual(phase.names.Skip(1)));phase=table.Step(size-1);}
            phase=table.Step(0);
            for(int j=0;j<4;j++){Check(phase.detail.Split('\n').Length==size);phase=table.Step(0);}
            Check(phase.detail.Split('\n').Length==size&&table.Step(1).phase=="Practice settings");
        }
        var match=new CrownMatch("cat",rng);
        var v=match.Step(-1);
        for(int n=0;n<60;n++){
            Check(v.actors[0]=="cat"&&v.cards.Length==7);
            v=match.PlaceAll();var initial=v.cards;
            Check(match.Step(0).selected==0);
            Check(match.Step(6).cards[6]==initial[0]);
            var arranged=match.Step(8).cards;
            Check(initial.OrderBy(x=>x).SequenceEqual(arranged.OrderBy(x=>x)));
            v=match.Step(7);
            for(int j=0;j<4;j++){
                Check(v.hits==null&&v.options.Length==4);
                v=match.Step(j);
            }
            v=match.Step(0);
            int correct=0;
            for(int j=0;j<4;j++){
                var show=(CrownShowdown)v.activity;
                Check(show.skippedCalls[0]==(j==3));
                Check(show.predictions[0]==(j==3?"Skip":v.names[j+1]));
                Console.WriteLine(JsonSerializer.Serialize(new {showdown=true,round=n+1,row=j,v.hits,show.style,show.mark,show.tier,v.champions}));
                if(v.hits.Contains(j+1))correct++;
                v=match.Step(0);
            }
            Check(v.detail.Split('\n').Single(s=>s.StartsWith("You ")).Contains(correct+" correct calls"));
            v=match.Step(0);
        }
    }
}
