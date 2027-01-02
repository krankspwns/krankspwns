#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    Texture2D thunderSheet;
    (int wheels,int bolts,int pillars,int arcs) thunderSample;
    void DrawThunder(CrownThunder storm,float elapsed){
        if(elapsed<0||elapsed>storm.storms[storm.storms.Length-1].Release+1.45f)return;
        if(!thunderSheet)thunderSheet=Resources.Load<Texture2D>("Crown/thunder");
        if(!thunderSheet)return;
        var board=GUI.matrix;GUI.matrix=board*Matrix4x4.Translate(new Vector3(0,64,0));
        var saved=GUI.matrix;
        var prior=GUI.color;
        int tier=storm.tier;
        float clock=storm.Clock(elapsed);
        Color light=tier==3?new Color(1,.88f,.51f):tier==2?new Color(.82f,.65f,1):new Color(.75f,.84f,1);
        Color core=tier==3?new Color(1,.85f,.44f):tier==2?new Color(.75f,.5f,1):new Color(.47f,.81f,1);
        void Draw(Rect rect,int u,int v,int size,Color tint,float alpha){
            tint.a=alpha;GUI.color=tint;
            GUI.DrawTextureWithTexCoords(rect,thunderSheet,new Rect(u/2048f,1-(v+size)/2048f,size/2048f,size/2048f));
        }
        Rect Center(float r)=>new Rect(-r,-r,2*r,2*r);
        Matrix4x4 Move(float x,float y)=>saved*Matrix4x4.Translate(new Vector3(x,y,0));
        Matrix4x4 Rotate(float radians)=>Matrix4x4.Rotate(Quaternion.Euler(0,0,radians*Mathf.Rad2Deg));
        void Line(float x,float y,float dx,float dy,float width,Color tint,float alpha,int frame,bool thick=false){
            float length=Mathf.Sqrt(dx*dx+dy*dy);
            if(length<1)return;
            GUI.matrix=Move(x,y)*Rotate(Mathf.Atan2(dy,dx));
            if(frame<0){
                tint.a=alpha;Box(new Rect(0,-width/2,length,width),tint);
            }else{
                float sx=length/208,sy=width/(thick?7:3);
                Draw(new Rect(-24*sx,-128*sy,256*sx,256*sy),(frame&7)*256,thick?1792:1536,256,tint,alpha);
            }
        }
        void Bolt(float x,float y,float tx,float ty,float width,int branches,float age,float duration,Color color){
            if(age<0||age>=duration)return;
            float alpha=Mathf.Clamp01(2*(1-age/duration)),dx=tx-x,dy=ty-y;
            int frame=(int)(age/.055f)+(int)x;
            Line(x,y,dx,dy,width,color,alpha,frame,width>7);
            Line(x,y,dx,dy,width*.36f,Color.white,alpha,frame,width>7);
            float dir=Mathf.Atan2(dy,dx);
            for(int j=0;j<branches;j++){
                float a=dir+Mathf.Sin(frame*7+j*5)*1.1f,d=60+(j*43+frame*13)%101;
                float k=.12f+.76f*(j+1)/(branches+1);
                Line(x+k*dx,y+k*dy,d*Mathf.Cos(a),d*Mathf.Sin(a),width*.42f,color,alpha*.85f,frame+j);
            }
            thunderSample.bolts++;
        }
        foreach(var s in storm.storms){
            float age=clock-s.start;
            if(age<0)continue;
            float release=clock-storm.Clock(s.Release);
            float alpha=Mathf.Clamp01(age*3/.76f)*Mathf.Clamp01(1-release/.7f);
            float appear=s.Appearance(clock),size=Mathf.Lerp(.35f,(.94f+tier*.12f)/(StrikeSpots.spots!=null?StrikeSpots.Loose:1),appear);
            float cx=Mathf.Lerp(640,s.cx,appear)+130*Mathf.Clamp01(release/.7f);
            float flare=.22f+.18f*Mathf.Sin(93*clock);
            for(int i=0;i<storm.Count;i++){
                float t=clock-s.clocks[i];
                if(t>=0)flare=Mathf.Max(flare,Mathf.Exp(-t*9));
            }
            if(alpha>0){
                var cloud=Move(cx,s.cy)*Matrix4x4.Scale(new Vector3(size,.49f*size,1));
                GUI.matrix=cloud;
                Draw(Center(256),1536,512,512,core,.4f*alpha);
                for(int j=0;j<3;j++){
                    float r=224*(1-j*.24f);
                    if(j>0){
                        GUI.matrix=cloud*Matrix4x4.Translate(new Vector3(0,8,0));
                        Draw(Center(r*.86f*128/116),1536,0,256,Color.white,alpha);
                    }
                    GUI.matrix=cloud*Rotate(clock*1.1f*(j==1?-1:1)+j);
                    Draw(Center(r),512*j,512*(tier-1),512,Color.white,alpha);
                    thunderSample.wheels++;
                }
                GUI.matrix=cloud;
                Draw(Center(64),1728,320,128,Color.white,alpha);
                Draw(Center((50+81*flare)*256/218),1536,512,512,core,alpha);
                Draw(Center((40+64*flare)*256/104),1536,1024,512,core,alpha);
            }
            // Limit rain to formation and active wind-ups.
            for(int tick=Mathf.Max(0,(int)((age-.52f)*60));tick<=age*60&&tick/60f<=s.clocks[storm.Count-1]-s.start;tick++){
                float born=s.start+tick/60f,t=clock-born;
                bool raining=born<s.clocks[0];
                for(int i=1;i<storm.Count;i++)if(born<=s.clocks[i]&&born>s.clocks[i]-storm.Wind)raining=true;
                if(!raining)continue;
                float e=s.Appearance(born),scale=Mathf.Lerp(.35f,(.94f+tier*.12f)/(StrikeSpots.spots!=null?StrikeSpots.Loose:1),e);
                for(int j=0;j<2+tier;j++){
                    int seed=tick*5+j;
                    float k=t/(.35f+.001f*(seed*37%171));
                    if(k>=1)continue;
                    float x=Mathf.Lerp(640,s.cx,e)+(seed*103%281-140)*scale-90*t;
                    float y=s.cy+40*scale+t*(800+seed*53%351);
                    Line(x,y,-1,10,2.2f-k,light,.55f*(1-k),-1);
                }
            }
            for(int i=0;i<storm.Count;i++){
                float t=clock-s.clocks[i];
                if(t<0||t>=.78f)continue;
                bool big=i==storm.Count-1;
                float x=s.Source(i),tx=s.Target(i);
                Color color=tier==3&&i%2==1?new Color(.75f,.51f,1):light;
                if(t<(big?.18f:.09f))Line(x,s.cy,tx-x,s.y-s.cy,big?26+tier*9:12+tier*3,color,.32f,-1);
                Bolt(x,s.cy,tx,s.y,big?8+tier*2:3+tier,big?7+tier*2:4+tier,t,big?.6f:.34f,color);
                if(big&&tier>=2){
                    Bolt(s.cx-75,s.cy,s.x-10,s.y,12,5,t,.56f,tier==3?new Color(.59f,.94f,1):new Color(1,.86f,.51f));
                    Bolt(s.cx+75,s.cy,s.x+10,s.y,12,5,t,.56f,new Color(.82f,.63f,1));
                    if(tier==3&&t<.26f){
                        Line(s.cx,-64,s.x-s.cx,s.y+64,58,new Color(1,.92f,.65f),.6f*(1-t/.26f),-1);
                        thunderSample.pillars++;
                    }
                }
                GUI.matrix=Move(tx,s.y);
                if(t<.48f){
                    float k=1-t/.48f;
                    Draw(Center((big?260+tier*45:160)*(1-k*k*k)*128/116),1792,0,256,color,k);
                    if(big)Draw(Center(120+t*350),1536,512,512,color,k);
                }
                GUI.matrix=saved;
                for(int j=0;j<(big?44+tier*12:18+tier*4);j++){
                    float k=t/(.3f+.001f*(j*73%481));
                    if(k>=1)continue;
                    float d=t*(100+j*157%381),a=j*2.4f+i,w=(3+j%7)*(1-k);
                    Box(new Rect(tx+d*Mathf.Cos(a),s.y+d*Mathf.Sin(a)+40*t*t,w,w),Color.Lerp(Color.white,color,k));
                }
            }
            for(int i=0;i<storm.Arcs&&elapsed>=s.Release+i*.065f;i++){
                float t=storm.ArcAge(s,clock,i);
                if(t>=.14f)continue;
                float x=s.left+(i*47%101)*s.width/100,y=s.top+i*71%104;
                Line(x,y,s.left+((i*61+53)%101)*s.width/100-x,s.top+(i*43+79)%104-y,3,light,1-t/.14f,i);
                thunderSample.arcs++;
            }
        }
        GUI.matrix=saved;GUI.color=prior;
        GUI.matrix=board;
    }
}
#endif
