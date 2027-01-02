using System;
using System.Linq;

partial class Parity {
    static void CheckHammer(){
        for(int tier=1;tier<=3;tier++){
            var hands=Enumerable.Range(0,12).Select(i=>new[]{i<tier?"AS":i<8?"8D":"3C"}).ToArray();
            var result=CrownRules.Evaluate(0,hands);
            var board=new CrownShowdown(8,0,result,hands,new string[12]);
            Check(board.style=="fist"&&board.tier==tier&&board.mark=="smashed");
            Check(board.targets.SequenceEqual(new[]{8,9,10})&&result.losers.Length==4);
            float strike=tier==3?1.90f:1.44f,interval=strike+1.45f;
            for(int i=0;i<3;i++){
                float start=i*interval;
                CrownHammer At(float s)=>new CrownHammer(start+s,tier,3,false);
                Check(Math.Abs(board.Contact(i+8)-board.cascade-start-strike)<.0001f);
                Check(At(.5f).index==i&&At(.5f).Visible&&At(.5f).spin>0&&At(.5f).flight==0);
                Check(At(1.05f).spin>.999f&&Math.Abs(At(1.245f).flight-.25f)<.0001f);
                Check(Math.Abs(At(1.44f).SinceHit)<.0001f&&At(1.44f).flight>.999f);
                if(tier==3){
                    Check(At(1.68f).rebound>.999f&&At(1.89f).Fracture<0);
                    Check(At(1.901f).SinceHit<.002f&&At(1.901f).rebound==0);
                }else Check(At(1.68f).rebound==0);
                Check(At(strike+.31f).scale>.92f&&At(strike+.79f).scale<.06f&&At(strike+.81f).scale==0);
            }
            Check(board.Contact(11)==board.Contact(10));
            for(int tick=-10;tick<11000;tick+=5){
                float time=tick/1000f;
                var h=new CrownHammer(time,tier,3,false);
                Check(!new CrownHammer(time,tier,3,true).Visible);
                if(h.Visible)Check(h.index>=0&&h.index<3&&h.scale>=0&&h.scale<=1&&h.rebound>=0&&h.rebound<=1);
            }
        }
    }
}

sealed partial class CrownMatch {
    public static void CheckDoubleHit(){
        CheckDoubleHit(4,"fist",new[]{0,1440,1680,1900,2700,3350});
        CheckDoubleHit(7,"shark",new[]{0,2030,3110,3751,4811});
        CheckDoubleHit(0,"ninja",new[]{0,1540,2470,3013,3353,3900});
        CheckDoubleHit(11,"blackhole",new[]{0,650,1600,1820,2120,3320});
        CheckDoubleHit(12,"katana",new[]{0,420,980,1285,1413,1540,1725,1910,2095,2360,3010});
        CheckDoubleHit(5,"kitsune",new[]{0,660,995,1223,1280,1395,1800,2120});
        CheckDoubleHit(16,"wolf",new[]{0,760,1150,1195,1270,1330,1820,2600});
        CheckDoubleHit(9,"cards",new[]{0,760,910,1060,1175,1450,2000});
        CheckDoubleHit(2,"kraken",new[]{0,900,1105,1310,1425,1780,2400});
        CheckDoubleHit(10,"thunder",new[]{0,760,980,1265,1550,1835,2120,2405,2690,2890,4200});
        CheckDoubleHit(17,"eagle",new[]{0,650,1050,1145,1457,1642,2122});
        CheckDoubleHit(6,"dragon",new[]{0,920,1420,1850,2300,3400});
        CheckDoubleHit(3,"comet",new[]{0,1700,1810,2030,3110});
        CheckDoubleHit(14,"meteors",new[]{0,1240,1880,2000,2500,3300});
        CheckDoubleHit(14,"meteors",new[]{0,1220,1280,1880,1960,2050,3260},2);
        CheckDoubleHit(8,"cannon",new[]{0,1100,1440,1710,1980,2880});
    }
    static void CheckDoubleHit(int rounds,string style,int[] samples,int tier=3){
        long t=0;
        var m=new CrownMatch("cat",new Random(24),()=>t);
        m.Step(-1);
        m.PlaceAll();m.session[0].rounds=rounds;
        string[] top={"AS","AH",tier==2?"8D":"AD","3C"};
        for(int i=0;i<4;i++)m.cards[i][0]=top[i];
        m.ReadyForTest();
        for(int i=0;i<4;i++)m.Step(3);
        int before=m.score[3];
        var show=(CrownShowdown)m.Step(0).activity;
        if(show.style!=style||show.tier!=tier)throw new Exception("Expected double slam");
        foreach(int ms in samples){
            t=ms+270;
            m.Step(-2);
            if(m.score[3]!=before+show.penalty||m.lost[3]!=1)throw new Exception("Repeated penalty");
        }
    }
}
