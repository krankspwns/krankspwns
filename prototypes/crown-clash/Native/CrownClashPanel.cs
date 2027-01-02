#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    Texture2D clashSheet;
    float skippedClash=float.NegativeInfinity;
    (int agents,int rings,int words,int hands) clashSample;
    void HighlightClash(Rect r,float strength){
        if(strength<=0)return;
        for(int j=3;j>0;j--){
            float d=j*j*strength;
            Box(new Rect(r.x-d,r.y-d,r.width+2*d,r.height+2*d),new Color(1,.81f,.25f,strength*(j==1?1:.25f)));
        }
    }
    void DrawClash(CrownClash clash,float t){
        if(t<0||t>=CrownClash.End)return;
        if(!clashSheet)clashSheet=Resources.Load<Texture2D>("Crown/clash");
        if(!clashSheet)return;
        var saved=GUI.matrix;
        var prior=GUI.color;
        void Stamp(float x,float y,float angle,float sx,float sy,int u,int v,int w,int h,float pivot,Color tint){
            GUI.matrix=saved*Matrix4x4.TRS(new Vector3(x,y,0),Quaternion.Euler(0,0,angle),new Vector3(sx,sy,1));
            GUI.color=tint;
            GUI.DrawTextureWithTexCoords(new Rect(-pivot,-h/2f,w,h),clashSheet,new Rect(u/2048f,1-(v+h)/2048f,w/2048f,h/2048f));
        }
        void Spark(float x,float y,float k,float angle,float speed){
            if(k<0||k>=1)return;
            var color=Color.Lerp(new Color(1,.9f,.63f),new Color(1,.43f,.12f),k);
            color.a=1-k;
            float s=.32f*(1-k);
            Stamp(x+Mathf.Cos(angle)*speed*k,y+Mathf.Sin(angle)*speed*k+40*k*k,0,s,s,128,1952,64,64,32,color);
        }
        for(int i=0;i<2;i++){
            bool right=i==1;
            for(int j=0;j<38;j++){
                float birth=j*.028f;
                if(birth>t)break;
                var tail=clash.Agent(right,birth);
                Spark(tail.x,tail.y+8,(t-birth)/.45f,j*2.4f+i,14);
            }
            if(t>=CrownClash.Travel)continue;
            int index=clash.pair*2+i;
            var p=clash.Agent(right,t);
            Stamp(p.x,p.y,0,right?-p.scale:p.scale,p.scale,index*256,p.frame*192,256,192,index==0?184:128,Color.white);
            clashSample.agents++;
        }
        float after=t-CrownClash.Travel;
        if(after>=0){
            float time=CrownClash.Burst(t);
            if(after<.32f){
                GUI.matrix=saved;
                Box(new Rect(0,64,1280,646),new Color(1,1,1,.4f*(1-after/.32f)));
            }
            if(time<.56f){
                float k=time/.56f,s=300*(1-Mathf.Pow(1-k,3))/59;
                if(s>0)Stamp(640,400,0,s,s,0,1920,128,128,64,new Color(.63f,.82f,1,1-k));
                if(time<.34f)for(int j=0;j<3;j++)
                    Stamp(640,400,j*120+clash.pair*24,1.5f,1.5f,192,1920,128,128,13,new Color(1,.92f,.65f,1-time/.34f));
                clashSample.rings++;
            }
            for(int j=0;j<32;j++)Spark(640,400,time/.65f,j*2.4f,115+j*79%190);
            for(int j=0;j<16;j++)Spark(640,400,(after-CrownClash.Peace)/1.1f,j*2.4f,90+j*71%170);
            var hands=CrownClash.Hands(t);
            if(hands.opacity>0){
                float s=.56f*hands.scale;
                Stamp(640,hands.y,0,s,s,336,1920,160,128,80,new Color(1,1,1,hands.opacity));
                clashSample.hands++;
            }
            var word=CrownClash.Word(t);
            if(word.opacity>0){
                GUI.color=Color.white;
                GUI.matrix=saved*Matrix4x4.TRS(new Vector3(640,word.y,0),Quaternion.Euler(0,0,word.angle),new Vector3(word.scale,word.scale,1));
                Label(new Rect(-100,-27,200,60),"TIE",46,new Color(.63f,.4f,.06f,word.opacity));
                Label(new Rect(-100,-30,200,60),"TIE",46,new Color(1,1,1,word.opacity));
                clashSample.words++;
            }
        }
        GUI.matrix=saved;GUI.color=prior;
    }
}
#endif
