using System;
using System.Linq;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Drafts live only for one ballot attempt. No rule action runs before confirmation.
sealed class TrainVote {
    public const int None=-2,Skip=-1;
    public readonly int[] seats;
    public readonly bool speaker;
    public int selected {get;private set;}=None;
    public bool twice {get;private set;}
    public TrainVote(int[] candidates,bool speaker){
        seats=candidates.ToArray();
        this.speaker=speaker;
    }
    public enum Control { Candidate, Plate, Skip, Double, Confirm, Extra }
    PartyTable.View pressedView;
    (Control kind,int id) pressed;
    int? finger;
    float x,y;
    public void Begin(PartyTable.View view,Control kind,int id,int? contact,float px,float py){
        pressedView=view;pressed=(kind,id);finger=contact;x=px;y=py;
    }
    public void Track(int? contact,bool cancelled,float px,float py,bool pointer){
        if(cancelled||contact!=finger||pointer&&((px-x)*(px-x)+(py-y)*(py-y)>=64))
            pressedView=null;
    }
    public bool Finish(PartyTable.View view,Control kind,int id){
        bool ok=pressedView==view&&view?.activity==this&&pressed==(kind,id);
        pressedView=null;
        return ok;
    }
    public void SelectSlot(int slot){
        if(slot>=0&&slot<seats.Length)Select(seats[slot]);
    }
    public void Cycle(int delta){
        if(seats.Length==0)return;
        int i=Array.IndexOf(seats,selected);
        SelectSlot(i<0?(delta<0?seats.Length-1:0):(i+delta+seats.Length)%seats.Length);
    }
    public void Select(int seat){
        if(seat==Skip||Array.IndexOf(seats,seat)>=0)selected=seat;
    }
    public void Toggle(){if(speaker)twice=!twice;}
    // Shared and sequential practice list the Speaker actions in different orders.
    public int Action(PartyTable.View v){
        if(selected==None||v.activity!=this)return -1;
        if(selected==Skip)return SkipIndex(v);
        return Array.IndexOf(v.options,(twice?"Double ":"")+v.names[selected]);
    }
    public static int SkipIndex(PartyTable.View v)=>Array.FindIndex(v.options,s=>s=="Skip"||s=="Skip vote");
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyTable {
    void DrawManifest(TrainManifest panel){
        Box(new Rect(18,68,1244,720),Ink);
        Label(new Rect(64,80,1152,46),language.Pick("Roles This Journey","本次旅程的角色","本次旅程的角色"),28,Gold);
        Label(new Rect(64,130,1152,36),language.Pick(state.detail,"仅公开角色人数。点选角色查看能力。","僅公開角色人數。點選角色查看能力。"),19,Color.white);
        for(int g=0;g<3;g++){
            float x=57+394*g;
            var list=panel.groups[g];
            var tint=g==0?new Color(.58f,.93f,.78f):g==1?new Color(.58f,.8f,1):new Color(1,.59f,.57f);
            var title=g==0?language.Pick("Passengers","乘客","乘客"):g==1?
                language.Pick("Crew","乘务组","乘務組"):language.Pick("Saboteurs","破坏者","破壞者");
            Box(new Rect(x,179,378,4),tint);
            Label(new Rect(x,186,378,43),title+"    /    "+list.Sum(item=>item.count),21,tint);
            for(int i=0;i<list.Length;i++){
                var entry=list[i];
                var name=TrainManifest.Describe(entry.key,language.index).name;
                if(Button(new Rect(x,234+58*i,378,50),entry.count+" × "+name,panel.group==g&&panel.slot==i)){
                    panel.group=g;panel.slot=i;
                }
            }
        }
        var info=TrainManifest.Describe(panel.Selected,language.index);
        Box(new Rect(57,539,1166,142),new Color(.08f,.15f,.22f));
        Label(new Rect(85,549,1110,42),info.name,23,Gold);
        Label(new Rect(85,590,1110,78),info.rule,20,Color.white);
        if(Button(new Rect(450,704,380,60),language.Pick("Back to boarding","返回登车界面","返回登車畫面"),true)&&!waiting)Send(0);
    }
    void DrawQuestBoard(TrainJourney.QuestBoard board){
        Box(new Rect(24,307,1232,478),Ink);
        string header=language.Pick("Side quests completed","支线任务完成数","支線任務完成數");
        Label(new Rect(40,308,1200,45),header+"    "+board.completed+" / "+board.rows.Length,24,Gold);
        for(int i=0;i<board.rows.Length;i++){
            float x=44+602*(i%2),y=355+60*(i/2);
            var row=board.rows[i];
            bool done=TrainJourney.QuestBoard.Done(row);
            var goal=TrainJourney.QuestBoard.Describe(row,language.index);
            Box(new Rect(x,y,590,56),done?new Color(.09f,.27f,.23f):new Color(.11f,.16f,.22f));
            if(done)Box(new Rect(x,y,6,56),Gold);
            Label(new Rect(x+10,y,200,28),row.player,17,Color.white);
            Label(new Rect(x+210,y,275,28),goal.title,17,Gold);
            Label(new Rect(x+485,y,100,28),TrainJourney.QuestBoard.Score(row),17,done?Gold:Color.white);
            Label(new Rect(x+8,y+27,575,27),goal.rule,16,Color.white);
        }
        if(Button(new Rect(450,718,380,54),language.Pick("Back to results","返回结果","返回結果"),true)&&!waiting)Send(0);
    }
    partial void ReadTrainKeys(ref bool handled){
        if(!(state.activity is TrainVote vote))return;
        handled=true;
        for(int k=0;k<10;k++){
            if(!Input.GetKeyDown((KeyCode)((int)KeyCode.Alpha0+(k+1)%10)))continue;
            vote.SelectSlot(k);
            return;
        }
        if(Input.GetKeyDown(KeyCode.LeftArrow))vote.Cycle(-1);
        else if(Input.GetKeyDown(KeyCode.RightArrow))vote.Cycle(1);
        else if(Input.GetKeyDown(KeyCode.S))vote.Select(TrainVote.Skip);
        else if(Input.GetKeyDown(KeyCode.D))vote.Toggle();
        else if(Input.GetKeyDown(KeyCode.Return)||Input.GetKeyDown(KeyCode.KeypadEnter)){
            int action=vote.Action(state);
            if(action>=0)Send(action);
        }
    }
    partial void DrawTrainChoices(ref bool handled){
        if(state.activity is TrainJourney.QuestBoard quests){handled=true;DrawQuestBoard(quests);return;}
        if(state.activity is TrainManifest panel){handled=true;DrawManifest(panel);return;}
        if(!(state.activity is TrainVote vote))return;
        handled=true;
        var e=Event.current;
        var p=e.mousePosition;
        int? contact=null;
        bool cancel=waiting||!Application.isFocused||Input.touchCount>1||e.rawType==EventType.Ignore;
        if(Input.touchCount==1){
            var touch=Input.GetTouch(0);
            contact=touch.fingerId;
            cancel|=touch.phase==TouchPhase.Canceled;
        }
        vote.Track(contact,cancel,p.x,p.y,e.isMouse);
        bool Press(TrainVote.Control kind,int id,Rect rect,string text,bool active=false){
            if(!cancel&&e.type==EventType.MouseDown&&e.button==0&&GUIUtility.hotControl==0&&rect.Contains(p))
                vote.Begin(state,kind,id,contact,p.x,p.y);
            bool up=e.type==EventType.MouseUp&&e.button==0;
            bool click=text==null?GUI.Button(rect,GUIContent.none,GUIStyle.none):Button(rect,text,active);
            return click&&up&&vote.Finish(state,kind,id);
        }
        int columns=Mathf.Min(6,vote.seats.Length);
        float width=1164f/Mathf.Max(columns,1);
        var brass=new Color(.91f,.71f,.37f);
        for(int i=0;i<vote.seats.Length;i++){
            int seat=vote.seats[i];
            bool picked=vote.selected==seat;
            float x=58+i%columns*width,y=562+i/columns*55;
            if(Press(TrainVote.Control.Candidate,seat,new Rect(x,y,width-8,48),state.names[seat],picked))vote.Select(seat);
            float center=640+(seat-(state.names.Length-1)*.5f)*1.95f*SeatScale*800/7.1f;
            var plate=new Rect(center-102*SeatScale,260,204*SeatScale,37);
            Box(new Rect(plate.x,plate.yMax,plate.width,picked?6:2),picked?Gold:brass);
            if(Press(TrainVote.Control.Plate,seat,plate,null))vote.Select(seat);
        }
        if(Press(TrainVote.Control.Skip,0,new Rect(58,676,212,47),language.Pick("Skip (S)","弃票 (S)","棄票 (S)"),vote.selected==TrainVote.Skip))vote.Select(TrainVote.Skip);
        if(vote.speaker&&Press(TrainVote.Control.Double,0,new Rect(280,676,249,47),language.Pick("Double vote (D)","双倍票 (D)","雙倍票 (D)"),vote.twice))vote.Toggle();
        int action=vote.Action(state);
        var confirm=new Rect(539,676,675,47);
        if(action<0){
            Box(confirm,new Color(.12f,.18f,.23f));
            Label(confirm,language.Pick("Select a traveller with arrows or tap a name","用方向键或点选姓名选择乘客","用方向鍵或點選姓名選擇乘客"),19,Color.white);
        }else{
            string label=vote.selected==TrainVote.Skip?language.Pick("Confirm skip","确认弃票","確認棄票"):language.Pick("Vote for ","投给 ","投給 ")+state.names[vote.selected]+(vote.twice?"    ×2":"");
            if(Press(TrainVote.Control.Confirm,action,confirm,label+"    (Enter)",true))Send(action);
        }
        int start=TrainVote.SkipIndex(state)+1;
        int extra=state.options.Length-start;
        for(int i=0;i<extra;i++){
            float w=1164f/extra;
            if(Press(TrainVote.Control.Extra,start+i,new Rect(58+i*w,733,w-8,43),state.options[start+i]))Send(start+i);
        }
    }
}
#endif
