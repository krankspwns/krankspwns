#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    Texture2D tarotSheet;
    (int cards,int seals,int heroes,int cuts) tarotSample;
    void DrawTarot(CrownTarot deck,float elapsed){
        if(elapsed<0||elapsed>deck.Impact(deck.hands.Length-1)+.75f)return;
        if(!tarotSheet)tarotSheet=Resources.Load<Texture2D>("Crown/tarot");
        if(!tarotSheet)return;
        float clock=deck.Clock(elapsed);
        int tier=deck.tier,row=tier-1;
        var board=GUI.matrix;GUI.matrix=board*Matrix4x4.Translate(new Vector3(0,64,0));
        var prior=GUI.color;
        var saved=GUI.matrix;
        void Place(float x,float y,float angle,float sx,float sy){
            GUI.matrix=saved*Matrix4x4.TRS(new Vector3(x,y,0),Quaternion.Euler(0,0,angle*Mathf.Rad2Deg),new Vector3(sx,sy,1));
        }
        void Stamp(float x,float y,float angle,float sx,float sy,int u,int v,int w,int h,Color tint,float alpha,int cy=-1){
            Place(x,y,angle,sx,sy);
            tint.a=alpha;GUI.color=tint;
            GUI.DrawTextureWithTexCoords(new Rect(-w/2,cy<0?-h/2:-cy,w,h),tarotSheet,
                new Rect(u/2048f,1-(v+h)/2048f,w/2048f,h/2048f));
        }
        Color rim=tier==3?new Color(.76f,.51f,1):tier==2?new Color(1,.41f,.25f):new Color(1,.84f,.41f);
        Color impact=tier==3?new Color(.8f,.57f,1):tier==2?new Color(1,.72f,.27f):new Color(1,.86f,.43f);
        foreach(var hand in deck.hands){
            float age=clock-hand.start,after=clock-hand.hit;
            if(age<0||after>=.52f)continue;
            var pose=new CrownTarot.Pose(hand,age,tier);
            if(pose.alpha>.01f){
                if(pose.ring>.02f){
                    float size=.45f+.55f*pose.ring;
                    Stamp(hand.x,hand.y,elapsed*1.2f,size,size,row*384,1152,384,384,Color.white,
                        pose.alpha*Mathf.Clamp01(pose.ring*1.4f));
                    tarotSample.seals++;
                }
                // Reconstruct the ribbon from recent poses without retaining
                // per-frame state or advancing it on additional IMGUI passes.
                int points=age<CrownTarot.Orbit?8:7;
                for(int i=0;i<deck.Count;i++){
                    float last=Mathf.Min(age,CrownTarot.Orbit+CrownTarot.Slam);
                    var b=deck.Card(hand,last,i);
                    for(int j=1;j<points&&last>0;j++){
                        last=Mathf.Max(0,last-1/60f);
                        var a=deck.Card(hand,last,i);
                        float dx=b.x-a.x,dy=b.y-a.y,frac=1-(float)j/points;
                        float length=Mathf.Sqrt(dx*dx+dy*dy),width=2+frac*(tier==3?6.5f:5);
                        if(length>.1f){
                            Place(a.x,a.y,Mathf.Atan2(dy,dx),1,1);
                            rim.a=frac*.65f*pose.alpha;
                            Box(new Rect(-1,-width/2,length+2,width),rim);
                        }
                        b=a;
                    }
                }
                for(int i=0;i<deck.Count;i++){
                    var c=deck.Card(hand,age,i);
                    Stamp(c.x,c.y,c.angle,c.width,1,i*128,768+row*128,128,128,Color.white,pose.alpha);
                    tarotSample.cards++;
                }
                if(pose.hero>.02f){
                    int frame=Mathf.RoundToInt(elapsed/.072f)&7;
                    Stamp(pose.x,pose.y,Mathf.Sin(elapsed*5)*.05f*(1-pose.fall),pose.scale,pose.scale,
                        frame*256,row*256,256,256,Color.white,pose.alpha*Mathf.Clamp01(pose.hero*1.35f));
                    tarotSample.heroes++;
                }
            }
            if(after<0)continue;
            float k=after/.52f,r=(280+tier*55)*(1-Mathf.Pow(1-k,3))/154;
            if(r>0)Stamp(hand.x,hand.y,0,r,r,1248,1184,320,320,impact,1-k);
            float glow=(1.32f+row*.38f)*(.5f+k);
            Stamp(hand.x,hand.y,0,glow,glow,1664,1216,256,256,impact,1-k);
            if(after<.44f){
                float reveal=after/(.44f*.35f);
                int frame=Mathf.Min(3,(int)(reveal*4));
                for(int i=0;i<deck.Cuts;i++){
                    int color=tier==3&&i%2==1?3:row;
                    Stamp(hand.x,hand.y,i*Mathf.PI/(tier==3?3:2)-.52f,1,1,frame*512,1536+color*128,512,128,
                        Color.white,Mathf.Clamp01((.44f-after)/(.44f*.65f)),32);
                    tarotSample.cuts++;
                }
            }
        }
        GUI.matrix=saved;GUI.color=prior;
        GUI.matrix=board;
    }
}
#endif
