using System;
using System.Linq;

sealed partial class CrownMatch {
    internal PartyTable.View PlaceAll(){
        var v=Step(-2);
        for(int i=0;i<7&&pocket.Count>0;i++)v=Step(10);
        return v;
    }
    internal PartyTable.View ReadyForTest(){
        PlaceAll();return Step(7);
    }
    static void CheckPocket(){
        long t=0;
        var m=new CrownMatch("cat",new Random(411),()=>t);
        m.Step(-1);m.Step(9);m.Step(5);
        var v=m.Step(4);
        CrownArrange Hand()=>(CrownArrange)v.activity;
        var initial=Hand().pocket;
        void Check(bool ok){if(!ok)throw new Exception("Crown pocket");}
        void Move(int a,int b){
            var h=Hand();
            Check(h.Begin(a,0,0,0,null)&&h.Point(b,a==b?0:99,0,.12f,null,true));
            v=m.Step(-2);
            Check(v.cards.Where(x=>x!=null).Concat(Hand().pocket).OrderBy(x=>x).SequenceEqual(initial.OrderBy(x=>x)));
        }
        Check(initial.Length==7&&v.cards.All(x=>x==null)&&!Hand().Begin(0,0,0,0,null));
        v=m.Step(7);Check(Hand().pocket.Length==7);
        Move(9,5);Move(7,5);
        Check(v.cards[5]==initial[0]&&Hand().pocket.Last()==initial[2]);
        Move(7,7);Check(v.cards[0]==initial[1]);
        Move(0,3);Move(5,14);Move(3,3);
        Check(Hand().pocket.SequenceEqual(initial.Skip(3).Concat(new[]{initial[2],initial[0],initial[1]})));
        Move(8,4);
        var expected=Hand().pocket.ToList();expected.Insert(4,initial[4]);
        t=m.arrangeEnd;
        Check(m.Step(-2).activity is CrownCalls&&m.cards[0].SequenceEqual(expected));
        m.Step(-1);var auto=m.Step(8);
        Check(auto.cards.All(x=>x!=null)&&((CrownArrange)auto.activity).pocket.Length==0);
    }
}
