using System;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// One local journey. Notes and sketches never enter social actions, bots or reports.
sealed partial class TrainNotebook {
    public enum Mark { Unsure,Trust,Suspect }
    public sealed class Entry {
        public Mark mark;
        public bool path,clash;
        public string text {get;private set;}="";
        public void Write(string value)=>text=Trim(value.Replace("\r"," ").Replace("\n"," "),80);
    }
    TrainSketch drawing;
    public TrainSketch Sketch=>drawing??=new TrainSketch();
    public void FinishSketch()=>drawing?.Finish();
    readonly Entry[] people;
    public string text {get;private set;}="";
    public TrainNotebook(int seats){
        people=new Entry[seats];
        for(int i=1;i<seats;i++)people[i]=new Entry();
    }
    int[] cabinOrder;
    public bool SetCabins(int[] order){
        if(order==null||order.Length<2||order.Length>people.Length||order[0]!=0)return false;
        int used=0;
        foreach(int cabin in order){
            if(cabin<0||cabin>=people.Length||(used&(1<<cabin))!=0)return false;
            used|=1<<cabin;
        }
        cabinOrder=(int[])order.Clone();
        return true;
    }
    public Entry Person(int seat){
        if(seat<=0||seat>=(cabinOrder?.Length??people.Length))return null;
        return people[cabinOrder==null?seat:cabinOrder[seat]];
    }
    public void Write(string value)=>text=Trim(value,10000);
    // Mirror the original UTF-16 input limits without splitting a surrogate pair.
    static string Trim(string value,int limit){
        int n=Math.Min(value.Length,limit);
        if(n>0&&char.IsHighSurrogate(value[n-1]))n--;
        return value.Substring(0,n);
    }
    public void Attach(PartyTable.View view){
#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
        view.notebook=this;
        view.refreshPrivate=true;
#endif
    }
}

#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
public sealed partial class PartyTable {
    public partial class View {
        [NonSerialized] internal TrainNotebook notebook;
        [NonSerialized] internal string notebookClock;
    }
}
#endif

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyTable {
    TrainNotebook openBook;
    int bookPage,bookSeat;
    TrainNotebook.Entry selectedPerson;
    Vector2 bookScroll;
    void CloseBook(){
        if(openBook==null)return;
        ReleasePaper();openBook=null;selectedPerson=null;releaseInput=true;
    }
    void BookPage(int page){
        ReleasePaper();bookPage=page;bookScroll=Vector2.zero;GUI.FocusControl(null);
    }
    void DrawBook(TrainNotebook book){
        bool team=HasTeam(state);
        if(bookPage==5&&!team)BookPage(0);
        if(openBook!=book){
            openBook=book;bookSeat=1;BookPage(team&&state.phase=="Team chat"?5:0);
        }
        if(book.Person(bookSeat)==null||selectedPerson!=null&&book.Person(bookSeat)!=selectedPerson){
            bookSeat=1;
            for(int i=1;i<state.names.Length;i++)if(book.Person(i)==selectedPerson)bookSeat=i;
            GUI.FocusControl(null);
        }
        selectedPerson=book.Person(bookSeat);
        string T(string en,string zh,string tw)=>language.Pick(en,zh,tw);
        Box(new Rect(0,0,1280,800),Ink);
        Label(new Rect(45,20,335,55),T("Private notebook","私人笔记","私人筆記"),28,Gold);
        Label(new Rect(385,20,507,55),state.notebookClock??state.phase,19,Color.white);
        if(Button(new Rect(920,22,130,50),Caption("Hide"))){CoverTable();return;}
        if(Button(new Rect(1060,22,177,50),T("Close","关闭","關閉"),true)){
            privateOpen=false;CloseBook();return;
        }
        string[] tabs={Caption("Private card"),T("People","旅客","旅客"),T("Notes","笔记","筆記"),T("Draw","绘图","繪圖"),
            T("Reports","报告","報告")+" ("+book.Reports.Count+")"};
        if(team){
            int unread=UnreadTeam(state);
            Array.Resize(ref tabs,6);
            tabs[5]=T("Team chat","队内聊天","隊內聊天")+(unread>0?" ("+unread+")":"");
            if(bookPage==5&&unread>0&&Event.current.type==EventType.Repaint){
                bookScroll=Vector2.zero;
                ReadTeam(state);
            }
        }
        float stride=1175f/tabs.Length;
        for(int i=0;i<tabs.Length;i++)
            if(Button(new Rect(58+i*stride,100,stride-12,56),tabs[i],bookPage==i))BookPage(i);
        bool readOnly=bookPage==0||bookPage==5;
        var style=new GUIStyle(readOnly?GUI.skin.label:GUI.skin.textArea){
            fontSize=22,wordWrap=true,richText=false,alignment=TextAnchor.UpperLeft};
        if(tableFont)style.font=tableFont;
        if(bookPage==4)DrawReports(book);
        else if(bookPage==3)DrawSketch(book.Sketch);
        else if(bookPage==1){
            for(int i=1;i<state.names.Length;i++){
                if(Button(new Rect(58,177+(i-1)*49,282,43),state.names[i],bookSeat==i)){
                    bookSeat=i;selectedPerson=book.Person(i);GUI.FocusControl(null);
                }
            }
            var entry=book.Person(bookSeat);
            Label(new Rect(389,201,790,52),state.names[bookSeat],26,Gold);
            void Mark(int i,TrainNotebook.Mark mark,string label){
                if(Button(new Rect(389+i*268,276,255,60),label,entry.mark==mark))entry.mark=mark;
            }
            Mark(0,TrainNotebook.Mark.Trust,T("Trust","信任","信任"));
            Mark(1,TrainNotebook.Mark.Unsure,T("Unsure","不确定","不確定"));
            Mark(2,TrainNotebook.Mark.Suspect,T("Suspect","怀疑","懷疑"));
            if(Button(new Rect(389,364,390,55),T("Walk path","行走路线","行走路線"),entry.path))entry.path=!entry.path;
            if(Button(new Rect(791,364,390,55),T("Role clash","身份冲突","身分衝突"),entry.clash))entry.clash=!entry.clash;
            Label(new Rect(389,445,790,40),T("Claims and clues","发言与线索","發言與線索")+"    "+entry.text.Length+" / 80",19,Gold);
            GUI.SetNextControlName("TrainPerson"+bookSeat);
            var value=GUI.TextArea(new Rect(389,493,790,149),entry.text,80,style);
            if(value!=entry.text)entry.Write(value);
        }else{
            string value=bookPage==5?state.journal.TeamText(language.index):bookPage==0?state.PrivateText(language.index):book.text;
            float Height(string s)=>Mathf.Max(510,style.CalcHeight(new GUIContent(s),1090)+24);
            var area=new Rect(0,0,1110,Height(value));
            bookScroll=GUI.BeginScrollView(new Rect(77,192,1140,510),bookScroll,area);
            if(readOnly){
                style.normal.textColor=Gold;
                GUI.Label(area,value,style);
            }else{
                GUI.SetNextControlName("TrainNotes");
                string next=GUI.TextArea(area,value,10000,style);
                if(next!=value){
                    book.Write(next);
                    if(next.StartsWith(value,StringComparison.Ordinal))bookScroll.y=Height(book.text)-510;
                }
            }
            GUI.EndScrollView();
        }
        Label(new Rect(70,730,1140,42),T("Only you can see these notes. They reset on a new journey.",
            "笔记仅自己可见。开始新旅程时会清空。","筆記僅自己可見。開始新旅程時會清空。")+
            (bookPage==2?"    "+book.text.Length+" / 10000":""),18,Gold);
    }
}
#endif
