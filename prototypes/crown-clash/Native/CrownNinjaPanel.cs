#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    Texture2D ninjaSheet;
    (int heroes,int stars,int giants,int slashes) ninjaSample;
    void DrawNinjas(CrownShowdown show,float elapsed,int columns,float pitch,int champion){
        if(elapsed<0||elapsed>3.81f+(show.targets.Length-1)*CrownNinja.Interval)return;
        if(!ninjaSheet)ninjaSheet=Resources.Load<Texture2D>("Crown/ninja");
        if(!ninjaSheet)return;
        var board=GUI.matrix;GUI.matrix=board*Matrix4x4.Translate(new Vector3(0,64,0));
        var prior=GUI.color;
        var saved=GUI.matrix;
        int tier=show.tier;
        Color accent=tier==1?Color.red:tier==2?Gold:new Color(.77f,.4f,1);
        void Stamp(Vector2 center,float rotation,float width,float height,int x,int y,int w,int h,Color color,float alpha,int facing=1){
            GUI.matrix=saved*Matrix4x4.TRS(center,Quaternion.Euler(0,0,rotation),new Vector3(facing,1,1));
            color.a=alpha;
            GUI.color=color;
            GUI.DrawTextureWithTexCoords(new Rect(-width/2,-height/2,width,height),ninjaSheet,
                new Rect(x/2048f,1-(y+h)/2048f,w/2048f,h/2048f));
        }
        void Blade(Vector2 center,float rot,float radius,float alpha){
            int frame=Mathf.RoundToInt(rot/43)&7;
            Stamp(center,rot,3.19f*radius,3.19f*radius*2/3,192*(frame%4),1728+128*(frame/4),192,128,Color.white,alpha);
        }
        for(int n=0;n<show.targets.Length;n++){
            var s=new CrownNinja(elapsed,tier,n);
            if(!s.Visible)continue;
            int seat=show.targets[n];
            var target=new Vector2(StrikeSpots.X(seat,48+seat%columns*pitch+29+22*(show.cards[seat].Length-1)),StrikeSpots.Y(seat,342+seat/columns*112));
            int dir=target.x>640?1:-1;
            float t=s.clock,u=Mathf.Clamp01(t-.54f),scale=(StrikeSpots.spots==null?1.44f:1.28f)*(tier==1?1:1.15f);
            var focus=new Vector2(StrikeSpots.Across(dir>0?304:540,1280*(dir>0?.36f:.64f)),StrikeSpots.Down(199,344));
            var drift=new Vector2(-dir*90,60);
            if(t<1.54f){
                float k=Mathf.Clamp01(t/.54f),v=1-k,e=k<.5f?4*k*k*k:1-4*v*v*v;
                var origin=new Vector2(StrikeSpots.X(champion,640+(champion-(show.cards.Length-1)*.5f)*1.95f*SeatScale*800/7.1f),StrikeSpots.Y(champion,130));
                var center=Vector2.Lerp(origin,focus,e)+drift*u*u-Vector2.up*(48*Mathf.Sin(k*Mathf.PI));
                float size=scale*(.14f+.86f*e);
                int pose=Mathf.RoundToInt(Mathf.Clamp01((t-.47f)/.21f)*7);
                float ms=t*1000,cast=Mathf.Clamp01((ms-470)/210);
                var live=new BeastState{cast=cast,wind=Mathf.Clamp01((ms-230)/340),rest=Mathf.Max(0,(ms-720)/360),t=ms};
                float seen=Mathf.Clamp01(k*3)*Mathf.Clamp01((1-u)/.57f);
                GUI.matrix=saved;
                if(Creature("ninja",tier,live,center.x,center.y+14*size,0,1.06f*size*dir,1.06f*size,seen)){
                    // The first star leaves from the hand that holds it.
                    if(cast<.86f){var grip=beasts.hold+new Vector2(6,-10);Blade(center+new Vector2(grip.x*dir*1.06f,14+grip.y*1.06f)*size,ms*.32f*dir,21*1.06f*size,seen);}
                }else Stamp(center,0,512*size,288*size,pose%4*512,((tier-1)*2+pose/4)*288,512,288,
                    Color.white,Mathf.Clamp01(k*3)*Mathf.Clamp01((1-u)/.57f),dir);
                ninjaSample.heroes++;
            }
            if(t>=.54f&&t<2.36f){
                float r=t<1.54f?120-30*Mathf.SmoothStep(0,1,u):90-12*Mathf.Sin(Mathf.Clamp01((t-1.54f)/.62f)*18);
                Stamp(target,t*2*Mathf.Rad2Deg,r*256/90,r*256/90,832,1728,256,256,accent,.92f);
            }
            for(int i=0;i<s.Count&&s.Launch(i)<=t&&s.StarAlpha>0;i++){
                float d=s.Launch(i)-.54f;
                var hand=focus+drift*d*d+new Vector2(dir*100,-29)*scale;
                var p=s.Offset(i);
                float k=Mathf.Clamp01((t-s.Launch(i))/.4f),bend=(i*73%181)-90;
                var center=Vector2.Lerp(hand,target+new Vector2(p.x,p.y),k*(2-k))+
                    new Vector2(bend,-.6f*Mathf.Abs(bend))*Mathf.Sin(k*Mathf.PI);
                float rot=i*137+t*900+700*Mathf.Clamp(t-2.16f,0,.2f)-500*Mathf.Max(0,t-2.36f);
                Blade(center,rot,18+i%3*2+(tier-1)*2,s.StarAlpha);
                ninjaSample.stars++;
            }
            for(int i=0;i<s.Giants;i++){
                float k=(t-2.36f)/.34f,sign=i==0?1:-1;
                var center=target+new Vector2(520,-65)*((k-.5f)*sign);
                float radius=(tier==1?64:tier==2?72:82)*(i==0?1:.92f);
                for(int j=3;j>0;j--)Blade(center-Vector2.right*(11.2f*j*sign),(960*k-16*j)*sign,radius,.18f);
                Blade(center,960*k*sign,radius,1);
                ninjaSample.giants++;
            }
            for(int i=0;i<2*tier+1;i++){
                float alpha=s.Fade(i);
                if(alpha<=0)continue;
                var cut=s.Cut(i);
                var center=target+new Vector2(.6f,1)*cut.offset;
                float angle=cut.angle*Mathf.Rad2Deg,length=380+tier*25;
                Stamp(center,angle,length,(17+tier*2)*64f/28,1152,1824,512,64,Color.white,alpha);
                Stamp(center,angle,length,(7+tier)*64f/28,1152,1824,512,64,accent,alpha);
                ninjaSample.slashes++;
            }
        }
        GUI.matrix=saved;
        GUI.color=prior;
        GUI.matrix=board;
    }
}
#endif
