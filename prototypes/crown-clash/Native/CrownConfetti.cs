#if UNITY_5_3_OR_NEWER
using UnityEngine;

// The web's paper burst (app.js burstConfetti): when everyone is ready, and when you win the round.
public sealed partial class PartyTable {
    struct Scrap { public float x,y,vx,vy,w,h,turn,spin,flip,flap,sway,wait; public int color; public bool star; }
    const float ScrapLife=5.1f;
    static readonly int[] ScrapInks={0xffd666,0xf5b941,0xffecaa,0xffffff,0x6fcf97,0xff8080,0x7aaaff,0xbe8cff};
    readonly Scrap[] scraps=new Scrap[84];
    float scrapAt=-10,scrapLast;
    long scrapReady;
    void BurstConfetti(){
        if(reduce)return;
        scrapAt=scrapLast=Time.unscaledTime;
        for(int i=0;i<scraps.Length;i++){
            float R()=>Random.value;
            int from=i%3;
            float aim=from==0?-1.05f-R()*.5f:from==1?-Mathf.PI+1.05f+R()*.5f:1.57f+(R()-.5f)*.6f,force=from<2?13+R()*9:2+R()*4;
            scraps[i]=new Scrap{x=from==0?-10:from==1?854:844*(.2f+R()*.6f),y=from<2?390*.82f:-20,vx=Mathf.Cos(aim)*force,vy=Mathf.Sin(aim)*force,
                w=8+R()*6,h=5+R()*4,turn=R()*6.28f,spin=(R()-.5f)*.3f,flip=R()*6.28f,flap=.08f+R()*.14f,sway=R()*6.28f,wait=(int)(R()*6),color=ScrapInks[i%8],star=R()<.12f};
        }
    }
    void Confetti(){
        var link=RoomWeb.Current;
        var ready=state.localRoom?link?.state?.Map("allReady"):null;
        if(ready!=null&&ready.Long("at")!=scrapReady){
            scrapReady=ready.Long("at");
            if(link.ServerNow()-scrapReady<2000)BurstConfetti();
        }
        float now=Time.unscaledTime,age=now-scrapAt;
        if(age<0||age>=ScrapLife||reduce||privacy.Hidden||Event.current.type!=EventType.Repaint)return;
        float q=Mathf.Clamp((now-scrapLast)*60,0,2.5f),drag=Mathf.Pow(.975f,q),seen=Mathf.Min(1,(ScrapLife-age)/.9f);
        scrapLast=now;
        var matrix=GUI.matrix;var ink=GUI.color;
        for(int i=0;i<scraps.Length;i++){
            ref var s=ref scraps[i];
            if(s.y>420)continue;
            if(s.wait>0){s.wait-=q;continue;}
            s.vx*=drag;s.vy=Mathf.Min(3.2f,s.vy*drag+.32f*q);s.sway+=.05f*q;
            s.x+=(s.vx+Mathf.Sin(s.sway)*.9f)*q;s.y+=s.vy*q;s.turn+=s.spin*q;s.flip+=s.flap*q;
            if(s.y<-12||s.x<-12||s.x>856)continue;
            // Paper catches the light as it turns over.
            float face=Mathf.Abs(Mathf.Cos(s.flip)),shine=.62f+.38f*face,glare=.6f*Mathf.Pow(face,18);
            var c=new Color(Mathf.Min(1,((s.color>>16)&255)/255f*shine+glare),Mathf.Min(1,((s.color>>8)&255)/255f*shine+glare),Mathf.Min(1,(s.color&255)/255f*shine+glare));
            if(QualitySettings.activeColorSpace==ColorSpace.Linear)c=c.linear;
            c.a=seen;GUI.color=c;
            GUI.matrix=matrix*Matrix4x4.TRS(new Vector3(s.x,s.y),Quaternion.Euler(0,0,s.turn*Mathf.Rad2Deg),Vector3.one);
            if(s.star){
                float r=s.w*.55f*(.6f+.4f*face);
                // A four-pointed sparkle: two long thin diamonds crossed.
                for(int k=0;k<2;k++)for(int j=0;j<3;j++){float a=r*(1-j*.3f),b=r*(.12f+j*.11f);GUI.DrawTexture(k==0?new Rect(-a,-b,2*a,2*b):new Rect(-b,-a,2*b,2*a),Texture2D.whiteTexture);}
            }else{float h=s.h*Mathf.Max(.08f,face);GUI.DrawTexture(new Rect(-s.w/2,-h/2,s.w,h),Texture2D.whiteTexture);}
        }
        GUI.matrix=matrix;GUI.color=ink;
    }
}
#endif
