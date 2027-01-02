using System.Linq;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Only the local role and, for a thief, their partner belong on this card.
sealed class MuseumPass {
    public int look,allyLook=-1;
    public string role,ally,description,status;
    public string Text=>role+"\n"+description+(ally==null?"":"\nTeammate    /    "+ally)+
        (string.IsNullOrEmpty(status)?"":"\n"+status);
}

sealed class MuseumBriefing {
    public int[] looks;
    // Public totals depend only on occupied seats, never on the private deal.
    public static int Thieves(int seats)=>seats<=6?1:2;
    public int thieves=>Thieves(looks.Length);
    public int staff=>looks.Length-thieves;
    public string Team(bool theft,MuseumText words){
        int count=theft?thieves:staff;
        return count+" "+(theft&&count>1?words.Pick("Thieves","窃贼","竊賊"):words.Word(theft?"Thief":"Staff"));
    }
    public int discussion;
    public bool medic;
    public MuseumPass card;
}

sealed partial class MuseumFloor {
    public MuseumPass card;
}

partial class MuseumMatch {
    MuseumPass PrivatePass(){
        var pass=new MuseumPass{look=me.look};
        if(me.thief){
            pass.role="Thief";
            pass.description="Blend in, sabotage the museum and knock out isolated Staff. Your personal jobs are cover. Moving statues helps Staff.";
            var partner=players.FirstOrDefault(p=>p!=me&&p.thief);
            if(partner==null)pass.description+=" You are the only thief.";
            else{pass.ally=partner.name;pass.allyLook=partner.look;}
            if(phase=="live"&&me.alive)
                pass.status=sabotageReady>now?"Team sabotage ready in "+SecondsLeft(sabotageReady)+"s":
                    "Lights 20s    /    Door 12s    /    Shared cooldown 35s";
        }else{
            pass.role=me.role=="medic"?"Medic":"Staff";
            pass.description="Finish the jobs or vote out every thief. As a ghost you can still finish jobs and chat with other ghosts.";
            if(me.role=="medic"){
                pass.description="You are Staff. "+pass.description;
                pass.status=me.rescued?"Rescue used.":"Once per game, rescue an unreported player within 20 seconds of a knockout.";
            }
        }
        return pass;
    }
}
#if UNITY_5_3_OR_NEWER
partial class PartyTable {
    void DrawMuseumPass(MuseumPass pass){
        Box(new Rect(18,70,1244,718),Ink);
        Box(new Rect(208,105,864,625),new Color(.09f,.17f,.21f));
        Label(new Rect(224,122,832,44),MuseumLabel("YOUR SECRET CARD"),23,Gold);
        MeetingFace(pass.look,new Rect(561,170,158,158),false);
        Label(new Rect(230,330,820,48),MuseumLabel(pass.role),33,pass.role=="Thief"?new Color(1,.68f,.78f):new Color(.57f,.93f,.76f));
        Label(new Rect(272,384,736,106),MuseumWords.Role(pass),22,Color.white);
        if(pass.ally!=null){
            MeetingFace(pass.allyLook,new Rect(478,494,66,66),false);
            Label(new Rect(551,494,275,66),MuseumLabel("Teammate")+"    /    "+pass.ally,22,Gold);
        }
        if(!string.IsNullOrEmpty(pass.status))Label(new Rect(236,562,808,65),MuseumWords.Status(pass.status),19,Gold);
        if(Button(new Rect(451,647,378,57),MuseumLabel("Keep it secret"),true))privateOpen=false;
    }
    void DrawMuseumBriefing(MuseumBriefing setup){
        if(privateOpen){DrawMuseumPass(setup.card);return;}
        if(!museumMeeting)museumMeeting=Resources.Load<Texture2D>("Museum/meeting");
        Box(new Rect(18,70,1244,718),Ink);
        if(museumMeeting)GUI.DrawTextureWithTexCoords(new Rect(52,89,1176,120),museumMeeting,new Rect(0,.75f,1,.25f));
        int n=setup.looks.Length,columns=Mathf.Min(6,n);
        var mint=new Color(.57f,.93f,.76f);
        var rose=new Color(1,.68f,.78f);
        Box(new Rect(52,89,374,120),new Color(.04f,.17f,.18f,.94f));
        Box(new Rect(854,89,374,120),new Color(.23f,.09f,.16f,.94f));
        Label(new Rect(52,100,374,46),setup.Team(false,MuseumWords),28,mint);
        Label(new Rect(52,146,374,46),MuseumWords.Pick("Finish all jobs or catch every thief.","完成全部任务或抓住所有窃贼。","完成全部任務或抓住所有竊賊。"),18,Color.white);
        Label(new Rect(854,100,374,46),setup.Team(true,MuseumWords),28,rose);
        Label(new Rect(854,146,374,46),MuseumWords.Pick("Blend in, sabotage and strike.","混入人群，破坏并击倒员工。","混入人群，破壞並擊倒員工。"),18,Color.white);
        Label(new Rect(426,100,428,46),MuseumWords.Pick("Museum briefing","博物馆简报","博物館簡報"),28,Gold);
        Label(new Rect(426,146,428,46),n+MuseumWords.Pick(" of 12 guests"," / 12 位来宾"," / 12 位來賓"),20,Color.white);
        float pitch=1176f/columns;
        for(int i=0;i<n;i++){
            float x=52+(i%columns+.5f)*pitch,y=224+i/columns*124;
            MeetingFace(setup.looks[i],new Rect(x-43,y,86,86),false);
            Box(new Rect(x+23,y+1,66,24),Ink);
            Label(new Rect(x+23,y+1,66,24),i==0?MuseumWords.Pick("HOST","房主","房主"):
                MuseumWords.Pick("BOT","电脑","電腦"),14,i==0?Gold:mint);
            Label(new Rect(x-pitch/2,y+84,pitch,32),state.names[i],18,i==0?Gold:Color.white);
        }
        void BotButton(bool add,float x){
            string key=add?"More players":"Fewer players";
            int slot=System.Array.IndexOf(state.options,key);
            var rect=new Rect(x,482,240,53);
            if(slot<0){
                Box(rect,new Color(.08f,.13f,.19f));
                Label(rect,add?MuseumWords.Pick("Full","已满","已滿"):MuseumWords.Pick("Minimum 5","至少 5 人","至少 5 人"),18,Color.gray);
            }else if(Button(rect,add?MuseumWords.Pick("+ Add a bot","+ 添加电脑","+ 加入電腦"):
                MuseumWords.Pick("− Remove a bot","− 移除电脑","− 移除電腦"))&&!waiting)Send(slot);
        }
        BotButton(false,79);
        BotButton(true,336);
        Label(new Rect(64,613,1152,36),MuseumLabel("Read your private card before entering. Changing the roster or Medic setting deals new roles."),18,Color.white);
        DrawTaskOption("Practice tasks",new Rect(892,482,310,53));
        DrawTaskOption("Museum Hide and Seek (new)",new Rect(594,482,280,53),true);
        Label(new Rect(79,554,240,55),MuseumLabel("Discussion"),20,Gold);
        for(int i=0;i<3;i++){
            int seconds=i==0?45:i==1?60:90;
            DrawTaskOption(seconds+"s discussion",new Rect(336+i*293,554,280,55),setup.discussion==seconds);
        }
        if(Button(new Rect(79,657,497,72),MuseumLabel("Your secret card"))&&!waiting)privateOpen=true;
        DrawTaskOption("Enter museum",new Rect(594,657,608,72),true);
    }
}
#endif
