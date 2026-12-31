#if UNITY_5_3_OR_NEWER
using System.Linq;
using UnityEngine;

public sealed partial class PartyTable {
    GalleryExhibit openCase;
    int caseTab;
    Vector2 caseScroll;
    static readonly string[] caseTabs={"Verdict","Votes","True clues"};
    static readonly Color truthTint=new Color(.44f,.92f,.79f),lieTint=new Color(1,.58f,.55f);
    void DrawGalleryCard(GalleryDossier card){
        Box(new Rect(18,70,1244,718),Ink);
        Label(new Rect(65,86,1150,42),"YOUR SECRET CARD    /    KEEP PRIVATE",24,Gold);
        string text=state.secret;
        if(card?.selected>=0){
            text+="\n\n"+state.names[card.selected]+"\n"+(card.forging?card.previews[card.selected]:
                "Confirm to use your one original-clue check for this match.");
        }
        var style=new GUIStyle(GUI.skin.label){fontSize=21,wordWrap=true,richText=false,alignment=TextAnchor.UpperLeft};
        style.normal.textColor=Color.white;
        float width=card==null?1060:612;
        float height=Mathf.Max(490,style.CalcHeight(new GUIContent(text),width)+16);
        privateScroll=GUI.BeginScrollView(new Rect(75,148,width+32,490),privateScroll,new Rect(0,0,width,height));
        GUI.Label(new Rect(0,0,width,height),text,style);
        GUI.EndScrollView();
        if(card!=null){
            Label(new Rect(740,135,444,52),card.forging?"Pick a clue to change":"Check an original clue",22,Gold);
            for(int i=0;i<card.targets.Length;i++){
                int seat=card.targets[i];
                if(Button(new Rect(740+i%2*225,196+i/2*62,214,52),state.names[seat],card.selected==seat)&&!waiting){
                    card.Select(seat);privateScroll=Vector2.zero;
                }
            }
            if(card.selected>=0&&Button(new Rect(740,584,440,58),card.forging?"Confirm clue change":"Check original",true)
                &&!waiting&&card.Confirm()){
                privateScroll=Vector2.zero;Send(-2);
            }
        }
        if(Button(new Rect(465,686,350,62),"Hide private card"))privateOpen=false;
    }
    partial void DrawGalleryPanel(ref bool handled){
        if(privateOpen&&state.refreshPrivate&&state.activity is GalleryExhibit privateArt){
            handled=true;DrawGalleryCard(privateArt.card);return;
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
        }else DrawGalleryCase(art);
        float stride=1160f/state.options.Length;
        for(int i=0;i<state.options.Length;i++)
            if(Button(new Rect(64+i*stride,705,stride-10,60),state.options[i],i==0)&&!waiting)Send(i);
    }
    void DrawGalleryBallot(GalleryExhibit ballot){
        if(!waiting&&Button(new Rect(1000,16,235,49),"Private card")){
            privateScroll=Vector2.zero;privateOpen=true;return;
        }
        float inset=0;
        DrawIllustration(ref inset);
        var style=new GUIStyle(GUI.skin.label){fontSize=20,wordWrap=true,richText=false,alignment=TextAnchor.UpperLeft};
        style.normal.textColor=Color.white;
        float height=Mathf.Max(175,style.CalcHeight(new GUIContent(state.detail),595)+12);
        scroll=GUI.BeginScrollView(new Rect(234,372,625,175),scroll,new Rect(0,0,595,height));
        GUI.Label(new Rect(0,0,595,height),state.detail,style);
        GUI.EndScrollView();
        var locks=ballot.locked;
        Box(new Rect(882,368,338,252),new Color(.08f,.14f,.21f));
        Label(new Rect(892,373,318,38),"VOTED    "+locks.Count(x=>x)+" / "+locks.Length,20,Gold);
        for(int i=0;i<locks.Length;i++){
            float x=896+i%2*162,y=414+i/2*33;
            Color tint=locks[i]?truthTint:Color.white;
            Box(new Rect(x,y+9,9,9),locks[i]?truthTint:new Color(.38f,.44f,.52f));
            Label(new Rect(x+14,y,139,27),state.names[i],16,tint);
        }
        string prompt=locks[0]?"Vote saved. Open your private card to check it.":ballot.selection<0?
            "Does the item match the seller’s claim? Choose REAL or FAKE.":"You can change your choice until you confirm.";
        Label(new Rect(58,563,804,56),prompt,21,Gold);
        int count=state.options.Length;
        if(count==0){
            Label(new Rect(64,662,1152,64),"Waiting for the other votes",24,Color.white);
            return;
        }
        float stride=1160f/count;
        for(int i=0;i<count;i++){
            bool picked=i==ballot.selection;
            string label=state.options[i];
            if(picked)label="Selected "+(i==0?"REAL":"FAKE");
            if(Button(new Rect(64+i*stride,656,stride-10,75),label,picked||label.StartsWith("Confirm "))&&!waiting)Send(i);
        }
    }
    void DrawGalleryTeams(GalleryExhibit art){
        if(trophy)GUI.DrawTexture(new Rect(527,382,226,226),trophy,ScaleMode.ScaleToFit);
        Label(new Rect(452,610,376,52),art.caption,20,Gold);
        for(int side=0;side<2;side++){
            bool lie=side==1;
            float x=lie?835:65;
            Color tint=lie?lieTint:truthTint;
            Box(new Rect(x,368,380,310),new Color(.08f,.14f,.21f));
            Label(new Rect(x,377,380,36),lie?"Lie Team":"Truth Team",24,tint);
            Label(new Rect(x,413,380,28),lie?"Sell the lie":"Find the truth",17,Color.white);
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
        Box(new Rect(70,598,284,56),Ink);
        Label(new Rect(70,598,284,56),art.verdict==true?"REAL":"FAKE",29,tint);
        Label(new Rect(64,657,296,36),art.caption,21,Gold);
        for(int i=0;i<caseTabs.Length;i++)
            if(Button(new Rect(390+i*276,367,266,43),caseTabs[i],caseTab==i)&&caseTab!=i){
                caseTab=i;caseScroll=Vector2.zero;
            }
        if(caseTab==1){
            int row=0;
            foreach(var choice in new[]{"REAL","FAKE","MISSED"}){
                var group=state.names.Where((_,i)=>record.votes[i]==choice).ToArray();
                if(group.Length==0)continue;
                float y=428+row++*85;
                Box(new Rect(390,y,818,78),new Color(.08f,.14f,.21f));
                Label(new Rect(390,y,188,78),choice+"  ("+group.Length+")",20,
                    choice=="REAL"?truthTint:choice=="FAKE"?lieTint:Gold);
                Label(new Rect(580,y,615,78),string.Join(", ",group),19,Color.white);
            }
            return;
        }
        var style=new GUIStyle(GUI.skin.label){fontSize=19,wordWrap=true,richText=false,alignment=TextAnchor.UpperLeft};
        float top=0;
        void Line(string text,Color c,bool draw){
            float height=style.CalcHeight(new GUIContent(text),780)+9;
            if(draw){
                style.normal.textColor=c;
                GUI.Label(new Rect(0,top,780,height),text,style);
            }
            top+=height;
        }
        void Content(bool draw){
            top=0;
            if(caseTab==0){
                Line(record.explanation,Color.white,draw);
                Line("Group answer    "+(record.approvals>=record.required?"REAL":"FAKE")+"    /    "+
                    record.approvals+" of "+state.names.Length+" voted real    /    "+record.required+" needed",Gold,draw);
                int i=record.changed;
                Line("Changed clue    /    "+state.names[i]+"    /    "+record.sources[i],lieTint,draw);
                Line("Received    "+record.received[i],Color.white,draw);
                Line("Original    "+record.originals[i],truthTint,draw);
                Line("The recipient could belong to either team.",Gold,draw);
            }else for(int i=0;i<state.names.Length;i++){
                Line(state.names[i]+"    /    "+record.sources[i]+(record.changed==i?"    /    Changed clue":""),Gold,draw);
                Line(record.originals[i],truthTint,draw);
                if(record.claims[i]!=null)Line("Claim    "+record.claims[i],Color.white,draw);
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
