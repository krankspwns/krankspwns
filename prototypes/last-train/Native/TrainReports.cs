using System.Collections.Generic;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

sealed partial class TrainNotebook {
    public static string Promotion(string role,bool backup,bool healed,bool poisoned){
        string source=backup?"Five-player backup. You lose your previous power. ":"Trainee promotion. ";
        string supplies=role=="Medic"?" Heal "+(healed?"used":"available")+". Poison "+(poisoned?"used":"available")+".":"";
        return source+"You inherited the "+role+" role. Your new power starts next night."+supplies;
    }
    internal static string Heading(string kind,int language){
        string T(string en,string zh,string tw)=>language==1?zh:language==2?tw:en;
        return kind switch{
            "check"=>T("Inspector check","查验","查驗"),
            "manifest"=>T("Ticket check","查票","查票"),
            "watch"=>T("Witness","目击","目擊"),
            "post"=>T("Door watch","守门","守門"),
            "glimpse"=>T("Corridor glimpse","走廊一瞥","走廊一瞥"),
            "promotion"=>T("New role","新身份","新身分"),
            "blocked"=>T("Power blocked","行动受阻","行動受阻"),
            "sleep"=>T("Sleeping pill","安眠药","安眠藥"),
            "footsteps"=>T("Listening","听声","聽聲"),
            "lock"=>T("Lock click","锁门声","鎖門聲"),
            "clue"=>T("Lost luggage","遗失行李","遺失行李"),
            "ghostWhisper"=>T("Ghost whisper","幽灵耳语","幽靈耳語"),
            "ghostReveal"=>T("Ghost climb","幽灵攀登","幽靈攀登"),
            _=>T("Report","报告","報告")};
    }
    public readonly struct Report {
        public readonly int night;
        public readonly string kind,message;
        readonly string zh,tw;
        public string Text(int language)=>language==1?zh:language==2?tw:message;
        public Report(int night,string kind,string message,string[] facts=null)
            :this(night,kind,message,Translate(kind,facts,message,1),Translate(kind,facts,message,2)){}
        internal Report(int night,string kind,string message,string zh,string tw){
            this.night=night;this.kind=kind;this.message=message;
            this.zh=zh;this.tw=tw;
        }
    }
    readonly List<Report> history=new List<Report>();
    public IReadOnlyList<Report> Reports=>history;
    internal void Record(Report report)=>history.Add(report);
    public void Record(int night,string kind,string message,string[] facts=null)=>history.Add(new Report(night,kind,message,facts));
}

sealed partial class TrainJourney {
    // Only call at delivery, using the same information the private card discloses.
    void PrivateReport(string kind,string message,string[] facts=null){
        reports.Add(message);
        book.Record(round,kind,message,facts);
        book.Link(reports.Count-1,false);
    }
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyTable {
    void DrawReports(TrainNotebook book){
        string T(string en,string zh,string tw)=>language.Pick(en,zh,tw);
        if(book.Reports.Count==0){
            Label(new Rect(90,226,1080,60),T("No private reports yet.","暂无私人报告。","暫無私人報告。"),23,Gold);
            return;
        }
        var style=new GUIStyle(GUI.skin.label){fontSize=21,wordWrap=true,richText=false,alignment=TextAnchor.MiddleLeft};
        if(tableFont)style.font=tableFont;
        style.normal.textColor=Color.white;
        float Rows(bool draw){
            float y=0;
            int night=-1;
            foreach(var r in book.Reports){
                if(night!=r.night){
                    night=r.night;
                    if(draw)Label(new Rect(10,y,1020,48),T("Night "+night,"第 "+night+" 夜","第 "+night+" 夜"),24,Gold);
                    y+=48;
                }
                var message=new GUIContent(r.Text(language.index));
                float h=Mathf.Max(56,style.CalcHeight(message,822)+24);
                if(draw){
                    Box(new Rect(0,y,1108,h),new Color(.09f,.17f,.25f));
                    Label(new Rect(18,y,236,h),TrainNotebook.Heading(r.kind,language.index),20,new Color(.52f,.89f,.86f));
                    GUI.Label(new Rect(264,y,822,h),message,style);
                }
                y+=h+7;
            }
            return y;
        }
        bookScroll=GUI.BeginScrollView(new Rect(77,192,1140,510),bookScroll,new Rect(0,0,1110,Rows(false)));
        Rows(true);
        GUI.EndScrollView();
    }
}
#endif
