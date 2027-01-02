using System;

sealed partial class GalleryExhibit
#if UNITY_5_3_OR_NEWER
    : PartyTable.IPracticeLabels, PartyTable.IPracticeCopy
#endif
{
    public string Option(int language,string key)=>GalleryText.Word(language,key);
    public string Phase(int language,string original){
        if(language==0||!original.StartsWith("Lot ",StringComparison.Ordinal))return Option(language,original);
        // Only the match-generated phase line has this layout. Never parse player prose.
        var fields=original.Split(new[]{"    "},StringSplitOptions.None);
        if(fields.Length==3)return "第 "+fields[0].Substring(4)+" 件    /    "+Option(language,fields[2]);
        if(fields.Length!=6)return original;
        return "第 "+fields[0].Substring(4)+" 件    "+Option(language,fields[1])+"    "+
            fields[3].Replace("House",Option(language,"Truth Team")).Replace("Ring",Option(language,"Lie Team"))+
            "    /    "+Option(language,fields[5].ToUpperInvariant());
    }
}

static partial class GalleryText {
    public static string Word(int language,string key){
        if(language==0||string.IsNullOrEmpty(key))return key;
        if(key.EndsWith(" players",StringComparison.Ordinal))return key.Substring(0,key.Length-8)+" 人";
        if(key.StartsWith("Truth Team  ",StringComparison.Ordinal))
            return key.Replace("Truth Team",Word(language,"Truth Team")).Replace("Lie Team",Word(language,"Lie Team"));
        if(evidence.TryGetValue(key,out var entry))return language==1?entry.zh:entry.zht;
        switch(key){
            case "Identify the real lots.":return language==1?"找出真品。":"找出真品。";
            case "Your team":return language==1?"你的队友":"你的隊友";
            case "Clue change sealed. Wait for delivery.":return language==1?"篡改已锁定，请等待发放线索。":"篡改已鎖定，請等待發放線索。";
            case "Choose a player, including yourself, to preview a change.":return language==1?"选择一位玩家预览线索修改，也可以选自己。":"選擇一位玩家預覽線索修改，也可以選自己。";
            case "Changed":return language==1?"已篡改":"已篡改";
            case "Your clue":return language==1?"你的线索":"你的線索";
            case "One private check per match. Choose another player to check their original clue.":return language==1?"每局可私下查验一次。选择另一位玩家查看其原始线索。":"每局可私下查驗一次。選擇另一位玩家查看其原始線索。";
            case "Original clue":return language==1?"原始线索":"原始線索";
            case "This does not reveal their team.":return language==1?"查验不会透露对方所属队伍。":"查驗不會透露對方所屬隊伍。";
            case "Before":return language==1?"修改前":"修改前";
            case "After":return language==1?"修改后":"修改後";
            case "Your saved vote":return language==1?"已保存的投票":"已保存的投票";
            case "Choose a table":return language==1?"选择人数":"選擇人數";
            case "Ready":return language==1?"准备":"準備";
            case "Talk":return language==1?"讨论":"討論";
            case "Extra time added":return language==1?"已加时 30 秒":"已加時 30 秒";
            case "Update your claim":return language==1?"更新你的发言":"更新你的發言";
            case "Vote":return "投票";
            case "Answer":return language==1?"揭晓":"揭曉";
            case "First to 3":return language==1?"先得 3 分获胜":"先得 3 分獲勝";
            case "Guided pace":return language==1?"引导模式":"引導模式";
            case "Timed auto":return language==1?"自动计时":"自動計時";
            case "Timed 60s":return language==1?"计时 60 秒":"計時 60 秒";
            case "Timed 90s":return language==1?"计时 90 秒":"計時 90 秒";
            case "Timed 120s":return language==1?"计时 120 秒":"計時 120 秒";
            case "REAL":return "真品";
            case "FAKE":return language==1?"赝品":"贋品";
            case "MISSED":return "未投票";
            case "Not sure":return language==1?"不确定":"不確定";
            case "Share claim":return language==1?"发布发言":"發佈發言";
            case "Update claim":return language==1?"更新发言":"更新發言";
            case "Start vote":return language==1?"开始投票":"開始投票";
            case "Add 30 seconds":return language==1?"延长 30 秒":"延長 30 秒";
            case "Vote REAL":return "投真品";
            case "Vote FAKE":return language==1?"投赝品":"投贋品";
            case "Confirm REAL":return language==1?"确认真品":"確認真品";
            case "Confirm FAKE":return language==1?"确认赝品":"確認贋品";
            case "Selected REAL":return language==1?"已选真品":"已選真品";
            case "Selected FAKE":return language==1?"已选赝品":"已選贋品";
            case "Edit claim":return language==1?"编辑发言":"編輯發言";
            case "Standings":return "查看排名";
            case "Next lot":return "下一件";
            case "Previous lot":return "上一件";
            case "Back":return "返回";
            case "Play again":return "再玩一局";
            case "Change table":return language==1?"更换人数":"更換人數";
            case "Case files":return language==1?"案件档案":"案件檔案";
            case "Truth Team wins!":return language==1?"鉴真队获胜！":"鑒真隊獲勝！";
            case "Lie Team wins!":return language==1?"造假队获胜！":"造假隊獲勝！";
            case "FORGING":return language==1?"篡改线索":"篡改線索";
            case "DISCUSSION":return language==1?"讨论":"討論";
            case "VOTING":return "投票";
            case "REVEAL":return language==1?"揭晓":"揭曉";
            case "THE COLLECTION":return "藏品";
            case "TRUTH TEAM +1":return language==1?"鉴真队 +1":"鑒真隊 +1";
            case "LIE TEAM +1":return language==1?"造假队 +1":"造假隊 +1";
            case "Private card":return "私密卡";
            case "SELLER’S CLAIM":return language==1?"卖家声明":"賣家聲明";
            case "PUBLIC CLAIMS":return language==1?"条公开发言":"條公開發言";
            case "Claims can be lies. They are not votes.":return language==1?"发言可能是谎言，不代表投票。":"發言可能是謊言，不代表投票。";
            case "Your public claim":return language==1?"你的公开发言":"你的公開發言";
            case "Your opinion":return "你的看法";
            case "Keep your claim within 180 characters.":return language==1?"发言请勿超过 180 字。":"發言請勿超過 180 字。";
            case "Write a short claim first.":return language==1?"请先写下简短发言。":"請先寫下簡短發言。";
            case "Verdict":return language==1?"结论":"結論";
            case "Votes":return language==1?"票数":"票數";
            case "True clues":return language==1?"原始线索":"原始線索";
            case "What would you ask the seller?    /    Only you":return language==1?"你想问卖家什么？    /    仅自己可见":"你想問賣家甚麼？    /    僅自己可見";
            case "YOUR SECRET CARD    /    KEEP PRIVATE":return language==1?"你的私密卡    /    请保密":"你的私密卡    /    請保密";
            case "Your private question":return language==1?"你的私密问题":"你的私密問題";
            case "Confirm to use your one original-clue check for this match.":return language==1?"确认后将用掉本局唯一一次查看原始线索的机会。":"確認後將用掉本局唯一一次查看原始線索的機會。";
            case "LIE TEAM    /    Lead the group to the wrong answer":return language==1?"造假队    /    误导大家做出错误判断":"造假隊    /    誤導大家做出錯誤判斷";
            case "TRUTH TEAM    /    Find the correct answer":return language==1?"鉴真队    /    找出正确答案":"鑒真隊    /    找出正確答案";
            case "Pick a clue to change":return language==1?"选择要篡改的线索":"選擇要篡改的線索";
            case "Check an original clue":return language==1?"查看原始线索":"查看原始線索";
            case "Confirm clue change":return language==1?"确认篡改":"確認篡改";
            case "Check original":return "查看原件";
            case "Hide private card":return "收起私密卡";
            case "VOTED":return "已投票";
            case "Vote saved. Open your private card to check it.":return language==1?"投票已保存。打开私密卡即可查看。":"投票已保存。打開私密卡即可查看。";
            case "Does the item match the seller’s claim? Choose REAL or FAKE.":return language==1?"藏品与卖家描述相符吗？请选择真品或赝品。":"藏品與賣家描述相符嗎？請選擇真品或贋品。";
            case "You can change your choice until you confirm.":return language==1?"确认前可以更改选择。":"確認前可以更改選擇。";
            case "Waiting for the other votes":return "等待其他玩家投票";
            case "Lie Team":return language==1?"造假队":"造假隊";
            case "Truth Team":return language==1?"鉴真队":"鑒真隊";
            case "Sell the lie":return language==1?"让大家相信谎言":"讓大家相信謊言";
            case "Find the truth":return "查明真相";
            case "Group answer":return language==1?"集体判断":"集體判斷";
            case "voted real":return "票支持真品";
            case "needed":return language==1?"票通过":"票通過";
            case "Changed clue":return language==1?"被篡改的线索":"被篡改的線索";
            case "Received":return language==1?"收到的线索":"收到的線索";
            case "Original":return language==1?"原始线索":"原始線索";
            case "The recipient could belong to either team.":return language==1?"收到线索的玩家可能属于任一队。":"收到線索的玩家可能屬於任一隊。";
            case "Claim":return language==1?"发言":"發言";
            default:return key;
        }
    }
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyTable {
    string GalleryLabel(string key)=>GalleryText.Word(language.index,key);
    string GalleryOf=>language.index==0?" of ":" / ";
}
#endif
