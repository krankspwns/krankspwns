#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEngine;

// The session scoreboard as a 1080 by 1920 picture (scoreboardImage in src/players.js). A phone opens its share sheet,
// where Instagram is listed. A computer saves the picture.
public sealed partial class PartyTable {
    bool storyWanted;
    List<Score> storyList;List<(string name,int icon,int ink,List<Score> who,string value)> storyAwards;int storyRounds;
#if UNITY_IOS&&!UNITY_EDITOR
    [System.Runtime.InteropServices.DllImport("__Internal")] static extern void CrownSharePicture(string path);
#endif
    // Painted at the end of a frame's drawing, in as many screen-high strips as it needs.
    void ShareStory(){
        if(!storyWanted||Event.current.type!=EventType.Repaint||storyList==null)return;
        storyWanted=false;
        try{
            var picture=StoryPicture();byte[] png=picture.EncodeToPNG();Destroy(picture);
            SendStory(png);
        }catch(Exception e){Debug.LogWarning("Scoreboard picture: "+e.Message);Toast("Could not make the image. Take a screenshot instead.");}
    }
    void SendStory(byte[] png){
#if UNITY_IOS&&!UNITY_EDITOR
        string path=Path.Combine(Application.temporaryCachePath,"crown-clash-scoreboard.png");File.WriteAllBytes(path,png);CrownSharePicture(path);
#elif UNITY_ANDROID&&!UNITY_EDITOR
        using var player=new AndroidJavaClass("com.unity3d.player.UnityPlayer");using var activity=player.GetStatic<AndroidJavaObject>("currentActivity");
        using var resolver=activity.Call<AndroidJavaObject>("getContentResolver");using var values=new AndroidJavaObject("android.content.ContentValues");
        values.Call("put","_display_name","crown-clash-scoreboard-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".png");values.Call("put","mime_type","image/png");
        using var media=new AndroidJavaClass("android.provider.MediaStore$Images$Media");using var all=media.GetStatic<AndroidJavaObject>("EXTERNAL_CONTENT_URI");
        using var uri=resolver.Call<AndroidJavaObject>("insert",all,values);
        if(uri==null)throw new IOException("no picture store");
        using(var stream=resolver.Call<AndroidJavaObject>("openOutputStream",uri)){stream.Call("write",(object)Array.ConvertAll(png,v=>(sbyte)v));stream.Call("close");}
        using var intent=new AndroidJavaObject("android.content.Intent","android.intent.action.SEND");
        intent.Call<AndroidJavaObject>("setType","image/png").Dispose();intent.Call<AndroidJavaObject>("putExtra","android.intent.extra.STREAM",uri).Dispose();intent.Call<AndroidJavaObject>("addFlags",1).Dispose();
        using var kind=new AndroidJavaClass("android.content.Intent");using var chooser=kind.CallStatic<AndroidJavaObject>("createChooser",intent,"Crown Clash");activity.Call("startActivity",chooser);
#else
        string folder=Environment.GetEnvironmentVariable("CROWN_PICTURES");
        if(string.IsNullOrEmpty(folder))folder=Environment.GetFolderPath(Environment.SpecialFolder.MyPictures);
        string path=Path.Combine(folder,"crown-clash-scoreboard-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".png");
        File.WriteAllBytes(path,png);Toast("Image saved. Add it to your Instagram Story.");
#endif
    }
    Texture2D StoryPicture(){
        // Never larger than the window, so lettering is drawn at its own size.
        float k=Mathf.Min(1,Screen.width/1080f);int w=Mathf.RoundToInt(1080*k),h=Mathf.RoundToInt(1920*k),page=Mathf.Min(h,Screen.height);
        var into=RenderTexture.GetTemporary(Screen.width,Screen.height,0,RenderTextureFormat.ARGB32,RenderTextureReadWrite.sRGB);
        var picture=new Texture2D(w,h,TextureFormat.RGB24,false);var was=RenderTexture.active;var matrix=GUI.matrix;int step=textStep;bool usable=GUI.enabled;var tint=GUI.color;
        try{
            // An open dialog dims what lies under it. The picture is not under it.
            textStep=0;GUI.enabled=true;GUI.color=Color.white;
            for(int top=0;top<h;top+=page){
                int part=Mathf.Min(page,h-top);
                RenderTexture.active=into;GL.Clear(true,true,Paint(0x0a0f22));
                GUI.matrix=Matrix4x4.TRS(new Vector3(0,-top,0),Quaternion.identity,new Vector3(k,k,1));
                PaintStory();
                picture.ReadPixels(new Rect(0,Screen.height-part,w,part),0,h-top-part,false);
            }
            picture.Apply();
        }finally{textStep=step;GUI.enabled=usable;GUI.color=tint;GUI.matrix=matrix;RenderTexture.active=was;RenderTexture.ReleaseTemporary(into);}
        return picture;
    }
    void PaintStory(){
        const float W=1080;var list=storyList;
        GUI.DrawTexture(new Rect(0,0,W,1920),StoryNight());
        float rowH=Mathf.Min(150,Mathf.Floor((list.Count>6?940f:820f)/Mathf.Max(1,list.Count))),block=250+(storyAwards.Count>0?330:40)+30+list.Count*rowH,top=Mathf.Max(120,Mathf.Round((1700-block)/2));
        Words(new Rect(0,top+8,W,44),"C  R  O  W  N    C  L  A  S  H",32,0xf0d690);
        Words(new Rect(40,top+62,1000,112),"Session Scoreboard",92,0xffe08a);
        string played=Say(storyRounds==1?"1 round played":storyRounds+" rounds played"),line=(Table!=null?Say("Room")+" "+Table.Text("code")+"  ·  ":"")+played+"  ·  "+DateTime.Now.ToShortDateString();
        verbatim=true;Words(new Rect(50,top+186,980,48),line,34,0xb9bccb);verbatim=false;
        float y=top+280;
        if(storyAwards.Count>0){
            float gap=24,cw=(W-120-gap*(storyAwards.Count-1))/storyAwards.Count;
            for(int i=0;i<storyAwards.Count;i++){
                var a=storyAwards[i];var r=new Rect(60+i*(cw+gap),y,cw,270);Fill(r,a.ink,32,.6f);Fill(new Rect(r.x+2.5f,r.y+2.5f,cw-5,265),Blend(0x171d38,a.ink,.1f),30);
                CrownIcon(new Rect(r.xMax-70,r.y+14,56,56),a.icon);
                for(int j=0;j<a.who.Count;j++)StoryFace(r.center.x+(j-(a.who.Count-1)/2f)*80,y+82,104,a.who[j]);
                Words(new Rect(r.x+12,y+148,cw-24,34),Say(a.name).ToUpperInvariant(),24,a.ink);
                verbatim=true;Words(new Rect(r.x+12,y+178,cw-24,48),string.Join(" & ",a.who.Select(e=>e.name)),36,0xffffff);verbatim=false;
                Words(new Rect(r.x+12,y+222,cw-24,40),a.value,30,0xc3c6d3);
            }
            y+=330;
        }else y+=40;
        bool purse=list[0].crowns>=0;float[] cols=purse?new[]{600f,718,838,958}:new[]{680f,820,958};
        string[] heads={"Wins",DrinkMode?"Drinks":"Penalty","Calls","C"};
        Words(new Rect(236,y-26,200,32),Say("Player").ToUpperInvariant(),22,0x8f95aa,TextAnchor.MiddleLeft);
        for(int i=0;i<cols.Length;i++)Words(new Rect(cols[i]-60,y-26,120,32),Say(heads[i]).ToUpperInvariant(),22,0x8f95aa);
        float spare=top+block+40;
        if(1690-spare>260){int big=Mathf.RoundToInt(Mathf.Min(380,1690-spare));Words(new Rect(0,1700-big*1.2f,340,big*1.2f),"♠",big,0x1a2034);Words(new Rect(750,1700-big*1.2f,340,big*1.2f),"♣",big,0x1a2034);}
        y+=26;int[] medal={0xffcf40,0xcfd6e6,0xd99a63};
        for(int i=0;i<list.Count;i++){
            var e=list[i];float high=rowH-12;var r=new Rect(50,y+i*rowH,980,high);bool first=e.rank==1&&storyRounds>0,place=e.rank<=3&&storyRounds>0;
            bool mine=Table!=null?e.person.Text("id")==Table.Text("meId"):e.seat==0;
            if(mine)Fill(new Rect(r.x-3,r.y-3,986,high+6),0xe0b840,27);
            Fill(r,first?0x4a4038:0x202844,24);
            float d=Mathf.Min(56,high*.62f);Fill(new Rect(102-d/2,r.center.y-d/2,d,d),place?medal[e.rank-1]:0x343c58,d/2);Words(new Rect(62,r.y,80,high),e.rank.ToString(),Mathf.RoundToInt(d*.5f),place?0x1a1407:0xffffff);
            StoryFace(180,r.center.y,Mathf.Min(76,high*.78f),e);
            verbatim=true;Words(new Rect(236,r.y,purse?306:380,high),e.name,Mathf.RoundToInt(Mathf.Min(40,high*.46f)),0xffffff,TextAnchor.MiddleLeft);verbatim=false;
            string[] v={e.wins.ToString(),e.pen.ToString(),e.hits+"/"+e.calls,e.crowns.ToString()};
            for(int c=0;c<cols.Length;c++)Words(new Rect(cols[c]-58,r.y,116,high),v[c],Mathf.RoundToInt(Mathf.Min(42,high*.48f)),c==3?0xffd56b:0xffffff);
        }
        var logo=CrownArt("AppIcon");if(logo)GUI.DrawTexture(new Rect(306,1754,92,92),logo,ScaleMode.ScaleToFit,true,0,Color.white,0,20);
        Words(new Rect(426,1766,440,44),"Play Crown Clash",34,0xffffff,TextAnchor.MiddleLeft);
        verbatim=true;Words(new Rect(426,1806,440,38),"krankspwns.vercel.app",28,0xe2c67c,TextAnchor.MiddleLeft);verbatim=false;
    }
    void StoryFace(float x,float y,float size,Score e){if(e.person!=null)PersonFace(x,y,size,e.person);else Portrait(x,y,size,e.seat);}
    Texture2D storyNight;
    // Stored twice darkened: this canvas brightens a picture made in code once when it reads it and once when it writes it.
    // Deep navy with a gold glow from the top, mixed here so the dark shades stay smooth.
    Texture2D StoryNight(){
        if(storyNight)return storyNight;
        const int w=135,h=240;storyNight=new Texture2D(w,h,TextureFormat.RGBAHalf,false,true){wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
        for(int y=0;y<h;y++)for(int x=0;x<w;x++){
            var c=Color.Lerp(TextInk(0x18213f),TextInk(0x0a0f22),y/(h-1f));float d=new Vector2(x*8-540,y*8-260).magnitude/760;
            var ink=Color.Lerp(c,TextInk(0xffcf40),.3f*Mathf.Clamp01(1-d)).linear;
            storyNight.SetPixel(x,h-1-y,GuiTone.Plain?ink:ink.linear);
        }
        storyNight.Apply();return storyNight;
    }
    static int Blend(int a,int b,float k){int M(int s)=>Mathf.RoundToInt(Mathf.Lerp(a>>s&255,b>>s&255,k))<<s;return M(16)|M(8)|M(0);}
}
#endif
