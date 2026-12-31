using System;
using System.Linq;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Door numbers describe the carriage. Only allies have a name in the aisle.
sealed class TrainPatrol {
    public bool inside,empty,hidden;
    public int door,size;
    public static int Offset(int size,int from,int to){
        int d=to-from;
        return Math.Abs(d)>size/2?d-Math.Sign(d)*size:d;
    }
    public void Attach(PartyTable.View v,bool[] alive){
        size=alive.Length;
        int count=size;
        bays=Enumerable.Range(0,count).Select(i=>(offset:Offset(count,door,i),seat:i,open:alive[i]))
            .Where(x=>Math.Abs(x.offset)<=3).ToArray();
        v.map=Enumerable.Range(0,count).Select(i=>new PartyTable.MapItem{
            x=10+275*(i%6),y=20+420*(i/6),w=272,h=360,
            label=(door==i?"▶ ":"")+(i+1)+(alive[i]?"":" ×")
        }).ToArray();
        v.activity=this;
    }
    public float budget;
    public (int offset,int seat,bool open)[] bays;
    public (int offset,int dir,string ally)[] figures;
    public bool Danger=>System.Array.Exists(figures,f=>f.ally==null&&System.Math.Abs(f.offset)<=1);
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyTable {
    partial void DrawTrainCorridor(ref bool drawn){
        if(!(state.activity is TrainPatrol p))return;
        drawn=true;
        if(privateOpen)return;
        if(Button(new Rect(989,311,222,45),mutePatrol?"Steps off":"Steps on")){
            mutePatrol=!mutePatrol;
            if(mutePatrol)stage.QuietPatrol();
        }
        if(!p.inside)Label(new Rect(372,221,536,34),"Walk  WASD or left drag    Look  Q / E or right drag",16,Color.white);
        Color wood=new Color(.35f,.18f,.12f),jade=new Color(.08f,.32f,.33f);
        Color lamp=new Color(1,.84f,.54f),alert=new Color(1,.5f,.34f);
        void Tile(float x,float y,float w,float h,Color c)=>Box(new Rect(x,y,w,h),c);
        Tile(55,368,700,184,wood);
        Tile(59,372,692,176,new Color(.04f,.11f,.16f));
        Tile(59,372,692*p.budget,5,p.budget<.2f?alert:Gold);
        if(p.inside){
            // A curtained compartment, with no sightline into the aisle.
            Tile(82,389,202,142,wood);
            Tile(92,397,182,124,jade);
            Tile(180,397,5,124,Ink);
            for(int i=0;i<4;i++){
                Tile(79+8*i,388,5,142,Gold);
                Tile(259+8*i,388,5,142,Gold);
            }
            Tile(322,475,356,42,wood);
            Tile(331,464,338,24,Color.white);
            Tile(341,448,82,21,lamp);
            Tile(438,457,224,36,jade);
            Tile(681,414,6,103,Gold);
            Tile(663,408,42,27,lamp);
            Label(new Rect(311,393,351,40),"CABIN "+(p.door+1)+(p.empty?"    /    EMPTY":""),21,lamp);
        }else{
            foreach(var bay in p.bays){
                float x=405+bay.offset*98;
                bool here=bay.offset==0;
                Tile(x-37,389,74,102,here?Gold:wood);
                Tile(x-32,394,64,97,bay.open?jade:Ink);
                Tile(x-25,402,50,32,Ink);
                Label(new Rect(x-25,402,50,32),(bay.seat+1).ToString(),19,here?Gold:Color.white);
                Tile(x+19,451,8,7,Gold);
                if(!bay.open)Tile(x-35,447,70,9,wood);
                int total=0,index=0;
                foreach(var f in p.figures)if(f.offset==bay.offset)total++;
                foreach(var f in p.figures){
                    if(f.offset!=bay.offset)continue;
                    float dx=Mathf.Min(28,88f/total),cx=x+(index++-(total-1)*.5f)*dx;
                    Color c=f.ally!=null?Gold:Mathf.Abs(f.offset)<=1?alert:Color.white;
                    Tile(cx-dx*.23f,444,dx*.46f,13,c);
                    Tile(cx-dx*.4f,459,dx*.8f,32,c);
                    if(f.dir!=0)Label(new Rect(cx-11,459,22,29),f.dir<0?"<":">",16,Ink);
                }
            }
            Tile(59,491,692,3,wood);
            Label(new Rect(70,498,670,43),(p.hidden?"HIDDEN":"IN THE AISLE")+
                "    /    DOOR "+(p.door+1)+(p.Danger?"    /    MOVEMENT NEARBY":""),18,p.Danger?alert:lamp);
        }
        var style=new GUIStyle(GUI.skin.label){fontSize=18,wordWrap=true,richText=false};
        float height=Mathf.Max(180,style.CalcHeight(new GUIContent(state.detail),414)+12);
        scroll=GUI.BeginScrollView(new Rect(772,369,452,184),scroll,new Rect(0,0,421,height));
        Label(new Rect(0,0,421,height),state.detail,18,Color.white);
        GUI.EndScrollView();
    }
}
#endif
