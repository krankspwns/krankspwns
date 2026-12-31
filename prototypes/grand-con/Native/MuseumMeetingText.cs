using System.Text;

// Only public facts about the call. Never infer a name or room by splitting a chat line.
sealed class MuseumReport {
    // Only locally generated testimony is registered, never chat submitted by a player.
    readonly System.Collections.Generic.Dictionary<string,(string zh,string zht)> testimony=new();
    public void Remember(string line,string zh,string zht)=>testimony.Add(line,(zh,zht));
    public string Display(string line,int language){
        if(language==0||!testimony.TryGetValue(line,out var localized))return line;
        return language==1?localized.zh:localized.zht;
    }
    public string caller,victim,room;
    public int number,done,total;
}

readonly partial struct MuseumText {
    public string Jobs(int done,int total)=>Pick(done+" of "+total+" jobs","任务 "+done+" / "+total,"任務 "+done+" / "+total);
    public string Report(MuseumReport call,string fallback){
        if(call==null||code==0)return fallback;
        string eventText=call.victim==null?call.caller+Pick(""," 召集了紧急会议"," 召集了緊急會議"):
            call.caller+" 在"+Word(call.room)+Pick("","报告了 ","報告了 ")+call.victim;
        return eventText+"    /    "+Jobs(call.done,call.total);
    }
    public string GhostClock(MuseumDiscussion board){
        string title=Word("GHOST CHAT    /    Local practice");
        if(board.seconds<=0)return title;
        string stage=board.clockPhase switch{
            "discussion"=>Word("Discussion"),"voting"=>Word("Voting"),
            "verdict"=>Pick("Verdict","投票结果","投票結果"),_=>""
        };
        return title+"    /    "+stage+"    "+board.seconds+Pick("s"," 秒"," 秒");
    }
    public string AdvanceClock(long seconds)=>Pick("Start voting in "+seconds+"s",seconds+" 秒后可开始投票",seconds+" 秒後可開始投票");
    public string MeetingClock(MuseumReport call,long seconds,bool vote,string fallback){
        if(call==null||code==0)return fallback;
        return Pick("","会议 ","會議 ")+call.number+"    /    "+
            (vote?Word("Voting"):Word("Discussion"))+"    /    "+seconds+" 秒";
    }
    public string Ballot(MuseumBallots board,string fallback){
        if(code==0||board.call==null)return fallback;
        string prompt=board.locked?"已封票，等待其他玩家。":
            board.eligible?Pick("","选择一名玩家或弃票。平票时无人出局。","選擇一名玩家或棄票。平票時無人出局。"):
            Pick("","你已出局，正在等待投票。","你已出局，正在等待投票。");
        return Report(board.call,"")+"\n"+prompt;
    }
    public string Result(MuseumVerdict record){
        if(record.removed>=0)return record.names[record.removed]+Pick(" was escorted out"," 被带离博物馆"," 被帶離博物館");
        return record.reason=="tie"?Pick("The vote was tied.","最高票数相同。","最高票數相同。"):
            Pick("The museum chose to skip.","本次投票以弃票结束。","本次投票以棄票結束。");
    }
    public string FinaleTitle(MuseumFinale finale,string fallback){
        if(code==0)return fallback;
        if(finale.page==0)return finale.team=="staff"?Pick("","博物馆安全了","博物館安全了"):Pick("","窃贼逃走了","竊賊逃走了");
        if(finale.page==1)return Word("All roles");
        return Word("Meeting history")+"    /    "+(finale.page-1)+" / "+finale.meetings;
    }
    public string FinaleDetail(MuseumFinale finale,string fallback){
        if(code==0)return fallback;
        if(finale.page<2){
            string reason=finale.reason switch {
                "The thieves took control of the museum."=>Pick("","窃贼控制了博物馆。","竊賊控制了博物館。"),
                "Every thief was caught."=>Pick("","所有窃贼都被抓住了。","所有竊賊都被抓住了。"),
                "The museum is secure."=>Pick("","博物馆已恢复安全。","博物館已恢復安全。"),
                _=>null
            };
            return reason==null?fallback:reason+"    /    "+Jobs(finale.done,finale.total);
        }
        var record=finale.result;
        if(record?.call==null||record.votes==null||record.messages==null)return fallback;
        var text=new StringBuilder(Report(record.call,""));
        foreach(string message in record.messages)text.Append('\n').Append(record.call.Display(message,code));
        foreach(var vote in record.votes){
            text.Append('\n').Append(record.names[vote.seat]);
            if(vote.target<0)text.Append("    /    ").Append(Word("Skip"));
            else text.Append(code==2?" 投給 ":" 投给 ").Append(record.names[vote.target]);
        }
        text.Append('\n').Append(Result(record));
        if(record.removed>=0)text.Append("    /    ").Append(Word(record.alignment));
        return text.ToString();
    }
    public string Feedback(string key)=>key switch {
        "Wait a second before sending again."=>Pick(key,"请稍等一秒再发送。","請稍等一秒再傳送。"),
        "Use at most 280 characters."=>Pick(key,"最多输入 280 个字符。","最多輸入 280 個字元。"),
        "Check the characters in your message."=>Pick(key,"请检查消息中的字符。","請檢查訊息中的字元。"),
        "Write a message first."=>Pick(key,"请先输入消息。","請先輸入訊息。"),
        _=>key
    };
}
