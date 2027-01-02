#if UNITY_5_3_OR_NEWER
using UnityEngine;
public sealed partial class PartyTable {
    void LegacyCalls(CrownCalls calls){
        CrownSurface("Room");
        Fill(new Rect(4,4,836,382),0x705839,18);Fill(new Rect(5.2f,5.2f,833.6f,379.6f),0x232633,17,.94f);
        bool room=calls.roomSeats!=null;
        if(Press("Exit",new Rect(17,17,26,26))){if(room)ShowSheet("Leave");else openTools=LegacyKey;}
        Words(new Rect(52,10,222,39),CallText("Who Loses Each Row?","谁会输掉每行？","誰會輸掉每行？"),16,0xf4ead2,TextAnchor.MiddleLeft);
        string[] badges={"Picked   "+calls.decided+" / 4",room?"Players done   "+calls.roomComplete+" / "+calls.seats:"Last ready   "+state.names[calls.late],"Skip"};
        if(room&&RoomWeb.Current?.state!=null){
            var s=RoomWeb.Current.state;
            badges=new[]{"CORRECT  +"+s.Int("predWp")+" C","INCORRECT  −"+s.Int("predPen")+" C","SKIP  0"};
        }
        for(int i=0;i<3;i++){
            float w=room?i==0?115:i==1?122:58:i==0?127:i==1?162:63,x=i==0?room?232:277:i==1?room?351:411:room?477:579;
            var pill=new Rect(x,18,w,27);
            Fill(pill,i==0?0x5fae86:room&&i==1?0xb05a5e:0x6a655c,13.5f,.8f);
            Fill(new Rect(pill.x+1,pill.y+1,pill.width-2,pill.height-2),i==0?0x263f38:room&&i==1?0x46262f:0x2f303a,12.5f);
            int face=i==0?0x9ff0c0:room&&i==1?0xffb0ac:0xd8d3c6,gap=badges[i].IndexOf("  ");
            if(room&&gap>0){
                // A small word and a larger number, as on the web.
                string word=badges[i][..gap],sum=badges[i][(gap+2)..];float a=Wide(word,11),b=Wide(sum,15),from=pill.center.x-(a+b+5)/2;
                Words(new Rect(from-2,pill.y,a+8,27),word,11,face,TextAnchor.MiddleLeft);Words(new Rect(from+a+3,pill.y,b+8,27),sum,15,face,TextAnchor.MiddleLeft);
            }else Words(pill,badges[i],12,face);
        }
        if(WebButton(new Rect(766,13,59,32),"Hide",Navy,Ice,12)){CoverTable();return;}
        Fill(new Rect(15,54,727,4),0x494956,2);
        Fill(new Rect(15,54,727*Mathf.Clamp01(calls.remaining/(float)Mathf.Max(1,calls.duration)),4),Cream,2);
        Words(new Rect(716,45,112,21),!room?((calls.remaining+999)/1000)+" s left":calls.roomComplete==0?"No guesses yet":calls.roomComplete+" guessed",12,0xd6d3cb);
        float stride=Mathf.Min(116,(room&&!railFolded?634f:666f)/(calls.seats-1));
        for(int r=0;r<4;r++){
            float y=68+r*70;
            Tile(new Rect(15,y,812,66),r==calls.current?0x292b34:0x242631,r==calls.current?0x454652:0x424552,12);
            Words(new Rect(26,y+3,112,18),"Row "+(r+1),13,0xf4ead2,TextAnchor.MiddleLeft);
            if(r==2){
                // Too long for one line beside the seats.
                Words(new Rect(26,y+17,116,12),"Closest To 10.5",9,0xd8cdb0,TextAnchor.MiddleLeft);
                Words(new Rect(26,y+27,116,12),"(Over Loses)",9,0xd8cdb0,TextAnchor.MiddleLeft);
            }else Words(new Rect(26,y+20,116,16),RowRules[r],10,0xd8cdb0,TextAnchor.MiddleLeft);
            if(CrownButton(calls.press,(r+1)*calls.seats-1,new Rect(26,y+39,48,22),CallText("Skip","跳过","跳過"),calls.targets[r]==CrownCalls.Skip)&&calls.Pick(r,CrownCalls.Skip)){
                Send(calls.PickAction());return;
            }
            for(int i=1;i<calls.seats;i++){
                float x=145+(i-1)*stride;
                int j=room?calls.roomSeats[i]:i;
                var rect=new Rect(x,y+5,stride-5,56);
                bool chosen=calls.targets[r]==i,passed=calls.targets[r]==CrownCalls.Skip;
                if(CrownButton(calls.press,r*calls.seats+i-1,rect,"",chosen)&&calls.Pick(r,i)){
                    Send(calls.PickAction());return;
                }
                Portrait(rect.center.x,y+23,34,j);
                Words(new Rect(x+2,y+39,stride-9,19),state.names[j],12,Ice);
                if(passed)Fill(rect,0x242631,10,.72f);
            }
        }
        bool late=room&&(RoomWeb.Current?.state?.Has("allReady")??false)&&RoomWeb.Current.ServerNow()-RoomWeb.Current.state.Map("allReady").Long("at")<8000;
        if(room)CrownRail();
        if(late)LateBanner(false);
        if(late);
        else Words(new Rect(18,349,596,32),"Pick any row. Select a player or skip again to clear.",12,Soft);
        if(room&&calls.roomChat>=0&&!late&&CrownButton(calls.press,4*calls.seats,new Rect(607,349,174,31),"Table chat"))Send(calls.roomChat);
        if(!room&&calls.current==4&&CrownButton(calls.press,4*calls.seats,new Rect(607,349,174,31),"Reveal now",true))Send(0);
    }
}
#endif
