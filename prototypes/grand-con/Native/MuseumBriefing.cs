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
        Label(new Rect(72,102,1136,48),MuseumWords.Pick(state.phase,"博物馆简报    /    "+setup.looks.Length+" 人","博物館簡報    /    "+setup.looks.Length+" 人"),29,Gold);
        Label(new Rect(72,151,1136,44),MuseumLabel("Read your private card before entering. Changing the roster or Medic setting deals new roles."),19,Color.white);
        int n=setup.looks.Length,columns=Mathf.Min(6,n);
        float pitch=1176f/columns;
        for(int i=0;i<n;i++){
            float x=52+(i%columns+.5f)*pitch,y=224+i/columns*124;
            MeetingFace(setup.looks[i],new Rect(x-43,y,86,86),false);
            Label(new Rect(x-pitch/2,y+84,pitch,32),state.names[i],18,i==0?Gold:Color.white);
        }
        DrawTaskOption("Fewer players",new Rect(79,482,240,53));
        DrawTaskOption("More players",new Rect(336,482,240,53));
        DrawTaskOption(setup.medic?"Disable medic":"Enable medic",new Rect(594,482,260,53));
        DrawTaskOption("Practice tasks",new Rect(872,482,330,53));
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
