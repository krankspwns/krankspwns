#if UNITY_5_3_OR_NEWER
using System.Linq;
using System.Collections.Generic;
using UnityEngine;
public sealed partial class PartyTable {
    Camera platformCamera;
    RenderTexture travellerStrip;
    readonly List<Transform> feltNodes=new();
    readonly List<int> feltLayers=new();
    AvatarRig[] cachedSeats;
    void LateUpdate(){
        if(!(state?.activity is RevealPacket)||seats==null||seats.Length==0||privacy.Hidden||playingGuest!=null)return;
        if(!platformCamera){
            platformCamera=new GameObject("Podium players").AddComponent<Camera>();
            platformCamera.transform.SetParent(transform,false);platformCamera.enabled=false;
            platformCamera.clearFlags=CameraClearFlags.SolidColor;platformCamera.backgroundColor=Color.clear;
            platformCamera.orthographic=true;platformCamera.allowHDR=false;platformCamera.cullingMask=1<<29;
        }
        if(cachedSeats!=seats){
            cachedSeats=seats;
            feltNodes.Clear();feltLayers.Clear();
            foreach(var seat in seats)foreach(var part in seat.root.GetComponentsInChildren<Transform>(true)){
                feltNodes.Add(part);feltLayers.Add(part.gameObject.layer);
            }
            if(travellerStrip){travellerStrip.Release();Destroy(travellerStrip);}
            int width=seats.Length<=6?232:152;
            travellerStrip=new RenderTexture(width*seats.Length,Mathf.RoundToInt(width*2.26f/1.95f),24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Linear);
            platformCamera.targetTexture=travellerStrip;
            platformCamera.orthographicSize=1.13f*SeatScale;
            platformCamera.transform.position=new Vector3(0,.42f+SeatScale,-6);
        }
        if(reduce&&travellerStrip.IsCreated())return;
        for(int i=0;i<feltNodes.Count;i++)if(feltNodes[i])feltNodes[i].gameObject.layer=29;
        try{platformCamera.Render();}
        finally{for(int i=0;i<feltNodes.Count;i++)if(feltNodes[i])feltNodes[i].gameObject.layer=feltLayers[i];}
    }
    void OnDisable(){
        cachedSeats=null;if(platformCamera)platformCamera.targetTexture=null;
        if(travellerStrip){travellerStrip.Release();Destroy(travellerStrip);}
    }
    void Traveller(int i,float x,float foot,float size){
        if(!travellerStrip||cachedSeats!=seats)return;
        float n=seats.Length;
        Fill(new Rect(x-size*.32f,foot-size*.07f,size*.64f,size*.105f),0x090617,size*.06f,.55f);
        GUI.DrawTextureWithTexCoords(new Rect(x-size*.43f,foot-.94f*size,size*.86f,size),travellerStrip,new Rect(i/n,0,1/n,1));
    }
    // Never look up another player's private board. Opponent faces come exclusively
    // from the validated reveal packet, including partially opened rows.
    string MyFace(int index){
        var s=RoomWeb.Current?.state;
        var cards=s?.List("players")?.Find(p=>p.Text("id")==s.Text("meId")).List("board");
        if(cards==null||index<0||index>=cards.Count)return null;
        string face=cards[index].Text("c");
        return face=="?"?null:face;
    }
    void LockedCards(){
        Tile(new Rect(13,202,817,188),0x172d34,0x44735e,14);
        Portrait(47,230,37,0);
        Words(new Rect(76,214,350,32),state.names[0]+" (You)    READY",16,Mint,TextAnchor.MiddleLeft);
        Choice(new Rect(601,215,177,39),"Unlock hand","Unready (move cards)",0xee9b42,Navy);
        Tile(new Rect(28,265,746,41),0x214439,0x3e936c);
        Words(new Rect(30,265,742,41),"You’re ready    /    "+state.detail,14,Mint);
        for(int i=0;i<7;i++){
            float x=185+i*65+(i>0?12:0)+(i>1?12:0)+(i>3?12:0);
            if(!feltBack)feltBack=Resources.Load<Texture2D>("Crown/card-back");
            if(feltBack)GUI.DrawTexture(new Rect(x,313,48,67),feltBack,ScaleMode.ScaleToFit);
        }
    }
    Texture2D feltBack,grip,thumb;
    void HoldCards(float x,float y,float span,bool own){
        if(!grip)grip=Resources.Load<Texture2D>("Crown/opp-front");
        if(!thumb)thumb=Resources.Load<Texture2D>("Crown/hand-front");
        var t=own?thumb:grip;
        if(!t)return;
        float h=own?69:42,w=h*.71f;
        for(int side=-1;side<=1;side+=2){
            var r=new Rect(x+side*span/2-w*.5f,y,w,h);
            GUI.DrawTextureWithTexCoords(r,t,new Rect(side<0?0:1,0,side<0?1:-1,1));
        }
    }
    void WebFelt(RevealPacket b){
        Backdrop();
        Tile(new Rect(4,4,836,381),0x104033,0xb18a4b,23);
        Fill(new Rect(39,39,766,299),0x165440,130,.57f);
        if(WebButton(new Rect(15,14,36,34),"•••"))openTools=LegacyKey;
        int row=b.row,n=CrownArena.Rows[row],first=CrownArena.Start(row);
        string rule=row==0?"Lowest Card Loses":row==1?"Highest Card Loses":row==2?"Closest to 10.5":"Weakest Pattern";
        Words(new Rect(62,14,362,32),(row+1)+"   "+rule,15,Cream,TextAnchor.MiddleLeft);
        if(WebButton(new Rect(687,15,133,33),"Classic view",0x213f37,Mint))openTools=LegacyKey;
        if(!feltBack)feltBack=Resources.Load<Texture2D>("Crown/card-back");
        bool seated=b.seats.Contains(0);
        int others=b.seats.Length-(seated?1:0),placed=0,opened=0;
        int cols=Mathf.Clamp(others,1,6),lines=others>6?2:1;
        float pitch=Mathf.Min(181,730f/cols);
        for(int j=0;j<b.seats.Length;j++){
            int seat=b.seats[j];
            bool own=seat==0;
            int col=placed%cols,line=placed/cols;
            float x=own?422:414+(col-(Mathf.Min(cols,others-line*cols)-1)*.5f)*pitch;
            float y=own?247:49+line*94;
            if(!own){
                placed++;
                Tile(new Rect(x-pitch/2+2,y,pitch-4,184f/lines),0x0c362c,0x285643,13);
                if(lines==1)Traveller(seat,x,y+54,61);
                Words(new Rect(x-pitch/2,y+(lines==1?56:0),pitch,21),state.names[seat]+"   "+b.points[j],12,Ice);
            }else Traveller(seat,295,373,90);
            float w=own?56:Mathf.Min(lines==1?47:35,(pitch-11)/n-3);
            int visibleCount=0;
            for(int k=0;k<n;k++){
                int index=7*j+first+k;
                string code=b.faces[index];
                if(!string.IsNullOrEmpty(code))visibleCount++;
                else if(own)code=MyFace(first+k);
                var r=new Rect(x+(k-(n-1)*.5f)*(w+3)-w/2,y+(own?2:lines==1?83:23),w,w*1.41f);
                if(!string.IsNullOrEmpty(code))WebCard(r,code);
                else if(feltBack)GUI.DrawTexture(r,feltBack,ScaleMode.ScaleToFit);
                else Tile(r,0x1b2750,0xceaf72);
            }
            if(lines==1||own)HoldCards(x,own?276:y+92,(w+3)*n-3,own);
            if(visibleCount==n)opened++;
            if(!own)Words(new Rect(x-pitch/2,y+(lines==1?151:71),pitch,17),visibleCount==n?"OPEN":"HIDDEN",10,Mint);
        }
        Choice(new Rect(23,291,217,39),"Reveal next","OPEN ROW "+(row+1)+" FOR EVERYONE",0x285189,Ice,12);
        Choice(new Rect(23,337,217,33),"Table predictions","Whole table");
        Choice(new Rect(332,339,182,36),"Reveal my row","Flip up",0x1d4939,Mint,16);
        Words(new Rect(559,317,198,40),opened+"/"+b.seats.Length+" Opened",16,Mint);
        CrownRail();
    }
    void WebPodium(RevealPacket b){
        Backdrop();
        Tile(new Rect(13,10,815,68),0x252936,0x444859);
        Words(new Rect(29,15,272,30),"Another Round?",18,Cream,TextAnchor.MiddleLeft);
        if(WebButton(new Rect(29,46,143,25),"All controls"))openTools=LegacyKey;
        Choice(new Rect(461,22,159,43),"Deal again");
        Choice(new Rect(635,22,147,43),"Ready again","Ready",0x23483e,Mint,17);
        Choice(new Rect(635,22,147,43),"Cancel ready");
        Words(new Rect(28,79,256,44),"Hall of Fame",21,Cream,TextAnchor.MiddleLeft,true);
        Words(new Rect(237,81,297,40),"LOWEST PENALTY WINS",12,Soft);
        Choice(new Rect(660,82,150,36),"Session standings","Scoreboard");
        Tile(new Rect(27,124,792,245),0x202431,0x393b48,17);
        var rank=Enumerable.Range(0,b.seats.Length).OrderBy(i=>b.points[i]).ToArray();
        int place=1;
        for(int k=0;k<Mathf.Min(3,rank.Length);k++){
            int j=rank[k],seat=b.seats[j];
            if(k>0&&b.points[j]!=b.points[rank[k-1]])place=k+1;
            float x=rank.Length==2?327+190*k:k==0?422:k==1?249:595,y=151+19*(place-1);
            Traveller(seat,x,y+108,118);
            Words(new Rect(x-83,y+106,166,22),state.names[seat]+(seat==0?" (You)":""),15,seat==0?Cream:Ice);
            Words(new Rect(x-83,y+128,166,20),b.points[j]+" Pts",14,Cream);
            Fill(new Rect(x-84,y+152,168,367-y-152),place==1?0xffca4a:place==2?0xbec6d6:0xcf9869,9);
            Words(new Rect(x-84,y+152,168,367-y-152),place.ToString(),21,Navy);
        }
        CrownRail();
    }
}
#endif
