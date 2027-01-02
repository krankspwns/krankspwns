#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    readonly Texture2D[] dragonSheets=new Texture2D[3];
    (int beasts,int fire,int sparks,int rings) dragonSample;
    void DrawDragons(CrownDragon dragon,float elapsed){
        if(elapsed<0||elapsed>dragon.Impact(dragon.flights.Length-1)+1.15f)return;
        int tier=dragon.tier;
        if(!dragonSheets[tier-1])dragonSheets[tier-1]=Resources.Load<Texture2D>("Crown/dragon-"+tier);
        var sheet=dragonSheets[tier-1];
        if(!sheet)return;
        var board=GUI.matrix;GUI.matrix=board*Matrix4x4.Translate(new Vector3(0,64,0));
        var saved=GUI.matrix;
        var prior=GUI.color;
        float clock=dragon.Clock(elapsed);
        void Stamp(float x,float y,float angle,float sx,float sy,int u,int v,int w,int h,float cx,float cy,Color tint,float alpha){
            GUI.matrix=saved*Matrix4x4.TRS(new Vector3(x,y,0),Quaternion.Euler(0,0,angle*Mathf.Rad2Deg),new Vector3(sx,sy,1));
            tint.a=alpha;GUI.color=tint;
            GUI.DrawTextureWithTexCoords(new Rect(-cx,-cy,w,h),sheet,new Rect(u/2048f,1-(v+h)/2048f,w/2048f,h/2048f));
        }
        void Ring(float x,float y,float k,float radius,Color tint){
            if(k<0||k>=1)return;
            float scale=radius*(1-Mathf.Pow(1-k,3))/58;
            if(scale>0)Stamp(x,y,0,scale,scale,1920,1888,128,128,64,64,tint,1-k);
            dragonSample.rings++;
        }
        Color fire=tier==3?new Color(.66f,.31f,1):new Color(1,.31f,.07f);
        Color hot=tier==3?new Color(.65f,.99f,1):new Color(1,.91f,.46f);
        for(int i=0;i<dragon.flights.Length;i++){
            var f=dragon.flights[i];
            if(clock<f.start)continue;
            var p=new CrownDragon.Pose(dragon,f,clock);
            if(p.alpha>.01f){
                int side=Mathf.Cos(p.angle)<0?-1:1;
                CrownDragon.Pose At(float when)=>new CrownDragon.Pose(dragon,f,when);
                var was=At(clock-.09f);var soon=At(clock-.03f);
                float pace=Mathf.Sqrt((p.x-was.x)*(p.x-was.x)+(p.y-was.y)*(p.y-was.y))/90,size=p.scale*dragon.head/1.5f;
                var live=new BeastState{bite=p.mouth,t=clock*1000,pleased=p.joy,rush=Mathf.Min(1,pace/.55f)*(1-p.charge),
                    charge=p.charge,shot=p.shot,trail=Trail(when=>At(when).angle,clock,side)};
                GUI.matrix=saved;
                if(!Creature("dragon",tier,live,p.x,p.y,p.angle,size,size*side,p.alpha,(p.x-soon.x)/.03f,(p.y-soon.y)/.03f)){
                float body=p.scale/.59f,head=p.scale*dragon.head;
                int jaw=Mathf.Clamp(Mathf.RoundToInt((p.mouth-.1f)*7/.9f),0,7);
                Stamp(p.x,p.y,0,body*side,body,p.frame%4*512,p.frame/4*416,512,416,370,208,Color.white,p.alpha);
                Stamp(p.x,p.y,p.angle,head,head*side,jaw*256,1664,256,224,128,112,Color.white,p.alpha);
                }
                dragonSample.beasts++;
            }
            if(p.radius>0){
                int flame=Mathf.RoundToInt(p.trail*7/1.55f);
                Stamp(p.ox,p.oy,p.bearing,p.radius/18,p.radius/18,flame*240,1888,240,160,176,72,Color.white,1);
                dragonSample.fire++;
            }
            float t=elapsed-dragon.Impact(i);
            if(t<0||t>.75f)continue;
            Ring(f.x,f.y,t/.52f,190*dragon.boost,fire);
            Ring(f.x,f.y,t/.32f,125*dragon.boost,hot);
            for(int j=0;j<18+5*tier;j++){
                float k=t/(.32f+.001f*(j*157%431));
                if(k>=1)continue;
                float a=p.bearing-.82f+1.64f*(j*31%43)/42,r=t*(180+j*73%471);
                float s=(4+j%7)*(1-k)/14;
                Stamp(f.x+r*Mathf.Cos(a),f.y+r*Mathf.Sin(a)+90*t*t,0,s,s,1968,2014,32,32,16,16,Color.Lerp(hot,fire,k),1-k);
                dragonSample.sparks++;
            }
        }
        GUI.matrix=saved;GUI.color=prior;
        GUI.matrix=board;
    }
}
#endif
