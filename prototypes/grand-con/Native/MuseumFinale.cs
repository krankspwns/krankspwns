using System.Linq;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

sealed class MuseumFinale {
    public string team,reason;
    public int done,total;
    public int page,meetings;
    public string[] roles;
    public int[] looks;
    public MuseumVerdict result;
    // Each history page is a snapshot. Avoid rebuilding its transcript on every GUI event.
    int cachedCode=-1;
    string cachedDetail;
    public string Detail(int code,string original){
        if(code==0)return original;
        if(cachedCode!=code){
            cachedDetail=new MuseumText(code).FinaleDetail(this,original);
            cachedCode=code;
        }
        return cachedDetail;
    }
}

partial class MuseumMatch {
    string winner;
    int resultPage;
    void ShowFinale(PartyTable.View v){
        var finale=new MuseumFinale{
            team=winner,reason=reason,done=publicDone,total=publicTotal,page=resultPage,meetings=history.Count,
            looks=players.Select(p=>p.look).ToArray(),
            result=resultPage>=2?history[resultPage-2].result:null,
            roles=players.Select(p=>p.thief?"Thief":p.role=="medic"?"Medic":"Staff").ToArray()
        };
        v.activity=finale;
        v.secret=null;
        v.names=players.Select(p=>p.name).ToArray();
        // The whole team wins, including teammates knocked out before the last meeting.
        v.champions=players.Where(p=>p.thief==(winner=="thief")).Select(p=>p.id).ToArray();
        v.phase=resultPage==0?(winner=="staff"?"The Museum Is Safe":"The Thieves Got Away"):
            resultPage==1?"Everyone’s Roles":"The Story of the Heist    /    "+(resultPage-1)+" of "+history.Count;
        v.detail=resultPage>=2?history[resultPage-2].text:reason+"    /    "+publicDone+" of "+publicTotal+" jobs";
        if(resultPage!=0)Add("Winners",()=>resultPage=0);
        if(resultPage!=1)Add("All roles",()=>resultPage=1);
        if(resultPage<2&&history.Count>0)Add("Meeting history",()=>resultPage=2);
        if(resultPage>2)Add("Earlier",()=>resultPage--);
        if(resultPage>=2&&resultPage<history.Count+1)Add("Later",()=>resultPage++);
        Add("Play again",Start);
    }
}

#if UNITY_5_3_OR_NEWER
partial class PartyTable {
    Texture2D museumTrophy;
    void DrawFinale(MuseumFinale finale){
        string title=MuseumWords.FinaleTitle(finale,state.phase);
        string detail=finale.Detail(language.index,state.detail);
        if(finale.page>=2){
            Box(new Rect(18,70,1244,718),Ink);
            Label(new Rect(55,80,1170,50),title,28,Gold);
            float top=DrawVoteGroups(finale.result,145);
            float available=680-top;
            var style=new GUIStyle(GUI.skin.label){fontSize=20,wordWrap=true,richText=false,alignment=TextAnchor.UpperLeft};
            if(tableFont)style.font=tableFont;
            style.normal.textColor=Color.white;
            float h=Mathf.Max(available,style.CalcHeight(new GUIContent(detail),1070)+12);
            scroll=GUI.BeginScrollView(new Rect(85,top,1110,available),scroll,new Rect(0,0,1080,h));
            GUI.Label(new Rect(0,0,1070,h),detail,style);
            GUI.EndScrollView();
        }else{
            if(language.index!=0){
                Box(new Rect(40,315,1200,50),Ink);
                Label(new Rect(40,315,1200,50),title,28,Gold);
            }
            if(!museumTrophy)museumTrophy=Resources.Load<Texture2D>("Museum/trophy");
            if(museumTrophy)GUI.DrawTexture(new Rect(60,390,232,232),museumTrophy,ScaleMode.ScaleToFit);
            Label(new Rect(45,622,262,44),finale.team=="staff"?MuseumWords.Pick("STAFF WIN","员工获胜","員工獲勝"):MuseumWords.Pick("THIEVES WIN","窃贼获胜","竊賊獲勝"),23,Gold);
            Label(new Rect(307,366,906,46),detail,20,Color.white);
            int count=finale.page==0?state.champions.Length:state.names.Length;
            int cols=Mathf.Min(count,4);
            float width=900f/cols;
            for(int i=0;i<count;i++){
                int id=finale.page==0?state.champions[i]:i;
                bool won=System.Array.IndexOf(state.champions,id)>=0;
                float x=310+i%cols*width,y=425+i/cols*86;
                Box(new Rect(x,y,width-9,76),won?new Color(.09f,.28f,.27f):new Color(.11f,.16f,.24f));
                MeetingFace(finale.looks[id],new Rect(x+3,y+6,64,64),false);
                Label(new Rect(x+65,y+3,width-77,37),state.names[id],21,Color.white);
                Label(new Rect(x+65,y+39,width-77,30),MuseumLabel(finale.roles[id])+(won?MuseumWords.Pick("   /   Winner","   /   获胜","   /   獲勝"):""),15,won?Gold:Color.white);
            }
        }
        float stride=1160f/state.options.Length;
        for(int i=0;i<state.options.Length;i++)
            DrawTaskOption(state.options[i],new Rect(64+stride*i,706,stride-10,58),state.options[i]=="Play again");
    }
}
#endif
