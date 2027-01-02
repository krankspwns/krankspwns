using System.Collections.Generic;
using System.Text.RegularExpressions;

// Chinese for the arcade menu, Hidden Alliance, Joker Bomb and Museum Hide and Seek screens.
// English is the key, so the rules and the action names stay as they are.
static class ClubWords {
    static readonly Dictionary<string,(string cn,string tw)> exact=new(){
        ["THE GAME ROOM"]=("游戏厅","遊戲廳"),["The Game Room"]=("游戏厅","遊戲廳"),["Choose a game"]=("选择游戏","選擇遊戲"),
        ["Practise here, or open a room with friends."]=("在这里练习，或与朋友开房间。","在這裡練習，或與朋友開房間。"),
        ["Free to wear"]=("免费使用","免費使用"),["Outfits for Crowns"]=("用皇冠购买造型","用皇冠購買造型"),["Outfits for Royals"]=("用皇家币购买造型","用皇家幣購買造型"),["On this Mac"]=("在这台 Mac 上","在這台 Mac 上"),
        ["SINGAPOREAN BRIDGE"]=("新加坡桥牌","新加坡橋牌"),
        ["Bid for a contract, then call a card. Whoever holds it is your secret partner, and nobody knows who until the cards show it. Most points wins."]=("先叫牌争取定约，再指定一张牌。持有这张牌的人就是你的秘密搭档，出牌后身份才会揭晓。得分最高者获胜。","先叫牌爭取定約，再指定一張牌。持有這張牌的人就是你的秘密搭檔，出牌後身分才會揭曉。得分最高者獲勝。"),
        ["Don't be holding the Joker when it explodes. Touch someone to pass it on, but never straight back. The last one standing wins the round. Best of five."]=("小丑爆炸时别让它在你手里。碰到别人就能传出去，但不能马上传回。最后留下的人赢得本回合。五局三胜。","小丑爆炸時別讓它在你手裡。碰到別人就能傳出去，但不能馬上傳回。最後留下的人贏得本回合。五局三勝。"),
        ["Thieves turn into exhibits and steal treasure. Guards search with torches, and checking a real exhibit rings the alarm. Teams swap after three minutes."]=("盗贼变成展品并偷走宝物。守卫用手电搜索，查错真展品会触发警报。三分钟后双方互换。","盜賊變成展品並偷走寶物。守衛用手電搜索，查錯真展品會觸發警報。三分鐘後雙方互換。"),
        ["The dealer moves clockwise after each deal."]=("每局结束后，发牌人按顺时针轮换。","每局結束後，發牌人按順時針輪換。"),
        ["Drag on the left to run. Drag on the right to turn."]=("左侧拖动奔跑，右侧拖动转向。","左側拖曳奔跑，右側拖曳轉向。"),
        ["Move with WASD, the arrow keys or the stick. Drag, or use Q and E, to turn."]=("用 WASD、方向键或摇杆移动。拖动或按 Q、E 转向。","用 WASD、方向鍵或搖桿移動。拖曳或按 Q、E 轉向。"),
        ["Drag at the bottom left to move. Drag elsewhere to look. The gold button hides you or checks an exhibit."]=("左下角拖动移动，其他位置拖动观察。金色按钮用来隐藏或检查展品。","左下角拖曳移動，其他位置拖曳觀察。金色按鈕用來隱藏或檢查展品。"),
        ["Move with WASD, the arrow keys or the stick. Drag, or use Q and E, to look. Space hides you or checks an exhibit."]=("用 WASD、方向键或摇杆移动。拖动或按 Q、E 观察。空格键隐藏或检查展品。","用 WASD、方向鍵或搖桿移動。拖曳或按 Q、E 觀察。空白鍵隱藏或檢查展品。"),
        ["Change name"]=("更改名字","更改名字"),["Create a room and share its code, or enter a friend's code."]=("创建房间并分享房间号，或输入朋友的房间号。","建立房間並分享房間號，或輸入朋友的房間號。"),
        ["Players"]=("玩家","玩家"),["Deals"]=("局数","局數"),["Turn time"]=("每手时间","每手時間"),["No limit"]=("不限时","不限時"),["No time limit"]=("不限时","不限時"),
        ["Arena"]=("场地","場地"),["Circus"]=("马戏团","馬戲團"),["Test ring"]=("测试场","測試場"),["Museum"]=("博物馆","博物館"),["Test rooms"]=("测试展厅","測試展廳"),["Museum at night"]=("夜间博物馆","夜間博物館"),
        ["Start as"]=("起始身份","起始身分"),["Thief"]=("盗贼","盜賊"),["Guard"]=("守卫","守衛"),["Bots"]=("电脑玩家","電腦玩家"),["Paced bots"]=("正常速度","正常速度"),["Instant bots"]=("立即出牌","立即出牌"),
        ["Seats"]=("座位","座位"),["Shuffle seats"]=("随机座位","隨機座位"),["Online room"]=("在线房间","線上房間"),["Start"]=("开始","開始"),["Play again"]=("再来一局","再來一局"),["Change setup"]=("更改设置","更改設定"),
        ["Add bot"]=("添加电脑玩家","新增電腦玩家"),["Remove bot"]=("移除电脑玩家","移除電腦玩家"),["Leave room"]=("离开房间","離開房間"),["Leave"]=("离开","離開"),["Stay"]=("留下","留下"),
        ["ROOM CODE"]=("房间号","房間號"),["Copy room code"]=("复制房间号","複製房間號"),["Copied"]=("已复制","已複製"),["Waiting for more players"]=("等待更多玩家","等待更多玩家"),["Waiting for the host to start"]=("等待房主开始","等待房主開始"),["Waiting for the host"]=("等待房主","等待房主"),
        ["Leave this room?"]=("离开此房间？","離開此房間？"),["End this practice?"]=("结束本次练习？","結束本次練習？"),["You will give up your seat. Room timers keep running."]=("离开将放弃座位，房间计时仍在继续。","離開將放棄座位，房間計時仍在繼續。"),["Your progress at this table will be lost."]=("本桌练习进度将丢失。","本桌練習進度將遺失。"),
        ["Settings"]=("设置","設定"),["Language"]=("语言","語言"),["Sound"]=("声音","聲音"),["Hide screen"]=("隐藏画面","隱藏畫面"),["How to play"]=("玩法说明","玩法說明"),["Off"]=("关","關"),
        ["Practice"]=("练习","練習"),["Join by code"]=("输入房间号","輸入房間號"),["Join room"]=("加入房间","加入房間"),["Create room"]=("创建房间","建立房間"),["Create Room"]=("创建房间","建立房間"),["Join"]=("加入","加入"),["Create"]=("创建","建立"),["Join with a room code"]=("用房间号加入","用房間號加入"),
        ["Quick play"]=("快速开始","快速開始"),["Refresh"]=("刷新","重新整理"),["Finding rooms…"]=("正在查找房间…","正在尋找房間…"),["No rooms waiting"]=("暂无等待中的房间","暫無等待中的房間"),["Create a room and invite your friends."]=("创建房间，邀请朋友加入。","建立房間，邀請朋友加入。"),["Could not load rooms. Tap refresh to retry."]=("无法载入房间，请刷新重试。","無法載入房間，請重新整理再試。"),["Cancel"]=("取消","取消"),["Save name"]=("保存名字","儲存名字"),["Your name"]=("你的名字","你的名字"),["Room code"]=("房间号","房間號"),["Rejoin code"]=("重返代码","重返代碼"),["Rejoin"]=("重新加入","重新加入"),["Public"]=("公开","公開"),
        ["You"]=("你","你"),["You win the match!"]=("你赢得了比赛！","你贏得了比賽！"),["Star of the night"]=("今夜之星","今夜之星"),
        // Hidden Alliance
        ["Auction"]=("叫牌","叫牌"),["No contract yet"]=("尚无定约","尚無定約"),["Your turn to bid"]=("轮到你叫牌","輪到你叫牌"),["Your turn"]=("轮到你了","輪到你了"),["Number"]=("阶数","階數"),["Suit"]=("花色","花色"),
        ["Pass"]=("不叫","不叫"),["Confirm pass"]=("确认不叫","確認不叫"),["Choose number and suit"]=("选择阶数和花色","選擇階數和花色"),["Bid"]=("叫牌","叫牌"),["NT"]=("无将","無將"),
        ["Call a partner card"]=("指定搭档牌","指定搭檔牌"),["Choose a card"]=("选择一张牌","選擇一張牌"),["Underlined cards are yours. Call one to play solo."]=("带下划线的是你的牌。选自己的牌将单独作战。","帶底線的是你的牌。選自己的牌將單獨作戰。"),["Your card. You will play solo."]=("这是你的牌，你将单独作战。","這是你的牌，你將單獨作戰。"),["The holder becomes your secret partner."]=("持牌者将成为你的秘密搭档。","持牌者將成為你的秘密搭檔。"),
        ["Call"]=("指定","指定"),["Play"]=("出牌","出牌"),["Select a card"]=("请选牌","請選牌"),["Follow the led suit."]=("必须跟出首张牌的花色。","必須跟出首張牌的花色。"),["Trumps cannot lead until broken."]=("将牌尚未打出，不能首出将牌。","將牌尚未打出，不能首出將牌。"),["Tap a bright card twice to play it."]=("点亮牌两次即可出牌。","點亮牌兩次即可出牌。"),
        ["Declarer team"]=("庄家方","莊家方"),["Defenders"]=("防守方","防守方"),["Partner hidden"]=("搭档未公开","搭檔未公開"),["Called card"]=("指定牌","指定牌"),["Solo"]=("单独作战","單獨作戰"),["Contract"]=("定约","定約"),["Target reached"]=("已达标","已達標"),
        ["No trump"]=("无将","無將"),["Trump open"]=("将牌已打出","將牌已打出"),["Trump closed"]=("将牌未打出","將牌未打出"),["Collecting the trick"]=("正在收墩","正在收墩"),
        ["Private card"]=("查看私密卡","查看私密卡"),["Past deals"]=("往局记录","往局記錄"),["Close"]=("关闭","關閉"),["Wins the trick!"]=("赢得此墩！","贏得此墩！"),["Partner revealed!"]=("搭档现身！","搭檔現身！"),["Trumps are open!"]=("将牌已打出！","將牌已打出！"),
        ["Declarer"]=("庄家","莊家"),["Partner"]=("搭档","搭檔"),["Defender"]=("防守方","防守方"),["Solo declarer"]=("独庄","獨莊"),["Dealer"]=("发牌人","發牌人"),["Player"]=("玩家","玩家"),["Role"]=("身份","身分"),["Tricks"]=("赢墩","贏墩"),["This deal"]=("本局得分","本局得分"),["Total"]=("总分","總分"),
        ["All passed"]=("全部不叫","全部不叫"),["Contract made"]=("定约成功","定約成功"),["Defenders win"]=("防守方胜","防守方勝"),["Champion"]=("冠军","冠軍"),["Joint champions"]=("并列冠军","並列冠軍"),["Final standings"]=("最终排名","最終排名"),
        ["Next deal"]=("下一局","下一局"),["Previous deal"]=("上一局","上一局"),["New match"]=("新比赛","新比賽"),["Rematch"]=("再来一场","再來一場"),["Review a deal"]=("回顾牌局","回顧牌局"),["Bidding history"]=("叫牌记录","叫牌記錄"),["Original hands"]=("原始手牌","原始手牌"),["Back"]=("返回","返回"),["Return to turn"]=("回到牌局","回到牌局"),["Earlier bids"]=("较早","較早"),["Later bids"]=("较晚","較晚"),
    };
    static readonly (Regex re,string cn,string tw)[] shapes={
        (new Regex(@"^(\d+)–(\d+) players$"),"$1–$2 名玩家","$1–$2 名玩家"),(new Regex(@"^(\d+) players$"),"$1 名玩家","$1 名玩家"),
        (new Regex(@"^(\d+) players at the table$"),"本桌 $1 名玩家","本桌 $1 名玩家"),(new Regex(@"^(\d+) players? ha(?:s|ve) joined(?:  ·  Rejoin code (.+))?$"),"$1 名玩家已加入  ·  重返代码 $2","$1 名玩家已加入  ·  重返代碼 $2"),
        (new Regex(@"^(\d+) deals$"),"$1 局","$1 局"),(new Regex(@"^Turn (\d+)s$"),"每手 $1 秒","每手 $1 秒"),(new Regex(@"^(\d+)s$"),"$1 秒","$1 秒"),
        (new Regex(@"^(.+) wins the match$"),"$1 赢得比赛","$1 贏得比賽"),(new Regex(@"^(.+) thinking$"),"$1 思考中","$1 思考中"),(new Regex(@"^(.+) won$"),"$1 赢得此墩","$1 贏得此墩"),(new Regex(@"^Your turn\s+(\d+)s$"),"轮到你了  $1 秒","輪到你了  $1 秒"),
        (new Regex(@"^Deal (\d+) of (\d+)$"),"第 $1 / $2 局","第 $1 / $2 局"),(new Regex(@"^Deal (\d+)$"),"第 $1 局","第 $1 局"),(new Regex(@"^(\d+) points in hand$"),"手牌 $1 点","手牌 $1 點"),
        (new Regex(@"^Your team needs (\d+) tricks\.$"),"你方需要赢得 $1 墩。","你方需要贏得 $1 墩。"),(new Regex(@"^(\d+) tricks? left$"),"剩余 $1 墩","剩餘 $1 墩"),(new Regex(@"^(\d+) more$"),"还差 $1 墩","還差 $1 墩"),(new Regex(@"^Goal (\d+)$"),"目标 $1 墩","目標 $1 墩"),
        (new Regex(@"^(\d+) tricks? · (\d+) pts$"),"$1 墩 · $2 分","$1 墩 · $2 分"),(new Regex(@"^(\d+) pts · Dealer$"),"$1 分 · 发牌人","$1 分 · 發牌人"),(new Regex(@"^(\d+) pts$"),"$1 分","$1 分"),(new Regex(@"^(\d+) tricks?  \+(\d+)$"),"$1 墩  +$2","$1 墩  +$2"),(new Regex(@"^by (.+)$"),"$1","$1"),
        (new Regex(@"^Name: (.+)$"),"名字：$1","名字：$1"),(new Regex(@"^Available rooms · (\d+)$"),"可加入的房间 · $1","可加入的房間 · $1"),
        (new Regex(@"^(?:Your team wins the night!)(?:  ·  (.+))?$"),"你的队伍赢得今夜！  $1","你的隊伍贏得今夜！  $1"),(new Regex(@"^The other team wins(?:  ·  (.+))?$"),"对方队伍获胜  $1","對方隊伍獲勝  $1"),
        (new Regex(@"^Stolen (\d+)   ·   Caught (\d+)   ·   False alarms (\d+)(?:   ·   (Star of the night))?$"),"偷得 $1   ·   抓获 $2   ·   误报 $3","偷得 $1   ·   抓獲 $2   ·   誤報 $3"),
        (new Regex(@"^Rounds won (\d+)   ·   Players outlasted (\d+)$"),"赢得 $1 回合   ·   胜过 $2 人","贏得 $1 回合   ·   勝過 $2 人"),
    };
    public static string Say(string text,TableLanguage lang){
        if(lang.index==0||string.IsNullOrEmpty(text))return text;
        if(exact.TryGetValue(text,out var hit))return lang.index==1?hit.cn:hit.tw;
        foreach(var s in shapes)if(s.re.IsMatch(text))return s.re.Replace(text,lang.index==1?s.cn:s.tw);
        // "Arena: Circus" names a setting and its value.
        int cut=text.IndexOf(": ",System.StringComparison.Ordinal);
        if(cut>0&&exact.ContainsKey(text.Substring(0,cut))&&exact.ContainsKey(text.Substring(cut+2)))return Say(text.Substring(0,cut),lang)+"："+Say(text.Substring(cut+2),lang);
        return lang.Caption(text);
    }
}
