#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    readonly Texture2D[] wolfSheets=new Texture2D[3];
    (int wolves,int moons,int claws,int rings) wolfSample;
    void DrawWolves(CrownWolf pack,float elapsed){
        if(elapsed<0||elapsed>pack.Impact(pack.strikes.Length-1)+.95f)return;
        int tier=pack.tier;
        if(!wolfSheets[tier-1])wolfSheets[tier-1]=Resources.Load<Texture2D>("Crown/wolf-"+tier);
        var sheet=wolfSheets[tier-1];
        if(!sheet)return;
        float clock=pack.Clock(elapsed);
        var board=GUI.matrix;GUI.matrix=board*Matrix4x4.Translate(new Vector3(0,64,0));
        var saved=GUI.matrix;
        var prior=GUI.color;
        void Stamp(float x,float y,float angle,float sx,float sy,int u,int v,int w,int h,float cx,float cy,Color tint,float alpha){
            // The impact ring starts at zero radius. Unity cannot invert that GUI transform.
            if(Mathf.Abs(sx*sy)<1e-6f)return;
            GUI.matrix=saved*Matrix4x4.TRS(new Vector3(x,y,0),Quaternion.Euler(0,0,angle*Mathf.Rad2Deg),new Vector3(sx,sy,1));
            tint.a=alpha;
            GUI.color=tint;
            GUI.DrawTextureWithTexCoords(new Rect(-cx,-cy,w,h),sheet,new Rect(u/2048f,1-(v+h)/2048f,w/2048f,h/2048f));
        }
        void Glow(float x,float y,float r,Color color,float alpha)=>Stamp(x,y,0,r/125,r/125,320,1712,256,256,128,128,color,alpha);
        Color ice=tier==3?new Color(.51f,.97f,1):tier==2?new Color(1,.43f,.29f):new Color(.73f,.91f,1);
        Color violet=new Color(.76f,.51f,1);
        for(int i=0;i<pack.strikes.Length;i++){
            var s=pack.strikes[i];
            float age=clock-s.start,after=clock-s.hit,real=elapsed-pack.Impact(i);
            if(age<0||after>.68f)continue;
            var p=new CrownWolf.Pose(pack,s,clock);
            if(p.moon>.02f){
                float size=(82+tier*5)*pack.boost*(.45f+.55f*p.moon)/116;
                Stamp(s.apexX,s.apexY-14,0,size,size,Mathf.RoundToInt(age/.33f)%4*512,1200,512,512,256,256,Color.white,Mathf.Clamp01(p.moon*1.25f));
                wolfSample.moons++;
            }
            if(p.alpha>.01f){
                if(age>CrownWolf.Rise&&after<0){
                    float a=Mathf.Atan2(s.y-s.apexY,s.x-s.apexX);
                    for(int j=0;j<4+2*tier;j++){
                        float d=50+(age*780+j*71)%145,b=j*41%133-66;
                        Stamp(p.x-d*Mathf.Cos(a)-b*Mathf.Sin(a),p.y-d*Mathf.Sin(a)+b*Mathf.Cos(a),a,.19f,.075f,
                            592,1744,512,112,256,56,ice,.52f);
                    }
                }
                var soon=new CrownWolf.Pose(pack,s,clock-.03f);
                // The live wolf hunts alone, as on the web. The painted pack is only the fallback.
                GUI.matrix=saved;
                if(Creature("wolf",tier,new BeastState{stride=p.stride,bite=p.bite,leap=p.leap,pleased=p.joy,t=clock*1000},
                        p.x,p.y,p.rotation,p.scale*s.facing,p.scale,p.alpha,(p.x-soon.x)/.03f,(p.y-soon.y)/.03f))wolfSample.wolves++;
                else for(int j=tier==1?0:2;j>=0;j--){
                    float size=p.scale*(j==0?1:.66f)/.95f;
                    float x=p.x-(j==0?0:j==1?94:78)*s.facing,y=p.y+(j==0?0:j==1?-56:52);
                    int frame=j==0?p.frame:Mathf.Clamp(p.frame+j-1,0,19);
                    Stamp(x,y,p.rotation,size*s.facing,size,frame%5*400,frame/5*300,400,300,216,150,Color.white,p.alpha*(j==0?1:.42f));
                    wolfSample.wolves++;
                }
            }
            if(real<0)continue;
            if(after<.52f){
                float k=after/.52f,r=(260+tier*50)*k*(2-k)/154;
                Stamp(s.x,s.y,0,r,r,0,1712,320,320,160,160,ice,1-k);
                wolfSample.rings++;
            }
            if(tier==3&&after<.26f){
                float alpha=1-after/.26f;
                Glow(s.x,s.y,165+after*420,violet,alpha);
                for(int j=0;j<4;j++)Stamp(s.x,s.y,.65f+j*1.57f,.8f,1,1104,1776,240,128,16,64,ice,alpha);
            }
            if(real<.3f)Glow(s.x,s.y,126,ice,1-real/.3f);
            for(int j=0;j<pack.Claws&&real>=.045f*j;j++){
                float off=pack.Offset(j),t=pack.ClawAge(clock,i,j);
                if(t<.46f){
                    Stamp(s.x+off*.7f,s.y+off,-.78f,(330+tier*35)/480f,(14+tier*2)/32f,
                        592,1744,512,112,256,56,tier==3&&j%2==1?violet:ice,Mathf.Clamp01(2-2*t/.46f));
                    wolfSample.claws++;
                }
                for(int n=0;n<9+2*tier;n++){
                    float k=t/(.3f+(n*71%321)*.001f);
                    if(k>=1)continue;
                    float a=n*2.4f+j,r=t*(120+n*157%301);
                    Glow(s.x+off+r*Mathf.Cos(a),s.y+off+r*Mathf.Sin(a)+35*t*t,(9-n%6)*(1-k),Color.Lerp(Color.white,ice,k),1-k);
                }
            }
        }
        GUI.matrix=saved;
        GUI.color=prior;
        GUI.matrix=board;
    }
}
#endif
