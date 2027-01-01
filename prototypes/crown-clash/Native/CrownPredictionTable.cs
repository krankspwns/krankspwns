#if UNITY_5_3_OR_NEWER
using UnityEngine;
public sealed partial class PartyTable {
    void LegacyCalls(CrownCalls calls){
        Backdrop();
        Tile(new Rect(4,4,836,382),0x272833,0x705839,18);
        bool room=calls.roomSeats!=null;
        if(WebButton(new Rect(15,14,32,31),"...",Navy,Cream,14))openTools=LegacyKey;
        Words(new Rect(52,10,222,39),CallText("Who Loses Each Row?","谁会输掉每行？","誰會輸掉每行？"),18,Cream,TextAnchor.MiddleLeft);
        string[] badges={"Picked   "+calls.decided+" / 4",room?"Players done   "+calls.roomComplete+" / "+calls.seats:"Last ready   "+state.names[calls.late],"Skip"};
        if(room&&RoomWeb.Current?.state!=null){
            var s=RoomWeb.Current.state;
            badges=new[]{"CORRECT  +"+s.Int("predWp"),"INCORRECT  −"+s.Int("predPen"),"SKIP  0"};
        }
        for(int i=0;i<3;i++){
            float x=i==0?277:i==1?411:579;
            Tile(new Rect(x,16,i==0?127:i==1?162:63,27),0x2c2b31,i==0?0x4d826b:0x564b43,14);
            Words(new Rect(x,16,i==0?127:i==1?162:63,27),badges[i],12,i==0?Mint:Cream);
        }
        if(WebButton(new Rect(766,13,59,32),"Hide",Navy,Ice,12)){CoverTable();return;}
        Fill(new Rect(18,53,694,4),0x494956,2);
        Fill(new Rect(18,53,694*Mathf.Clamp01(calls.remaining/(float)Mathf.Max(1,calls.duration)),4),Cream,2);
        Words(new Rect(711,44,112,21),((calls.remaining+999)/1000)+" s left",12,Soft);
        float stride=Mathf.Min(116,(room&&!railFolded?634f:666f)/(calls.seats-1));
        for(int r=0;r<4;r++){
            float y=68+r*70;
            Tile(new Rect(15,y,812,66),r==calls.current?0x292b34:0x242631,r==calls.current?0x454652:0x424552,12);
            Words(new Rect(26,y+3,130,18),"Row "+(r+1),14,Cream,TextAnchor.MiddleLeft);
            Words(new Rect(26,y+20,130,16),r==0?"Lowest card loses":r==1?"Highest card loses":r==2?"Closest to 10.5":"Weakest pattern",11,Soft,TextAnchor.MiddleLeft);
            if(CrownButton(calls.press,(r+1)*calls.seats-1,new Rect(26,y+39,48,22),CallText("Skip","跳过","跳過"),calls.targets[r]==CrownCalls.Skip)&&calls.Pick(r,CrownCalls.Skip)){
                Send(calls.PickAction());return;
            }
            for(int i=1;i<calls.seats;i++){
                float x=145+(i-1)*stride;
                int j=room?calls.roomSeats[i]:i;
                var rect=new Rect(x,y+5,stride-5,56);
                bool chosen=calls.targets[r]==i;
                if(CrownButton(calls.press,r*calls.seats+i-1,rect,"",chosen)&&calls.Pick(r,i)){
                    Send(calls.PickAction());return;
                }
                Portrait(rect.center.x,y+23,34,j);
                Words(new Rect(x+2,y+39,stride-9,19),state.names[j],12,Ice);
            }
        }
        if(room)CrownRail();
        Words(new Rect(18,349,596,32),"Pick any row. Select a player or skip again to clear.",12,Soft);
        if(room&&calls.roomChat>=0&&CrownButton(calls.press,4*calls.seats,new Rect(607,349,174,31),"Table chat"))Send(calls.roomChat);
        if(!room&&calls.current==4&&CrownButton(calls.press,4*calls.seats,new Rect(607,349,174,31),"Reveal now",true))Send(0);
    }
}
#endif
