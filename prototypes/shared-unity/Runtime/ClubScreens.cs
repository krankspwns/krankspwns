#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using UnityEngine;

// The Game Room's web look for the arcade menu, Hidden Alliance, Joker Bomb and Museum Hide and Seek.
// Everything is laid out on the same 844 by 390 canvas as Crown Clash and Last Train.
public sealed partial class PartyTable {
    const int Night=0x15172b,Plum=0x22233b,Rim=0x44456a,Champagne=0xedcf8b,Velvet=0x542b42,Mist=0xb9bcd6;
    bool Club=>HomeScreen||state.game=="bridge"||state.game=="joker-bomb"||state.game=="museum-hide";
    string ClubTitle=>state.game switch{"bridge"=>"Hidden Alliance","joker-bomb"=>"Joker Bomb","museum-hide"=>"Museum Hide and Seek","last-train"=>"Last Train","crown-clash"=>"Crown Clash",_=>"The Game Room"};
    GUIStyle clubPara;
    // Wrapped text. Words() is for single lines.
    void Para(Rect r,string text,int size=13,int ink=Ice,TextAnchor align=TextAnchor.UpperLeft){
        if(Event.current.type!=EventType.Repaint||string.IsNullOrEmpty(text))return;
        TextTweak(ref text,ref size);
        if(!inter)inter=Resources.Load<Font>("Legacy/Inter");
        clubPara??=new GUIStyle{richText=false,wordWrap=true,clipping=TextClipping.Clip};
        clubPara.font=text.Any(c=>c>0x2fff)?tableFont:inter;
        clubPara.alignment=align;clubPara.normal.textColor=TextInk(ink);
        var content=new GUIContent(text);
        do clubPara.fontSize=size;while(clubPara.CalcHeight(content,r.width)>r.height&&--size>=10);
        GUI.Label(r,content,clubPara);
    }
    void Title(Rect r,string text,int size,int ink=Cream,TextAnchor align=TextAnchor.MiddleLeft)=>Words(r,text,size,ink,align,true);
    void ClubWall(){
        Fill(new Rect(0,0,844,390),0x101122);
        for(int i=0;i<16;i++){
            Fill(new Rect(-190-i*13,-210-i*13,380+i*26,380+i*26),0x494476,190+i*13,.045f);
            Fill(new Rect(700-i*12,160-i*12,300+i*24,300+i*24),0x76334d,150+i*12,.02f);
        }
    }
    // A painted cover behind a page, darkened where the text sits.
    void Cover(string key,float dark){
        var art=Art("Covers/"+key);
        if(!art){ClubWall();return;}
        GUI.DrawTexture(new Rect(0,0,844,390),art,ScaleMode.ScaleAndCrop);
        Fill(new Rect(0,0,844,390),0x0c0d1c,0,dark);
        for(int i=0;i<12;i++)Fill(new Rect(0,0,500-i*18,390),0x0c0d1c,0,.11f);
    }
    bool InMatch=>state.activity!=null;
    // Every view of an online room offers this, whichever game built it.
    bool Seated=>state.localRoom||FindChoice("Leave room")>=0;
    bool CanLeaveTable=>state.arcade||Seated;
    void ClubBack(){
        int practice=FindChoice("Practice");
        if(practice>=0)LeaveNow(practice);
        else if(Seated||InMatch)ShowSheet("Leave");
        else LeaveNow(-3);
    }
    void LeaveTable(){
        sheet=null;
        LeaveNow(Seated&&state.leavePlusOne>0?state.leavePlusOne-1:-3);
    }
    // Returns true when the page under it changed.
    // The results page shows the players up there, so it keeps only the buttons.
    bool clubStage;
    bool ClubBar(){
        if(!clubStage){Fill(new Rect(0,0,844,58),0x0e0f20,0,.55f);Fill(new Rect(14,57,816,1),0x6a6b94,0,.4f);}
        float x=14;
        if(CanLeaveTable&&!HomeScreen){
            if(WebButton(new Rect(x,9,42,40),"←",Plum,Cream,20,Rim)){ClubBack();return true;}
            x+=52;
        }
        if(!HomeScreen&&!clubStage)Words(new Rect(x,10,190,13),"THE GAME ROOM",9,Mist,TextAnchor.MiddleLeft);
        if(!clubStage)Words(new Rect(x,HomeScreen?17:22,190,24),language.index==0?ClubTitle.ToUpperInvariant():ClubTitle,15,0xfff4d8,TextAnchor.MiddleLeft);
        if(CanGuide){
            if(WebButton(new Rect(clubStage?64:258,10,38,38),"",Plum,Ice,12,Rim)){OpenGuide();return true;}
            Badge(new Rect(clubStage?71:265,17,24,24),1);
        }
        if(Face("Settings",new Rect(clubStage?108:CanGuide?302:258,11,36,36))){ShowSheet("Settings");return true;}
        if(muted?WebButton(new Rect(659,11,57,36),"Off",Plum):Face("Sound",new Rect(659,11,57,36))){ShowSheet("Sound");return true;}
        if(Face("EN",new Rect(724,11,58,36))){ShowSheet("Language");return true;}
        int me=Mathf.Clamp(state.practiceSeat,0,Mathf.Max(0,(state.names?.Length??1)-1));
        if(WebButton(new Rect(790,8,42,42),"",Navy,Cream,12,0x8c7747)){
            int room=HomeScreen?FindChoice("Characters"):-1;
            if(room>=0)Send(room);else{ShowSheet("Profile");viewedSeat=me;}
            return true;
        }
        if(state.actors?.Length>0)Portrait(811,29,38,me);
        return false;
    }
    partial void DrawClubTable(ref bool used);
    void DrawClub(ref bool used){
        clubStage=false;
        if(HomeScreen){DrawGameRoom();used=true;return;}
        DrawClubTable(ref used);
        if(used)return;
        if(InMatch)return;
        DrawClubPage();used=true;
    }

    // ---- the menu ----
    static readonly Dictionary<string,string> Players=new(){["crown-clash"]="2–12 players",["last-train"]="5–12 players",["bridge"]="4 players",["joker-bomb"]="3–10 players",["museum-hide"]="3–12 players"};
    readonly Dictionary<string,float> cardLift=new();
    void Icon9(Rect r,int n){
        var a=Art("Covers/shop-icons");
        if(a)GUI.DrawTextureWithTexCoords(r,a,new Rect(n%3/3f,1-(n/3+1)/3f,1f/3,1f/3));
    }
    void DrawGameRoom(){
        ClubWall();
        if(ClubBar())return;
        Title(new Rect(24,64,420,38),"Choose a game",27);
        Words(new Rect(420,68,400,30),"Practise here, or open a room with friends.",13,Mist,TextAnchor.MiddleRight);
        int n=state.routes.Length;
        float gap=12,w=(796-gap*(n-1))/n;
        for(int i=0;i<n;i++){
            string key=state.routes[i];
            var r=new Rect(24+i*(w+gap),108,w,186);
            bool over=GUI.enabled&&r.Contains(Event.current.mousePosition);
            if(Event.current.type==EventType.Repaint){
                cardLift.TryGetValue(key,out float t);
                t=reduce?(over?1:0):Mathf.MoveTowards(t,over?1:0,Time.unscaledDeltaTime*7);cardLift[key]=t;
                var box=r;if(!reduce)box.y-=3*t;
                Tile(box,Night,over?Champagne:Rim,16);
                var art=Art("Covers/"+key);
                var picture=new Rect(box.x+2,box.y+2,box.width-4,box.height-4);
                if(art){
                    // ScaleAndCrop by hand, so the corners can be round.
                    float zoom=1+.05f*t,h=picture.height*zoom,wide=h*art.width/art.height;
                    GUI.BeginGroup(picture);
                    GUI.DrawTexture(new Rect((picture.width-wide)*.5f,(picture.height-h)*.5f,wide,h),art);
                    for(int k=0;k<14;k++)Fill(new Rect(0,picture.height-24-k*6,picture.width,24+k*6),0x0c0d1c,0,.13f);
                    GUI.EndGroup();
                    for(int k=1;k<4;k++)GUI.DrawTexture(new Rect(box.x-k+1,box.y-k+1,box.width+2*k-2,box.height+2*k-2),Texture2D.whiteTexture,ScaleMode.StretchToFill,true,0,Paint(k==1?over?Champagne:Rim:0x14152a),k==1?1.5f:1,14+k);
                }
                bool two=language.index==0&&key=="museum-hide";
                if(two){Title(new Rect(box.x+10,box.yMax-76,w-20,24),"Museum",19);Title(new Rect(box.x+10,box.yMax-54,w-20,24),"Hide and Seek",19);}
                else Title(new Rect(box.x+10,box.yMax-54,w-20,26),state.options[i],20);
                Words(new Rect(box.x+10,box.yMax-28,w-20,18),Players.TryGetValue(key,out var seats)?seats:"",11,Mist,TextAnchor.MiddleLeft);
            }
            if(GUI.Button(r,GUIContent.none,GUIStyle.none)&&!waiting){Tap();Send(i);return;}
        }
        int rest=state.options.Length-n;
        float each=(796-gap*(rest-1))/rest;
        for(int i=0;i<rest;i++){
            string name=state.options[n+i];
            var r=new Rect(24+i*(each+gap),310,each,58);
            if(WebButton(r,"",Plum,Ice,14,Rim)&&!waiting){Send(n+i);return;}
            if(name=="Characters")Portrait(r.x+34,r.y+29,42,0);
            else if(name=="Local rooms")Badge(new Rect(r.x+14,r.y+10,38,38),0);
            else Icon9(new Rect(r.x+12,r.y+8,42,42),name=="Shop"?4:0);
            Words(new Rect(r.x+64,r.y+9,each-72,22),name,15,Cream,TextAnchor.MiddleLeft);
            Words(new Rect(r.x+64,r.y+30,each-72,18),name switch{"Characters"=>"Free to wear","Shop"=>"Outfits for Crowns","Royal Shop"=>"Outfits for Royals",_=>"On this Mac"},11,Mist,TextAnchor.MiddleLeft);
        }
    }

    // ---- setup, lobby and results ----
    string CoverKey=>state.game;
    string ClubAbout=>state.game switch{
        "bridge"=>"Bid for a contract, then call a card. Whoever holds it is your secret partner, and nobody knows who until the cards show it. Most points wins.",
        "joker-bomb"=>"Don't be holding the Joker when it explodes. Touch someone to pass it on, but never straight back. The last one standing wins the round. Best of five.",
        _=>"Thieves turn into exhibits and steal treasure. Guards search with torches, and checking a real exhibit rings the alarm. Teams swap after three minutes."};
    string ClubKeys=>state.game switch{
        "bridge"=>"The dealer moves clockwise after each deal.",
        "joker-bomb"=>Application.isMobilePlatform?"Drag on the left to run. Drag on the right to turn.":"Move with WASD, the arrow keys or the stick. Drag, or use Q and E, to turn.",
        _=>Application.isMobilePlatform?"Drag at the bottom left to move. Drag elsewhere to look. The gold button hides you or checks an exhibit.":"Move with WASD, the arrow keys or the stick. Drag, or use Q and E, to look. Space hides you or checks an exhibit."};
    static readonly Dictionary<string,string[]> Sides=new(){["Arena"]=new[]{"Circus","Test ring"},["Museum"]=new[]{"Test rooms","Museum at night"},["Start as"]=new[]{"Thief","Guard"},["Bots"]=new[]{"Paced bots","Instant bots"}};
    int dealPick=4;
    void Seats(Rect r,int across){
        int n=state.actors?.Length??0;
        for(int i=0;i<n;i++)Portrait(r.x+20+i%across*44,r.y+20+i/across*44,38,i);
    }
    // One labelled row of the setup panel. Returns the part that was pressed.
    int Row(ref float y,float h,string label,string[] parts,int on){
        const float left=428,wide=380;
        Words(new Rect(left,y,104,h),label,13,Mist,TextAnchor.MiddleLeft);
        float x=left+108,w=(wide-108-6*(parts.Length-1))/parts.Length;
        int hit=-1;
        for(int i=0;i<parts.Length;i++)
            if(WebButton(new Rect(x+i*(w+6),y,w,h),parts[i],i==on?Champagne:0x2a2c4a,i==on?0x2b2008:Ice,14,i==on?0xffe7b0:Rim))hit=i;
        y+=h+7;return hit;
    }
    void DrawClubPage(){
        bool results=(FindChoice("Play again")>=0||state.standings!=null)&&Regex.IsMatch(state.detail??"",@"^1    ");
        // The players stand above their results, so that page has no backdrop of its own.
        clubStage=results;
        if(results)for(int i=0;i<10;i++)Fill(new Rect(-900,122+i*5,2644,268-i*5),0x0c0d1c,0,.13f);
        else Cover(CoverKey,.3f);
        if(ClubBar())return;
        if(results){DrawPlaces();return;}
        if(FindChoice("Create room")>=0&&FindChoice("Join room")>=0){DrawEntrance();return;}
        string code=Seated?RoomWeb.Current?.seat?.code:null;
        bool lobby=!string.IsNullOrEmpty(code),setup=!lobby&&(FindChoice("Start")>=0||FindChoice("2 deals")>=0);
        Words(new Rect(26,66,300,18),state.game=="bridge"?"SINGAPOREAN BRIDGE":Players.TryGetValue(state.game,out var seats)?seats:"",11,Champagne,TextAnchor.MiddleLeft);
        Title(new Rect(26,82,380,44),ClubTitle,ClubTitle.Length>15?31:36);
        int n=state.names?.Length??0;
        if(lobby){
            for(int i=0;i<n;i++){
                float x=26+i/6*188,y=134+i%6*40;
                Tile(new Rect(x,y,180,35),0x1d1f38,Rim,11,.94f);
                Portrait(x+20,y+17.5f,29,i);
                Words(new Rect(x+40,y,134,35),state.names[i],14,Ice,TextAnchor.MiddleLeft);
            }
        }else{
            Para(new Rect(26,132,366,84),ClubAbout,14,0xe9e6f5);
            Para(new Rect(26,220,366,40),ClubKeys,12,Mist);
            if(n>0&&setup){
                Words(new Rect(26,266,300,18),n+" players at the table",12,Champagne,TextAnchor.MiddleLeft);
                Seats(new Rect(26,286,366,90),8);
            }
        }
        Tile(new Rect(412,68,412,308),0x191b31,Rim,18,.97f);
        if(setup){DrawSetup();return;}
        float top=82;
        if(lobby){
            Words(new Rect(430,76,180,16),"ROOM CODE",11,Mist,TextAnchor.MiddleLeft);
            Words(new Rect(430,90,200,50),code,42,Champagne,TextAnchor.MiddleLeft);
            if(WebButton(new Rect(660,88,148,42),Time.unscaledTime<copiedUntil?"Copied":"Copy room code",0x345582,Ice,14))InviteRoom();
            var again=Regex.Match(state.detail??"",@"[Rr]ejoin code (?:is )?([A-Za-z0-9-]+)");
            Words(new Rect(430,140,378,20),n+(n==1?" player has joined":" players have joined")+(again.Success?"  ·  Rejoin code "+again.Groups[1].Value:""),12,Mist,TextAnchor.MiddleLeft);
            top=168;
        }else Para(new Rect(430,82,378,84),(state.phase??"")+"\n"+(state.detail??""),14,Ice);
        if(!lobby)top=172;
        // Start stays at the bottom in gold. Everything else is a grid.
        int start=new[]{"Start","Play again","Rematch"}.Select(FindChoice).DefaultIfEmpty(-1).Max();
        var others=Enumerable.Range(0,state.options.Length).Where(k=>k!=start).ToArray();
        float h=others.Length>6?32:38;
        for(int j=0;j<others.Length;j++){
            string option=state.options[others[j]];
            var r=new Rect(430+j%2*193,top+j/2*(h+7),186,h);
            if(WebButton(r,option.Replace("    "," "),option.StartsWith("Leave")?Velvet:0x2a2c4a,Ice,14,Rim)&&!waiting){
                if(others[j]==state.leavePlusOne-1&&lobby)ShowSheet("Leave");else Send(others[j]);
                return;
            }
        }
        if(start>=0){if(WebButton(new Rect(430,324,378,42),state.options[start],Champagne,0x2b2008,17,0xffe7b0)&&!waiting)Send(start);}
        else if(lobby)Words(new Rect(430,324,378,42),RoomWeb.Current.IsHost?"Waiting for more players":"Waiting for the host to start",14,Champagne);
    }
    // These rooms have no public list: a room is joined with its code.
    void DrawEntrance(){
        Words(new Rect(26,66,300,18),state.game=="bridge"?"SINGAPOREAN BRIDGE":Players.TryGetValue(state.game,out var seats)?seats:"",11,Champagne,TextAnchor.MiddleLeft);
        Title(new Rect(26,82,380,44),ClubTitle,ClubTitle.Length>15?31:36);
        Para(new Rect(26,132,366,84),ClubAbout,14,0xe9e6f5);
        Tile(new Rect(412,68,412,308),0x191b31,Rim,18,.97f);
        Title(new Rect(430,78,300,34),"Online room",22);
        string error=RoomWeb.Current?.error;
        Para(new Rect(430,114,378,38),string.IsNullOrEmpty(error)?"Create a room and share its code, or enter a friend's code.":error,13,string.IsNullOrEmpty(error)?Mist:0xffb3a8);
        int name=Array.FindIndex(state.options,o=>o.StartsWith("Name: "));
        Tile(new Rect(430,160,378,46),0x11132a,Rim,12);
        Portrait(456,183,34,0);
        Words(new Rect(482,160,190,46),state.names[0],16,Ice,TextAnchor.MiddleLeft);
        if(name>=0&&WebButton(new Rect(694,166,106,34),"Change name",0x2a2c4a,Ice,13,Rim)&&!waiting){Send(name);return;}
        if(WebButton(new Rect(430,218,378,46),"Create room",Champagne,0x2b2008,17,0xffe7b0)&&!waiting){Send(FindChoice("Create room"));return;}
        if(WebButton(new Rect(430,272,378,46),"Join room",0x2357b8,Ice,17,0x5a86d8)&&!waiting){Send(FindChoice("Join room"));return;}
        int practice=FindChoice("Practice");
        if(practice>=0&&WebButton(new Rect(430,326,378,40),"Practice",0x2a2c4a,Ice,15,Rim)&&!waiting)LeaveNow(practice);
    }
    void DrawSetup(){
        float y=82;const float h=38;
        int Find(string head)=>Array.FindIndex(state.options,o=>o.StartsWith(head));
        int fewer=FindChoice("Remove bot"),more=FindChoice("Add bot");
        if(fewer<0)fewer=FindChoice("Two fewer players");if(more<0)more=FindChoice("Two more players");
        if(fewer>=0||more>=0){
            int hit=Row(ref y,h,"Players",new[]{fewer>=0?"−":"",state.names.Length.ToString(),more>=0?"+":""},1);
            int go=hit==0?fewer:hit==2?more:-1;
            if(go>=0&&!waiting){Send(go);return;}
        }
        int deals=FindChoice("2 deals");
        if(deals>=0){
            var sizes=new[]{2,4,6,8};
            int hit=Row(ref y,h,"Deals",sizes.Select(s=>s.ToString()).ToArray(),Array.IndexOf(sizes,dealPick));
            if(hit>=0)dealPick=sizes[hit];
            int turn=Array.FindIndex(state.options,o=>o.StartsWith("Turn ")||o=="No time limit");
            if(turn>=0){
                // The rules offer one button that steps through the four times.
                var times=new[]{"30s","60s","90s","No limit"};
                int now=state.options[turn]=="No time limit"?3:Array.FindIndex(times,t=>state.options[turn].EndsWith(" "+t));
                int want=Row(ref y,h,"Turn time",times,now);
                if(want>=0)turnWanted=times[want];
                if(turnWanted!=null&&now>=0){
                    if(times[now]==turnWanted)turnWanted=null;
                    else if(!waiting&&Event.current.type==EventType.Repaint)Send(turn);
                }
            }
        }
        foreach(var side in Sides){
            int at=side.Key=="Bots"?Array.FindIndex(state.options,o=>side.Value.Contains(o)):Find(side.Key+": ");
            if(at<0)continue;
            string now=side.Key=="Bots"?state.options[at]:state.options[at].Substring(side.Key.Length+2);
            int on=Array.IndexOf(side.Value,now);
            int hit=Row(ref y,h,side.Key,on<0?new[]{now}:side.Value,Mathf.Max(0,on));
            if(hit>=0&&hit!=on&&!waiting){Send(at);return;}
        }
        int mix=FindChoice("Shuffle seats"),online=FindChoice("Online room");
        if(mix>=0){
            if(Row(ref y,h,"Seats",new[]{"Shuffle seats"},-1)==0&&!waiting){Send(mix);return;}
        }
        int begin=deals>=0?FindChoice(dealPick+" deals"):FindChoice("Start");
        float w=online>=0?186:378;
        if(online>=0&&WebButton(new Rect(428,324,w,42),"Online room",0x2357b8,Ice,16,0x5a86d8)&&!waiting){Send(online);return;}
        if(begin>=0&&WebButton(new Rect(online>=0?622:428,324,w,42),"Start",Champagne,0x2b2008,17,0xffe7b0)&&!waiting)Send(begin);
    }
    string turnWanted;
    void DrawPlaces(){
        string head=(state.phase??"").Replace("Joker Bomb   /   ","").Replace("   /   ","  ·  ");
        var band=new Rect(222,134,400,32);
        Fill(band,0x0c0d1c,17,.78f);Title(band,head,21,Cream,TextAnchor.MiddleCenter);
        var rows=state.detail.Split('\n').Select(l=>l.Split(new[]{"    "},StringSplitOptions.None)).Where(c=>c.Length>2&&int.TryParse(c[0],out _)).ToArray();
        bool two=rows.Length>4;
        int half=two?(rows.Length+1)/2:rows.Length;
        float w=two?396:600,left=two?20:122,h=Mathf.Min(33,142f/Mathf.Max(1,half));
        int me=Mathf.Clamp(state.practiceSeat,0,state.names.Length-1);
        for(int i=0;i<rows.Length;i++){
            var c=rows[i];
            float x=left+i/half*(w+12),y=173+i%half*(h+1);
            int seat=Array.IndexOf(state.names,c[1]);
            bool first=i==0,mine=seat==me;
            Tile(new Rect(x,y,w,h-2),first?0x5c4620:mine?0x2c3f68:0x1d1f38,first?Champagne:Rim,10,.96f);
            Words(new Rect(x+6,y,26,h-2),c[0],15,first?Champagne:Mist);
            if(seat>=0)Portrait(x+50,y+h*.5f-1,Mathf.Min(27,h-4),seat);
            Words(new Rect(x+70,y,two?96:170,h-2),c[1],14,first?Cream:Ice,TextAnchor.MiddleLeft);
            Words(new Rect(x+(two?168:240),y,w-(two?176:250),h-2),string.Join("   ·   ",c.Skip(2)),12,first?Cream:Mist,TextAnchor.MiddleRight);
        }
        string code=state.detail.Split('\n').FirstOrDefault(l=>l.StartsWith("Room "));
        if(code!=null)Words(new Rect(60,321,724,14),code.Replace("   •   ","  ·  "),11,Mist);
        int n=state.options.Length,gold=Mathf.Max(0,FindChoice("Play again"));
        float each=Mathf.Min(260,(780-10*(n-1))/n),at=422-(n*each+(n-1)*10)*.5f;
        for(int i=0;i<n;i++)
            if(WebButton(new Rect(at+i*(each+10),338,each,42),state.options[i],i==gold?Champagne:state.options[i].StartsWith("Leave")?Velvet:0x2a2c4a,i==gold?0x2b2008:Ice,15,i==gold?0xffe7b0:Rim)&&!waiting){
                if(i==state.leavePlusOne-1&&Seated)ShowSheet("Leave");else Send(i);
                return;
            }
    }

    // ---- sheets ----
    bool ClubSheet(string current){
        if(!Club||current=="Sound"||current=="Profile"||current=="Players")return false;
        Fill(new Rect(0,0,844,390),0x080915,0,.72f);
        bool leaving=current=="Leave";
        if(leaving&&!Seated&&!InMatch){sheet=null;return true;}
        var box=leaving?new Rect(232,98,380,194):new Rect(192,52,460,286);
        Tile(box,0x1b1d35,Rim,20);
        Title(new Rect(box.x+24,box.y+14,box.width-90,38),leaving?Seated?"Leave this room?":"End this practice?":current,23);
        if(WebButton(new Rect(box.xMax-58,box.y+14,40,37),"×",0x2a2c4a,Ice,21,Rim)||Event.current.type==EventType.KeyDown&&Event.current.keyCode==KeyCode.Escape){sheet=null;return true;}
        if(leaving){
            Para(new Rect(box.x+24,box.y+58,box.width-48,50),Seated?"You will give up your seat. Room timers keep running.":"Your progress at this table will be lost.",15,Ice);
            if(WebButton(new Rect(box.x+22,box.y+130,162,44),"Stay",0x2a2c4a,Ice,16,Rim))sheet=null;
            if(WebButton(new Rect(box.x+196,box.y+130,162,44),"Leave",0x9a2f45,Ice,16,0xd06a7c)&&!waiting)LeaveTable();
            return true;
        }
        bool Pick(int i,string text,bool on=false)=>WebButton(new Rect(box.x+24+i%2*210,box.y+64+i/2*52,202,44),text,on?Champagne:0x2a2c4a,on?0x2b2008:Ice,15,on?0xffe7b0:Rim);
        if(current=="Language"){
            var names=new[]{"English","简体中文","繁體中文"};
            for(int i=0;i<3;i++){
                var r=new Rect(box.x+24,box.y+64+i*52,412,44);
                if(WebButton(r,i==0||tableFont?names[i]:new[]{"","Simplified Chinese","Traditional Chinese"}[i],language.index==i?Champagne:0x2a2c4a,language.index==i?0x2b2008:Ice,15,Rim)){sheet=null;SetLanguage(i,true);return true;}
            }
            return true;
        }
        if(Pick(0,muted?"Effects off":"Effects on",!muted)){muted=!muted;SaveOptions();if(!muted)Tap();}
        if(Pick(1,reduce?"Motion off":"Motion on",!reduce)){reduce=!reduce;SaveOptions();}
        if(Pick(2,"Language"))ShowSheet("Language");
        if(Pick(3,"Hide screen")){sheet=null;CoverTable();return true;}
        int next=4;
        if(CanGuide&&Pick(next++,"How to play")){sheet=null;OpenGuide();return true;}
        if((Seated||InMatch)&&CanLeaveTable&&Pick(next,"Leave"))ShowSheet("Leave");
        return true;
    }

    // ---- the older 1280 by 800 pages that stay around 3D models and the guide ----
    static void Pane(Rect r){
        if(panelLayout)Box(r,Ink);else Tile(r,0x191b31,Rim,18);
    }
    static void TopBar(float h){
        if(panelLayout){Box(new Rect(0,0,1280,h),Ink);return;}
        Fill(new Rect(-900,0,3080,h),0x12142a);Fill(new Rect(-900,h-1,3080,1),Rim);
    }
    static void Shade(Rect r,Color old){
        if(panelLayout)Box(r,old);else Fill(r,0x12142a,Mathf.Min(14,r.height*.4f),.8f);
    }
    static void StickPad(Vector2 stick){
        if(panelLayout){
            Box(new Rect(66,549,178,178),new Color(.02f,.06f,.14f,.55f));
            Box(new Rect(132+stick.x*62,615-stick.y*62,46,46),Gold);return;
        }
        Fill(new Rect(64,547,182,182),0xffffff,91,.38f);Fill(new Rect(67,550,176,176),0x23263c,88,.62f);
        Fill(new Rect(119+stick.x*58,602-stick.y*58,72,72),0xf4dfae,36);
    }
}
#endif
