#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    CrownCallSheet openCalls;
    void OpenCalls(CrownCallSheet sheet){
        openCalls=sheet;privateOpen=true;
    }
    string CallText(string en,string zh,string zht)=>language.index==0?en:language.index==1?zh:zht;
    string CallsButton=>CallText("All calls","全部预测","全部預測");
    bool DrawCallSheet(){
        var show=state.activity as CrownShowdown;
        var sheet=show?.sheet??state.activity as CrownCallSheet;
        if(!privateOpen)openCalls=null;
        if(sheet==null)return false;
        if(!privateOpen){
            if(show==null&&!waiting&&Button(new Rect(1000,76,235,49),CallsButton))OpenCalls(sheet);
            return false;
        }
        if(openCalls!=sheet)return false;
        float age=Time.time-changed;
        SampleCrownTime(ref age);
        bool settled=show==null||show.Settled(CrownShowdown.BoardAge(age,reduce),skippedClash==changed);
        Box(new Rect(18,64,1244,724),Ink);
        Label(new Rect(50,75,365,46),CallsButton,25,Gold);
        Label(new Rect(415,75,800,46),CallText("Points include the late penalty","分数包含迟交罚分","分數包含遲交罰分"),18,Color.white);
        Label(new Rect(52,125,175,44),CallText("Caller","预测者","預測者"),20,Gold);
        Label(new Rect(1110,125,116,44),CallText("Points","分数","分數"),20,Gold);
        for(int r=0;r<4;r++){
            string title=r==0?CallText("High","最大","最大"):r==1?CallText("Low","最小","最小"):
                r==2?"10.5":CallText("Pattern","牌型","牌型");
            Label(new Rect(230+r*220,125,218,44),(r+1)+"    "+title,20,Gold);
        }
        for(int i=0;i<sheet.Count;i++){
            float y=172+44*i;
            Box(new Rect(50,y,1178,42),i==0?new Color(.11f,.27f,.36f):crownFelt);
            Label(new Rect(52,y,175,42),state.names[i],19,i==0?Gold:Color.white);
            Label(new Rect(1110,y,116,42),sheet.Points(i,settled).ToString(),19,Gold);
            for(int r=0;r<4;r++){
                int target=sheet.Target(i,r);
                var result=sheet.Result(i,r,settled);
                string suffix=result switch {
                    CrownCallSheet.Outcome.Hit=>CallText("Hit","命中","命中"),
                    CrownCallSheet.Outcome.Miss=>CallText("Miss","未中","未中"),
                    CrownCallSheet.Outcome.Tie=>CallText("Tie","平局","平局"),
                    CrownCallSheet.Outcome.Skip=>CallText("Skip","跳过","跳過"),
                    _=>CallText("Pending","待揭晓","待揭曉")
                };
                var color=result==CrownCallSheet.Outcome.Hit?new Color(.46f,1,.79f):
                    result==CrownCallSheet.Outcome.Miss?new Color(1,.64f,.57f):Color.white;
                Label(new Rect(230+r*220,y,218,42),target<0?suffix:state.names[target]+"  /  "+suffix,17,color);
            }
        }
        if(Button(new Rect(460,710,360,60),CallText("Back to table","返回牌桌","返回牌桌"),true)){
            openCalls=null;privateOpen=false;
        }
        return true;
    }
}
#endif
