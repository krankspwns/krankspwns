using System;
using System.Text;

sealed partial class MuseumFloor
#if UNITY_5_3_OR_NEWER
    : PartyTable.IPracticeLabels
#endif
{
    // Snapshot only information already shown in the local floor view.
    public string nearby,destination,outage,attacker,victim,notification;
    public bool ghost,delivery;
    public int done,total,pulling;
    public long outageSeconds,cameraSeconds,attackWait,cameraWait;
    public string coolingTarget;
    public string Option(int language,string action)=>new MuseumText(language).FloorAction(action);
    public string Phase(int language,string original){
        if(language==0||nearby==null)return original;
        var text=new MuseumText(language);
        return text.Word(MuseumWorld.Room(center))+"    /    "+text.Pick("","上次统计 ","上次統計 ")+
            done+" / "+total+(ghost?text.Pick("","    /    幽灵","    /    幽靈"):"");
    }
}

readonly partial struct MuseumText {
    public string Cooldown(string action,long seconds)=>FloorAction(action)+" · "+seconds+Pick("s"," 秒"," 秒");
    public string FloorAction(string key){
        if(code==0||string.IsNullOrEmpty(key))return key;
        bool go=key.StartsWith("Go: ",StringComparison.Ordinal);
        string action=go?key.Substring(4):key;
        string label;
        // Names are opaque, even if a guest shares a name with a room or a command.
        if(action.StartsWith("Report ",StringComparison.Ordinal))label=Pick("","报告 ","報告 ")+action.Substring(7);
        else if(action.StartsWith("Revive ",StringComparison.Ordinal))label="救援 "+action.Substring(7);
        else if(action.StartsWith("Knock out ",StringComparison.Ordinal))label=Pick("","击倒 ","擊倒 ")+action.Substring(10);
        else if(action.StartsWith("Steal in ",StringComparison.Ordinal))label="偷取展品 / "+Word(action.Substring(9));
        else if(action.StartsWith("Lock ",StringComparison.Ordinal))label=Pick("","锁门 / ","鎖門 / ")+Destination(action.Substring(5));
        else if(action.StartsWith("Reset display ",StringComparison.Ordinal))
            label=Destination("Reset Stolen Display "+action.Substring(14));
        else label=Destination(action);
        return go?"前往 "+label:label;
    }
    string Incident(MuseumFloor f)=>f.attacker+Pick(" knocked out "," 击倒了 "," 擊倒了 ")+f.victim;
    public string Cameras(MuseumFloor f){
        if(code==0||f.nearby==null)return f.cameraStatus;
        return Word("CCTV")+"    /    "+f.cameraSeconds+" 秒    /    "+
            (f.attacker==null?Pick("","移动退出    /    + 携带展品","移動退出    /    + 攜帶展品"):Incident(f));
    }
    public string FloorSummary(MuseumFloor f,string original){
        if(code==0||f.nearby==null)return original;
        var text=new StringBuilder("附近    ").Append(f.nearby).Append('\n');
        if(f.destination==null)text.Append(Pick("","请选择目的地或任务。","請選擇目的地或任務。"));
        else text.Append(f.delivery?Pick("","送达地点    ","送達地點    "):"正在前往    ").Append(Word(f.destination));
        if(f.outage!=null)text.Append('\n').Append(Destination(f.outage)).Append("    停用 ").Append(f.outageSeconds).Append(" 秒");
        if(f.pulling>0)text.Append("\n合力搬雕像    ").Append(f.pulling).Append(" / 2");
        if(f.attacker!=null)text.Append('\n').Append(Incident(f));
        if(f.notification!=null)text.Append('\n').Append(Word(f.notification));
        return text.ToString();
    }
}
