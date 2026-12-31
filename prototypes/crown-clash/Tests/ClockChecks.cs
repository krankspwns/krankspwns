using System;
using System.Linq;

sealed partial class CrownMatch {
    static void CheckCallGrid(){
        long time=10000;
        var m=new CrownMatch("cat",new Random(44),()=>time);
        m.Step(-1);
        var v=m.ReadyForTest();
        CrownCalls Board()=>(CrownCalls)v.activity;
        void Check(bool ok,string key){if(!ok)throw new Exception("Call grid "+key);}
        void Pick(int row,int target){
            Check(Board().Pick(row,target)&&!Board().Pick(row,target),"single input");
            v=m.Step(-2);
        }
        var initial=Board();
        for(int n=2;n<=12;n++){
            var room=new CrownCalls{seats=n,roomSeats=new int[n],roomFirst=3};
            for(int i=0;i<=4*n;i++){
                var press=room.press;
                foreach(int? finger in new int?[]{null,0,6}){
                    press.Begin(i,finger,12,18);
                    press.Track(finger,false,0,0,false); // repaint has no position
                    press.Track(finger,false,15,22,true);
                    Check(press.Release(i)&&!press.Release(i),"single release");
                    press.Begin(i,finger,12,18);
                    Check(!press.Release((i+n)%(4*n+1)),"different row");
                    press.Begin(i,finger,12,18);
                    press.Track(finger,false,20,18,true);
                    press.Track(finger,false,12,18,true);
                    Check(!press.Release(i),"drag back");
                    press.Begin(i,finger,12,18);
                    press.Track(finger,true,12,18,false);
                    Check(!press.Release(i),"cancel");
                    press.Begin(i,finger,12,18);
                    press.Track(7,false,12,18,false);
                    Check(!press.Release(i),"finger replacement");
                }
                if(i==4*n)continue;
                var next=new CrownCalls{seats=n,roomSeats=new int[n],roomFirst=3};
                press.Begin(i,0,0,0);
                Check(!next.press.Release(i),"stale room release");
                int target=i%n==n-1?CrownCalls.Skip:i%n+1;
                Check(press.Release(i)&&next.Pick(i/n,target)&&next.PickAction()==3+i,"room mapping");
            }
        }
        Check(!initial.Pick(-1,1)&&!initial.Pick(4,1)&&!initial.Pick(1,0)&&!initial.Pick(1,4)&&
            !initial.Pick(2,-2)&&initial.decided==0,"invalid row or target");
        Pick(3,2);Pick(1,-1);
        Check(Board().targets.SequenceEqual(new[]{-2,-1,-2,2})&&Board().current==0&&
            Board().decided==2&&initial.targets.All(x=>x==-2),"out of order and snapshot");
        Pick(1,-1);
        Check(Board().current==1&&Board().decided==1&&Board().targets[1]==-2,"undo skip");
        v=m.Step(2);
        Check(Board().targets[1]==3&&Board().current==0,"keyboard after undo");
        Pick(0,3);Pick(2,1);
        Check(Board().decided==4&&Board().duration==1200,"early cutoff");
        time+=600;Pick(1,1);
        Check(Board().remaining==600&&Board().decided==4&&Board().targets[1]==1,"replacement preserves cutoff");
        time+=599;Pick(3,2);
        Check(Board().duration==15000&&Board().remaining==13801&&Board().decided==3,"reopen before cutoff");
        time=m.fullEnd-100;Pick(3,-1);
        Check(Board().remaining==100,"cap at original cutoff");
        time+=100;Pick(0,1);
        Check(v.activity is CrownShowdown show&&show.predictions[0]==v.names[3]&&m.calls[0,3]==-1,"stale grid selection");
        m.Step(-1);v=m.ReadyForTest();
        Check(Board().decided==0&&Board().targets.All(x=>x==-2),"new deal reset");
    }
    static void CheckArrangement(){
        long time=0;
        var m=new CrownMatch("cat",new Random(233),()=>time);
        m.Step(-1);var v=m.PlaceAll();
        void Check(bool ok,string key){if(!ok)throw new Exception("Arrangement "+key);}
        CrownArrange Board()=>(CrownArrange)v.activity;
        for(int a=0;a<7;a++)for(int b=0;b<7;b++){
            var hand=Board();
            var expected=v.cards.ToArray();
            Check(hand.Begin(a,0,0,0,9)&&!hand.Begin(b,0,0,0,10),"capture");
            v=m.Step(-2);
            Check(Board()==hand,"clock poll");
            Check(hand.Point(b,120,0,.08f,9,true)==(a!=b),"drop");
            if(a!=b)(expected[a],expected[b])=(expected[b],expected[a]);
            v=m.Step(-2);
            Check(v.cards.SequenceEqual(expected)&&v.selected==-1,"atomic swap");
            Check(m.Step(-2).cards.SequenceEqual(expected),"once");
        }
        var h=Board();
        Check(!h.Begin(7,0,0,0,null)&&h.Begin(0,0,0,0,2)&&!h.Track(1,false),"finger change");
        Check(h.Begin(0,0,0,0,1)&&!h.Track(1,true),"interrupted");
        Check(h.Begin(0,0,0,0,1)&&!h.Point(1,9,0,.02f,1,true)&&h.source<0,"early scroll");
        Check(h.Begin(0,0,0,0,null)&&!h.Point(-1,9,0,.02f,null,true)&&h.source<0,"outside");
        Check(h.Begin(2,0,0,0,null)&&h.Point(2,4,0,.02f,null,true),"tap");
        v=m.Step(-2);
        Check(v.cards[2]==null&&Board().pocket.Length==1,"tap returns");
        v=m.Step(10);v=m.Step(2);Check(v.selected==2,"number selects");
        var first=v.cards;
        Check(Board().Begin(1,0,0,0,null)&&Board().Point(6,99,0,.02f,null,true),"mouse drag");
        v=m.Step(-2);
        Check(v.selected==-1&&v.cards[2]==first[2]&&v.cards[1]==first[6],"selection replaced");
        m.Step(9);m.Step(5);m.Step(4);v=m.PlaceAll();
        first=v.cards;
        Check(Board().Begin(2,0,0,0,null)&&Board().Point(4,99,0,1,null,true),"timeout drag");
        time=m.arrangeEnd;
        v=m.Step(-2);
        Check(v.activity is CrownCalls&&v.cards==null&&first.SequenceEqual(m.cards[0]),"deadline wins");
    }
    public static void CheckClocks(){
        CheckPocket();
        CheckArrangement();
        CheckCallGrid();
        long t=10000;
        var m=new CrownMatch("cat",new Random(25),()=>t);
        var v=m.Step(-1);
        void Check(bool ok,string key){if(!ok)throw new Exception("Crown "+key+" / "+v.phase);}
        void Click(int i){v=m.Step(i);}
        for(int i=0;i<6;i++){
            Click(9);Click(5);Click(6);Click(4);
            v=m.PlaceAll();var initial=v.cards;
            int limit=timers[m.pace];
            if(limit>0){
                t+=limit*1000-1;Click(1);Check(v.selected==1,"early timeout");
                t++;Click(3);Check(m.late==0&&m.picks==0&&initial.SequenceEqual(m.cards[0]),"stale swap");
            }else{
                t+=200000;Click(-2);Check(v.cards!=null,"unlimited");
                v=m.ReadyForTest();
            }
            Check(m.score[0]==1&&v.cards==null&&!v.detail.Contains("JK"),"late point and ready privacy");
            Click(0);Click(1);t+=windows[m.window]*1000-1;Click(-2);
            Check(m.guessing&&v.hits==null,"early reveal");
            t++;Click(2);Check(!m.guessing&&m.calls[0,2]==-1&&m.calls[0,3]==-1,"expired pick");
            for(int j=0;j<4;j++){
                var before=m.score.ToArray();var wins=m.wins.ToArray();
                Click(-2);Click(-2);
                Check(m.row==j&&before.SequenceEqual(m.score)&&wins.SequenceEqual(m.wins),"duplicate score");
                Check(!v.champions.Intersect(v.hits).Any(),"friendly fire");
                Click(0);
            }
            Check(m.row==4,"standings");Click(0);
        }
        v=m.ReadyForTest();Check(m.late==3&&m.score[3]==1,"bot finishes last");
        Click(0);Click(1);Click(2);Click(3);
        Check(m.callEnd==t+1200,"minimum window");
        t+=500;Click(2);Check(m.picks==1&&m.callEnd==m.fullEnd,"reopen call");
        t+=1500;Click(0);
        Check(m.calls[0,1]==1&&m.calls[0,2]==3&&m.callEnd==t+700,"edit preserves later calls");
        t+=699;Click(-2);Check(m.guessing,"early close");
        t++;Click(-2);Check(m.row==0&&!m.guessing,"automatic reveal");
        for(int i=0;i<4;i++)Click(0);
        Click(1);Click(0);Click(0);Click(4);
        v=m.ReadyForTest();for(int i=0;i<4;i++)Click(1);
        for(int i=0;i<5;i++)Click(0);
        Check(m.row==4&&m.seats.Length==2&&v.detail.Split('\n').Length==2,"shrinking table");
    }
}
