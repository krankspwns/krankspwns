#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    void GalleryPrivateButton(){
        if(!waiting&&Button(new Rect(1000,16,235,49),GalleryLabel("Private card"))){
            privateScroll=Vector2.zero;privateOpen=true;
        }
    }
    void DrawGalleryPosts(GalleryExhibit art,Rect area){
        var style=new GUIStyle(GUI.skin.label){fontSize=18,wordWrap=true,richText=false,alignment=TextAnchor.UpperLeft};
        style.normal.textColor=Color.white;
        float width=area.width-30;
        float Height(string text)=>Mathf.Max(26,style.CalcHeight(new GUIContent(text),width-24)+6);
        string seller=GalleryLabel(art.seller);
        float head=Height(seller)+38;
        float height=head;
        foreach(var post in art.posts)height+=Height(post.Body(language.index))+42;
        scroll=GUI.BeginScrollView(area,scroll,new Rect(0,0,width,Mathf.Max(height,area.height)));
        Label(new Rect(0,0,width,29),GalleryLabel("SELLER’S CLAIM")+"    /    "+art.posts.Length+" "+GalleryLabel("PUBLIC CLAIMS"),17,Gold);
        GUI.Label(new Rect(12,32,width-24,head-38),seller,style);
        float y=head;
        foreach(var post in art.posts){
            float h=Height(post.Body(language.index));
            Box(new Rect(0,y,width,h+36),post.seat==0?new Color(.12f,.25f,.34f):new Color(.08f,.14f,.21f));
            Label(new Rect(8,y,164,32),state.names[post.seat],18,Gold);
            Color color=post.opinion=="REAL"?truthTint:post.opinion=="FAKE"?lieTint:Color.white;
            Label(new Rect(width-152,y,145,32),GalleryLabel(post.opinion),17,color);
            GUI.Label(new Rect(12,y+31,width-24,h),post.Body(language.index),style);
            y+=h+42;
        }
        GUI.EndScrollView();
    }
    Vector2 claimScroll;
    void DrawClaimEditor(){
        const float width=395;
        var style=new GUIStyle(GUI.skin.textArea){fontSize=17,richText=false,wordWrap=true};
        if(tableFont)style.font=tableFont;
        float Height(string text)=>Mathf.Max(105,style.CalcHeight(new GUIContent(text),width-10)+18);
        float height=Height(state.draft);
        if(state.draft.Length==0)claimScroll=Vector2.zero;
        claimScroll=GUI.BeginScrollView(new Rect(787,412,420,105),claimScroll,new Rect(0,0,width,height));
        GUI.SetNextControlName("GalleryClaim");
        string value=GUI.TextArea(new Rect(0,0,width,height),state.draft,state.draftLimit*2,style);
        GUI.EndScrollView();
        value=PartyText.Limit(value,state.draftLimit,out int used);
        if(value.Length>state.draft.Length&&value.StartsWith(state.draft,System.StringComparison.Ordinal))
            claimScroll.y=Height(value)-105;
        state.draft=value;
        Label(new Rect(787,518,420,28),GalleryLabel("Your opinion")+"    /    "+used+GalleryOf+state.draftLimit,16,Color.white);
    }
    void DrawGalleryDiscussion(GalleryExhibit art){
        GalleryPrivateButton();
        float inset=0;
        DrawIllustration(ref inset);
        DrawGalleryPosts(art,new Rect(195,369,556,386));
        Label(new Rect(42,518,148,144),GalleryLabel("Claims can be lies. They are not votes."),17,Gold);
        Box(new Rect(770,367,455,395),new Color(.08f,.14f,.21f));
        string heading=art.notice??(art.posted?"Update your claim":"Your public claim");
        Label(new Rect(780,372,435,35),GalleryLabel(heading),18,art.notice==null?Gold:lieTint);
        if(art.extended)Label(new Rect(38,669,152,64),GalleryLabel("Extra time added"),17,truthTint);
        DrawClaimEditor();
        for(int i=0;i<3;i++){
            if(Button(new Rect(787+i*142,549,136,43),GalleryLabel(state.options[i]),i==art.opinion)&&!waiting)Send(i);
        }
        var share=new Rect(787,600,420,45);
        if(art.editSeconds>0){
            Box(share,Ink);
            Label(share,GalleryLabel("Update claim")+"    /    "+art.editSeconds+(language.index==0?"s":" 秒"),18,Gold);
        }else if(Button(share,GalleryLabel(state.options[3]),true)&&!waiting)Send(3);
        for(int i=4;i<state.options.Length;i++){
            int j=i-4;
            var bounds=j==0?new Rect(787,654,420,43):new Rect(787+(j-1)*213,705,207,43);
            if(Button(bounds,GalleryLabel(state.options[i]))&&!waiting)Send(i);
        }
    }
}
#endif
