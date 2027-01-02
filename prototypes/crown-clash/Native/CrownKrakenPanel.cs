#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    Texture2D krakenSheet;
    (int bodies,int arms,int waves,int rings) krakenSample;
    void DrawKraken(CrownKraken boss,float elapsed){
        if(elapsed<0||elapsed>boss.Impact(boss.strikes.Length-1)+1.2f)return;
        if(!krakenSheet)krakenSheet=Resources.Load<Texture2D>("Crown/kraken");
        if(!krakenSheet)return;
        var board=GUI.matrix;GUI.matrix=board*Matrix4x4.Translate(new Vector3(0,64,0));
        var prior=GUI.color;
        var saved=GUI.matrix;
        int row=boss.tier-1,frame=Mathf.RoundToInt(elapsed/.088f)&7;
        float clock=boss.Clock(elapsed),scale=boss.scale;
        Color ink=boss.tier==3?new Color(.55f,1,.96f):boss.tier==2?new Color(1,.51f,.43f):new Color(.35f,.9f,.8f);
        void Stamp(Rect rect,int u,int v,int w,int h,Color tint,float alpha){
            tint.a=alpha;GUI.color=tint;
            GUI.DrawTextureWithTexCoords(rect,krakenSheet,new Rect(u/2048f,1-(v+h)/2048f,w/2048f,h/2048f));
        }
        void Drop(float x,float y,float size,Color color,float alpha){
            Stamp(new Rect(x-size/2,y-size/2,size,size),1664,1140,128,128,color,alpha);
        }
        void Arm(CrownKraken.Pose pose,int index){
            if(pose.reach<=.02f)return;
            float width=boss.Width(index)/18;
            var a=pose.Point(boss,index,0,elapsed);
            for(int j=1;j<=16;j++){
                var b=pose.Point(boss,index,j,elapsed);
                float dx=b.x-a.x,dy=b.y-a.y,len=Mathf.Sqrt(dx*dx+dy*dy);
                GUI.matrix=saved*Matrix4x4.TRS(new Vector3(a.x,a.y,0),Quaternion.Euler(0,0,Mathf.Atan2(dy,dx)*Mathf.Rad2Deg),Vector3.one);
                // Overlap adjacent strips at the bend to keep the ridge continuous.
                float overlap=Mathf.Min(len*.5f,2.5f);
                Stamp(new Rect(-overlap,-32*width,len+2*overlap,64*width),
                    12+(j-1)*20,1344+row*64,20,64,Color.white,pose.alpha);
                a=b;
            }
            GUI.matrix=saved;
            krakenSample.arms++;
        }
        foreach(var s in boss.strikes){
            float age=clock-s.start,after=clock-s.hit;
            if(age<0||after>.98f)continue;
            var p=new CrownKraken.Pose(s,clock);
            if(p.rise>.02f){
                Stamp(new Rect(p.x-192*p.rise,p.y+26-128*p.rise,384*p.rise,256*p.rise),
                    row*384,1076,384,256,Color.white,p.alpha);
            }
            var live=new BeastState{rise=p.rise,reach=p.reach,squeeze=p.squeeze,pleased=p.joy,t=elapsed*1000,x=(s.x-p.x)/scale,y=(p.y-s.y)/scale};
            bool whole=p.rise>.02f&&Creature("kraken",boss.tier,live,p.x,p.y,0,scale,scale,p.alpha);
            if(whole){krakenSample.bodies++;krakenSample.arms+=boss.Count;}
            for(int i=0;i<boss.Back&&!whole;i++)Arm(p,i);
            if(p.rise>.02f&&!whole){
                float h=scale/.9f,w=h*(.84f+.16f*p.rise);
                Stamp(new Rect(p.x-128*w,p.y+70*(1-p.rise)-184*h,256*w,256*h),
                    frame*256,row*256,256,256,Color.white,p.alpha*p.rise);
                krakenSample.bodies++;
            }
            for(int i=boss.Back;i<boss.Count&&!whole;i++)Arm(p,i);
            if(p.rise>.02f){
                Stamp(new Rect(p.x-128*scale,p.y+26*scale,256*scale,80*scale),
                    frame*256,768+row*80,256,80,Color.white,p.alpha);
                krakenSample.waves++;
            }
            if(after<0){
                for(int i=0;i<39;i++){
                    float t=age-i*.023f;
                    if(t<0||t>.52f)continue;
                    Drop(s.x+i*73%192-96+(i*59%170-85)*t,s.y+i*47%68-20-(75+i*79%135)*t+210*t*t,
                        4+i%6,ink,1-t/.52f);
                }
                continue;
            }
            for(int i=0;i<boss.Ink+boss.Spray;i++){
                bool dark=i<boss.Ink;
                float k=after/(dark?.48f+(i*73%501)*.001f:.36f+(i*79%401)*.001f);
                if(k>=1)continue;
                float angle=i*2.4f,r=after*(dark?120+i*197%401:140+i*163%341);
                Color color=dark?Color.Lerp(new Color(.086f,.063f,.18f),new Color(.03f,.016f,.078f),k):Color.Lerp(Color.white,ink,k);
                Drop(s.x+r*Mathf.Cos(angle),s.y+r*Mathf.Sin(angle)+(dark?160:60)*after*after,
                    (dark?6+i%10:5+i%8)*(1-k),color,1-k);
            }
            if(after<.54f){
                float k=after/.54f,r=(270+boss.tier*55)*(1-Mathf.Pow(1-k,3))*160/154;
                Stamp(new Rect(s.x-r,s.y-r,2*r,2*r),1248,1044,320,320,ink,1-k);
                krakenSample.rings++;
            }
        }
        GUI.matrix=saved;GUI.color=prior;
        GUI.matrix=board;
    }
}
#endif
