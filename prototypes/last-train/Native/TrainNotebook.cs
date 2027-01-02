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
    public partial class View { [System.NonSerialized] internal string personalRole; }
    TrainNotebook openBook;
    int bookPage,bookSeat,openAt;
    TrainNotebook.Entry selectedPerson;
    Vector2 bookScroll;
    void CloseBook(){
        if(openBook==null)return;
        ReleasePaper();openBook=null;selectedPerson=null;releaseInput=true;
    }
    void BookPage(int page){
        if(openBook==null)openAt=page; // the page to start on once the book opens
        ReleasePaper();bookPage=page;bookScroll=Vector2.zero;GUI.FocusControl(null);
    }
    void DrawWideRole(string role){
        Rect area=Screen.safeArea;
        float scale=Mathf.Min(area.width/844,area.height/390);
        var old=GUI.matrix;
        try{
            GUI.matrix=Matrix4x4.TRS(new Vector3(area.center.x-422*scale,Screen.height-area.center.y-195*scale,0),Quaternion.identity,Vector3.one*scale);
            Fill(new Rect(-800,-800,2444,1990),0x0e192c);
            for(int i=0;i<16;i++)Fill(new Rect(-800,-800+i*9,2444,930),0x27405f,0,.035f);
            int cabin=state.platformOrder!=null&&state.platformOrder.Length>0?state.platformOrder[0]:0;
            Bold(new Rect(10,4,48,36),cabin>0?"CABIN":"",10,Cream,TextAnchor.MiddleLeft);
            Bold(new Rect(57,4,50,36),cabin>0?cabin.ToString("00"):"",18,0xfff3d6,TextAnchor.MiddleLeft);
            if(WebButton(new Rect(112,6,92,31),"Notebook",0x1b2b43,Cream,12,0x45566f)){BookPage(1);return;}
            Chevron(new Vector2(384,26),false);
            Bold(new Rect(399,4,90,36),"Hide Role",14,0xffe6b3,TextAnchor.MiddleLeft);
            if(Press(new Rect(360,2,140,40))){privateOpen=false;CloseBook();return;}
            if(WebButton(new Rect(620,6,70,31),"Hide",0x1b2b43,Ice,12,0x45566f)){CoverTable();return;}
            string clock=state.localRoom?(state.journal?.seconds??0).ToString("00"):PracticeClock()?.TrimEnd('s').PadLeft(2,'0');
            if(clock!=null){ // untimed practice has no clock
                int.TryParse(clock,out int left);
                Tile(new Rect(740,6,94,33),0x121d31,0x5a6478,11);
                Bold(new Rect(748,6,30,33),clock,15,left<=5?0xff8185:0xfff3d6);
                Bold(new Rect(777,6,54,33),"SECONDS",8,Ice);
            }
            Tile(new Rect(11,46,305,333),0x0a0b17,0x8d7149,16);
            for(int i=9;i>0;i--)Fill(new Rect(164-i*16,162-i*13,i*32,i*26),0x4d3b52,i*13,.13f);
            if(travellerStrip&&cachedSeats==seats&&seats!=null&&seats.Length>0)Traveller(0,164,259,233);
            else Portrait(164,162,148,0);
            var before=GUI.matrix;
            GUIUtility.RotateAroundPivot(-7,new Vector2(86,77));
            Tile(new Rect(26,64,120,27),0x522133,0xd6b982,5);
            Bold(new Rect(26,64,120,27),"CONFIDENTIAL",12,0xffe6c4);
            GUI.matrix=before;
            Words(new Rect(18,273,291,28),"YOUR PRIVATE ROLE",13,Soft);
            Bold(new Rect(18,296,291,46),char.ToUpperInvariant(role[0])+role.Substring(1),29,0xfff3d6);
            bool bad=role is "saboteur" or "blocker" or "forger" or "framer" or "silencer" or "smuggler";
            Bold(new Rect(18,337,291,27),bad?"Bad · Saboteur":Array.IndexOf(rolesArt,role)<5?"Good · Passenger":"Good · Crew",13,bad?0xff9e97:0xffe3a0);
            var style=new GUIStyle(GUI.skin.label){fontSize=16,wordWrap=true,richText=false,alignment=TextAnchor.MiddleLeft};
            if(inter)style.font=inter;
            style.normal.textColor=Color.white;
            GUI.Label(new Rect(338,54,495,85),TrainJourney.RoleRule(role),style);
            var value=state.PrivateText(0)??"";
            if(!state.localRoom)value=value.Replace("    /    "," · ").Replace("    ",": ");
            if(value.StartsWith(role+"\n",StringComparison.OrdinalIgnoreCase))value=value.Substring(role.Length+1);
            else if(value.Equals(role,StringComparison.OrdinalIgnoreCase))value="";
            // The side quest has its own card, as on the web.
            int split=value.IndexOf("Side quest    /    ",StringComparison.Ordinal);
            var quest=split<0?null:value.Substring(split+19).Split('\n');
            if(quest?.Length>=3){
                value=(value.Substring(0,split).TrimEnd('\n')+"\n"+string.Join("\n",quest,3,quest.Length-3)).Trim('\n');
                float top=value.Length>0?276:146;var named=quest[1].Split(new[]{"    /    "},StringSplitOptions.None);
                Tile(new Rect(338,top,495,82),0x1a2234,0x6a6250,13);
                Words(new Rect(352,top+8,400,18),"SIDE QUEST · "+quest[0],11,Cream,TextAnchor.MiddleLeft);
                Bold(new Rect(352,top+26,360,24),named[0],16,0xffffff,TextAnchor.MiddleLeft);
                Words(new Rect(352,top+51,470,24),quest[2],13,Soft,TextAnchor.MiddleLeft);
                if(named.Length>1){float pill=BoldWidth(named[1],11)+20;Fill(new Rect(821-pill,top+28,pill,24),0x10182a,12);Bold(new Rect(821-pill,top+28,pill,24),named[1],11,Cream);}
            }else quest=null;
            if(value.Length==0)return;
            float deep=quest==null?204:122;
            Tile(new Rect(338,146,495,deep),0x1a2639,0x4a5870,13);
            Words(new Rect(352,153,460,24),"PRIVATE DETAILS",11,Cream,TextAnchor.MiddleLeft);
            style.alignment=TextAnchor.UpperLeft;
            var textArea=new Rect(0,0,436,Mathf.Max(deep-55,style.CalcHeight(new GUIContent(value),436)+12));
            bookScroll=GUI.BeginScrollView(new Rect(351,180,470,deep-44),bookScroll,textArea);
            GUI.Label(textArea,value,style);GUI.EndScrollView();
        }finally{GUI.matrix=old;}
    }
    void DrawBook(TrainNotebook book){
        bool team=HasTeam(state);
        if(bookPage==5&&!team)BookPage(0);
        if(openBook!=book){
            openBook=book;bookSeat=1;BookPage(team&&state.phase=="Team chat"?5:openAt);openAt=0;
        }
        if(book.Person(bookSeat)==null||selectedPerson!=null&&book.Person(bookSeat)!=selectedPerson){
            bookSeat=1;
            for(int i=1;i<state.names.Length;i++)if(book.Person(i)==selectedPerson)bookSeat=i;
            GUI.FocusControl(null);
        }
        selectedPerson=book.Person(bookSeat);
        Fill(new Rect(-4096,-4096,9472,8992),0x0e192c);
        var key=state.journal?.cardRole??state.personalRole;
        if(language.index==0&&bookPage==0&&Screen.safeArea.width>Screen.safeArea.height*1.7f&&Array.IndexOf(rolesArt,key)>=0){
            DrawWideRole(key);return;
        }
        if(WebNotebook&&bookPage!=0){DrawWebBook(book,team);return;}
        string T(string en,string zh,string tw)=>language.Pick(en,zh,tw);
        Fill(new Rect(-4096,0,9472,169),0x1b2d47);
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
            if(bookPage==0&&!string.IsNullOrEmpty(state.journal?.cardRole??state.personalRole)){
                string role=state.journal?.cardRole??state.personalRole;
                Tile(new Rect(54,183,373,530),0x0c0b18,0x745841,16);
                Tile(new Rect(73,204,221,42),0x522133,0xd6b982,8);
                Words(new Rect(73,204,221,42),"CONFIDENTIAL",21,Cream);
                Portrait(240,389,244,0);
                Words(new Rect(69,526,339,44),"YOUR PRIVATE ROLE",21,Soft);
                Words(new Rect(69,576,339,62),char.ToUpperInvariant(role[0])+role.Substring(1),51,Cream,TextAnchor.MiddleCenter,true);
                Tile(new Rect(449,183,780,530),0x211729,0x59394a,16);
                if(language.index==0&&value.StartsWith(role+"\n",StringComparison.OrdinalIgnoreCase))value=value.Substring(role.Length+1);
                var roleStyle=new GUIStyle(style){fontSize=26};roleStyle.normal.textColor=Color.white;
                var textArea=new Rect(0,0,692,Mathf.Max(452,roleStyle.CalcHeight(new GUIContent(value),692)+20));
                bookScroll=GUI.BeginScrollView(new Rect(475,212,733,470),bookScroll,textArea);
                GUI.Label(textArea,value,roleStyle);GUI.EndScrollView();
                return;
            }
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
