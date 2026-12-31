using System;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Only created after resolution. A vote reveals the removed player's
// alignment. The complete role list stays in the match until the finale.
sealed class MuseumVerdict {
    public MuseumReport call;
    public string[] messages;
    public (int seat,int target)[] votes;
    public int removed;
    public string reason,alignment;
    public int[] looks;
    public string[] names;
    public (string target,int[] seats)[] groups;

    public int RowHeight(int start){
        int rows=1;
        for(int j=start;j<Math.Min(start+3,groups.Length);j++)
            rows=Math.Max(rows,(groups[j].seats.Length+2)/3);
        return 40+rows*42;
    }
    // CSS cubic-bezier(.2,.8,.2,1). Invert time before sampling the value.
    static float Ease(float x){
        if(x<=0)return 0;
        if(x>=1)return 1;
        float low=0,high=1;
        for(int i=0;i<16;i++){
            float t=(low+high)/2;
            if(.6f*t*(1-t)+t*t*t<x)low=t;
            else high=t;
        }
        float u=1-high;
        return 1-u*u*(u+.6f*high);
    }
    public static (float offset,float scale,float alpha) Escort(float age,bool reduced){
        float k=reduced?1:Ease(age/1.6f);
        return (-80*(1-k),.9f+.1f*k,reduced?1:Ease(age/.8f));
    }
}

#if UNITY_5_3_OR_NEWER
partial class PartyTable {
    float DrawVoteGroups(MuseumVerdict record,float y){
        for(int i=0;i<record.groups.Length;i+=3){
            int height=record.RowHeight(i);
            for(int col=0;col<3&&i+col<record.groups.Length;col++){
                var group=record.groups[i+col];
                float x=55+col*392;
                Box(new Rect(x,y,384,height-7),new Color(.09f,.20f,.22f));
                Label(new Rect(x,y,384,32),(group.target=="Skip"?MuseumLabel("Skip"):group.target)+"    /    "+group.seats.Length,18,Gold);
                for(int n=0;n<group.seats.Length;n++){
                    int id=group.seats[n];
                    float left=x+5+n%3*125,top=y+31+n/3*42;
                    MeetingFace(record.looks[id],new Rect(left,top,40,40),false);
                    Label(new Rect(left+40,top,84,40),record.names[id],16,Color.white);
                }
            }
            y+=height;
        }
        return y;
    }
    void DrawMuseumVerdict(MuseumBallots board){
        var result=board.ledger;
        Box(new Rect(18,70,1244,718),Ink);
        Label(new Rect(50,78,1180,43),MuseumWords.Pick(state.phase,"投票结果    /    "+board.seconds+" 秒","投票結果    /    "+board.seconds+" 秒"),23,Gold);
        Box(new Rect(55,129,1168,139),new Color(.07f,.14f,.18f));
        if(result.removed>=0){
            float time=board.age+Time.realtimeSinceStartup-lastPoll;
            var pose=MuseumVerdict.Escort(time,reduce);
            var saved=GUI.matrix;
            GUIUtility.ScaleAroundPivot(Vector2.one*pose.scale,new Vector2(640,199));
            GUI.color=new Color(1,1,1,pose.alpha);
            MeetingFace(result.looks[result.removed],new Rect(313+pose.offset,136,124,124),false);
            Label(new Rect(435+pose.offset,142,512,62),MuseumWords.Result(result),29,Color.white);
            var tint=result.alignment=="Thief"?new Color(1,.68f,.78f):new Color(.57f,.93f,.76f);
            Label(new Rect(435+pose.offset,201,512,48),MuseumLabel(result.alignment).ToUpperInvariant(),23,tint);
            GUI.color=Color.white;GUI.matrix=saved;
        }else{
            Label(new Rect(60,143,1160,61),MuseumWords.Pick("Nobody was escorted out","无人出局","無人出局"),29,Color.white);
            Label(new Rect(60,204,1160,43),MuseumWords.Result(result),21,Gold);
        }
        DrawVoteGroups(result,291);
        DrawTaskOption("Ghost chat",new Rect(465,706,350,56));
    }
}
#endif
