#if UNITY_5_3_OR_NEWER
using System;
using UnityEngine;

// On the card table the hammer, cannon, saucer, comet, swords and ice lance are the web's
// own paintings (export-strikes.cjs), moved by the same clocks as the solid models.
public sealed partial class PartyTable {
    static float Part01(float v)=>Mathf.Clamp01(v);
    // One cell of a sheet, its origin (in the web's units) pinned to a point on the 844x390 table.
    void Sprite(string name,int cols,int rows,int cell,Vector2 at,Rect box,float sx,float sy,float angle,float alpha=1){
        var sheet=CrownArt("Strike/"+name);
        if(!sheet||alpha<=.004f||sx==0||sy==0)return;
        var saved=GUI.matrix;var old=GUI.color;
        GUI.matrix=saved*Matrix4x4.TRS(at,Quaternion.Euler(0,0,angle),new Vector3(sx,sy,1));
        GUI.color=new Color(1,1,1,Part01(alpha));
        GUI.DrawTextureWithTexCoords(box,sheet,new Rect(cell%cols/(float)cols,1-(cell/cols+1f)/rows,1f/cols,1f/rows));
        GUI.matrix=saved;GUI.color=old;
    }
    static float Angle(Vector2 d)=>Mathf.Atan2(d.y,d.x)*Mathf.Rad2Deg;
    static Vector2 Along(float degrees)=>new Vector2(Mathf.Cos(degrees*Mathf.Deg2Rad),Mathf.Sin(degrees*Mathf.Deg2Rad));
    void Beam(Vector2 from,Vector2 to,float width,int ink,float alpha){
        var d=to-from;
        Turned(Angle(d),from,()=>{
            Fill(new Rect(from.x,from.y-width,d.magnitude,width*2),ink,width,alpha*.28f);
            Fill(new Rect(from.x,from.y-width/2,d.magnitude,width),ink,width/2,alpha*.8f);
            Fill(new Rect(from.x,from.y-width/5,d.magnitude,width*.4f),0xffffff,width/5,alpha);
        });
    }
    // The web's effects canvas, its clock, and what is drawn beneath its particles this frame.
    CrownSparks sparks;
    Action sparksUnder;
    int sparksFrame;
    CrownSparks Sparks=>sparks??=new CrownSparks();
    Material sparksInk;
    void SparksCanvas(float shown){
        if(sparks==null)return;
        if(Time.frameCount!=sparksFrame){sparksFrame=Time.frameCount;sparks.Step(Time.unscaledDeltaTime*1000);}
        float veil=sparks.Veiled(out var white);
        var canvas=sparks.Canvas(CrownArt("Strike/sparks"),sparksUnder);sparksUnder=null;
        if(canvas){
            if(!sparksInk)sparksInk=new Material(Resources.Load<Shader>("CrownOverlay"));
            sparksInk.SetFloat("_Shown",shown);
            Graphics.DrawTexture(new Rect(0,0,844,390),canvas,sparksInk);
        }
        if(veil>.004f)Fill(new Rect(0,0,844,390),(Mathf.RoundToInt(white.r*255)<<16)|(Mathf.RoundToInt(white.g*255)<<8)|Mathf.RoundToInt(white.b*255),0,veil*shown);
    }
    // src/attack-cast.js beacon: nested cones with a hot centre, travelling crescents and a lock ring under the hand.
    void Beacon(Vector2 from,Vector2 to,float top,float hw,float alpha,float charge,int tier,float t){
        var S=sparks;var edge=CrownSparks.C(tier==3?0xae7aff:tier==2?0xffbc3d:0x59ffe5);var core=CrownSparks.C(tier==3?0x79faff:0xecffff);
        var d=to-from;float len=d.magnitude;if(len<1)return;
        var v=d/len;var u=new Vector2(v.y,-v.x);
        Vector2 P(float x,float y)=>from+u*x+v*y;
        float[] stop={0x77/255f,0x22/255f,0x18/255f,0x49/255f};
        for(int i=0;i<5;i++){
            float w=1-i*.21f;
            for(int k=0;k<3;k++){float a=k/3f,b=(k+1)/3f;S.Shade(P(-Mathf.Lerp(top,hw,a)*w,len*a),P(Mathf.Lerp(top,hw,a)*w,len*a),P(Mathf.Lerp(top,hw,b)*w,len*b),P(-Mathf.Lerp(top,hw,b)*w,len*b),edge,stop[k]*alpha,stop[k+1]*alpha);}
            for(int k=0;k<12;k++){
                float a=k/12f*2-1,b=(k+1)/12f*2-1;
                S.Shade(P(hw*w*a,len),P(hw*w*b,len),P(hw*w*b,len+hw*.16f*w*(1-b*b)),P(hw*w*a,len+hw*.16f*w*(1-a*a)),edge,stop[3]*alpha,stop[3]*alpha);
            }
        }
        foreach(int side in new[]{-1,1})for(int k=0;k<2;k++){
            float a=k*.5f,b=a+.5f;Vector2 p=P(side*Mathf.Lerp(top,hw,a),len*a),q=P(side*Mathf.Lerp(top,hw,b),len*b);
            S.Shade(p-u*.9f,p+u*.9f,q+u*.9f,q-u*.9f,k==0?core:edge,(k==0?1:.13f)*alpha,(k==0?.13f:1)*alpha);
        }
        for(int i=0;i<3;i++){
            float n=1-Mathf.Repeat(t*.9f+i/3f,1),r=top+(hw-top)*n;
            for(int k=0;k<18;k++){float a=.17f+2.8f*k/18,b=.17f+2.8f*(k+1)/18;S.Stretch(P(Mathf.Cos(a)*r,len*n+Mathf.Sin(a)*r*.21f),P(Mathf.Cos(b)*r,len*n+Mathf.Sin(b)*r*.21f),1.8f,edge,.745f*alpha);}
        }
        float thick=2+charge*6;
        S.Across(P(-thick,0),P(0,0),P(0,len),P(-thick,len),core,0,alpha);S.Across(P(0,0),P(thick,0),P(thick,len),P(0,len),core,alpha,0);
        for(int i=0;i<24;i++){
            float n=1-Mathf.Repeat(t*(.48f+i*.019f)+i*.615f,1),r=top+(hw-top)*n,x=r*Mathf.Sin(i*7+t*2)*.9f,h=2+i%5;
            S.Shade(P(x,n*len),P(x+1+i%2,n*len),P(x+1+i%2,n*len+h),P(x,n*len+h),core,alpha,alpha);
        }
        S.Halo(from,u,v,top*2.7f,top*2.7f,edge,alpha);S.Disc(from,u,v,top,top*.33f,core,alpha);
        S.Halo(to,u,v,hw*1.55f,hw*1.55f*.32f,edge,.81f*alpha);
        void Arc(float r,float a0,float a1,float w,Color c){int n=Mathf.CeilToInt((a1-a0)*9);for(int k=0;k<n;k++){float a=a0+(a1-a0)*k/n,b=a0+(a1-a0)*(k+1)/n;S.Stretch(to+u*(Mathf.Cos(a)*r)+v*(Mathf.Sin(a)*r*.32f),to+u*(Mathf.Cos(b)*r)+v*(Mathf.Sin(b)*r*.32f),w*.7f,c,alpha);}}
        Arc(hw,0,6.2832f,2,core);
        for(int i=0;i<3;i++){float a=t*4+2.0944f*i;Arc(hw+9,a,a+1.5f,4,edge);}
    }
    // Half the width of the cards in a hand on the felt.
    float HandHalf(int seat){
        int row=rowShow.row,n=CrownArena.Rows[row];float w=CrownArena.HandWidth(row,838,384,true,true);
        return ((n-1)*.5f*(w+3)+w*.5f)*(seat==0?1:.84f);
    }
    static readonly int[] runeInk={0xffffff,0x65efff,0xff9747,0xbb8fff};
    void PaintedStrike(CrownShowdown fight,float t,Func<int,(Vector2 at,float radius)> hand){
        if(t<0||reduce||privacy.Hidden||fight.targets.Length==0||Event.current.type!=EventType.Repaint)return;
        int n=fight.targets.Length,tier=Mathf.Clamp(fight.tier,1,3);
        switch(fight.style){
            case "fist":{var h=new CrownHammer(t,tier,n,false);if(h.Visible){var aim=hand(fight.targets[h.index]);PaintHammer(h,aim.at);}break;}
            case "cannon":{var c=new CrownCannon(t,tier,n,false);if(c.Visible)PaintCannon(c,hand(fight.targets[c.index]).at);break;}
            case "ufo":{var u=new CrownSaucer(t,tier,n,false);if(u.Visible||u.index>=0&&u.sinceHit<1)PaintSaucer(u,hand(fight.targets[u.index]).at,HandHalf(fight.targets[u.index]));break;}
            case "comet":for(int i=0;i<Mathf.Min(3,n);i++){var c=new CrownComet(t,tier,i,n,false);if(c.Visible)PaintComet(c,hand(fight.targets[i]).at,i);}break;
            case "swords":{var v=new CrownVolley(t,tier,n,false);if(v.Visible)PaintSwords(v,hand(fight.targets[v.index]).at,tier);break;}
            case "ice":{var c=new CrownIce(t,tier,n,false);if(c.Visible){var aim=hand(fight.targets[c.index]);PaintIce(c,c.index==0?rowShow.strike.leaders[0]:fight.targets[c.index-1],aim.at,aim.radius,hand);}break;}
        }
    }
    void PaintHammer(CrownHammer h,Vector2 T){
        const float cx=422,cy=214.5f;
        float dir=T.x<cx?-1:1,spin=Mathf.Min(.727f,.82f+h.tier*.05f);
        float room=(dir>0?T.x:844-T.x)-12,scale=Mathf.Min(spin*.93f,room/312);
        float tilt=Mathf.Asin(Part01((T.y-8-65*scale)/(220*scale)));
        float nx=dir*Mathf.Cos(tilt),ny=Mathf.Sin(tilt),impact=180+tilt*Mathf.Rad2Deg;
        float xHit=T.x-nx*110*scale,yHit=T.y-ny*110*scale;
        float s,x,y,rot,yaw=h.yaw*dir;
        bool landed=h.age>=CrownHammer.First;
        void Pivot(float px,float py,float degrees,float size){
            rot=dir*degrees;s=size;float a=rot*Mathf.Deg2Rad;x=px-Mathf.Sin(a)*112*size;y=py+Mathf.Cos(a)*112*size;
        }
        rot=x=y=s=0;
        float k=Part01(h.age/CrownHammer.Charge);
        if(!landed){
            float grow=1-Mathf.Pow(1-Part01(k/.17f),3),p=h.flight;
            float endX=xHit-dir*112*scale*ny,endY=yHit+112*scale*Mathf.Cos(tilt);
            if(k>.17f&&k<1)for(int i=5;i>0;i--){
                // The sweep behind the spinning head.
                float back=Part01((k-.17f-i*.018f)/.83f),turn=back*back*(3-2*back);
                Pivot(cx,cy,105+360*turn,spin);
                Sprite("hammer-"+h.tier,5,3,Mathf.Min(14,Mathf.RoundToInt(Mathf.Abs(yaw)/4)),new Vector2(x,y),new Rect(-170,-312,340,490),yaw<0?-s:s,s,rot,.17f-.025f*i);
            }
            Pivot(Mathf.Lerp(cx,endX,p),Mathf.Lerp(cy,endY,p),105+360*h.spin+(impact-105)*p,p>0?Mathf.Lerp(spin,scale,p):spin*grow);
            float shade=.55f*p;Fill(new Rect(T.x-70,T.y+34,140,18),0x000000,9,shade);
        }else{
            float r=h.rebound;
            s=scale*(h.age>CrownHammer.Final(h.tier)+.32f?1-Mathf.Pow(Part01((h.age-CrownHammer.Final(h.tier)-.32f)/.48f),3):1);
            x=xHit-nx*132*scale*r;y=yHit-Mathf.Min(ny*132*scale,Mathf.Max(0,yHit-86*scale))*r;rot=dir*(360+impact-32*r);
        }
        float crack=h.Fracture;
        if(crack>=0){
            float reach=Part01(crack/.28f),fade=1-Part01((crack-.8f)/.65f);int count=h.tier==3?12:h.tier==2?10:7;
            for(int i=0;i<count;i++){
                float a=i*Mathf.PI*2/count+.5f*(Scatter(i,9)-.5f),step=(90+38*h.tier)*(.7f+.6f*Scatter(i,10))/6;var p=T;
                for(int j=0;j<6*reach;j++){
                    a+=(Scatter(i*7+j,11)-.5f)*.9f;var q=p+new Vector2(Mathf.Cos(a),Mathf.Sin(a)*.72f)*step;float w=(5.5f+h.tier)*(1-j/6f),d=(q-p).magnitude+1;var from=p;
                    Turned(Angle(q-p),p,()=>{Fill(new Rect(from.x,from.y-w/2,d,w),0x07040f,w/2,.92f*fade);Fill(new Rect(from.x,from.y-w*.17f,d,w*.34f),runeInk[h.tier],w*.17f,fade);});p=q;
                }
            }
        }
        if(s>.01f)Sprite("hammer-"+h.tier,5,3,Mathf.Min(14,Mathf.RoundToInt(Mathf.Abs(yaw)/4)),new Vector2(x,y),new Rect(-170,-312,340,490),yaw<0?-s:s,s,rot);
        if(h.tier==3&&Sparks.Once("first slam"+h.index,h.age-CrownHammer.First)){
            sparks.Ring(T.x,T.y,260,CrownSparks.C(210,170,255),420,8);sparks.Burst(T.x,T.y,24,120,460,300,650,5,12,CrownSparks.C(255,240,180),CrownSparks.C(160,80,255),300);
        }
    }
    void PaintCannon(CrownCannon c,Vector2 T){
        float cy=Mathf.Min(290,Mathf.Max(140,T.y+90));
        int hot=c.tier==3?0xb9a0ff:c.tier==2?0xff9a24:0xffd58a;
        for(int i=0;i<c.Guns;i++){
            int side=c.tier==1?(T.x>422?1:-1):i==0?1:-1;
            float gx=side>0?c.tier==1?70:72:844-(c.tier==1?70:72),x=gx-side*c.offset*100,recoil=c.recoil*111;
            var d=new Vector2(T.x-gx,T.y-(cy-4));float angle=Angle(d);int flip=d.x<0?-1:1;
            Fill(new Rect(x-69,cy+49,138,18),0x010414,9,.5f);
            Sprite("carriage",1,1,0,new Vector2(x-flip*recoil*.21f,cy),new Rect(-75,-16,150,90),flip,1,0);
            var bore=new Vector2(x,cy-4);var along=Along(angle);
            Sprite("cannon-"+c.tier,2,1,0,bore-along*recoil,new Rect(-125,-65,250,130),1,flip,angle);
            if(c.fuse>0){
                var muzzle=bore+along*95;float power=c.fuse*(.86f+.14f*Mathf.Sin(Time.unscaledTime*26));
                Halo(muzzle,54*power,hot,.74f);Fill(new Rect(muzzle.x-9*power,muzzle.y-9*power,18*power,18*power),0xffffff,9*power,.8f);
                var spark=bore+new Vector2(-11*along.x+42*flip*along.y,-11*along.y-42*flip*along.x);Halo(spark,20*power,0xffe9a0,1);if(Time.frameCount%3==0)Sparks.Burst(spark.x,spark.y,2,30,140,200,420,3,6,CrownSparks.C(255,240,170),c.tier==3?CrownSparks.C(160,80,255):CrownSparks.C(255,110,30));Fill(new Rect(spark.x-2.5f,spark.y-2.5f,5,5),0xffffff,2.5f);
            }
            Sprite("cannon-"+c.tier,2,1,1,new Vector2(x-flip*recoil*.21f,cy+19),new Rect(-125,-65,250,130),1,1,c.spin*side*Mathf.Rad2Deg);
            if(!c.Flying)continue;
            var mouth=new Vector2(gx,cy-4)+along*94;var to=T-mouth;float arc=Mathf.Min(130,to.magnitude*.18f);
            Vector2 At(float k)=>mouth+to*k+new Vector2(0,-arc*4*k*(1-k));
            if(Sparks.Once("shot"+c.index+"-"+i+(c.age<CrownCannon.Impact(c.tier)-.56f?"a":"b"),c.shotAge)){
                bool three=c.tier==3;
                sparks.Flame(mouth.x,mouth.y,along.x,along.y,18,580,.32f,20,46,220,460,three?CrownSparks.C(190,235,255):CrownSparks.C(255,235,140),three?CrownSparks.C(150,60,255):CrownSparks.C(200,40,0));
                sparks.Smoke(mouth.x,mouth.y,10,44,96);sparks.Ring(mouth.x,mouth.y,110,three?CrownSparks.C(185,230,255):CrownSparks.C(255,220,150),360,6);
                sparks.Flash(CrownSparks.C(three?0xe2d0ff:0xffe3b0),.32f,200);
            }
            if(Time.frameCount%3==0)Sparks.Smoke(At(c.progress).x,At(c.progress).y,1,12,26,320,560);
            var ball=At(c.progress);var ahead=At(c.progress+.02f)-ball;float size=c.Radius*140/24;
            Sprite("ball-"+c.tier,1,4,(int)(Time.unscaledTime*14)&3,ball,new Rect(-205,-65,275,130),size,size,Angle(ahead));
        }
        if(c.age<CrownCannon.Impact(c.tier)&&Sparks.Once("first ball"+c.index,c.sinceHit)){
            if(c.tier==3)sparks.Explosion(T.x,T.y,1.15f,CrownSparks.C(200,150,255),CrownSparks.C(110,40,230),CrownSparks.C(160,240,255));else sparks.Explosion(T.x,T.y,1.15f);
        }
    }
    void PaintSaucer(CrownSaucer u,Vector2 T,float half){
        float boost=u.tier==3?1.32f:u.tier==2?1.16f:1,e=u.arrival,now=Time.unscaledTime;
        bool close=T.y<246;float dir=T.x>422?-1:1,pad=Mathf.Min(354,144*boost);
        float goal=Mathf.Clamp(T.x+dir*(close?321:0),pad,844-pad),high=close?140:Mathf.Max(129,T.y-230);
        float k=u.departure,dx=goal+dir*354*(1-e)+dir*844*k*k,dy=Mathf.Lerp(-140,high,e)+6*Mathf.Sin(u.age*(u.arrival<1?18:5))+18*Mathf.Sin(k*Mathf.PI)-390*k*k*k;
        float sc=.56f+.44f*e,rot=dir*((close?36:0)*Mathf.SmoothStep(0,1,u.scan*4)*(1-k)-14*(1-e)-22*k);int hot=u.tier==1?0x65ffc4:runeInk[u.tier];
        var lamp=new Vector2(dx-29*sc*boost*Mathf.Sin(rot*Mathf.Deg2Rad),dy+29*sc*boost*Mathf.Cos(rot*Mathf.Deg2Rad));var target=new Vector2(T.x,T.y+6);
        float wide=half+12+(u.tier-1)*10;
        if(u.age<CrownSaucer.Lock){target.x=Mathf.Clamp(T.x+Mathf.Sin(u.scan*9)*142*(1-u.focus),wide,844-wide);wide=Mathf.Lerp(22,wide,u.focus);}
        var S=Sparks;var mint=CrownSparks.C(150,255,210);
        if(u.Beam>.01f&&u.Visible){
            var source=lamp;float beam=u.Beam,power=u.power;int level=u.tier;
            sparksUnder+=()=>Beacon(source,target,29*sc*boost*.68f,wide,beam,power,level,now);
        }
        if(S.Once("arrive"+u.index,u.age-CrownSaucer.Entry))S.Ring(dx,dy+40,260+u.tier*40,u.tier==3?CrownSparks.C(190,140,255):u.tier==2?CrownSparks.C(255,200,95):mint,640,6+u.tier);
        if(S.Once("lock"+u.index,u.age-CrownSaucer.Lock))S.Ring(T.x,T.y+34,150+u.tier*25,u.tier==3?CrownSparks.C(160,235,255):CrownSparks.C(160,255,215),520,4+u.tier);
        if(u.age>CrownSaucer.Lock&&u.sinceHit<0){
            if(Time.frameCount%2==0)for(int i=0;i<2+u.tier;i++)S.Lift(T.x,T.y+30,half*2,u.tier==3?CrownSparks.C(190,140,255):u.tier==2?CrownSparks.C(255,200,90):mint);
            if(u.power>.3f&&Time.frameCount%4==0)S.Lightning(dx+S.Any(-40,40),dy+30,T.x+S.Any(-half,half),T.y+S.Any(-34,34),3+u.tier,140,1,u.tier==3?CrownSparks.C(160,235,255):u.tier==2?CrownSparks.C(255,200,90):mint);
        }
        if(S.Once("fire"+u.index,u.sinceHit)){
            var main=u.tier==3?CrownSparks.C(190,130,255):u.tier==2?CrownSparks.C(255,185,65):CrownSparks.C(110,255,190);
            for(int i=0;i<3;i++)S.Beam(dx,dy+30,T.x,T.y,46+u.tier*10-i*15,i%2==1?Color.white:main,300);
            S.Lightning(dx,dy+30,T.x,T.y,8+u.tier*2,440,4+u.tier,u.tier==3?CrownSparks.C(150,240,255):main);
            float span=(u.tier==3?112:76)*sc*boost;
            if(u.tier>=2)foreach(int side in new[]{-1,1})S.Beam(dx+side*span,dy+28,T.x,T.y,u.tier==3?24:16,u.tier==3?CrownSparks.C(140,240,255):CrownSparks.C(255,140,60),280);
        }
        if(u.age>CrownSaucer.Exit&&u.Visible)S.Rush(dx,dy,dx>T.x?1:-1,-1,3);
        if(S.Once("leave"+u.index,u.age-CrownSaucer.Exit))S.Ring(dx,dy,300+u.tier*40,CrownSparks.C(200,255,230),520,5);
        if(u.Visible){
            int frame=(int)(now*1000/43)%10;
            if(u.tier==3)for(int side=-1;side<2;side+=2){
                float ex=Mathf.Min(112*sc*boost,287),bob=side*-10*Mathf.Sin(now*8);
                Sprite("ufo-2",5,2,(frame+3)%10,new Vector2(dx+side*ex,dy+26+bob),new Rect(-125,-120,250,250),sc*.52f,sc*.52f,rot*.8f+6*side);
            }
            Sprite("ufo-"+u.tier,5,2,frame,new Vector2(dx,dy),new Rect(-125,-120,250,250),sc*1.2f*boost,sc*1.2f*boost,rot);
        }
    }
    void PaintComet(CrownComet c,Vector2 T,int lane){
        int hot=c.tier==3?0xe8a0ff:c.tier==2?0x83e5ff:0xffb060;
        var from=new Vector2(T.x>422?-28:872,T.y<156?242:-32);
        if(c.Flying){
            var at=Vector2.Lerp(from,T,c.distance);float near=c.distance;
            Fill(new Rect(T.x-60*near,T.y-60*near,120*near,120*near),0x000000,60*near,.4f*near);
            Ring(T,(70-22*c.progress)*1.1f,2,0xff504e,.6f+.4f*Mathf.Sin(c.progress*22));
            if(c.distance>0&&c.distance<1){
                bool two=c.tier==2,three=c.tier==3;var away=(from-T).normalized;var heart=three?CrownSparks.C(255,210,255):two?CrownSparks.C(175,245,255):CrownSparks.C(255,235,140);var rim=three?CrownSparks.C(160,45,255):two?CrownSparks.C(40,120,255):CrownSparks.C(200,40,0);
                Sparks.Flame(at.x+away.x*30,at.y+away.y*30,away.x,away.y,5+c.tier*2,200,.45f,16,44,500,900,heart,rim);
                sparks.Burst(at.x,at.y,c.tier,40,180,400,800,3,8,heart,rim,120);
            }
            Sprite("comet-"+c.tier,1,6,(int)(c.progress*35)%6,at,new Rect(-95,-95,560,190),c.size,c.size,Angle(from-T),c.progress*5);
            for(int i=0;i<12;i++){
                float u=Mathf.Repeat(i*.618f+c.progress*5,1);var p=at+(from-T).normalized*(30+190*u)*c.size+new Vector2(Scatter(i,2)-.5f,Scatter(i,3)-.5f)*(50*u*c.size);float r=3*(1-u);
                Fill(new Rect(p.x-r,p.y-r,r*2,r*2),i%2==0?0xfff3c4:hot,r,1-u);
            }
            if(c.tier==3)Ring(at,40*c.size,2,0xffe182,.6f);
        }
        if(c.tier==3&&Sparks.Once("echo"+lane,c.sinceHit-CrownComet.Echo)){
            sparks.Ring(T.x,T.y,460,CrownSparks.C(255,215,130),720,10);sparks.Explosion(T.x,T.y,1.8f,CrownSparks.C(255,220,130),CrownSparks.C(190,70,255),CrownSparks.C(150,240,255));
        }
    }
    void PaintSwords(CrownVolley v,Vector2 T,int tier){
        const float sx=422,sy=187;int hot=tier==3?0x85faff:tier==2?0xffa24c:0xffe881;float now=Time.unscaledTime;
        float fade=1-v.Recovery,summon=v.Summon,dive=v.Dive;
        void Sword(Vector2 at,float length,float width,float degrees,float roll,float alpha)=>
            Sprite("sword-"+tier,2,5,Mathf.RoundToInt(9*Mathf.Min(1,Mathf.Abs(roll))),at,new Rect(-145,-50,290,100),length/200,width/12,degrees,alpha);
        if(summon>0){
            Sprite("gate-"+tier,1,1,0,new Vector2(sx,sy),new Rect(-130,-75,260,150),1.12f*summon,1.12f*summon,0,fade);
            Sprite("wings-"+tier,1,1,0,new Vector2(sx,sy),new Rect(-280,-250,560,420),.88f*(.5f+.5f*summon),.88f*(.5f+.5f*summon)*(1+.04f*Mathf.Sin(now*6)),0,summon*(1-dive*dive)*fade);
        }
        for(int i=0;i<v.count;i++){
            float u=v.Spread(i),draw=v.Draw(u),travel=v.Flight(u);if(draw<=0)continue;
            var at=new Vector2(sx+u*268,sy+62*u*u-37);var to=new Vector2(T.x+44*u,T.y);
            if(travel<1){
                float aim=Angle(to-at),start=90+u*16,a=Mathf.LerpAngle(start,aim,Mathf.SmoothStep(0,1,Mathf.Min(1,travel*3))),length=124*draw,d=travel*travel;
                var b=at+Along(start)*(length*.36f);var p=b+(to-b-Along(aim)*(length*.59f))*d;
                Sprite("gate-"+tier,1,1,0,at,new Rect(-130,-75,260,150),.29f,.29f,u*16,draw*(1-travel));
                if(travel>.15f)Beam(at,p,4,hot,.5f);
                Sword(p,length,8*draw,a,Mathf.Sin(Mathf.PI*(1-draw+travel)),1);
            }
            float hit=v.age-CrownVolley.Charge-CrownVolley.Rain*(.54f+.36f*Mathf.Abs(u));
            if(Sparks.Once("blade"+v.index+"-"+i,hit)){
                sparks.Burst(to.x,to.y,9+tier,120,360,140,360,3,6,Color.white,CrownSparks.C(255,190,54));sparks.Ring(to.x,to.y,58,CrownSparks.C(255,216,110),220,3);
            }
        }
        if(summon>0&&fade>0){
            var s=new Vector2(sx,sy);float angle=Angle(T-s),length=(228+18*Mathf.Sin(dive*Mathf.PI))*summon,pivot=90-.57f*Mathf.Rad2Deg;
            float a=Mathf.LerpAngle(pivot,angle,Mathf.SmoothStep(0,1,dive)),power=Mathf.Sin(Mathf.PI*dive);var way=Along(angle);
            var at=s+(T-s-way*(length*.59f))*(dive*dive)-way*(41*power);
            Halo(at,104,hot,.46f*fade);
            for(int i=0;i<12;i++){
                float phase=Mathf.Repeat(now/.53f+i/12f,1),r=(1-phase)*88*summon,spin=i*2.4f+phase*3;var p=at-Along(a)*(length*.28f)+new Vector2(Mathf.Cos(spin),Mathf.Sin(spin))*r;float dot=(1.5f+2.5f*power)*phase;
                Fill(new Rect(p.x-dot,p.y-dot,dot*2,dot*2),i%2==0?0xffffff:hot,dot,fade);
            }
            Sword(at,length,17*summon,a,.7f*Mathf.Cos(summon*Mathf.PI/2)+.59f*power,fade);
        }
    }
    void PaintIce(CrownIce c,int source,Vector2 T,float radius,Func<int,(Vector2 at,float radius)> hand){
        const float size=265;int tint=c.tier==3?0xbf9bff:0x79faff;float now=Time.unscaledTime;
        void Lance(Vector2 at,float length,float width,float degrees,float alpha,int i=0)=>
            Sprite("ice-"+c.tier,2,3,(int)(now*10+i)%6,at,new Rect(-120,-45,240,90),length/200,width/32,degrees,alpha);
        var s=hand(source).at;var forge=new Vector2(T.x>422?304:540,218);float angle=Angle(T-forge);var d=Along(angle);
        if(c.sinceHit<0){
            var at=Vector2.Lerp(s,forge,c.grow);float flown=c.flight;
            if(c.grow>.01f&&flown<1){
                float k=size*.49f*c.grow/100;
                Sprite("seal-"+c.tier,1,1,0,at,new Rect(-125,-125,250,250),k,k,now*75,(1-flown)*.85f);
                float length=size*c.grow*(1-flown*.37f);var p=at+(T-at)*flown-d*(length*.42f*flown+c.pull*36);float a=angle+(1-c.grow)*143;var way=Along(a);var across=new Vector2(-way.y,way.x);
                if(flown>0)Sparks.Rush(at.x+(T.x-at.x)*flown,at.y+(T.y-at.y)*flown,d.x,d.y,4);
                Halo(p,size*.59f,tint,.44f);
                if(flown>0)Beam(p-d*(size*1.4f*flown),p,length*.13f,0x149dff,.5f);
                for(int i=0;i<c.Satellites;i++){
                    float turn=now*5+i*Mathf.PI*2/c.Satellites,orbit=(.05f+.31f*(1-c.build))*(1-flown*.8f);
                    Lance(p-way*(length*(.38f+.19f*Mathf.Cos(turn)))+across*(Mathf.Sin(turn)*length*(orbit+.16f)),length*.22f,length*.032f,a-16*Mathf.Sin(turn)*(1-flown),1,i);
                }
                Lance(p,length,length*.145f,a,1);
            }
            if(c.frost>0){
                float show=Part01(c.frost*2.2f),grown=(1-Mathf.Pow(1-show,3))*radius/62;
                Halo(T,110*grown,tint,.27f);
                Sprite("glacier-"+c.tier,1,1,0,T,new Rect(-160,-165,320,300),grown,grown,0,show);
                if(c.frost<.63f){float length=size*.63f*(1-c.frost/.63f);Lance(T-d*(length*.42f),length,length*.145f,angle,1);}
            }
            float struck=c.age-CrownIce.Formation(c.index)-CrownIce.Draw-CrownIce.Flight;
            if(Sparks.Once("frozen"+c.index,struck)){sparks.Ring(T.x,T.y,152,CrownSparks.C(130,241,255),350,5);sparks.Freeze(70);sparks.Shake(9,290);}
        }else{
            // The glacier's pieces are thrown by CrownSparks.Shatter.
        }
    }
}
#endif
