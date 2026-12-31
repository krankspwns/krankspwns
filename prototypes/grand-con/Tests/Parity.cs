using System;
using System.Linq;
using System.Text.Json;

partial class MuseumTasks {
    static void Check(bool ok){if(!ok)throw new Exception("Practice action failed");}
    static void Main(){
        MuseumMatch.RunChecks();
        for(int i=0;i<6;i++)for(int j=0;j<6;j++){
            var mask=WireMask(i,j);
            Check(mask.column>=0&&mask.column<=2&&mask.top>=480&&mask.top+mask.height<=1024);
            Check(mask.reverse==(i>j)&&mask.height==16+76*Math.Abs(i-j));
            var other=WireMask(j,i);
            Check(mask.top==other.top&&mask.column==other.column);
        }
        for(int i=0;i<4096;i++){
            var r=Enumerable.Range(0,6).Select(j=>(i>>(j*2))&3).ToArray();
            Console.WriteLine(JsonSerializer.Serialize(new {r,ok=Connected(r)}));
        }
        for(int seed=0;seed<100;seed++)for(int kind=0;kind<4;kind++){
            long clock=0;
            var m=new MuseumTasks("cat",()=>clock,new Random(seed));
            m.Step(-1);
            var v=m.Step(kind);
            void Click(string option){
                int i=Array.IndexOf(v.options,option);
                Check(i>=0);
                v=m.Step(i);
            }
            if(kind==0){
                Click("Right "+Colors[0]);Check(m.answers.All(i=>i<0));
                foreach(int k in Enumerable.Range(0,6).Reverse()){
                    int c=m.target[k];
                    Click("Left "+Colors[c]);Click("Right "+Colors[(c+1)%6]);
                    Check(m.answers.Count(i=>i>=0)==5-k&&m.selected==k);
                    Click("Right "+Colors[c]);Check(m.selected==-1);
                }
            }else if(kind==1){
                for(int k=0;k<7;k++){
                    Check(m.Flash(k*600)==m.target[k]&&m.Flash(k*600+399)==m.target[k]);
                    Check(m.Flash(k*600+400)==-1);
                }
                clock=4199;v=m.Step(-2);Check(v.options.Length==2&&m.Flash(clock)==-1);
                clock=4200;v=m.Step(-2);
                Click(Colors[m.target[0]]);Click(Colors[(m.target[1]+1)%4]);Check(m.answers.Count==0&&m.RepeatFailed);
                Click(Colors[m.target[0]]);Click("Watch again");
                Check(!m.RepeatFailed&&m.answers.Count==0&&m.watchAge==0);
                clock=8400;v=m.Step(-2);
                foreach(int i in m.target)Click(Colors[i]);
            }else if(kind==2){
                Check(!m.DragScanner(-.1,.5,true)&&!m.DragScanner(.3,.4,false));
                Check(m.cursor==(.5,.5)&&m.DragScanner(.4,.6,true));
                Check(m.DragScanner(-2,4,false)&&m.cursor==(0,1));
                m.ReleaseScanner();Check(!m.DragScanner(.4,.5,false));
                m.Scan(double.NaN,.1);Check(m.cursor==(0,1));
                foreach(var spot in Spots){
                    m.Scan(spot.x+.01,spot.y-.03);
                    m.Scan(spot.x,spot.y);
                }
                Check(m.hits.Count==5);v=m.Step(-2);
                Check(v.detail.StartsWith("All marks scanned"));
            }else{
                int[] goal={0,0,2,0,0,3};
                for(int i=0;i<6;i++)for(int t=0;t<3&&m.answers[i]!=goal[i];t++)v=m.Step(i);
            }
            if(kind!=1){clock=Minimum[kind]-1;Check(!m.Step(-2).options.Contains("Finish"));}
            clock=seed%2==0?Math.Max(clock,Minimum[kind]):90000;v=m.Step(-2);Click("Finish");Check(v.detail=="Task complete");
            Console.WriteLine(JsonSerializer.Serialize(new {kind,m.target,m.right,m.answers,hits=m.hits.Select(h=>new{h.x,h.y})}));
            Click("Retry");clock+=90001;Check(m.Step(0).detail=="Time expired");
            Check(m.Step(1).options.Length==4);
        }
    }
}
