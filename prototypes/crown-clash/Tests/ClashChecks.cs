using System;
using System.Linq;

partial class Parity {
    static void CheckClash(){
        // Spectators may occupy either end of the grid or an entire first row.
        for(int first=0;first<11;first++)for(int last=first+1;last<12;last++){
            var tie=new CrownClash(1,0,12,first,last);
            Check(tie.Agent(false,0).y==420+112*(first/4));
            Check(tie.by==420+112*(last/4)&&Math.Abs(tie.Agent(true,0).y-tie.by)<10);
            for(int seat=0;seat<12;seat++)
                Check((tie.Highlight(seat,.32f)>0)==(seat==first||seat==last));
        }
        for(int count=2;count<=12;count++)for(int round=1;round<=4;round++){
            var hands=Enumerable.Range(0,count).Select(i=>new[]{"8D"}).ToArray();
            var result=CrownRules.Evaluate(0,hands);
            var board=new CrownShowdown(round,0,result,hands,new string[count]);
            var duel=board.clash;
            Check(board.mark==null&&board.style==null&&board.penalty==0&&board.targets.Length==0);
            Check(duel.pair==4-round&&duel.last==count-1);
            Check(duel.Highlight(0,.32f)>.94f&&duel.Highlight(count-1,.32f)>.94f);
            if(count>2)Check(duel.Highlight(1,.32f)==0);
            Check(duel.Highlight(1,2.06f)>.84f&&duel.Highlight(1,2.69f)==0);
            Check(duel.Agent(false,0).x==duel.ax&&duel.Agent(true,0).x==duel.bx);
            Check(duel.Agent(false,1.05f).x==606&&duel.Agent(true,1.05f).x==674);
            for(int j=0;j<106;j++){
                var p=duel.Agent(true,j*.01f);
                Check(p.frame>=0&&p.frame<10&&p.scale>=.5f&&p.scale<=1.221f&&p.y<=654);
            }
            Check(CrownClash.Burst(1.13f)==0&&CrownClash.Burst(1.15f)>0);
            Check(CrownClash.Word(1.435f).opacity>.99f&&CrownClash.Word(2.16f).opacity==0);
            Check(CrownClash.Hands(2.1f).opacity>.99f&&CrownClash.Hands(2.71f).opacity==0);
            Check(CrownShowdown.BoardAge(0,true)>CrownClash.End+board.cascade+CrownClash.Lead);
            hands[0]=new[]{"3C"};
            var loss=new CrownShowdown(round,0,CrownRules.Evaluate(0,hands),hands,new string[count]);
            Check(loss.clash==null&&loss.targets.Length==1);
        }
    }
}
