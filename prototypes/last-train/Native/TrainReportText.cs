using System;
using System.Linq;

sealed partial class TrainNotebook {
    // Facts contain only values already disclosed to this reader. Never parse
    // player names or infer an actual role from an Inspector's apparent result.
    public static string[] PromotionFacts(string role,bool backup,bool healed,bool poisoned)=>
        role=="medic"?new[]{role,backup?"backup":"trainee",healed?"used":"ready",poisoned?"used":"ready"}:
        new[]{role,backup?"backup":"trainee"};

    static string Translate(string kind,string[] f,string original,int language){
        if(language!=1&&language!=2||f==null||Array.IndexOf(f,null)>=0)return original;
        string T(string zh,string tw)=>language==2?tw:zh;
        string Names(int start)=>string.Join("、",f.Skip(start));
        string Role(string key)=>key=="passenger"||TrainNight.Bad(key)||TrainNight.Passengers.Contains(key)||TrainNight.Crew.Contains(key)
            ?TrainManifest.Describe(key,language).name:null;
        string Supply(string status)=>status=="used"?"已用":"可用";
        switch(kind){
            case "clue" when f.Length==2:
            case "ghostReveal" when f.Length==2:
                var role=Role(f[1]);
                return role==null?original:f[0]+(kind=="clue"?" 不可能是":" 是")+role+"。";
            case "promotion" when f.Length==2||f.Length==4:
                var next=Role(f[0]);
                if(next==null||f[1]!="backup"&&f[1]!="trainee")return original;
                string source=f[1]=="backup"?T("五人局替补。你失去了原有能力。","五人局替補。你失去了原有能力。"):T("实习生晋升。","實習生晉升。");
                string text=source+"你接任了"+next+T("，新能力从下一夜开始生效。","，新能力從下一夜開始生效。");
                if(f.Length==2)return text;
                if(f[0]!="medic"||f.Skip(2).Any(v=>v!="used"&&v!="ready"))return original;
                return text+T("治疗","治療")+Supply(f[2])+T("。毒药","。毒藥")+Supply(f[3])+"。";
            case "check" when f.Length==3&&(f[1]=="good"||f[1]=="bad")&&(f[2]==""||f[2]=="dust"):
                return f[0]+T(" 的查验结果为"," 的查驗結果為")+(f[1]=="bad"?T("坏人","壞人"):"好人")+"。"+(f[2]=="dust"?T("有灰尘痕迹。","有灰塵痕跡。"):"");
            case "manifest" when f.Length==2&&(f[1]=="out"||f[1]=="in"):
                return f[0]+(f[1]=="out"?T(" 离开过包厢。"," 離開過包廂。"):T(" 留在包厢内。"," 留在包廂內。"));
            case "watch" when f.Length==1:
                return f[0]==""?T("无人遭到袭击。","無人遭到襲擊。"):T("破坏者的袭击目标是 ","破壞者的襲擊目標是 ")+f[0]+T("。这不能说明对方的阵营。","。這不能說明對方的陣營。");
            case "post" when f.Length>=1:
                return f[0]+(f.Length==1?T(" 没有访客。"," 沒有訪客。"):T(" 的访客为 "," 的訪客為 ")+Names(1)+"。");
            case "glimpse":
                return f.Length==0?T("走廊里没有人。","走廊裡沒有人。"):Names(0)+T(" 之中有一名破坏者。"," 之中有一名破壞者。");
            case "ghostWhisper" when f.Length==3:
                return f[0]+T(" 低语"," 低語")+"「"+f[1]+"」"+(f[2]==""?"":T("，提及了 ","，提及了 ")+f[2])+"。";
            case "blocked" when f.Length==1:
                var power=f[0] switch{
                    "check"=>T("查验","查驗"),"manifest"=>"查票","watch"=>T("目击","目擊"),
                    "glimpse"=>"走廊一瞥","post"=>T("守门","守門"),""=>T("行动","行動"),_=>null};
                return power==null?original:power+T("受阻，结果未知。","受阻，結果未知。");
            case "sleep" when f.Length==0:
                return T("安眠药让你无法行动，并保护你免受袭击。","安眠藥讓你無法行動，並保護你免受襲擊。");
            case "footsteps" when f.Length>=1:
                return f[0]+T("   /   可能的出发点 ","   /   可能的出發點 ")+Names(1);
            case "lock" when f.Length>=2:
                return f[0]+T("   /   听到隔壁锁门声   /   ","   /   聽到隔壁鎖門聲   /   ")+string.Join(" 或 ",f.Skip(1));
            default:return original;
        }
    }
}
