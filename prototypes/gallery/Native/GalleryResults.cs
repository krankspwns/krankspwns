#if UNITY_5_3_OR_NEWER
using System.Linq;
using UnityEngine;

public sealed partial class PartyTable {
    GalleryExhibit openCase;
    int caseTab;
    Vector2 caseScroll;
    static readonly string[] caseTabs={"Verdict","Votes","True clues"};
    static readonly Color truthTint=new Color(.44f,.92f,.79f),lieTint=new Color(1,.58f,.55f);
    float galleryCardAt;
    bool galleryCardVisible,showSelected;
    Vector2 questionScroll;
    void DrawQuestion(GalleryQuestion note,float width){
        var style=new GUIStyle(GUI.skin.textArea){fontSize=18,wordWrap=true,richText=false};
        Label(new Rect(75,486,width,36),GalleryLabel("What would you ask the seller?    /    Only you")+"    "+note.Length+GalleryOf+"180",18,Gold);
        float h=Mathf.Max(111,style.CalcHeight(new GUIContent(note.Text),width-10)+24);
        questionScroll=GUI.BeginScrollView(new Rect(75,526,width+28,116),questionScroll,new Rect(0,0,width,h));
        GUI.SetNextControlName("GalleryPrivateQuestion");
        string value=GUI.TextArea(new Rect(0,0,width,h),note.Text,2*GalleryQuestion.Limit,style);
        GUI.EndScrollView();
        if(value!=note.Text){
            bool append=value.StartsWith(note.Text,System.StringComparison.Ordinal);
            note.Write(value);
            if(append)questionScroll.y=Mathf.Max(0,style.CalcHeight(new GUIContent(note.Text),width-10)-92);
        }
    }
    void DrawGalleryTimer(GalleryExhibit art,Rect bounds){
        if(art.secondsLeft<=0||!turnHints||!CanGuide||turnHint==null)return;
        Box(bounds,Ink);
        Label(bounds,art.secondsLeft+(language.index==0?"s":" 秒"),21,art.secondsLeft<=10?lieTint:Gold);
    }
    void DrawGalleryCard(GalleryExhibit art){
        var card=art.card;
        var note=art.question;
        bool editing=note?.Editable==true;
        float enter=GalleryMotion.Unseal(Time.unscaledTime-galleryCardAt,reduce);
        Box(new Rect(18,70,1244,718),Ink);
        Label(new Rect(65,86,1150,42),GalleryLabel("YOUR SECRET CARD    /    KEEP PRIVATE"),24,Gold);
        string text=GalleryText.Card(language.index,state.secret);
        if(!editing&&!string.IsNullOrWhiteSpace(note?.Text))text+="\n\n"+GalleryLabel("Your private question")+"\n"+note.Text;
        if(card?.selected>=0){
            text+="\n\n"+state.names[card.selected]+"\n"+(card.forging?GalleryText.Card(language.index,card.previews[card.selected]):
                GalleryLabel("Confirm to use your one original-clue check for this match."));
        }
        var style=new GUIStyle(GUI.skin.label){fontSize=21,wordWrap=true,richText=false,alignment=TextAnchor.UpperLeft};
        style.normal.textColor=new Color(1,1,1,enter);
        float width=card==null?1060:612;
        float viewport=editing?275:433;
        float height=Mathf.Max(viewport,style.CalcHeight(new GUIContent(text),width)+16);
        if(showSelected){privateScroll.y=height-viewport;showSelected=false;}
        if(note!=null){
            Color tint=art.privateLie?lieTint:truthTint;
            tint.a=enter;
            Box(new Rect(75,144,width,3),tint);
            Label(new Rect(75,151+8*(1-enter),width,42),art.privateLie?
                GalleryLabel("LIE TEAM    /    Lead the group to the wrong answer"):GalleryLabel("TRUTH TEAM    /    Find the correct answer"),20,tint);
        }
        privateScroll=GUI.BeginScrollView(new Rect(75,202,width+32,viewport),privateScroll,new Rect(0,0,width,height));
        GUI.Label(new Rect(0,8*(1-enter),width,height),text,style);
        GUI.EndScrollView();
        if(editing)DrawQuestion(note,width);
        if(card!=null){
            Label(new Rect(740,135,444,52),card.forging?GalleryLabel("Pick a clue to change"):GalleryLabel("Check an original clue"),22,Gold);
            for(int i=0;i<card.targets.Length;i++){
                int seat=card.targets[i];
                if(Button(new Rect(740+i%2*225,196+i/2*62,214,52),state.names[seat],card.selected==seat)&&!waiting){
                    card.Select(seat);showSelected=true;
                }
            }
            if(card.selected>=0&&Button(new Rect(740,584,440,58),card.forging?GalleryLabel("Confirm clue change"):GalleryLabel("Check original"),true)
                &&!waiting&&card.Confirm()){
                showSelected=true;Send(-2);
            }
        }
        if(Button(new Rect(465,686,350,62),GalleryLabel("Hide private card"))){
            GUI.FocusControl(null);privateOpen=false;
        }
    }
    static readonly string[] gallerySteps={"Ready","Talk","Vote","Answer"};
    void GalleryProgress(GalleryExhibit lot){
        Box(new Rect(44,69,1192,46),Ink);
        void Score(float x,string title,int points,Color team){
            Label(new Rect(x,70,140,42),GalleryLabel(title),18,team);
            for(int i=0;i<3;i++){
                Box(new Rect(x+147+i*24,84,18,15),team);
                if(i>=points)Box(new Rect(x+149+i*24,86,14,11),Ink);
            }
            Label(new Rect(x+220,70,44,42),points.ToString(),23,team);
        }
        DrawGalleryTimer(lot,new Rect(582,116,116,36));
        Score(56,"Truth Team",lot.truthPoints,truthTint);
        Score(960,"Lie Team",lot.liePoints,lieTint);
        if(lot.step==4){
            Label(new Rect(340,70,600,42),GalleryLabel("First to 3"),19,Gold);
            return;
        }
        for(int i=0;i<gallerySteps.Length;i++){
            float x=344+i*150;
            bool current=i==lot.step;
            if(current)Box(new Rect(x,74,142,36),Gold);
            if(i<lot.step)Box(new Rect(x,107,142,3),truthTint);
            Label(new Rect(x,74,142,36),(i+1)+"   "+GalleryLabel(gallerySteps[i]),18,current?Ink:i<lot.step?truthTint:Color.white);
        }
    }
    void DrawGalleryOpening(GalleryExhibit lot){
        GalleryPrivateButton();
        LoadGalleryArt();
        Box(new Rect(64,371,380,380),Gold);
        Box(new Rect(68,375,372,372),Ink);
        if(exhibits)GUI.DrawTextureWithTexCoords(new Rect(76,383,356,356),exhibits,GalleryTile(lot.tile));
        Box(new Rect(468,371,744,380),new Color(.08f,.14f,.21f));
        string badge=language.index==0?"ROUND "+lot.round.ToString("00"):"第 "+lot.round+" 回合";
        Label(new Rect(488,386,704,32),badge+"    /    "+GalleryLabel("SELLER’S CLAIM"),19,Gold);
        Label(new Rect(496,421,688,92),GalleryLabel(lot.seller),23,Color.white);
        Box(new Rect(502,525,676,5),Ink);
        if(lot.timedOpening)Box(new Rect(502,525,676*lot.OpeningFraction,5),lot.secondsLeft<=10?lieTint:Gold);
        string intro=language.index==0?"One clue is being changed. Check your team and write a private question.":
            language.index==1?"一条线索正在被篡改。查看你的队伍并写下私人问题。":"一條線索正在被篡改。查看你的隊伍並寫下私人問題。";
        Label(new Rect(496,540,688,54),intro,19,Gold);
        Label(new Rect(496,595,688,65),lot.OpeningHelp(language.index),18,Color.white);
        float stride=676f/(1+state.options.Length);
        if(Button(new Rect(502,672,stride-6,57),GalleryLabel("Private card"),true)&&!waiting){
            privateScroll=Vector2.zero;privateOpen=true;return;
        }
        for(int i=0;i<state.options.Length;i++)
            if(Button(new Rect(502+(i+1)*stride,672,stride-6,57),GalleryLabel(state.options[i]))&&!waiting){Send(i);return;}
    }
    partial void DrawGalleryPanel(ref bool handled){
        if(!privateOpen&&state.activity is GalleryExhibit progress&&progress.step>=0)GalleryProgress(progress);
        if(privateOpen&&state.refreshPrivate&&state.activity is GalleryExhibit privateArt){
            if(!galleryCardVisible){
                galleryCardAt=Time.unscaledTime;galleryCardVisible=true;
                questionScroll=Vector2.zero;showSelected=false;GUI.FocusControl(null);
            }
            handled=true;DrawGalleryCard(privateArt);return;
        }
        if(galleryCardVisible){
            galleryCardVisible=false;GUI.FocusControl(null);
        }
        if(!privateOpen&&state.activity is GalleryExhibit opening&&opening.step==0&&opening.seller!=null){
            handled=true;openCase=null;DrawGalleryOpening(opening);return;
        }
        if(!privateOpen&&state.activity is GalleryExhibit discussion&&discussion.posts!=null&&state.draft!=null){
            handled=true;openCase=null;
            DrawGalleryDiscussion(discussion);return;
        }
        if(!privateOpen&&state.activity is GalleryExhibit ballot&&ballot.locked!=null){
            handled=true;openCase=null;
            DrawGalleryBallot(ballot);return;
        }
        if(!(state.activity is GalleryExhibit art)||privateOpen||
            (art.record==null&&art.lieTeam==null)){
            openCase=null;
            return;
        }
        handled=true;
        LoadGalleryArt();
        if(art.lieTeam!=null){
            openCase=null;
            DrawGalleryTeams(art);
            GalleryPaper();
        }else DrawGalleryCase(art);
        float stride=1160f/state.options.Length;
        for(int i=0;i<state.options.Length;i++)
            if(Button(new Rect(64+i*stride,705,stride-10,60),GalleryLabel(state.options[i]),i==0)&&!waiting)Send(i);
    }
    void DrawGalleryBallot(GalleryExhibit ballot){
        GalleryPrivateButton();
        float inset=0;
        DrawIllustration(ref inset);
        DrawGalleryPosts(ballot,new Rect(234,372,625,175));
        var locks=ballot.locked;
        Box(new Rect(882,368,338,252),new Color(.08f,.14f,.21f));
        Label(new Rect(892,373,318,38),GalleryLabel("VOTED")+"    "+locks.Count(x=>x)+" / "+locks.Length,20,Gold);
        for(int i=0;i<locks.Length;i++){
            float x=896+i%2*162,y=414+i/2*33;
            Color tint=locks[i]?truthTint:Color.white;
            Box(new Rect(x,y+9,9,9),locks[i]?truthTint:new Color(.38f,.44f,.52f));
            Label(new Rect(x+14,y,139,27),state.names[i],16,tint);
        }
        string prompt=locks[0]?GalleryLabel("Vote saved. Open your private card to check it."):ballot.selection<0?
            GalleryLabel("Does the item match the seller’s claim? Choose REAL or FAKE."):GalleryLabel("You can change your choice until you confirm.");
        Label(new Rect(58,553,804,39),prompt,20,Gold);
        Label(new Rect(58,593,804,38),ballot.VoteRule(language.index),18,Color.white);
        int count=state.options.Length;
        if(locks[0]){
            Label(new Rect(64,663,count==0?1152:785,64),GalleryLabel("Waiting for the other votes"),24,Color.white);
            if(count==1&&Button(new Rect(871,656,335,75),GalleryLabel(state.options[0]))&&!waiting)Send(0);
            return;
        }
        float stride=1160f/count;
        for(int i=0;i<count;i++){
            bool picked=i==ballot.selection;
            string label=state.options[i];
            if(picked)label="Selected "+(i==0?"REAL":"FAKE");
            if(Button(new Rect(64+i*stride,656,stride-10,75),GalleryLabel(label),picked||label.StartsWith("Confirm "))&&!waiting)Send(i);
        }
    }
    void DrawGalleryTeams(GalleryExhibit art){
        if(trophy)GUI.DrawTexture(new Rect(527,382,226,226),trophy,ScaleMode.ScaleToFit);
        Label(new Rect(452,610,376,52),GalleryLabel(art.caption),20,Gold);
        for(int side=0;side<2;side++){
            bool lie=side==1;
            float x=lie?835:65;
            Color tint=lie?lieTint:truthTint;
            Box(new Rect(x,368,380,310),new Color(.08f,.14f,.21f));
            Label(new Rect(x,377,380,36),lie?GalleryLabel("Lie Team"):GalleryLabel("Truth Team"),24,tint);
            Label(new Rect(x,413,380,28),lie?GalleryLabel("Sell the lie"):GalleryLabel("Find the truth"),17,Color.white);
            int row=0;
            for(int i=0;i<state.names.Length;i++){
                if(art.lieTeam[i]!=lie)continue;
                Label(new Rect(x,445+row++*28,380,28),state.names[i],19,i==0?Gold:Color.white);
            }
        }
    }
    void DrawGalleryCase(GalleryExhibit art){
        if(openCase!=art){
            openCase=art;caseTab=0;caseScroll=Vector2.zero;
        }
        var record=art.record;
        Color tint=art.verdict==true?truthTint:lieTint;
        Box(new Rect(66,366,292,292),tint);
        if(exhibits)GUI.DrawTextureWithTexCoords(new Rect(70,370,284,284),exhibits,
            new Rect(art.tile%4*.25f,(1-art.tile/4)*.5f,.25f,.5f));
        var pose=GalleryPose(art.verdict==true,!state.phase.EndsWith("    /    reveal"));
        GalleryStamp(pose,art.verdict==true);
        Label(new Rect(54,657,316,36),GalleryLabel(art.caption),Mathf.RoundToInt(21*(1+.12f*pose.point)),
            Color.Lerp(Gold,Color.white,pose.point));
        for(int i=0;i<caseTabs.Length;i++)
            if(Button(new Rect(390+i*276,367,266,43),GalleryLabel(caseTabs[i]),caseTab==i)&&caseTab!=i){
                caseTab=i;caseScroll=Vector2.zero;
            }
        if(caseTab==1){
            int row=0;
            foreach(var choice in new[]{"REAL","FAKE","MISSED"}){
                var group=state.names.Where((_,i)=>record.votes[i]==choice).ToArray();
                if(group.Length==0)continue;
                float y=428+row++*85;
                Box(new Rect(390,y,818,78),new Color(.08f,.14f,.21f));
                Label(new Rect(390,y,188,78),GalleryLabel(choice)+"  ("+group.Length+")",20,
                    choice=="REAL"?truthTint:choice=="FAKE"?lieTint:Gold);
                Label(new Rect(580,y,615,78),string.Join(", ",group),19,Color.white);
            }
            return;
        }
        var style=new GUIStyle(GUI.skin.label){fontSize=19,wordWrap=true,richText=false,alignment=TextAnchor.UpperLeft};
        float top=0;bool unseal=false;
        void Line(string text,Color c,bool draw){
            float height=style.CalcHeight(new GUIContent(text),780)+9;
            if(draw){
                if(unseal)c.a*=pose.clue;
                style.normal.textColor=c;
                GUI.Label(new Rect(0,top+(unseal?8*(1-pose.clue):0),780,height),text,style);
            }
            top+=height;
        }
        void Content(bool draw){
            top=0;unseal=false;
            if(caseTab==0){
                Line(GalleryLabel(record.explanation),Color.white,draw);
                Line(GalleryLabel("Group answer")+"    "+(record.approvals>=record.required?GalleryLabel("REAL"):GalleryLabel("FAKE"))+"    /    "+
                    record.approvals+GalleryOf+state.names.Length+ " "+GalleryLabel("voted real")+"    /    "+record.required+" "+GalleryLabel("needed"),Gold,draw);
                unseal=true;
                int i=record.changed;
                Line(GalleryLabel("Changed clue")+"    /    "+state.names[i]+"    /    "+GalleryLabel(record.sources[i]),lieTint,draw);
                Line(GalleryLabel("Received")+"    "+GalleryLabel(record.received[i]),Color.white,draw);
                Line(GalleryLabel("Original")+"    "+GalleryLabel(record.originals[i]),truthTint,draw);
                Line(GalleryLabel("The recipient could belong to either team."),Gold,draw);
            }else for(int i=0;i<state.names.Length;i++){
                Line(state.names[i]+"    /    "+GalleryLabel(record.sources[i])+(record.changed==i?"    /    "+GalleryLabel("Changed clue"):""),Gold,draw);
                Line(GalleryLabel(record.originals[i]),truthTint,draw);
                if(record.claims[i]!=null)Line(GalleryLabel("Claim")+"    "+GalleryText.Claim(language.index,i,record.claims[i]),Color.white,draw);
                top+=14;
            }
        }
        Content(false);
        caseScroll=GUI.BeginScrollView(new Rect(395,427,817,258),caseScroll,new Rect(0,0,785,Mathf.Max(top,258)));
        Content(true);
        GUI.EndScrollView();
    }
}
#endif
