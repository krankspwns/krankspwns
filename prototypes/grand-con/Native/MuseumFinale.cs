using System.Linq;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

sealed class MuseumFinale {
    public string team;
    public int page,meetings;
    public string[] roles;
    public int[] looks;
    public MuseumVerdict result;
}

partial class MuseumMatch {
    string winner;
    int resultPage;
    void ShowFinale(PartyTable.View v){
        var finale=new MuseumFinale{
            team=winner,page=resultPage,meetings=history.Count,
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
        if(finale.page>=2){
            Box(new Rect(18,70,1244,718),Ink);
            Label(new Rect(55,80,1170,50),state.phase,28,Gold);
            float top=DrawVoteGroups(finale.result,145);
            float available=680-top;
            var style=new GUIStyle(GUI.skin.label){fontSize=20,wordWrap=true,richText=false,alignment=TextAnchor.UpperLeft};
            style.normal.textColor=Color.white;
            float h=Mathf.Max(available,style.CalcHeight(new GUIContent(state.detail),1070)+12);
            scroll=GUI.BeginScrollView(new Rect(85,top,1110,available),scroll,new Rect(0,0,1080,h));
            GUI.Label(new Rect(0,0,1070,h),state.detail,style);
            GUI.EndScrollView();
        }else{
            if(!museumTrophy)museumTrophy=Resources.Load<Texture2D>("Museum/trophy");
            if(museumTrophy)GUI.DrawTexture(new Rect(60,390,232,232),museumTrophy,ScaleMode.ScaleToFit);
            Label(new Rect(45,622,262,44),finale.team=="staff"?"STAFF WIN":"THIEVES WIN",23,Gold);
            Label(new Rect(307,366,906,46),state.detail,20,Color.white);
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
                Label(new Rect(x+65,y+39,width-77,30),finale.roles[id]+(won?"   /   Winner":""),15,won?Gold:Color.white);
            }
        }
        float stride=1160f/state.options.Length;
        for(int i=0;i<state.options.Length;i++)
            DrawTaskOption(state.options[i],new Rect(64+stride*i,706,stride-10,58),state.options[i]=="Play again");
    }
}
#endif
