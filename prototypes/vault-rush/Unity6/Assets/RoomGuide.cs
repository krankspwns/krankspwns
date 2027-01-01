using System.Collections.Generic;
using System.IO;
using Newtonsoft.Json.Linq;
using UnityEngine;
using UnityEngine.Video;
using static UnityEngine.Mathf;

// The web's How to play guide (guide.js, guide.css): Play, Items and Arena topics, each with its replay.
// Words, icons and replays are packed from the web by Tools/hud/guide.cjs. Where the web scrolls long text,
// this picks the largest size that fits, so nothing is hidden on a small phone.
public partial class Encounter
{
    const bool GuideReady=true;
    bool guideOpen,guidePaused,guideBig,guideFailed;
    int guidePart,guideTopic=-1,guideAcross=6,guideDown=5;
    JArray guideBook;readonly Dictionary<string,int> guideIcons=new();
    Texture2D guideArt,guideStill;VideoPlayer guideFilm;RenderTexture guideFrame;
    readonly List<(string word,float x,float y)> guideWords=new();float guideSize,guideWide,guideTall;
    static readonly string[] GuideParts={"Play","Items","Arena"};

    void Guide(){
        if(guideBook==null){
            var o=JObject.Parse(Resources.Load<TextAsset>("HUD/guide").text);
            guideBook=(JArray)o[Touches?"touch":"desktop"];guideAcross=(int)o["across"];guideDown=(int)o["down"];
            int n=0;foreach(var i in (JArray)o["icons"])guideIcons[(string)i]=n++;
            guideArt=Resources.Load<Texture2D>("HUD/guide");
        }
        if(guideTopic<0){guidePaused=VaultOptions.Gentle;guidePart=0;ShowTopic(0);}
        paint.Front();drawn=1300;var b=paint.Bleed;paint.Put("white",b.x,b.y,b.width,b.height,Hex(0x060c1d,.78f));
        float gap=Clamp(paint.H*.018f,7,16),w=Min(940,paint.W-20),h=Min(560,paint.H*.94f),x=(paint.W-w)/2,y=(paint.H-h)/2;
        paint.Solid(x,y,w,h,22,Hex(0x0f2140));paint.Sheet("panel",x,y,w,h,22);
        float left=x+gap+1,top=y+gap+1,wide=w-2*gap-2,bar=36;
        paint.Text("How to play",left+6,top+bar/2,20,Hex(0xffe294),0,2);
        float tab=Clamp(paint.W*.11f,60,118),tabs=tab*3+8+6,tx=x+(w-tabs)/2;
        paint.Pill("lob_invite",tx,top,tabs,bar);
        for(int i=0;i<3;i++){
            float at=tx+3+i*(tab+4);bool on=i==guidePart;
            if(on){paint.Round(at,top+2,tab,bar-4,99,Hex(0xffe59a));paint.Round(at+1.5f,top+3.5f,tab-3,bar-7,99,Hex(0xffc64d));}
            paint.Text(GuideParts[i],at+tab/2,top+bar/2,14,on?Hex(0x3a2308):Hex(0xd5eaff));
            if(Hit(at,top,tab,bar)&&!on){guidePart=i;ShowTopic(0);}
        }
        if(Press("lob_roomCode","×",left+wide-bar,top,bar,bar,20)||Input.GetKeyDown(KeyCode.Escape)){CloseGuide();return;}
        float by=top+bar+gap,bh=y+h-gap-1-by,list=wide*.34f;
        var topics=(JArray)guideBook[guidePart];
        if(!guideBig){
            int cols=guidePart==1?2:1,rows=(topics.Count+cols-1)/cols;
            float space=Clamp(paint.H*.01f,3,9),cw=(list-6-(cols-1)*space)/cols,ch=(bh-6-(rows-1)*space)/rows;
            for(int i=0;i<topics.Count;i++){
                float cx=left+3+i%cols*(cw+space),cy=by+3+i/cols*(ch+space),icon=Min(ch-5,cols==2?paint.H*.07f:Clamp(paint.H*.066f,23,44));
                bool on=i==guideTopic;
                paint.Round(cx,cy,cw,ch,9,on?Hex(0x6fe6ee):Hex(0x31568a));paint.Round(cx+1,cy+1,cw-2,ch-2,8,on?Hex(0x17808f):Hex(0x16305a));
                float pad=cw*(cols==2?.05f:.06f);
                GuideIcon((string)topics[i]["icon"],cx+pad,cy+(ch-icon)/2,icon);
                paint.Text((string)topics[i]["label"],cx+pad+icon+cw*.05f,cy+ch/2,cols==2?12.5f:14,on?Color.white:Hex(0xd5eaff),0);
                if(Hit(cx,cy,cw,ch)&&!on)ShowTopic(i);
            }
        }
        float dx=guideBig?left:left+list+gap,dw=guideBig?wide:wide-list-gap,stage=guideBig?bh:bh*.58f;
        paint.Put("white",dx,by,dw,bh,Hex(0x061328,.72f));paint.Put("white",dx,by,dw,stage,Hex(0x050e20));
        // The replay keeps its shape inside the stage, as object-fit: contain does.
        bool moving=guideFilm&&guideFilm.isPrepared&&guideFilm.frame>=0;
        Texture shot=moving?guideFrame:guideStill;
        if(shot){
            float k=Min(dw/shot.width,stage/shot.height),sw=shot.width*k,sh=shot.height*k;
            paint.Picture(shot,new Rect(0,0,1,1),dx+(dw-sw)/2,by+(stage-sh)/2,sw,sh);
        }
        if(guideFailed)paint.Text("Replay unavailable",dx+dw/2,by+18,13,Hex(0xaac2d9),1,0);
        paint.Put("white",dx,by+stage-1,dw,1,Hex(0x8de7ff,.27f));
        const float round=33;
        float mx=dx+dw-round-7,zx=dx+7,cy2=by+7+round/2;
        if(!guideFailed){
            paint.Put("disc",mx,by+7,round,round,Hex(0x08192b,.86f));
            if(guidePaused)for(int i=0;i<10;i++){float q=1-i/10f;paint.Put("white",mx+12+i*1.1f,cy2-6.5f*q,1.2f,13*q,White);}
            else{paint.Put("white",mx+10.5f,cy2-6,4,12,White);paint.Put("white",mx+18.5f,cy2-6,4,12,White);}
            if(Hit(mx-4,by+3,round+8,round+8)){guidePaused=!guidePaused;PlayTopic();}
        }
        paint.Put("disc",zx,by+7,round,round,Hex(0x08192b,.86f));
        // Four corners: wide apart to grow, close together to shrink.
        float c=guideBig?4:7.5f;
        for(int i=0;i<4;i++){
            int sx=i%2*2-1,sy=i/2*2-1;float px=zx+round/2+sx*c,py=cy2+sy*c;
            paint.Put("white",sx>0?px-5:px,py-.9f,5,1.8f,White);paint.Put("white",px-.9f,sy>0?py-5:py,1.8f,5,White);
        }
        if(Hit(zx-4,by+3,round+8,round+8))guideBig=!guideBig;
        if(!guideBig)GuideText((JObject)topics[guideTopic],dx+13,by+stage+8,dw-26,bh-stage-16);
    }
    void GuideIcon(string name,float x,float y,float size){
        if(!guideArt||!guideIcons.TryGetValue(name,out int i))return;
        float u=1f/guideAcross,v=1f/guideDown;
        paint.Picture(guideArt,new Rect(i%guideAcross*u,1-(i/guideAcross+1)*v,u,v),x,y,size,size);
    }
    // Title and takeaway on one line, then the two paragraphs.
    void GuideText(JObject topic,float x,float y,float w,float h){
        string title=(string)topic["title"],tag=(string)topic["tag"];
        float head=Clamp(paint.H*.035f,18,23),used=paint.Width(title,head,2)+10;
        bool same=used+paint.Width(tag,14)<=w;
        paint.Text(title,x,y+head*.6f,head,Hex(0xffe294),0,2);
        paint.Text(tag,same?x+used:x,same?y+head*.66f:y+head*1.25f+8,14,Hex(0x78f5eb),0);
        float from=head*1.35f+(same?0:17);
        if(guideWide!=w||guideTall!=h||guideWords.Count==0){
            guideWide=w;guideTall=h;
            for(guideSize=Clamp(paint.W*.0185f,13,17);;guideSize-=.5f){
                float tall=Wrap((string)topic["body"],(string)topic["tip"],w);
                if(tall<=h-from||guideSize<=9)break;
            }
        }
        foreach(var line in guideWords)paint.Text(line.word.Substring(1),x,y+from+line.y,guideSize,line.word[0]=='1'?Hex(0xe2edff):Hex(0xbdd4f2),0,0);
    }
    float Wrap(string body,string tip,float w){
        guideWords.Clear();float line=guideSize*1.28f,at=line/2;
        foreach(var (mark,text) in new[]{("1",body),("2",tip)}){
            string so="";float len=0,space=paint.Width(" ",guideSize,0);
            foreach(string word in text.Split(' ')){
                float more=paint.Width(word,guideSize,0);
                if(so!=""&&len+space+more>w){guideWords.Add((mark+so,0,at));at+=line;so="";len=0;}
                len+=so==""?more:space+more;so=so==""?word:so+" "+word;
            }
            guideWords.Add((mark+so,0,at));at+=line+guideSize*.35f;
        }
        return at-line/2-guideSize*.35f;
    }
    void ShowTopic(int i){
        EndTopic();guideTopic=i;guideBig=false;guideFailed=false;guideWords.Clear();
        string film=(string)guideBook[guidePart][i]["film"];
        var still=Resources.Load<TextAsset>("Guide/"+film);
        if(still){guideStill=new Texture2D(2,2,TextureFormat.RGB24,false){wrapMode=TextureWrapMode.Clamp};guideStill.LoadImage(still.bytes,true);Resources.UnloadAsset(still);}
        if(!guideFilm){
            guideFilm=gameObject.AddComponent<VideoPlayer>();guideFilm.playOnAwake=false;guideFilm.isLooping=true;guideFilm.skipOnDrop=true;
            guideFilm.source=VideoSource.Url;guideFilm.renderMode=VideoRenderMode.RenderTexture;guideFilm.audioOutputMode=VideoAudioOutputMode.None;
            guideFilm.aspectRatio=VideoAspectRatio.Stretch;
            guideFilm.prepareCompleted+=p=>PlayTopic();
            guideFilm.errorReceived+=(p,why)=>{Debug.LogWarning("Guide replay: "+why);guideFailed=true;};
        }
        int fw=guideStill?guideStill.width:496,fh=guideStill?guideStill.height:280;
        guideFrame=new RenderTexture(fw,fh,0,RenderTextureFormat.ARGB32,RenderTextureReadWrite.sRGB);
        guideFilm.targetTexture=guideFrame;guideFilm.url=Path.Combine(Application.streamingAssetsPath,"Lessons",film+".mp4");
        PlayTopic();
    }
    // Paused topics stay on their still picture until they are first played.
    void PlayTopic(){
        if(!guideFilm||guideTopic<0)return;
        if(guidePaused){if(guideFilm.isPlaying)guideFilm.Pause();}
        else if(guideFilm.isPrepared)guideFilm.Play();
        else guideFilm.Prepare();
    }
    void EndTopic(){
        if(guideFilm){guideFilm.Stop();guideFilm.targetTexture=null;}
        if(guideFrame){paint.Forget(guideFrame);guideFrame.Release();Destroy(guideFrame);guideFrame=null;}
        if(guideStill){paint.Forget(guideStill);Destroy(guideStill);guideStill=null;}
        guideTopic=-1;
    }
    void CloseGuide(){EndTopic();guideOpen=guideBig=false;}
}
