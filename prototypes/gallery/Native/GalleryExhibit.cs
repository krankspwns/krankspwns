#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Snapshot only settled information. Never retain a reference to the live claim or vote arrays.
sealed class GalleryCase {
    public string explanation;
    public int approvals,required,changed;
    public string[] sources,originals,received,claims,votes;
}

sealed class GalleryPost {
    public readonly int seat;
    public readonly string text,opinion;
    int shownLanguage;
    string shownText;
    public string Body(int language){
        if(language==0||seat==0)return text;
        if(language!=shownLanguage){
            shownText=GalleryText.Claim(language,seat,text);
            shownLanguage=language;
        }
        return shownText;
    }
    public GalleryPost(int seat,string text,string opinion){
        this.seat=seat;this.text=text;this.opinion=opinion;
    }
}

// The local card is drawn only inside the private panel. Results never contain a card.
sealed partial class GalleryExhibit {
    // Store points with the exhibit so browsing old cases shows the score at that verdict.
    public readonly int truthPoints,liePoints,step;
    public readonly int tile;
    public readonly string caption;
    public readonly bool? verdict;
    internal GalleryDossier card;
    [System.NonSerialized] internal GalleryQuestion question;
    [System.NonSerialized] internal bool privateLie;
    public GalleryCase record;
    public bool[] lieTeam;
    public bool[] locked;
    public int selection=-1,opinion,required,editSeconds,secondsLeft;
    public bool extended,posted;
    public string VoteRule(int language)=>language switch{
        1=>"至少 "+required+" 票真品才算真品。平票或票数不足都算赝品。",
        2=>"至少 "+required+" 票真品才算真品。平票或票數不足都算贋品。",
        _=>"REAL needs "+required+" votes. Ties count as FAKE. Missed votes add nothing."
    };
    public string notice,seller;
    public int round;
    public string Countdown=>secondsLeft>0?$"{secondsLeft/60}:{secondsLeft%60:00}":"";
    public bool Urgent=>secondsLeft>0&&secondsLeft<=10;
    public bool timedOpening;
    public float OpeningFraction=>timedOpening?System.Math.Max(0,System.Math.Min(30,secondsLeft))/30f:0;
    public string OpeningHelp(int language){
        if(timedOpening)return language switch{
            1=>"30 秒后发放线索。如果没人选择，系统将自动选择一条线索。",
            2=>"30 秒後發放線索。如果沒人選擇，系統將自動選擇一條線索。",
            _=>"Clues arrive when the 30 seconds end. If no one chooses a clue, the game picks one."
        };
        return language switch{
            1=>"打开私密卡，选择并确认要更改的线索。确认后立即发放线索。",
            2=>"打開私密卡，選擇並確認要更改的線索。確認後立即發放線索。",
            _=>"Open your private card to choose a clue to change. Everyone gets their clue when you confirm."
        };
    }
    public GalleryPost[] posts;
    public GalleryExhibit(int tile,string caption,bool? verdict=null,int truthPoints=0,int liePoints=0,int step=-1){
        this.truthPoints=truthPoints;this.liePoints=liePoints;this.step=step;
        this.tile=tile;this.caption=caption;this.verdict=verdict;
    }
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyTable {
    Texture2D exhibits,invitation,trophy;
    void LoadGalleryArt(){
        if(!exhibits){
            exhibits=Resources.Load<Texture2D>("Gallery/lots");
            invitation=Resources.Load<Texture2D>("Gallery/gallery");
            trophy=Resources.Load<Texture2D>("Gallery/trophy");
        }
    }
    static Rect GalleryTile(int i)=>new Rect(i%4*.25f,(1-i/4)*.5f,.25f,.5f);
    partial void DrawIllustration(ref float inset){
        if(!(state.activity is GalleryExhibit exhibit))return;
        LoadGalleryArt();
        int i=exhibit.tile;
        Texture2D image=i==-1?invitation:i==-2?trophy:exhibits;
        if(!image)return;
        float size=state.draft==null?146:93;
        float width=i==-1?size*1.77f:size;
        inset=width+38;
        float progress=reduce?1:Mathf.SmoothStep(0,1,Mathf.Clamp01((Time.time-changed)/.42f));
        float w=width*(.86f+.14f*progress);
        float left=64+(width-w)*.5f;
        Color trim=exhibit.verdict==null?Gold:exhibit.verdict.Value?new Color(.37f,.92f,.77f):new Color(1,.49f,.4f);
        Box(new Rect(left-5,366,w+10,size+10),trim);
        Box(new Rect(left-3,368,w+6,size+6),Ink);
        // Unity texture coordinates start at the lower left. The web atlas starts at the top.
        Rect uv=i<0?new Rect(0,0,1,1):GalleryTile(i);
        GUI.color=Color.white;
        GUI.DrawTextureWithTexCoords(new Rect(left,371,w,size),image,uv);
        if(exhibit.verdict!=null){
            float scale=reduce?1:Mathf.Clamp01((progress-.55f)/.45f);
            if(scale>0){
                Box(new Rect(64,371+size-32,width,32),Ink);
                Label(new Rect(64,371+size-32,width,32),exhibit.verdict.Value?GalleryLabel("REAL"):GalleryLabel("FAKE"),Mathf.RoundToInt(21*scale)+1,trim);
            }
        }
        Label(new Rect(47,378+size,width+34,26),GalleryLabel(exhibit.caption),15,trim);
    }
}
#endif
