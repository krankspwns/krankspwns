using System;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Translate trusted control captions at draw time. Leave the action protocol in English.
readonly partial struct TableLanguage {
    public readonly int index;
    public TableLanguage(int value){index=value==1||value==2?value:0;}
    public string Code=>index==1?"zh":index==2?"zht":"en";
    public TableLanguage Next=>new TableLanguage((index+1)%3);
    public string Pick(string en,string zh,string zht)=>index==1?zh:index==2?zht:en;
    public string Caption(string key){
        if(index==0)return key;
        bool t=index==2;
        return key switch {
            "THE GAME ROOM"=>t?"遊戲廳":"游戏厅",
            "Offline practice"=>t?"離線練習":"离线练习",
            "Crown Clash"=>t?"王冠對決":"王冠对决",
            "Last Train"=>t?"末班列車":"末班列车",
            "Hidden Alliance"=>t?"隱秘同盟":"隐秘同盟",
            "Joker Bomb"=>t?"小丑炸彈":"小丑炸弹",
            "Museum Hide and Seek"=>t?"博物館捉迷藏":"博物馆捉迷藏",
            "Shop" or "SHOP"=>"商店",
            "Royal Shop" or "ROYAL SHOP"=>"皇家商店",
            "Characters" or "CHARACTERS"=>"角色",
            "Local rooms"=>t?"本機房間":"本机房间",
            "Motion off"=>t?"動畫已關":"动画已关",
            "Vibration on"=>t?"震動已開":"振动已开",
            "Vibration off"=>t?"震動已關":"振动已关",
            "Motion on"=>t?"動畫已開":"动画已开",
            "Effects on"=>t?"音效已開":"音效已开",
            "Effects off"=>t?"音效已關":"音效已关",
            "Back"=>"返回",
            "Accessories"=>t?"飾品":"饰品",
            "Games"=>t?"遊戲":"游戏",
            "Rules"=>t?"規則":"规则",
            "Hide"=>t?"隱藏":"隐藏",
            "Table hidden"=>t?"牌桌已隱藏":"牌桌已隐藏",
            "Turn timers keep running."=>t?"回合計時仍在繼續。":"回合计时仍在继续。",
            "Show table"=>t?"顯示牌桌":"显示牌桌",
            "Private card"=>"查看私密卡",
            "Hide private card"=>"收起私密卡",
            "Previous"=>t?"上一個":"上一个",
            "Next"=>t?"下一個":"下一个",
            "Equip"=>t?"裝備":"装备",
            "Choose a character"=>t?"選擇角色":"选择角色",
            "Original"=>t?"原圖":"原图",
            "In game"=>t?"遊戲內":"游戏内",
            "Idle"=>t?"待機":"待机",
            "Walk"=>"行走",
            "Jump"=>t?"跳躍":"跳跃",
            "Celebrate"=>t?"慶祝":"庆祝",
            "Drag to turn"=>t?"拖曳旋轉":"拖动旋转",
            "Motion off • Drag to turn"=>t?"動畫已關 • 拖曳旋轉":"动画已关 • 拖动旋转",
            "View in 3D"=>"查看 3D 模型",
            "Compare outfits"=>t?"比較造型":"比较造型",
            "Full view"=>"全身",
            "Close-up"=>t?"特寫":"特写",
            "Face forward"=>t?"轉向正面":"转向正面",
            "FREE"=>t?"免費":"免费",
            "EXCLUSIVE"=>"限定",
            "IMMORTAL"=>"不朽",
            "LEGENDARY"=>t?"傳奇":"传奇",
            "Exclusive"=>"限定",
            "Free character"=>t?"免費角色":"免费角色",
            "30 Crowns"=>"30 皇冠",
            "40 Crowns"=>"40 皇冠",
            "200 Royals"=>t?"200 皇家幣":"200 皇家币",
            "400 Royals"=>t?"400 皇家幣":"400 皇家币",
            _=>key
        };
    }
}

partial class OfflineRoom {
    public string HomeCopy(TableLanguage lang,string original,bool rooms){
        if(lang.index==0)return original;
        if(original=="Local room unavailable. Practice is still available.")
            return lang.Pick(original,"本机房间暂不可用。仍可离线练习。","本機房間暫不可用。仍可離線練習。");
        return lang.Pick(original,"当前角色为 "+selected.name+"。请选择游戏或浏览收藏。",
            "目前角色為 "+selected.name+"。請選擇遊戲或瀏覽收藏。")+"\n"+
            (rooms?lang.Pick("","也可以加入这台 Mac 上的房间。","也可以加入這台 Mac 上的房間。"):
            lang.Pick("","通过桌面启动器进入本机房间。","透過桌面啟動程式進入本機房間。"));
    }
    public string CollectionCopy(TableLanguage lang,string original){
        if(lang.index==0||section<0)return original;
        var item=pool[index];
        string note=item.group!=0?lang.Pick("","仅供预览，余额和物品不会改变。","僅供預覽，餘額和物品不會改變。"):
            item==selected?lang.Pick("","已装备","已裝備"):lang.Pick("","设为访客角色","設為訪客角色");
        return lang.Caption(item.price)+"    /    "+(index+1)+" / "+pool.Length+"\n"+note;
    }
    public string CollectionHeading(TableLanguage lang,string original){
        if(lang.index==0||section<0)return original;
        var item=pool[index];
        return item.name+"    /    "+lang.Caption(item.tier.ToUpperInvariant());
    }
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyTable {
    const string LanguageKey="party.table.language.v1";
    TableLanguage language;
    static Font tableFont;
    bool HomeScreen=>state.game=="arcade"&&state.routes!=null&&local==null&&seat==null;
    string Caption(string key)=>language.Caption(key);
    void SetLanguage(int value,bool save){
        language=new TableLanguage(value);
#if UNITY_WEBGL && !UNITY_EDITOR
        // The language selector itself needs CJK glyphs even in English.
        tableFont=Resources.Load<Font>("PartyCJK");
        if(!tableFont)language=default;
#else
        if(tableFont)Destroy(tableFont);
        tableFont=null;
        if(language.index!=0){
            string family=language.index==1?"PingFang SC":"PingFang TC";
            // On macOS PingFang can be listed but unavailable to Unity's font loader.
            var families=Application.platform==RuntimePlatform.OSXPlayer||Application.platform==RuntimePlatform.OSXEditor
                ?new[]{"Arial Unicode MS","Heiti SC",family}
                :new[]{family,"Heiti SC","Microsoft YaHei","Noto Sans CJK SC","Arial Unicode MS"};
            tableFont=Font.CreateDynamicFontFromOSFont(families,22);
            if(!tableFont||!tableFont.HasCharacter('王'))language=default;
        }
#endif
        if(save&&!checkingOptions){
            try{
                PlayerPrefs.SetInt(LanguageKey,language.index);
                PlayerPrefs.Save();
            }catch(PlayerPrefsException){
                UnityEngine.Debug.LogWarning("Language applies for this session only.");
            }
        }
    }
    void InitLanguage(){
        int system=Application.systemLanguage==SystemLanguage.ChineseTraditional?2:
            Application.systemLanguage==SystemLanguage.ChineseSimplified||Application.systemLanguage==SystemLanguage.Chinese?1:0;
        SetLanguage(PlayerPrefs.GetInt(LanguageKey,system),false);
    }
    void DrawLanguage(){
        if((HomeScreen||guide.Open)&&Button(new Rect(1000,10,235,42),language.Pick("Language   EN","语言   简体中文","語言   繁體中文")))
            SetLanguage(language.Next.index,true);
    }
}
#endif
