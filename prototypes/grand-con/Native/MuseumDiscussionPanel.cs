#if UNITY_5_3_OR_NEWER
using UnityEngine;

partial class PartyTable {
    Texture2D museumMeeting;
    Vector2 discussionScroll;
    int discussionNumber;
    bool discussionGhost;
    int discussionCount;
    void MeetingFace(int look,Rect area,bool dim){
        if(!museumMeeting)museumMeeting=Resources.Load<Texture2D>("Museum/meeting");
        if(!museumMeeting)return;
        var prior=GUI.color;
        if(dim)GUI.color=new Color(1,1,1,.48f);
        GUI.DrawTextureWithTexCoords(area,museumMeeting,new Rect(look%6/8f,(2-look/6)/4f,1/8f,.25f));
        GUI.color=prior;
    }
    void MuseumRole(){
        if(string.IsNullOrEmpty(state.secret))return;
        if(GUI.RepeatButton(new Rect(1000,10,235,42),"Hold for private card")){
            Box(new Rect(225,232,830,300),Ink);
            Label(new Rect(250,250,780,264),state.secret,23,Gold);
        }
    }
    void DrawDiscussion(MuseumDiscussion board){
        if(!museumMeeting)museumMeeting=Resources.Load<Texture2D>("Museum/meeting");
        Box(new Rect(18,70,1244,718),Ink);
        if(museumMeeting)GUI.DrawTextureWithTexCoords(new Rect(52,90,1176,115),museumMeeting,new Rect(0,.75f,1,.25f));
        Label(new Rect(65,101,1150,42),board.ghosts?MuseumLabel("GHOST CHAT    /    Local practice"):MuseumWords.MeetingClock(board.call,board.seconds,false,state.phase),24,Gold);
        Label(new Rect(65,146,1150,46),board.ghosts?MuseumWords.Pick(board.heading,"仅出局玩家可见","僅出局玩家可見"):MuseumWords.Report(board.call,board.heading),21,Color.white);
        Label(new Rect(52,214,525,37),board.ghosts?MuseumLabel("Guests"):MuseumLabel("Select a guest to name a suspect"),19,Gold);
        for(int i=0;i<board.looks.Length;i++){
            var r=new Rect(52+i%2*265,257+i/2*70,256,63);
            int slot=board.ghosts?-1:System.Array.IndexOf(state.options,"Suspect "+state.names[i]);
            Box(r,i==0?new Color(.22f,.28f,.29f):new Color(.12f,.2f,.24f));
            MeetingFace(board.looks[i],new Rect(r.x+5,r.y+2,60,60),!board.present[i]);
            Label(new Rect(r.x+65,r.y,186,63),state.names[i],19,board.present[i]?Color.white:Color.gray);
            if(slot>=0&&!waiting&&GUI.Button(r,GUIContent.none,GUIStyle.none))Send(slot);
        }
        if(board.ghosts)DrawTaskOption("Close chat",new Rect(52,697,521,62));
        else if(System.Array.IndexOf(state.options,"Begin vote")>=0)DrawTaskOption("Begin vote",new Rect(52,697,521,62));
        else Label(new Rect(52,697,521,62),MuseumLabel("Voting opens after ten seconds"),18,Color.white);
        if(discussionNumber!=board.meeting||discussionGhost!=board.ghosts||discussionCount!=board.lines.Length)
            discussionScroll=Vector2.zero;
        discussionNumber=board.meeting;discussionGhost=board.ghosts;discussionCount=board.lines.Length;
        Label(new Rect(594,214,633,37),board.ghosts?MuseumLabel("Out players only"):MuseumLabel("Meeting messages    /    Local practice"),19,Gold);
        var style=new GUIStyle(GUI.skin.label){richText=false,wordWrap=true,fontSize=18,alignment=TextAnchor.UpperLeft};
        if(tableFont)style.font=tableFont;
        style.normal.textColor=Color.white;
        var messages=board.call==null||language.index==0?board.lines:
            System.Array.ConvertAll(board.lines,line=>board.call.Display(line,language.index));
        string log=messages.Length==0?MuseumWords.Pick("No messages yet","暂无消息","尚無訊息"):string.Join("\n\n",messages);
        float h=Mathf.Max(360,style.CalcHeight(new GUIContent(log),576)+10);
        Box(new Rect(594,257,633,379),new Color(.06f,.14f,.18f));
        discussionScroll=GUI.BeginScrollView(new Rect(606,266,610,360),discussionScroll,new Rect(0,0,582,h));
        GUI.Label(new Rect(0,0,576,h),log,style);
        GUI.EndScrollView();
        Label(new Rect(594,644,506,36),MuseumWords.Feedback(board.feedback)??MuseumLabel("Newest messages first"),17,Gold);
        var e=Event.current;
        bool enter=e.type==EventType.KeyDown&&(e.keyCode==KeyCode.Return||e.keyCode==KeyCode.KeypadEnter)
            &&GUI.GetNameOfFocusedControl()=="MuseumMessage"&&Input.compositionString.Length==0;
        if(enter)e.Use();
        GUI.SetNextControlName("MuseumMessage");
        var input=new GUIStyle(GUI.skin.textField){fontSize=20,richText=false,alignment=TextAnchor.MiddleLeft};
        state.draft=GUI.TextField(new Rect(594,697,482,62),state.draft,state.draftLimit*2,input);
        state.draft=PartyText.Limit(state.draft,state.draftLimit,out int length);
        Label(new Rect(1100,644,127,36),length+" / "+state.draftLimit,17,Color.white);
        if((Button(new Rect(1088,697,139,62),MuseumLabel("Send"),true)||enter)&&!waiting)
            Send(System.Array.IndexOf(state.options,"Send message"));
    }
}
#endif
