#if UNITY_5_3_OR_NEWER
using UnityEngine;
using System;
using System.Collections.Generic;
public sealed partial class PartyTable {
    // Static English faces are isolated web controls rendered at 2x.
    // IMGUI owns hit testing, focus, dispatch, disabled states and transitions.
    string sheet, sheetKey;
    int viewedSeat;
    bool railFolded;
    float copiedUntil;
    string heldFace;
    readonly Dictionary<string,float> overFace=new();
    string MenuScope=>(Club?state.game:LegacyKey)+"/"+RoomWeb.Current?.seat?.code;
    void ShowSheet(string next){
        sheet=next;sheetKey=MenuScope;viewedSeat=0;copiedUntil=0;
        GUI.FocusControl(null);
    }
    bool Face(string key,Rect r,string fallback="",bool enabled=true){
        var tex=language.index==0||key is "Chat" or "Fold" or "React" or "Guide" or "Settings" or "Sound"?Art("Controls/"+key):null;
        var e=Event.current;
        bool active=GUI.enabled&&enabled;
        bool over=active&&r.Contains(e.mousePosition);
        if(over&&e.type==EventType.MouseDown&&e.button==0)heldFace=key;
        if(e.rawType==EventType.MouseUp||e.rawType==EventType.Ignore)heldFace=null;
        bool held=over&&heldFace==key;
        if(e.type==EventType.Repaint){
            overFace.TryGetValue(key,out float t);
            t=reduce?0:Mathf.MoveTowards(t,over?1:0,Time.unscaledDeltaTime*9);overFace[key]=t;
            Rect box=r;box.y+=reduce?0:held?1:-t;
            if(held&&!reduce){box.x+=1;box.width-=2;box.height-=1;}
            if(tex){
                float rad=key=="Chat"||key=="Fold"||key=="React"||key=="Guide"||key=="Settings"||key=="Sound"||key=="EN"||key=="Create"||key=="Join"||key=="Pause"?box.height*.5f:Mathf.Min(12,box.height*.29f);
                if(!key.StartsWith("Row")){
                    Fill(new Rect(box.x,box.y+2,box.width,box.height),0x040718,rad,.42f);
                    Fill(box,0x1a2235,rad);
                }
                GUI.DrawTexture(box,tex,ScaleMode.StretchToFill);
                if(t>0)Fill(box,held?0:0xffffff,rad,t*(held?.2f:.10f));
                if(!enabled)Fill(box,0x141927,rad,.57f);
            }else{Tile(box);Words(box,FaceName(key,fallback));}
        }
        if(!active)return false;
        bool clicked=GUI.Button(r,GUIContent.none,GUIStyle.none);
        if(clicked)Tap();
        return clicked;
    }
    string FaceName(string key,string fallback)=>key switch{"EN"=>new[]{"EN","简","繁"}[language.index],"InviteBig"=>"Invite","PlayersBig"=>"Players","Round"=>"New Round",_=>fallback.Length>0?fallback:key};
    bool ActionFace(string key,Rect r,string action){
        int k=FindChoice(action);
        if(k<0||!Face(key,r,action,!waiting))return false;
        Send(k);return true;
    }
    void InviteRoom(){
        string code=RoomWeb.Current?.seat?.code;
        if(string.IsNullOrEmpty(code))return;
        GUIUtility.systemCopyBuffer=code;copiedUntil=Time.unscaledTime+1.6f;
    }
    // The web's own forms: a name card over the faded room list, and the room code inside its panel.
    void LobbyForm(){
        bool create=state.editor.EndsWith("-create"),code=state.editor.EndsWith("-code");
        var on=GUI.enabled;
        // Drawn on every event, switched off: skipping it on some would renumber the controls and the line would lose its typing.
        GUI.enabled=false;RoomPicker();GUI.enabled=on;
        int listed=foundRooms?.Count??-1;if(formRooms!=listed){formRooms=listed;formFocus=null;}
        bool shutIn=create&&privateRoom;float deep=shutIn?256:create?202:code?174:120,y0=shutIn?67:create?94:code?100:136;
        Fill(new Rect(-3000,-3000,6844,6390),0x0c1638,0,.78f);
        var card=new Rect(182,y0,480,deep);
        Fill(card,0x5b7fc4,21);
        var wash=Art("Lobby/panel");if(wash&&Event.current.type==EventType.Repaint)GUI.DrawTexture(new Rect(card.x+1,card.y+1,card.width-2,card.height-2),wash,ScaleMode.StretchToFill,true,0,Color.white,0,20);
        string title=create?"Create room":code?"Join by code":"Your name";
        Words(new Rect(195,y0+12,390,42),title,20,0xffdf85,TextAnchor.MiddleLeft);
        var shut=new Rect(607,y0+13,42,42);
        if(Pill(shut,"×",0x304970,Color24)){quickAsk=false;roomPassword="";Send(FindChoice("Cancel"));return;}
        GUIStyle Line(int size,TextAnchor at){
            var s=new GUIStyle{fontSize=size,alignment=at,richText=false,clipping=TextClipping.Clip};
            if(!plainFace)plainFace=Resources.Load<Font>("Legacy/InterBody");s.font=code?inter:plainFace;foreach(char c in state.draft)if(c>0x2fff)s.font=tableFont;
            s.normal.textColor=s.focused.textColor=s.hover.textColor=Color.white;return s;
        }
        void Box(Rect r,bool live){Fill(new Rect(r.x-1,r.y-1,r.width+2,r.height+2),live?0xffdf85:0x40588a,12);Fill(new Rect(r.x+1,r.y+1,r.width-2,r.height-2),0x0a1326,10);}
        float y=y0+62;bool named=!create&&!code,missing=false;
        if(create){
            var key=new Rect(195,y,44,44);
            Fill(key,privateRoom?0x57edd0:0x304970,privateRoom?22:12);Stamp(new Rect(key.x+12,key.y+12,20,20),privateRoom?"lock-1":"lock-0");
            if(GUI.Button(key,GUIContent.none,GUIStyle.none)){Tap();privateRoom=!privateRoom;roomPassword="";}
        }
        var field=named?new Rect(195,y0+60,282,44):code?new Rect(195,y,340,44):new Rect(249,y,400,44);
        Box(field,true);
        string before=state.draft;
        GUI.SetNextControlName("lobby-line");
        state.draft=GUI.TextField(new Rect(field.x+12,field.y+2,field.width-24,field.height-4),state.draft,state.draftLimit*2,Line(code?18:16,code?TextAnchor.MiddleCenter:TextAnchor.MiddleLeft));
        state.draft=PartyText.Limit(state.draft,state.draftLimit,out _);if(code)state.draft=state.draft.ToUpperInvariant();
        if(state.draft.Length==0)Words(new Rect(field.x+12,field.y,field.width-24,field.height),code?"A B C D":"Your name",16,0xaeb9dc,code?TextAnchor.MiddleCenter:TextAnchor.MiddleLeft);
        if(formFocus!=state.editor&&Event.current.type==EventType.Repaint){formFocus=state.editor;GUI.FocusControl("lobby-line");}
        if(create){
            if(privateRoom){Words(new Rect(195,y+50,454,26),"Private room · Password required to join.",14,0xdde6fb,TextAnchor.MiddleLeft);var box=new Rect(195,y+82,454,44);roomPassword=SecretField(new Rect(box.x+4,box.y+2,box.width-8,40),roomPassword,10);missing=roomPassword.Trim().Length<4;
                if(roomPassword.Length==0)Words(new Rect(box.x+12,box.y,400,44),"Password (4–10 characters)",14,0xaeb9dc,TextAnchor.MiddleLeft);}
            else Words(new Rect(195,y+52,454,26),"Public room · Tap the lock to make it private.",14,0xdde6fb,TextAnchor.MiddleLeft);
        }
        if(code){
            Words(new Rect(195,y+56,170,40),"Password if private",14,0xdde6fb,TextAnchor.MiddleLeft);
            var box=new Rect(365,y+56,284,38);roomPassword=SecretField(new Rect(box.x+4,box.y-1,box.width-8,40),roomPassword,64);
        }
        int k=state.submitPlusOne-1;if(k<0||k>=state.options.Length)return;
        bool good=!string.IsNullOrWhiteSpace(state.draft)&&(!code||state.draft.Trim().Length==4)&&!missing;
        var go=named?new Rect(489,y0+61,160,43):code?new Rect(547,y,102,44):new Rect(195,y0+deep-56,454,43);
        string say=named?"Continue":code?"Join":"Create Room";
        bool enter=Event.current.type==EventType.KeyDown&&(Event.current.keyCode==KeyCode.Return||Event.current.keyCode==KeyCode.KeypadEnter||Event.current.character=='\n');
        bool hit=create?Pill(go,say,good?0xf5faff:0x9ea8ba,0x09253f):Pill(go,say,good?0x087a69:0x2c5153,good?Color24:0x9bafb0);
        if((hit||enter)&&good&&!waiting){
            RoomLink.Password=roomPassword.Trim();roomPassword="";formFocus=null;Send(k);
            if(quickAsk){quickAsk=false;quickEntry=true;foundAt=-99;}
        }
    }
    string formFocus,entryFocus;
    int formRooms=-2;
    int formFrame=-9;
    void EntryForm(){
        if(Time.frameCount-formFrame>2)formFocus=entryFocus=null; // opened afresh
        formFrame=Time.frameCount;
        if(!Club&&(state.editor.EndsWith("-create")||state.editor.EndsWith("-code")||state.editor.EndsWith("-name"))){LobbyForm();return;}
        Backdrop(state.train?"platform":null);
        Fill(new Rect(-900,-500,2644,1390),0x040b1b,0,.78f);
        Tile(new Rect(183,93,478,204),0x11203c,0x3d5e85,19);
        bool create=state.editor.EndsWith("-create");
        bool code=state.editor.EndsWith("-code");
        string title=create?"Create room":code?"Join by code":state.editorLabel;
        Words(new Rect(196,104,368,45),title,22,Cream,TextAnchor.MiddleLeft,true);
        if(Choice(new Rect(605,105,42,42),"Cancel","×",0x304666,Ice,21)){quickAsk=false;return;}
        var field=new Rect(201,157,442,44);
        Tile(field,0x070f22,0xe7ce92,11);
        var style=new GUIStyle(GUI.skin.textField){fontSize=18,alignment=TextAnchor.MiddleLeft,richText=false};
        style.normal.background=style.focused.background=style.hover.background=null;
        style.normal.textColor=style.focused.textColor=style.hover.textColor=Color.white;
        GUI.SetNextControlName("entry-line");
        state.draft=GUI.TextField(new Rect(211,160,422,38),state.draft,state.draftLimit*2,style);
        state.draft=PartyText.Limit(state.draft,state.draftLimit,out _);
        if(entryFocus!=state.editor&&Event.current.type==EventType.Repaint){entryFocus=state.editor;GUI.FocusControl("entry-line");}
        Words(new Rect(202,202,435,32),create?"Your display name in this room":state.editorLabel,13,Soft,TextAnchor.MiddleLeft);
        bool guarded=false;if((create||code)&&!Club)PasswordLine(new Rect(183,302,478,58),create,ref guarded);
        int k=state.submitPlusOne-1;
        if(k<0||k>=state.options.Length)return;
        bool valid=!string.IsNullOrWhiteSpace(state.draft)&&(!code||state.draft.Trim().Length==4);
        if(WebButton(new Rect(197,237,450,44),state.options[k],valid&&!guarded?0xe3f0ff:0x8994a5,Navy,16)&&valid&&!guarded&&!waiting){
            RoomLink.Password=roomPassword.Trim();roomPassword="";Send(k);
            if(quickAsk){quickAsk=false;quickEntry=true;foundAt=-99;}
        }
    }
    bool HeaderTools(){
        if(Club)return ClubBar();
        bool train=state.train;
        if(train?StampButton(new Rect(10,12,42,40),"t-back"):WebButton(new Rect(14,13,41,42),"←",0x1b2236,Cream,20,0x8a7244)){
            if(FindChoice("Practice")>=0)Send(FindChoice("Practice"));
            else if(state.localRoom)ShowSheet("Leave");
            else if(train&&FindChoice("Settings")>=0)Send(FindChoice("Settings"));
            else if(train)openTools=LegacyKey;
            else ShowSheet("Leave");
            return true;
        }
        if(CanGuide||!train){
            bool guideHit=train?StampButton(new Rect(58,12,42,40),"t-guide"):language.index==0?StampButton(new Rect(64,15,125.3f,36),"guide"):WebButton(new Rect(64,15,125,36),"How to play",0x222839,Ice,12);
            if(guideHit){ShowSheet("How To Play");return true;}
        }
        bool config=train?StampButton(new Rect(106,12,42,40),"t-gear"):Face("Settings",new Rect(197,15,36,36));
        if(config){ShowSheet("Settings");return true;}
        var soundBox=new Rect(train?611:659,train?12:15,57,train?40:36);
        bool ownSound=false,soundHit=false;SoundFace(soundBox,ref ownSound,ref soundHit);
        if(ownSound?soundHit:muted?WebButton(soundBox,"Off"):Face("Sound",soundBox)){ShowSheet("Sound");return true;}
        if(Face("EN",new Rect(train?676:724,train?12:15,58,train?40:36))){ShowSheet("Language");return true;}
        bool shop=false,opened=false;HeaderShop(ref shop,ref opened);
        if(shop)return opened;
        if(RoundFace(new Rect(790,train?10:10,train?44:46,train?44:46))){ShowSheet("Profile");return true;}
        return false;
    }
    void ShowControls(){
        string current=sheet;
        var link=RoomWeb.Current;
        bool drawn=false;
        if(current==SwitchSheet){DrawSwitch();return;}
        if(state.train)DrawTrainPage(current,ref drawn);
        if(!drawn&&ClubSheet(current))return;
        if(!drawn)DrawOwnSheet(current,ref drawn);
        if(drawn)return;
        Fill(new Rect(0,0,844,390),0x030711,0,.78f);
        Tile(new Rect(155,36,534,318),0x171f32,0x55556a,20);
        Words(new Rect(180,49,382,38),current,22,Cream,TextAnchor.MiddleLeft,true);
        if(WebButton(new Rect(628,49,40,37),"×",0x2a3041,Ice,22)||Event.current.type==EventType.KeyDown&&Event.current.keyCode==KeyCode.Escape){
            sheet=null;return;
        }
        Fill(new Rect(178,98,488,1),0x40495a);
        bool Pick(int i,string text,bool gold=false)=>WebButton(new Rect(179+i%2*248,117+i/2*55,238,45),text,gold?0x345582:0x29344a,Ice,15);
        if(current=="Players"){
            int n=state.names?.Length??0;
            for(int i=0;i<n&&i<12;i++){
                int x=176+i%3*165,y=110+i/3*56;
                if(WebButton(new Rect(x,y,158,50),"")){
                    ShowSheet("Profile");viewedSeat=i;return;
                }
                Portrait(x+24,y+25,39,i);
                Words(new Rect(x+47,y,106,50),state.names[i],14,i==0?Cream:Ice);
            }
        }else if(current=="Profile"){
            Portrait(422,172,110,viewedSeat);
            var names=state.names;
            Words(new Rect(178,237,488,34),names!=null&&viewedSeat<names.Length?names[viewedSeat]:"Player",21);
            if(state.localRoom&&WebButton(new Rect(190,286,224,41),"Players"))ShowSheet("Players");
            if(state.localRoom&&WebButton(new Rect(430,286,224,41),"Settings"))ShowSheet("Settings");
            if(!state.localRoom&&state.options!=null)foreach(var opt in state.options)if(opt.StartsWith("Name: ")&&Choice(new Rect(310,286,224,41),opt)){sheet=null;return;}
        }else if(current=="Invite"){
            Words(new Rect(176,124,492,37),"Share this code with players on the same room service",15,Soft);
            Words(new Rect(176,163,492,68),link?.seat?.code,47,Cream);
            if(WebButton(new Rect(303,260,238,48),Time.unscaledTime<copiedUntil?"Copied":"Copy room code",0x345582))InviteRoom();
        }else if(current=="Sound"){
            if(state.train){
                // The web's three choices.
                int mode=muted?0:effectsOnly?1:2;
                for(int i=0;i<3;i++)if(WebButton(new Rect(179+i*165,117,156,45),new[]{"Sound off","Effects","Effects + music"}[i],mode==i?0x345582:0x29344a,Ice,14)){
                    muted=i==0;effectsOnly=i==1;SaveOptions();if(!muted)Tap();
                }
            }else if(Pick(0,muted?"Effects off":"Effects on",!muted)){muted=!muted;SaveOptions();}
            if(Pick(state.train?2:1,reduce?"Motion off":"Motion on",!reduce)){reduce=!reduce;SaveOptions();}
            if(PartyBuzz.Available&&!state.train&&Pick(6,still?"Vibration off":"Vibration on",!still))ToggleBuzz();
#if PARTY_VOICE
            if(VoiceControls){
                var prev=GUI.matrix;
                GUI.matrix=prev*Matrix4x4.Translate(new Vector3(280,state.train?222:196,0));
                DrawVoice();GUI.matrix=prev;
            }
#endif
        }else if(current=="Language"){
            for(int i=0;i<3;i++)if(Pick(i,new[]{"English","Simplified Chinese","Traditional Chinese"}[i],i==0)){sheet=null;SetLanguage(i,true);return;}
        }else if(current=="Leave"||current=="New Round"){
            bool exit=current=="Leave";
            Words(new Rect(168,143,508,45),exit?"Leave this room and give up your seat?":"Replace the current deal for everyone?",18);
            if(Pick(4,"Cancel"))sheet=null;
            if(Pick(5,exit?"Leave room":"New Round",true)&&!waiting&&link!=null&&!link.busy){
                sheet=null;
                if(exit)LeaveNow(FindChoice("Leave")>=0?FindChoice("Leave"):-3);
                else if(link.IsHost)link.Act("deal");
            }
        }else if(current=="Settings"){
            if(Pick(0,"Sound and voice"))ShowSheet("Sound");
            if(Pick(1,"Language"))ShowSheet("Language");
            if(CanGuide&&Pick(2,"How to play")){sheet=null;OpenGuide();return;}
            if(Pick(3,"Hide screen")){sheet=null;CoverTable();return;}
            if(Pick(4,"All controls")){sheet=null;openTools=LegacyKey;return;}
            if(state.localRoom&&Pick(5,"Leave"))ShowSheet("Leave");
            if(FindChoice("Settings")>=0&&Pick(6,"Edit rules")){sheet=null;Send(FindChoice("Settings"));return;}
            if(FindChoice("Deal again")>=0&&Pick(7,"Deal now")){sheet=null;Send(FindChoice("Deal again"));return;}
        }else if(state.train)DrawTrainSheet(current);else DrawGameSheet(current);
    }
    partial void DrawGameSheet(string current);
    partial void DrawTrainSheet(string current);
    // A sheet with its own frame, and the web's shop button in place of the portrait.
    partial void DrawOwnSheet(string current,ref bool drawn);
    partial void DrawTrainPage(string current,ref bool drawn);
    // A game with its own sound icons draws them here.
    partial void SoundFace(Rect r,ref bool drawn,ref bool hit);
    partial void HeaderShop(ref bool shown,ref bool opened);
}
#endif
