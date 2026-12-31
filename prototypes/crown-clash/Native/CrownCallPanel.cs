#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    CrownCallSheet openCalls;
    void OpenCalls(CrownCallSheet sheet){
        openCalls=sheet;privateOpen=true;
    }
    string CallText(string en,string zh,string zht)=>language.index==0?en:language.index==1?zh:zht;
    string CallsButton=>CallText("All calls","全部预测","全部預測");
    void DrawCallGrid(CrownCalls calls){
        long seconds=(calls.remaining+999)/1000;
        Label(new Rect(48,360,290,40),CallText("Calls","已预测","已預測")+"    "+calls.decided+" / 4",20,Gold);
        bool room=calls.roomSeats!=null;
        string status=room?CallText("Players done","已完成玩家","已完成玩家")+"    "+calls.roomComplete+" / "+calls.seats:
            CallText("Last ready","最后准备","最後準備")+"    "+state.names[calls.late]+"    +1";
        Label(new Rect(340,360,600,40),status,19,Color.white);
        Label(new Rect(940,360,290,40),seconds+CallText("s"," 秒"," 秒"),21,seconds<=3?new Color(1,.55f,.46f):Gold);
        Box(new Rect(48,400,1184,5),crownFelt);
        Box(new Rect(48,400,1184*Mathf.Clamp01((float)calls.remaining/calls.duration),5),Gold);
        float step=980f/calls.seats;
        for(int r=0;r<4;r++){
            float y=417+r*71;
            string title=r==0?CallText("High card","最大牌","最大牌"):r==1?CallText("Low card","最小牌","最小牌"):
                r==2?CallText("Closest to 10.5","最接近 10.5","最接近 10.5"):CallText("Pattern","牌型","牌型");
            Box(new Rect(48,y,195,58),crownFelt);
            if(r==calls.current)Box(new Rect(48,y,5,58),Gold);
            Label(new Rect(56,y,184,58),(r+1)+"   "+title,18,r==calls.current?Gold:Color.white);
            for(int i=0;i<calls.seats;i++){
                int target=i==calls.seats-1?CrownCalls.Skip:i+1;
                string label=target==CrownCalls.Skip?CallText("Skip","跳过","跳過"):state.names[room?calls.roomSeats[target]:target];
                if(Button(new Rect(253+i*step,y,step-6,58),label,calls.targets[r]==target)&&!waiting&&calls.Pick(r,target)){
                    Send(calls.PickAction());return;
                }
            }
        }
        Label(new Rect(48,706,835,56),CallText("Pick any row. Tap a selected player or Skip again to clear.",
            "任选一行。再次点选同一玩家或跳过可撤销。","任選一行。再次點選同一玩家或跳過可撤銷。"),18,Color.white);
        if(room){
            if(calls.roomChat>=0&&Button(new Rect(906,706,320,56),CallText("Table chat","牌桌聊天","牌桌聊天"))&&!waiting)
                Send(calls.roomChat);
        }else if(calls.current==4&&Button(new Rect(906,706,320,56),CallText("Reveal now","立即揭牌","立即揭牌"),true)&&!waiting)Send(0);
    }
    void DrawCrownBoard(CrownBoard board){
        Box(new Rect(18,64,1244,724),Ink);
        Label(new Rect(60,73,1160,48),CallText("Session Scoreboard","本场积分榜","本場積分榜")+"    /    "+
            CallText(board.deals+(board.deals==1?" deal":" deals"),"已玩 "+board.deals+" 回合","已玩 "+board.deals+" 回合"),27,Gold);
        void Award(int slot,string label,string players){
            if(players.Length==0)return;
            float x=58+slot*392;
            Box(new Rect(x,129,380,80),crownFelt);
            Label(new Rect(x,133,380,31),label,17,Gold);
            Label(new Rect(x,164,380,39),players,21,Color.white);
        }
        Award(0,CallText("Most Wins","最多胜场","最多勝場"),board.most);
        Award(1,CallText("Best Caller","神预测","神預測"),board.caller);
        Award(2,CallText("Fewest Penalties","罚分最少","罰分最少"),board.clean);
        void Cell(int col,float y,string text,Color color){
            Label(new Rect(56+col*167,y,167,35),text,18,color);
        }
        Cell(0,215,"#",Gold);
        Cell(1,215,CallText("Player","玩家","玩家"),Gold);
        Cell(2,215,CallText("Wins","胜","勝"),Gold);
        Cell(3,215,CallText("Penalty","罚分","罰分"),Gold);
        Cell(4,215,CallText("Calls","猜中","猜中"),Gold);
        Cell(5,215,CallText("Rows lost","输掉行数","輸掉行數"),Gold);
        Cell(6,215,CallText("Best streak","最高连胜","最高連勝"),Gold);
        for(int i=0;i<board.order.Length;i++){
            var e=board.order[i];
            float y=253+i*37;
            Box(new Rect(56,y,1169,35),e.seat==0?new Color(.11f,.27f,.36f):crownFelt);
            var ink=e.seat==0?Gold:Color.white;
            int rank=board.ranks[i];
            if(rank<=3)Box(new Rect(117,y+2,45,31),rank==1?Gold:rank==2?new Color(.81f,.84f,.9f):new Color(.85f,.6f,.39f));
            Cell(0,y,rank.ToString(),rank<=3?Ink:ink);
            Cell(1,y,state.names[e.seat],ink);
            Cell(2,y,e.wins.ToString(),ink);
            Cell(3,y,e.points.ToString(),ink);
            Cell(4,y,e.hits+"/"+e.calls,ink);
            Cell(5,y,e.rows.ToString(),ink);
            Cell(6,y,e.best.ToString(),ink);
        }
        if(Button(new Rect(460,710,360,60),CallText("Back to table","返回牌桌","返回牌桌"),true))privateOpen=false;
    }
    bool DrawCallSheet(){
        var show=state.activity as CrownShowdown;
        var sheet=show?.sheet??state.activity as CrownCallSheet;
        if(!privateOpen)openCalls=null;
        if(sheet==null)return false;
        bool room=sheet.roomSeats!=null;
        if(!room&&!privateOpen){
            if(show==null&&!waiting&&Button(new Rect(1000,76,235,49),CallsButton))OpenCalls(sheet);
            if(sheet.board!=null){
                if(Button(new Rect(1000,12,235,48),CallText("Scoreboard","积分榜","積分榜"))&&!waiting)privateOpen=true;
                if(privateOpen)return true;
                float height=Mathf.Max(318,32*state.names.Length);
                scroll=GUI.BeginScrollView(new Rect(54,368,1172,318),scroll,new Rect(0,0,1140,height));
                Label(new Rect(0,0,1140,height),state.detail,21,Color.white);
                GUI.EndScrollView();
                if(Button(new Rect(158,705,470,60),CallText("Deal again","再发一局","再發一局"),true)&&!waiting)Send(0);
                if(Button(new Rect(652,705,470,60),CallText("Settings","设置","設定"))&&!waiting)Send(1);
                return true;
            }
            return false;
        }
        if(openCalls!=sheet&&sheet.board!=null){DrawCrownBoard(sheet.board);return true;}
        if(!room&&openCalls!=sheet)return false;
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
            bool mine=sheet.Seat(i)==0;
            Box(new Rect(50,y,1178,42),mine?new Color(.11f,.27f,.36f):crownFelt);
            Label(new Rect(52,y,175,42),state.names[sheet.Seat(i)],19,mine?Gold:Color.white);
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
                Label(new Rect(230+r*220,y,218,42),target==CrownCalls.Blank?"—":target<0?suffix:state.names[sheet.Seat(target)]+"  /  "+suffix,17,color);
            }
        }
        if(Button(new Rect(460,710,360,60),CallText("Back to table","返回牌桌","返回牌桌"),true)){
            if(room){if(!waiting)Send(0);return true;}
            openCalls=null;privateOpen=false;
        }
        return true;
    }
}
#endif
