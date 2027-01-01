#if UNITY_5_3_OR_NEWER
using System.Linq;
using UnityEngine;
public sealed partial class PartyTable {
    // Keep secondary actions and special role panels in the full controls view.
    bool JourneyOverlay(){
        string p=state.trainPhase;
        var link=RoomWeb.Current;var s=link?.state;
        if(!state.localRoom||state.phase!=p||s==null||s.Text("phase")!=p||s.Flag("paused")||
           state.platformOrder?.Length!=state.names?.Length||(state.activity!=null&&!(state.activity is TrainPatrol))||state.names==null||state.names.Length==0||trainWorldFailed)return false;
        string title=p switch{
            "gathering"=>"The observation lounge","morning"=>"Walk to choose discussion time",
            "discussion"=>"Observation lounge","voting"=>"Who leaves the train?",
            "revoteInfo"=>"Tied vote","voteResult"=>"Ballot results","finished"=>"The Full Cast",
            "settling"=>"Close your eyes.","night"=>"Night "+s.Int("round")+" / "+(state.activity is TrainPatrol?"Corridor":FindChoice("Skip attack")>=0?"Attack":"Your cabin"),_=>null};
        if(title==null)return false;
        trainLegacyFrame=Time.frameCount;
        var live=TrainLive();
        if(!live)return false;
        bool end=p=="finished",night=p=="night",cabin=p=="settling";
        Fill(new Rect(0,0,844,390),0x0b1420);
        Rect area=end?new Rect(10,0,774,278):cabin?new Rect(16,74,406,208):night?new Rect(0,0,844,390):new Rect(10,54,824,298);
        GUI.DrawTexture(area,live,ScaleMode.ScaleAndCrop);
        int sec=(int)System.Math.Max(0,(s.Long("remainingMs")-link.ServerNow()+s.Long("now")+999)/1000);
        string time=(sec/60)+":"+(sec%60).ToString("00");
        void Tools(Rect r,string text){if(WebButton(r,text,0x162b3e,Cream,14))openTools=LegacyKey;}
        if(!string.IsNullOrEmpty(state.secret)&&WebButton(new Rect(738,9,46,39),"",Navy,Cream,12)&&!waiting){
            privateScroll=Vector2.zero;privateOpen=true;
        }
        if(!string.IsNullOrEmpty(state.secret))StationIcon(new Rect(744,10,35,35),8);
        Tools(new Rect(789,9,46,39),"•••");
        if(end){
            Fill(new Rect(16,3,270,68),0x0b1420,12,.73f);
            Words(new Rect(24,4,490,39),state.trainWinner=="bad"?"The Saboteurs win!":state.trainWinner=="good"?"The Crew win!":"Journey complete",25,Cream,TextAnchor.MiddleLeft,true);
            Fill(new Rect(16,3,270,68),0x0b1420,12,.73f);
            Words(new Rect(24,42,475,27),s.Text("winReason")??"",14,Ice,TextAnchor.MiddleLeft);
            Tile(new Rect(570,4,203,265),0x0c1423,0x775735);
            Choice(new Rect(581,13,180,43),"Start","Another Journey",Navy,Cream,16);
            Choice(new Rect(581,61,180,40),"Add bot","+ Add a bot");
            Choice(new Rect(581,106,180,40),"Remove bot","− Remove a bot");
            Choice(new Rect(581,151,180,43),"Shuffle roles");
            Choice(new Rect(581,200,180,46),"Journey summary","Final Vote");
            Tile(new Rect(10,285,774,100),0x172a3b);
            Words(new Rect(26,295,184,42),title,22,Cream,TextAnchor.MiddleLeft,true);
            Choice(new Rect(22,340,155,34),"Leave");
            for(int i=0;i<state.names.Length&&i<12;i++){
                float x=210+i%6*94,y=292+i/6*45;Portrait(x+42,y+13,28,i);
                Words(new Rect(x,y+27,84,16),state.names[i],11);
            }
            return true;
        }
        if(night||cabin){
            if(cabin){
                Tile(new Rect(12,10,713,48),0x14263b);
                Words(new Rect(32,14,240,40),s.Text("code"),19,Cream,TextAnchor.MiddleLeft);
                if(WebButton(new Rect(517,15,97,38),"Players"))ShowSheet("Players");
                Choice(new Rect(621,15,86,38),"Pause");
                Tile(new Rect(18,77,277,75),0x101725,0x765528,10,.78f);
                Words(new Rect(27,80,247,38),title,23,Cream,TextAnchor.MiddleLeft,true);
                Words(new Rect(27,116,270,28),"Your secret role is on the ticket below.",12,Ice,TextAnchor.MiddleLeft);
                if(WebButton(new Rect(8,334,828,52),"Show Role",0x162538,Cream,16)&&!waiting&&!string.IsNullOrEmpty(state.secret)){privateScroll=Vector2.zero;privateOpen=true;}
            }else{
                Tile(new Rect(338,11,168,39),0x0d1c2b,0x715c38);
                Words(new Rect(338,11,168,39),title,14,Cream);
                Choice(new Rect(12,12,95,40),"Team chat");
                Choice(new Rect(111,12,97,40),"Smuggle");
                Choice(new Rect(215,12,109,40),"Skip attack");
                if(state.activity is TrainPatrol patrol){
                    Choice(new Rect(15,250,86,42),"Hide");
                    Choice(new Rect(15,250,86,42),"Show");
                    Choice(new Rect(13,316,80,43),"Left");
                    Choice(new Rect(100,316,80,43),"Right");
                    Choice(new Rect(720,316,106,43),"Return");
                    Choice(new Rect(672,202,158,46),"Exit cabin");
                    foreach(string a in state.options)
                        if(a.StartsWith("enter ")||a.StartsWith("mark ")||a.StartsWith("bomb ")||a.StartsWith("dust "))
                            Choice(new Rect(667,202,165,46),a);
                    int door=patrol.door+1;
                    var target=s.List("players")?.Find(q=>q.Int("seat")==door);
                    Tile(new Rect(302,57,240,30));
                    Words(new Rect(302,57,240,30),"Door "+door+"   "+target.Text("name"),14,Cream);
                }
                Choice(new Rect(725,198,95,55),"Enter hall","Leave",Navy,Cream,17);
                Tile(new Rect(286,336,272,42),0x101621,0x806346,15,.86f);
                Words(new Rect(286,336,272,42),state.names[0]+"   /   "+time,17,Cream);
            }
            for(int i=0;!(state.activity is TrainPatrol)&&i<state.options.Length;i++){
                var a=state.options[i];
                if(a!="Pause"&&a!="Team chat"&&a!="Smuggle"&&a!="Skip attack"&&a!="Enter hall"&&!a.StartsWith("Letters")){
                    Tools(new Rect(18,287,188,40),"All actions");break;
                }
            }
            return true;
        }
        Words(new Rect(16,7,585,41),title,18,Cream,TextAnchor.MiddleLeft,true);
        Words(new Rect(618,7,109,41),time,19,Cream);
        if(p=="morning"){
            int[] colors={0xe5a532,0x29bc99,0x3467ca,0xb639b3};
            for(int i=0;i<4;i++){
                float x=10+i%2*412,y=131+i/2*110;
                Fill(new Rect(x,y,412,110),colors[i],0,.54f);
                Choice(new Rect(x+(i%2==0?58:247),y+28,106,42),(i+2)+" minutes",(i+2)+" min",Navy,Cream,17);
            }
            Choice(new Rect(321,351,200,36),"Clear time choice");
        }else if(p=="voting"||p=="revoteInfo"){
            var order=Enumerable.Range(0,state.names.Length).Where(i=>!state.names[i].EndsWith(" OUT")).OrderBy(i=>state.platformOrder[i]).ToArray();
            float width=800f/Mathf.Max(1,order.Length);
            for(int k=0;k<order.Length;k++){
                string who=state.names[order[k]];
                var r=new Rect(24+k*width,272,width-5,34);
                if(FindChoice(who)>=0)Choice(r,who,null,Navy,Ice,width<90?10:13);
                else{Fill(r,0x101621,10,.85f);Words(r,who,11);}
            }
            Choice(new Rect(211,321,86,44),"Skip");
            Tools(new Rect(304,321,319,44),p=="revoteInfo"?"Only tied players enter the runoff":"Voting controls");
        }else if(p=="discussion"){
            var messages=s.List("messages")??s.List("speeches");
            if(messages!=null){
                int count=Mathf.Min(4,messages.Count);
                for(int k=0;k<count;k++){
                    var msg=messages[messages.Count-count+k];
                    var from=s.List("players")?.Find(q=>q.Text("id")==msg.Text("id"));
                    string text=(from.Text("name")??"")+"   "+msg.Text("text");
                    var box=new Rect(53+186*k,63+31*(k%2),177,43);
                    Tile(box,0xfff5da,0xc39d55,12);Words(box,text.Length>26?text.Substring(0,25)+"…":text,11,Navy);
                }
            }
            Tools(new Rect(12,348,122,39),"Chat");
            Choice(new Rect(137,348,158,39),"Suspicion pins");
            Choice(new Rect(320,348,193,39),"Lounge floor");
            Choice(new Rect(640,348,192,39),"End discussion");
        }else{
            string note="Cabin doors open";
            if(p=="voteResult"){
                var last=s.List("history")?.LastOrDefault();
                var removed=last.List("outs")?.Select(q=>s.List("players")?.Find(t=>t.Text("id")==q.Text("id")).Text("name")).Where(a=>a!=null).ToArray();
                note=removed?.Length>0?string.Join(", ",removed)+(removed.Length==1?" leaves":" leave")+" the train":"No one leaves the train";
            }
            Words(new Rect(14,351,816,35),note,15,Cream);
        }
        return true;
    }
}
#endif
