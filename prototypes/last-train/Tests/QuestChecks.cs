using System;
using System.Linq;
using System.Text.Json;

sealed partial class TrainJourney {
    public static void QuestChecks(){
        var m=new TrainJourney("cat",new Random(39)){size=8};
        void Check(bool ok,string why){if(!ok)throw new Exception("Side quest: "+why);}
        void Setup(string key){
            m.Start("passenger");
            m.roles[1]="saboteur";m.roles[2]="passenger";
            m.quests[0]=new Progress(goals.Single(g=>g.key==key));
            m.Begin();
        }
        void Emit(string key){
            Console.WriteLine(JsonSerializer.Serialize(new{questCase=true,live=key,m.quests[0].count,reward=m.coins[0]-25}));
        }
        void Done(){
            Check(m.quests[0].Done&&m.coins[0]==35,"single reward for "+m.quests[0].goal.key);
        }
        foreach(bool bad in new[]{true,false})for(int n=5;n<=12;n++){
            var pool=Pool(bad,n);
            Console.WriteLine(JsonSerializer.Serialize(new{questCase=true,bad,n,
                goals=pool.Select(q=>new{q.key,q.name,q.goal,q.target,q.team,q.minimum,q.end})}));
        }
        foreach(var goal in goals){
            var row=new TrainQuestRow{key=goal.key,player="You"};
            Check(QuestBoard.Score(row)=="0/"+goal.target,"quest fraction");
            for(int lang=0;lang<3;lang++){
                var text=QuestBoard.Describe(row,lang);
                Check(lang==0?text.title==goal.name&&text.rule==goal.goal:
                    text.title!=goal.name&&text.rule!=goal.goal,"quest copy");
            }
            for(int lang=1;lang<=2;lang++){
                string pending=QuestBoard.GuestCard(goal.key,goal.end?-1:0,lang);
                Check(pending.Contains(goal.end?(lang==1?"旅程结束":"旅程結束"):"0/"+goal.target),"guest progress");
                Check(QuestBoard.GuestCard(goal.key,goal.target,lang).Contains("已完成"),"guest completion");
                Check(QuestBoard.GuestCard(goal.key,goal.end?0:-1,lang)==null,"invalid guest progress");
            }
            row.count=goal.target;Check(QuestBoard.Score(row)=="+10 C","quest prize");
            row.count++;Check(QuestBoard.From(new[]{row})==null,"invalid count");
        }
        Check(QuestBoard.From(null)==null&&QuestBoard.From(new TrainQuestRow[13])==null&&
            QuestBoard.From(new[]{new TrainQuestRow{key="unknown",player="You"}})==null,"invalid board");
        foreach(bool heal in new[]{false,true})foreach(bool poison in new[]{false,true}){
            string header="\nHeal "+(heal?"available":"used")+"   /   Poison "+(poison?"available":"used");
            Check(TrainNotebook.MedicHeader(header,1)=="\n治疗"+(heal?"可用":"已用")+"   /   毒药"+(poison?"可用":"已用"),"guest medicine");
            Check(TrainNotebook.MedicHeader(header+"!",2)==header+"!","unrecognized header");
        }
        Setup("penpal");
        var v=m.Step(-2);
        void Click(string label){
            int i=Array.IndexOf(v.options,label);Check(i>=0,label);
            v=m.Step(i);
        }
        foreach(int i in new[]{1,1,2,3,4}){
            Click("Write letter");Click(m.Name(i));v.draft="Hello";Click("Send letter");
            Check(m.quests[0].count==Math.Min(i,3),"distinct recipients");
        }
        Done();Emit("penpal");
        m.Start("passenger");Check(m.coins[0]==25&&m.correspondents.Count==0&&m.quests.All(q=>q.count==0),"reset");
        Setup("lowkey");m.candidates=m.Live;m.OpenVote();m.runoff=true;m.OpenVote();
        Check(m.quests[0].count==1,"runoff counted twice");
        m.runoff=false;m.OpenVote();Done();Emit("lowkey");
        Setup("longhaul");m.round=3;m.night.attack=-1;m.Dawn();
        Check(m.quests[0].Done==m.alive[0],"survival");
        foreach(string key in new[]{"crowd","misdirect"}){
            Setup(key);
            int[] choices={2,-1,-1,-1,-1,-1,-1,-1};
            m.QuestRemoval(choices,-1);m.QuestRemoval(choices,1);
            Check(m.quests[0].count==0,"wrong removal");
            m.QuestRemoval(choices,2);
            choices[0]=3;m.roles[3]="passenger";m.QuestRemoval(choices,3);Done();Emit(key);
        }
        foreach(string key in new[]{"clean","nose","hunter"})foreach(bool success in new[]{false,true}){
            Setup(key);m.currentEvent="sealed";
            for(int i=0;i<2;i++){
                m.pin=success?1:2;m.QuestPins();m.QuestVote(0,m.pin);
                if(!success)m.QuestVote(1,0);
            }
            v=m.Step(-2);
            Check(m.quests[0].count==0&&m.coins[0]==25&&v.secret.Contains("Scored at journey end")&&
                !v.detail.Contains(m.quests[0].goal.name),"premature result");
            m.winner="Travellers win";m.phase="end";
            v=m.Step(-2);m.Step(-2);
            Check(m.log.Count(x=>x.StartsWith("Side quests"))==1&&m.quests[0].Done==success,"final settlement");
            if(success)Done();
            Console.WriteLine(JsonSerializer.Serialize(new{questCase=true,key,success,m.quests[0].count}));
        }
    }
}
