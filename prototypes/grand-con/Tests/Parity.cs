using System;
using System.Linq;
using System.Text.Json;

partial class MuseumTasks {
    static void Check(bool ok){if(!ok)throw new Exception("Practice action failed");}
    static void Main(){
        MuseumMatch.RunChecks();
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
            if(kind==1){
                clock=3999;v=m.Step(-2);Check(v.options.Length==1);
                clock=4000;v=m.Step(-2);
            }
            if(kind<2){
                Click(Colors[m.target[0]]);
                Click(Colors[Enumerable.Range(0,4).First(j=>j!=m.target[0]&&j!=m.target[1])]);
                Check(m.answers.Count==0);
                foreach(int i in m.target)Click(Colors[i]);
            }else if(kind==2){
                foreach(string zone in Zones)Click(zone);
            }else{
                int[] goal={0,0,2,0,0,3};
                for(int i=0;i<6;i++)for(int t=0;t<3&&m.answers[i]!=goal[i];t++)v=m.Step(i);
            }
            clock=Minimum[kind]-1;Check(!m.Step(-2).options.Contains("Finish"));
            clock=seed%2==0?Minimum[kind]:90000;v=m.Step(-2);Click("Finish");Check(v.detail=="Task complete");
            Console.WriteLine(JsonSerializer.Serialize(new {kind,m.target,m.right,m.answers}));
            Click("Retry");clock+=90001;Check(m.Step(0).detail=="Time expired");
            Check(m.Step(1).options.Length==4);
        }
    }
}
