using System;

// Localize authored captions at draw time. Keep action indices and player text intact.
readonly partial struct MuseumText {
    readonly int code;
    public MuseumText(int code){this.code=code;}
    public string Pick(string en,string zh,string zht)=>code==1?zh:code==2?zht:en;
    public string Word(string key){
        if(code==0||string.IsNullOrEmpty(key))return key;
        bool t=code==2;
        return key switch {
            "YOUR SECRET CARD" => "你的秘密身份",
            "Thief" => t?"竊賊":"窃贼",
            "Staff" => t?"員工":"员工",
            "Medic" => t?"醫護員":"医护员",
            "Teammate" => t?"隊友":"队友",
            "Blend in, sabotage the museum and knock out isolated Staff. Your personal jobs are cover. Moving statues helps Staff." => t?"混入人群，破壞設施並擊倒落單的員工。個人任務只是掩護，搬雕像會幫助員工。":"混入人群，破坏设施并击倒落单的员工。个人任务只是掩护，搬雕像会帮助员工。",
            "You are the only thief." => t?"你是唯一的竊賊。":"你是唯一的窃贼。",
            "Finish the jobs or vote out every thief. As a ghost you can still finish jobs and chat with other ghosts." => t?"完成任務或投票淘汰所有竊賊。成為幽靈後仍可完成任務，並和其他幽靈聊天。":"完成任务或投票淘汰所有窃贼。成为幽灵后仍可完成任务，并和其他幽灵聊天。",
            "You are Staff." => t?"你屬於員工陣營。":"你属于员工阵营。",
            "Rescue used." => t?"已用過救援。":"已用过救援。",
            "Once per game, rescue an unreported player within 20 seconds of a knockout." => t?"每局可救援一次。玩家倒地後 20 秒內，若無人報告，可將其救起。":"每局可救援一次。玩家倒地后 20 秒内，若无人报告，可将其救起。",
            "Lights 20s    /    Door 12s    /    Shared cooldown 35s" => t?"停電 20 秒    /    鎖門 12 秒    /    共用冷卻 35 秒":"停电 20 秒    /    锁门 12 秒    /    共用冷却 35 秒",
            "Keep it secret" => "收起身份卡",
            "Read your private card before entering. Changing the roster or Medic setting deals new roles." => t?"進入前先查看身份卡。更改人數或醫護員設置後會重新分配身份。":"进入前先查看身份卡。更改人数或医护员设置后会重新分配身份。",
            "Fewer players" => t?"減少人數":"减少人数",
            "More players" => t?"增加人數":"增加人数",
            "Disable medic" => t?"關閉醫護員":"关闭医护员",
            "Enable medic" => t?"啓用醫護員":"启用医护员",
            "Practice tasks" => t?"練習任務":"练习任务",
            "Discussion" => t?"討論時間":"讨论时间",
            "45s discussion" => t?"討論 45 秒":"讨论 45 秒",
            "60s discussion" => t?"討論 60 秒":"讨论 60 秒",
            "90s discussion" => t?"討論 90 秒":"讨论 90 秒",
            "Your secret card" => "查看身份卡",
            "Museum Hide and Seek (new)" => t?"博物館捉迷藏（新）":"博物馆捉迷藏（新）",
            "Enter museum" => t?"進入博物館":"进入博物馆",
            "Museum practice" => t?"博物館練習":"博物馆练习",
            "Choose a task. You have 90 seconds per attempt." => t?"選擇一項任務。每次限時 90 秒。":"选择一项任务。每次限时 90 秒。",
            "Wires" => t?"連接電線":"连接电线",
            "Memory" => t?"記憶順序":"记忆顺序",
            "Scan" => t?"掃描":"扫描",
            "Circuit" => t?"接通電路":"接通电路",
            "Task complete" => t?"任務完成":"任务完成",
            "Time expired" => t?"時間到":"时间到",
            "Retry" => t?"重試":"重试",
            "Choose task" => t?"選擇任務":"选择任务",
            "Cancel" => "取消",
            "Finish" => "完成",
            "Finishing..." => t?"即將完成…":"即将完成…",
            "All wires connected" => t?"所有電線已連接":"所有电线已连接",
            "Select a left plug, then match its shape on the right." => t?"先選左邊的插頭，再點右邊形狀相同的插孔。":"先选左边的插头，再点右边形状相同的插孔。",
            "Watch the flashes" => t?"觀察閃爍順序":"观察闪烁顺序",
            "Repeat the sequence" => t?"按順序重復":"按顺序重复",
            "Watch again" => "再看一次",
            "All marks scanned" => t?"所有標記已掃描":"所有标记已扫描",
            "Drag or use arrow keys to scan each mark" => t?"拖動或使用方向鍵掃描每個標記":"拖动或使用方向键扫描每个标记",
            "Circuit connected" => t?"電路已接通":"电路已接通",
            "Rotate each tile to connect IN to OUT through all six tiles." => t?"旋轉方塊，讓線路經過全部六塊，連接入口和出口。":"旋转方块，让线路经过全部六块，连接入口和出口。",
            "Wire connected." => t?"電線已連接。":"电线已连接。",
            "Time expired. Reopen the job to retry." => t?"時間到。重新開啟任務再試。":"时间到。重新开启任务再试。",
            "Try another plug." => t?"試試另一個插頭。":"试试另一个插头。",
            "Try again." => t?"請再試一次。":"请再试一次。",
            "Diamond" => "菱形",
            "Circle" => t?"圓形":"圆形",
            "Triangle" => "三角形",
            "Square" => "正方形",
            "Star" => "星形",
            "Cross" => "十字形",
            "WATCH" => t?"觀察":"观察",
            "TRY AGAIN" => t?"再試一次":"再试一次",
            "IN" => "入口",
            "OUT" => "出口",
            "Look    Q / T or drag     •     Walk    WASD" => t?"轉向    Q / T 或拖動     •     移動    WASD":"转向    Q / T 或拖动     •     移动    WASD",
            "Full map" => t?"完整地圖":"完整地图",
            "Inspect" => "查看附近",
            "R report" => t?"R 報告":"R 报告",
            "Tap to walk    /    WASD or arrows    /    E interact    /    R report" => t?"點擊移動    /    WASD 或方向鍵    /    E 互動    /    R 報告":"点击移动    /    WASD 或方向键    /    E 互动    /    R 报告",
            "MOVE STATUE TOGETHER" => "合力搬雕像",
            "Two players must hold their handles in the green zone for six seconds." => t?"兩人必須同時將把手保持在綠色區域內六秒。":"两人必须同时将把手保持在绿色区域内六秒。",
            "Pull your handle to the right" => t?"向右拉動把手":"向右拉动把手",
            "Keep holding. Waiting for a helper." => t?"保持不動，等待幫手。":"保持不动，等待帮手。",
            "Pulling together" => t?"正在合力拉動":"正在合力拉动",
            "Drag and hold, or hold Space or Right Arrow. Release to let go." => t?"拖住把手，或按住空格鍵或右方向鍵。松開即可放手。":"拖住把手，或按住空格键或右方向键。松开即可放手。",
            "Leave statue" => t?"離開雕像":"离开雕像",
            "Lobby" => t?"大廳":"大厅",
            "Gallery" => t?"畫廊":"画廊",
            "Vault" => t?"金庫":"金库",
            "Security" => t?"監控室":"监控室",
            "Workshop" => t?"工作間":"工作间",
            "Service Hall" => t?"後勤大廳":"后勤大厅",
            "Service" => t?"後勤區":"后勤区",
            "CCTV Wall" => t?"監控屏":"监控屏",
            "Emergency Button" => t?"緊急按鈕":"紧急按钮",
            "Exhibit Crate" => "展品箱",
            "Fix Alarm" => t?"維修警報器":"维修警报器",
            "Move Statue" => "搬雕像",
            "Restore Camera" => t?"修復攝像頭":"修复摄像头",
            "Scan Treasure" => t?"掃描珍寶":"扫描珍宝",
            "Service Exit" => t?"後勤出口":"后勤出口",
            "Unlock Display" => t?"打開陳列櫃":"打开陈列柜",
            "Move Exhibit" => t?"搬運展品":"搬运展品",
            "Reset Stolen Display" => t?"復原失竊展櫃":"复原失窃展柜",
            "Deliver exhibit" => t?"送達展品":"送达展品",
            "No unfinished jobs" => t?"沒有未完成的任務":"没有未完成的任务",
            "Chosen" => t?"已選":"已选",
            "Guide" => t?"導航":"导航",
            "Automatic" => t?"自動":"自动",
            "Next" => t?"下一頁":"下一页",
            "Close" => t?"關閉":"关闭",
            "Complete" => "已完成",
            "Guiding" => t?"導航中":"导航中",
            "Show the way" => "指路",
            "Out" => "已出局",
            "Sealed" => "已封票",
            "Voting" => "投票中",
            "Ghost chat" => t?"幽靈聊天":"幽灵聊天",
            "Close chat" => t?"關閉聊天":"关闭聊天",
            "Begin vote" => t?"開始投票":"开始投票",
            "Skip" => t?"棄票":"弃票",
            "Seal vote" => t?"確認投票":"确认投票",
            "Select a vote before sealing it" => t?"先選擇投票對象，再確認":"先选择投票对象，再确认",
            "Winners" => t?"獲勝者":"获胜者",
            "All roles" => "全部身份",
            "Meeting history" => t?"會議記錄":"会议记录",
            "Earlier" => "上一次",
            "Later" => "下一次",
            "Play again" => "再玩一局",
            "GHOST CHAT    /    Local practice" => t?"幽靈聊天    /    本機練習":"幽灵聊天    /    本机练习",
            "Guests" => t?"訪客":"访客",
            "Select a guest to name a suspect" => t?"選擇一名訪客提出懷疑":"选择一名访客提出怀疑",
            "Voting opens after ten seconds" => t?"十秒後開放投票":"十秒后开放投票",
            "Out players only" => t?"僅限已出局玩家":"仅限已出局玩家",
            "Meeting messages    /    Local practice" => t?"會議消息    /    本機練習":"会议消息    /    本机练习",
            "Newest messages first" => "最新消息在前",
            "Send" => t?"發送":"发送",
            "Hallway" or "hall"=>"走廊",
            "Down"=>"倒地",
            "Lights"=>"照明",
            "Lights out"=>t?"切斷照明":"切断照明",
            "Emergency"=>t?"緊急會議":"紧急会议",
            "CCTV"=>t?"監控":"监控",
            "Deliver"=>t?"送達":"送达",
            "Move exhibit"=>t?"搬運展品":"搬运展品",
            "Statue"=>"雕像",
            "Reset display"=>t?"復原展櫃":"复原展柜",
            "Restore power"=>t?"恢復供電":"恢复供电",
            "Restore door"=>t?"修復門鎖":"修复门锁",
            "Route closed"=>t?"路線已封閉":"路线已封闭",
            "Another player finished this job"=>t?"其他玩家已完成這項任務":"其他玩家已完成这项任务",
            "That outage ended"=>"故障已排除",
            "Move closer and reopen the job"=>t?"靠近後重新開啟任務":"靠近后重新开启任务",
            "Power restored"=>t?"供電已恢復":"供电已恢复",
            "Door unlocked"=>t?"門已解鎖":"门已解锁",
            _=>key
        };
    }
    public string Destination(string key){
        if(code==0||key==null)return key;
        int split=key.IndexOf(" / ",StringComparison.Ordinal);
        if(split>=0)return Destination(key.Substring(0,split))+" / "+Word(key.Substring(split+3));
        const string reset="Reset Stolen Display";
        return key.StartsWith(reset+" ",StringComparison.Ordinal)?Word(reset)+key.Substring(reset.Length):Word(key);
    }
    public string Action(string label){
        const string prefix="Seal vote / ";
        if(!label.StartsWith(prefix,StringComparison.Ordinal))return Word(label);
        string name=label.Substring(prefix.Length);
        return Word("Seal vote")+" / "+(name=="Skip"?Word(name):name);
    }
    public string Role(MuseumPass pass){
        if(code==0)return pass.description;
        const string medic="You are Staff.",solo="You are the only thief.";
        string text=pass.description;
        if(text.StartsWith(medic+" ",StringComparison.Ordinal))return Word(medic)+Word(text.Substring(medic.Length+1));
        if(text.EndsWith(" "+solo,StringComparison.Ordinal))return Word(text.Substring(0,text.Length-solo.Length-1))+Word(solo);
        return Word(text);
    }
    public string Status(string value){
        const string prefix="Team sabotage ready in ";
        if(code!=0&&value!=null&&value.StartsWith(prefix,StringComparison.Ordinal)&&value.EndsWith("s",StringComparison.Ordinal))
            return Pick("","团队破坏冷却还剩 ","團隊破壞冷卻還剩 ")+value.Substring(prefix.Length,value.Length-prefix.Length-1)+" 秒";
        return Word(value);
    }
    public string Task(string detail){
        if(code==0||string.IsNullOrEmpty(detail))return detail;
        int end=detail.IndexOf('\n');
        if(end<0)return Word(detail);
        string instruction=detail.Substring(0,end);
        int progress=instruction.IndexOf("    ",StringComparison.Ordinal);
        string timer=detail.Substring(end+1).Replace("s left to repair   ",Pick(""," 秒内修复   "," 秒內修復   "))
            .Replace("s left   ",Pick(""," 秒剩余   "," 秒剩餘   "))
            .Replace("Wire connected.",Word("Wire connected."))
            .Replace("Try another plug.",Word("Try another plug.")).Replace("Try again.",Word("Try again."))
            .Replace("Calibrating ",Pick("","校准中 ","校準中 "));
        return (progress<0?Word(instruction):Word(instruction.Substring(0,progress))+instruction.Substring(progress))+"\n"+timer;
    }
}
#if UNITY_5_3_OR_NEWER
partial class PartyTable {
    MuseumText MuseumWords=>new MuseumText(language.index);
    string MuseumLabel(string text)=>MuseumWords.Word(text);
}
#endif
