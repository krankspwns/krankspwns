using System;
using System.Collections.Generic;
using System.Linq;

sealed partial class TrainNotebook {
    // A Medic has no team vote header. Only replace an entire known supply
    // line, leaving an absent line or any other panel untouched.
    internal static string MedicHeader(string line,int lang){
        string Status(bool ready)=>ready?"可用":"已用";
        string Supply(bool heal,bool poison)=>
            (lang==2?"\n治療":"\n治疗")+Status(heal)+(lang==2?"   /   毒藥":"   /   毒药")+Status(poison);
        return line switch{
            "\nHeal available   /   Poison available"=>Supply(true,true),
            "\nHeal available   /   Poison used"=>Supply(true,false),
            "\nHeal used   /   Poison available"=>Supply(false,true),
            "\nHeal used   /   Poison used"=>Supply(false,false),
            _=>line};
    }

    // Practice cards interleave notebook deliveries with other events. Remember
    // the exact range at delivery so equal text and repeated names stay distinct.
    readonly Dictionary<int,(int start,int end,bool dated)> deliveries=new();
    public void Link(int line,bool dated,int start=-1){
        deliveries[line]=(start<0?history.Count-1:start,history.Count,dated);
    }
    public string CardLines(List<string> lines,int language,int start=0){
        string Line(int i){
            if(language==0||!deliveries.TryGetValue(i,out var range))return lines[i];
            var prefix=range.dated?"第 "+history[range.start].night+" 夜    ":"";
            return prefix+string.Join("\n",history.Skip(range.start).Take(range.end-range.start).Select(r=>r.Text(language)));
        }
        return string.Join("\n",Enumerable.Range(start,lines.Count-start).Select(Line));
    }
}

sealed partial class TrainJourney {
    string LocalCard(int lang,string votes,string record){
        string T(string zh,string tw)=>lang==2?tw:zh;
        string role=roles[0];
        var copy=TrainManifest.Describe(role,lang);
        string bad=T("破坏者","破壞者");
        string group=TrainNight.Bad(role)?bad:TrainNight.Crew.Contains(role)?T("乘务组","乘務組"):"乘客";
        var card=copy.name+"    /    "+group+"\n"+copy.rule;
        if(TrainNight.Bad(role))card+="\n"+bad+"    "+string.Join(", ",Live.Where(i=>TrainNight.Bad(roles[i])).Select(Name))+votes;
        string Status(bool used)=>used?"已用":"可用";
        if(role=="medic")card+="\n"+T("治疗","治療")+Status(healed)+"    "+T("毒药","毒藥")+Status(poisoned);
        if(role=="witness")card+="\n"+T("剩余目击次数","剩餘目擊次數")+"    "+(2-sights[0]);
        if(spent[0])card+="\n"+T("一次性能力已使用","一次性能力已使用");
        if(alive[0]&&phase=="responses"&&role=="medic"&&!night.Stopped(0))
            card+="\n"+T("袭击目标","襲擊目標")+"    "+(night.attack<0?T("无人","無人"):Name(night.attack));
        string coinsLabel=T("练习币","練習幣");
        if(!alive[0]&&!eventsOn)card+="\n"+coinsLabel+"    "+coins[0];
        var q=quests[0];
        var quest=QuestBoard.Describe(new TrainQuestRow{key=q.goal.key},lang);
        string status=q.Done?"完成    +"+QuestCoins+" "+coinsLabel:
            q.goal.end&&honours==null?T("旅程结束时结算","旅程結束時計算"):q.count+" / "+q.goal.target;
        card+="\n"+T("支线任务","支線任務")+"    "+quest.title+"    /    "+status+"\n"+quest.rule;
        return card+"\n"+book.CardLines(reports,lang)+record;
    }
}

public sealed partial class TrainMatch {
    string LocalCard(int lang,int start,string ghost){
        string role=Roles[roles[0]].ToLowerInvariant();
        var copy=TrainManifest.Describe(role,lang);
        // Sequential play has no Inspector succession or shared attack vote.
        string rule=role switch{
            "trainee"=>lang==2?"醫生出局後，從下一夜起接手剩餘的藥物。":"医生出局后，从下一夜起接手剩余的药物。",
            "saboteur"=>lang==2?"在被識破之前，淘汰所有乘客或所有乘務組成員。":"在被识破之前，淘汰所有乘客或所有乘务组成员。",
            _=>copy.rule};
        return copy.name+"   /   "+rule+"\n"+book.CardLines(clues,lang,start)+ghost;
    }
}
