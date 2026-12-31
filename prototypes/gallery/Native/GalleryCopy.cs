using System;
using System.Collections.Generic;

sealed partial class GalleryExhibit {
    public string Title(int language,string original){
        if(language==0||original==null)return original;
        const string prefix="GALLERY    /    ";
        if(original=="GRAND CON    /    GALLERY")return language==1?"大骗局    /    画廊":"大騙局    /    畫廊";
        if(!original.StartsWith(prefix,StringComparison.Ordinal))return original;
        int split=original.IndexOf(' ',prefix.Length);
        if(split<0)return original;
        return (language==1?"画廊":"畫廊")+"    /    "+Option(language,original.Substring(prefix.Length,split-prefix.Length))+
            original.Substring(split).TrimEnd('s')+" 秒";
    }
    public string Detail(int language,string original){
        if(language==0||original==null)return original;
        if(tile==-1)return language==1?
            "每件藏品有一条线索被篡改。鉴真队要判断真伪，造假队要误导大家。平票视为赝品。先得三分的队伍获胜。引导模式可立即行动，也可以切换到计时模式。":
            "每件藏品有一條線索被篡改。鑒真隊要判斷真偽，造假隊要誤導大家。平票視為贗品。先得三分的隊伍獲勝。引導模式可立即行動，也可以切換到計時模式。";
        if(caption!="FORGING")return original;
        int split=original.IndexOf('\n');
        if(split<0)return original;
        string text=Option(language,original.Substring(0,split))+(language==1?
            "\n正在篡改一条线索。请查看私密卡。":"\n正在篡改一條線索。請查看私密卡。");
        if(original.EndsWith("timer ends.",StringComparison.Ordinal))
            text+=language==1?"倒计时结束后发放线索。":"倒計時結束後發放線索。";
        return text;
    }
}

static partial class GalleryText {
    static readonly Dictionary<string,(string zh,string zht)> evidence=new(StringComparer.Ordinal);
    static GalleryText(){
        GalleryMatch.LoadEvidence((key,zh,zht)=>evidence.Add(key,(zh,zht)));
    }

    // Seat zero is the local writer. A copied bot statement is still their own text.
    public static string Claim(int language,int seat,string text){
        if(language==0||seat==0||string.IsNullOrEmpty(text))return text;
        int split=text.IndexOf(": ",StringComparison.Ordinal);
        int end=text.LastIndexOf(" I think ",StringComparison.Ordinal);
        if(split<0||end<=split+2)return text;
        string stance=text.Substring(end+9);
        if(stance!="REAL."&&stance!="FAKE.")return text;
        return Word(language,text.Substring(0,split))+"："+Word(language,text.Substring(split+2,end-split-2))+
            " "+(language==1?"我认为是":"我認為是")+Word(language,stance.TrimEnd('.'))+"。";
    }

    // Only the generated private dossier and change preview reach this formatter.
    // Personal notes, names and free-form claims are rendered separately.
    public static string Card(int language,string text){
        if(language==0||string.IsNullOrEmpty(text))return text;
        string Pick(string zh,string zht)=>language==1?zh:zht;
        string W(string key)=>Word(language,key);
        string[] lines=text.Split('\n');
        for(int i=0;i<lines.Length;i++){
            string line=lines[i];
            if(line.StartsWith("Lie Team    /    Aim for a ",StringComparison.Ordinal)){
                bool real=line.EndsWith("is REAL.",StringComparison.Ordinal);
                lines[i]=W("Lie Team")+Pick("    /    目标是让大家投","    /    目標是讓大家投")+
                    W(real?"FAKE":"REAL")+"。"+Pick("这件藏品是","這件藏品是")+W(real?"REAL":"FAKE")+"。";
            }else if(line.EndsWith(" on Lie Team",StringComparison.Ordinal)){
                lines[i]=line.Replace(" on Truth Team"," 人 / "+W("Truth Team")).Replace(" on Lie Team"," 人 / "+W("Lie Team"));
            }else if(line.EndsWith(" is choosing a clue.",StringComparison.Ordinal)){
                lines[i]=line.Replace(" is choosing a clue.",Pick(" 正在选择线索。"," 正在選擇線索。"));
            }else{
                var parts=line.Split(new[]{"    "},StringSplitOptions.None);
                for(int j=0;j<parts.Length;j++){
                    string key=parts[j];
                    parts[j]=key.StartsWith("Lot ",StringComparison.Ordinal)?"第 "+key.Substring(4)+" 件":W(key);
                }
                lines[i]=string.Join("    ",parts);
            }
        }
        return string.Join("\n",lines);
    }
}
