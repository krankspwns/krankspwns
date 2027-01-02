#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    int splitHands;
    readonly Texture2D[] katanaSheets=new Texture2D[3];
    (int draws,int swings,int cuts,int bursts) bladeSample;

    void DrawSplitHand(string[] hand,float x,float y,int axis,float amount){
        splitHands++;
        // Clip the actual revealed faces along the first cut. Narrow columns
        // approximate the diagonal without needing a separate card texture.
        float width=hand.Length*44-2;
        var pivot=new Vector2(x+width/2,y+30.5f);
        var saved=GUI.matrix;
        for(int sign=-1;sign<=1;sign+=2){
            var move=new Vector2(axis*sign*12,sign*7)*amount;
            GUI.matrix=saved*Matrix4x4.Translate(move);
            GUIUtility.RotateAroundPivot(sign*5*amount,pivot);
            for(int j=0;j<hand.Length;j++){
                for(int dx=0;dx<42;dx+=3){
                    float edge=Mathf.Clamp(30.5f+Mathf.Tan(-.52f*axis)*(j*44+dx+1.5f-width/2),0,61);
                    float top=sign<0?0:edge,height=sign<0?edge:61-edge;
                    if(height<=0)continue;
                    GUI.BeginGroup(new Rect(x+j*44+dx,y+top,3,height));
                    DrawFace(new Rect(-dx,-top,42,61),hand[j],Gold,Color.white);
                    GUI.EndGroup();
                }
            }
        }
        GUI.matrix=saved;
    }
    void DrawKatana(CrownShowdown show,float elapsed,int columns,float pitch,int champion){
        int tier=show.tier;
        if(elapsed<0||elapsed>CrownKatana.Impact(tier,show.targets.Length-1)+1.05f)return;
        if(!katanaSheets[tier-1])katanaSheets[tier-1]=Resources.Load<Texture2D>("Crown/katana-"+tier);
        var sheet=katanaSheets[tier-1];
        if(!sheet)return;
        var board=GUI.matrix;GUI.matrix=board*Matrix4x4.Translate(new Vector3(0,64,0));
        var saved=GUI.matrix;
        var prior=GUI.color;
        void Paint(Vector2 center,float angle,float scale,float alpha,int x,int y,int w,int h,float px,float py,int facing=1){
            GUI.matrix=saved*Matrix4x4.TRS(center,Quaternion.identity,new Vector3(facing*scale,scale,1))*
                Matrix4x4.Rotate(Quaternion.Euler(0,0,angle*Mathf.Rad2Deg));
            GUI.color=new Color(1,1,1,alpha);
            GUI.DrawTextureWithTexCoords(new Rect(-px,-py,w,h),sheet,new Rect(x/2048f,1-(y+h)/2048f,w/2048f,h/2048f));
        }
        void Sparks(Vector2 center,float t,int count,bool final){
            if(t<0||t>=(final?.84f:.4f))return;
            GUI.matrix=saved;
            var tint=final?(tier==3?new Color(.64f,.81f,1):tier==2?new Color(1,.51f,.16f):new Color(1,.52f,.67f)):new Color(1,.25f,.4f);
            for(int j=0;j<count;j++){
                float k=t/(final?.38f+j*37%461*.001f:.15f+j*37%251*.001f);
                if(k>=1)continue;
                float angle=j*2.4f,d=t*((final?100:120)+j*163%431);
                float size=(2+j%(final?5:3))*(1-k);
                Vector2 p=center+new Vector2(d*Mathf.Cos(angle),d*Mathf.Sin(angle)+(final?130*t*t:0));
                Box(new Rect(p.x,p.y,size,size),Color.Lerp(Color.white,tint,k));
            }
        }
        for(int n=0;n<show.targets.Length;n++){
            int seat=show.targets[n];
            var target=new Vector2(StrikeSpots.X(seat,48+seat%columns*pitch+(pitch-9)/2),StrikeSpots.Y(seat,356+seat/columns*112));
            int axis=target.x>=640?1:-1;
            var s=new CrownKatana(elapsed,tier,n,axis);
            if(s.sinceHit>=0){
                if(s.BurstAge<.84f){
                    Sparks(target,s.BurstAge,52,true);
                    bladeSample.bursts++;
                }
                continue;
            }
            if(s.clock<0){
                if(n!=0)continue;
                const float unit=1.65f;
                var start=new Vector2(StrikeSpots.X(champion,640+(champion-(show.cards.Length-1)*.5f)*1.95f*SeatScale*800/7.1f),StrikeSpots.Y(champion,130));
                var center=Vector2.Lerp(start,new Vector2(640-axis*unit*75,376),s.Lift)+new Vector2(-axis*32,12)*(unit*s.Pull);
                int frame=Mathf.RoundToInt(s.DrawProgress*9);
                Paint(center,-.82f+.54f*s.Lift-.18f*s.Pull,unit*(.16f+.84f*s.Lift),1-s.Retreat,
                    frame%2*800,frame/2*240,800,240,202,160,axis);
                if(elapsed>.577f&&elapsed<.97f)Sparks(center,elapsed-.577f,16,false);
                bladeSample.draws++;
                continue;
            }
            for(int i=0;i<CrownKatana.Cuts(tier);i++){
                float a=s.Angle(i);
                if(s.Alpha(i)>0){
                    float direction=a+(target.y+64<400?Mathf.PI:0);
                    var wrist=target+new Vector2(Mathf.Sin(direction),-Mathf.Cos(direction))*(285*.72f);
                    int frame=Mathf.RoundToInt(elapsed/.084f)&7;
                    Paint(wrist,direction+Mathf.PI/2+(s.Swing(i)-.5f)*3.1f,285/(290*.9f),s.Alpha(i),
                        frame%4*512,1200+frame/4*152,512,152,184,80);
                    bladeSample.swings++;
                }
                float k=s.Swipe(i);
                if(k>0&&k<1){
                    int f=(int)(k*12);
                    Paint(target,a,664f/192,1,f%4*512,1504+f/4*176,512,176,256,51);
                    bladeSample.cuts++;
                }
                if(k>.18f&&k<1.6f)Paint(target,a-Mathf.PI/2,3.02f,Mathf.Clamp01((1.6f-k)*2),1760,0,128,1024,64,512);
                Sparks(target,s.Time(i)-(i==0?.1275f:.0925f),16,false);
            }
        }
        GUI.matrix=saved;
        GUI.color=prior;
        GUI.matrix=board;
    }
}
#endif
