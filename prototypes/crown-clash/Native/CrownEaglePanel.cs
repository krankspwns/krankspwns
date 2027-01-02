#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    readonly Texture2D[] eagleSheets=new Texture2D[3];
    (int birds,int shadows,int cuts,int rings) eagleSample;
    void DrawEagles(CrownEagle bird,float elapsed){
        if(elapsed<0||elapsed>bird.Release(bird.flights.Length-1)+1.15f)return;
        int tier=bird.tier;
        if(!eagleSheets[tier-1])eagleSheets[tier-1]=Resources.Load<Texture2D>("Crown/eagle-"+tier);
        var sheet=eagleSheets[tier-1];
        if(!sheet)return;
        var board=GUI.matrix;GUI.matrix=board*Matrix4x4.Translate(new Vector3(0,64,0));
        var saved=GUI.matrix;
        var prior=GUI.color;
        float clock=bird.Clock(elapsed);
        Color light=tier==3?new Color(1,.94f,.63f):tier==2?new Color(1,.68f,.23f):new Color(.96f,.82f,.61f);
        Color dark=tier==3?new Color(.62f,.36f,1):tier==2?new Color(.9f,.23f,.11f):new Color(.54f,.32f,.15f);
        Color talon=tier==3?new Color(1,.91f,.49f):tier==2?new Color(1,.76f,.31f):new Color(.86f,.94f,1);
        void Stamp(float x,float y,float angle,float sx,float sy,int u,int v,int w,int h,float cx,float cy,Color tint,float alpha){
            GUI.matrix=saved*Matrix4x4.TRS(new Vector3(x,y,0),Quaternion.Euler(0,0,angle*Mathf.Rad2Deg),new Vector3(sx,sy,1));
            tint.a=alpha;GUI.color=tint;
            GUI.DrawTextureWithTexCoords(new Rect(-cx,-cy,w,h),sheet,new Rect(u/2048f,1-(v+h)/2048f,w/2048f,h/2048f));
        }
        void Ring(float x,float y,float k,float radius,Color tint){
            if(k<0||k>=1)return;
            float scale=radius*(1-Mathf.Pow(1-k,3))/120;
            if(scale>0)Stamp(x,y,0,scale,scale,1664,1760,256,256,128,128,tint,1-k);
            eagleSample.rings++;
        }
        void Feathers(float x,float y,float t,int count,float speed){
            if(t<0||t>1.15f)return;
            // Integrate the 60 Hz damped feather motion at the sampled time.
            float travel=.96f*(1-Mathf.Pow(.96f,60*t))/(.04f*60);
            for(int j=0;j<count;j++){
                float life=.55f+(j*173%601)*.001f-t;
                if(life<=0)continue;
                float a=j*2.4f,v=speed*(.35f+.001f*(j*241%651));
                float px=x+j*13%33-16+Mathf.Cos(a)*v*travel;
                float py=y+j*23%33-16+(Mathf.Sin(a)*v-30-j*37%91)*travel+62.5f*(t-travel);
                float s=(10+j%9)*bird.boost/60;
                Stamp(px,py,a+t*(j*11%15-7),s,s,1920,1888,128,64,64,32,j%2==0?dark:light,Mathf.Min(1,life*2));
            }
        }
        void Bolt(float x,float y,float dx,float dy,float width,Color tint,float alpha){
            float length=Mathf.Sqrt(dx*dx+dy*dy);
            Stamp(x,y,Mathf.Atan2(dy,dx),length/108,width/3,1920,1952,128,64,10,32,tint,alpha);
        }
        for(int i=0;i<bird.flights.Length;i++){
            var f=bird.flights[i];
            float age=clock-f.start,release=elapsed-bird.Release(i),after=clock-f.hit-bird.bank;
            if(age<0||release>1.15f)continue;
            var p=new CrownEagle.Pose(bird,f,clock);
            Feathers(bird.sourceX,bird.sourceY,elapsed-f.start,12+tier*4,240);
            Feathers(f.tileX,f.tileY,release,18+tier*8,360);
            Ring(bird.sourceX,bird.sourceY,age/.38f,125*bird.boost,tier==3?dark:light);
            if(p.alpha>.01f){
                if(p.altitude>2){
                    Stamp(p.x,p.y+18+p.altitude*.52f,p.angle,32*p.scale/58,72*p.scale*(1-p.dive*.35f)/58,
                        1920,1760,128,128,64,64,new Color(.016f,.04f,.027f),p.alpha*Mathf.Max(.14f,.36f-p.altitude*.0012f));
                    eagleSample.shadows++;
                }
                if(clock<f.hit){
                    for(int j=1;j<=14&&age>j*.02f;j++){
                        var tail=new CrownEagle.Pose(bird,f,clock-j*.02f);
                        float k=1-j/15f;
                        if(tier>=2)Stamp(tail.x-26*Mathf.Cos(tail.angle),tail.y-26*Mathf.Sin(tail.angle),tail.angle,
                            .45f*k,.16f*k,1920,1760,128,128,64,64,Color.Lerp(dark,light,k),.68f*k);
                        Stamp(tail.x+j*73%181-90,tail.y+j*47%181-90,tail.angle,.35f,.08f,1920,1888,128,64,64,32,Color.white,.58f*k);
                    }
                    if(tier==3){
                        float phase=Mathf.Floor(age/.09f);
                        Bolt(p.x,p.y,Mathf.Cos(phase*3)*100,Mathf.Sin(phase*7)*80,3.5f,Color.cyan,.78f);
                    }
                }
                int side=Mathf.Cos(p.angle)<0?-1:1;
                float pitch=Mathf.Atan2(Mathf.Sin(p.angle),Mathf.Abs(Mathf.Cos(p.angle)))*.38f;
                var soon=new CrownEagle.Pose(bird,f,clock-.03f);
                GUI.matrix=saved;
                if(!Creature("eagle",tier,new BeastState{flap=p.flap,dive=p.dive,t=clock*1000,pleased=p.joy},p.x,p.y,pitch*side,
                        p.scale*side,p.scale,p.alpha,(p.x-soon.x)/.03f,(p.y-soon.y)/.03f))
                    Stamp(p.x,p.y,pitch*side,p.scale*side/.93f,p.scale/.93f,p.frame%6*336,p.frame/6*352,336,352,196,232,Color.white,p.alpha);
                eagleSample.birds++;
            }
            for(int j=0;j<bird.Count;j++){
                float start=bird.CutTime(i,j);
                if(start>elapsed)break;
                float t=clock-bird.Clock(start);
                if(t>=.58f)continue;
                var cut=bird.Cut(j);
                float x=f.tileX+cut.offset,y=f.tileY+cut.offset;
                if(t<.46f){
                    int frame=Mathf.Min(3,(int)(4*t/(.46f*.35f)));
                    Stamp(f.tileX+cut.offset*.6f,y,cut.angle,1,1,416*frame,1760+j%2*128,416,128,208,32,
                        Color.white,Mathf.Clamp01((.46f-t)/(.46f*.65f)));
                    eagleSample.cuts++;
                }
                if(tier==3&&j%2==0&&t<.25f){
                    float dx=j*83%221-110-cut.offset;
                    Bolt(x+dx,f.tileY-240,-dx,240+cut.offset,6,talon,1-t/.25f);
                }
                for(int n=0;n<7+tier*2;n++){
                    float k=t/(.3f+n*73%281*.001f);
                    if(k>=1)continue;
                    float a=n*2.4f+j,r=t*(120+n*157%281),s=(3+n%5)*(1-k)/116;
                    Stamp(x+r*Mathf.Cos(a),y+r*Mathf.Sin(a)+20*t*t,0,s,s,1920,1760,128,128,64,64,Color.Lerp(talon,dark,k),1-k);
                }
            }
            Ring(f.tileX,f.tileY,after/.52f,tier==3?330:tier==2?280:240,talon);
            Ring(f.tileX,f.tileY,after/.38f,165,Color.white);
        }
        GUI.matrix=saved;GUI.color=prior;
        GUI.matrix=board;
    }
}
#endif
