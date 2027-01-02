#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;

// The web entrance's list of waiting rooms and private rooms (public/room-finder.js),
// and the page that asks for a sideways phone (public/landscape-only.js).
public sealed partial class PartyTable {
    List<RoomLink.Waiting> foundRooms;
    RoomLink foundBy;
    float foundAt=-99,foundScroll;
    bool finding,findFailed,quickEntry,privateRoom;
    string roomPassword="",lockedRoom;
    void RoomDirectory(Rect box){
        var link=RoomWeb.Current;
        Tile(box,0x101e36,0x294268,14);
        if(link==null)return;
        if(foundBy!=link){foundBy=link;foundRooms=null;foundAt=-99;finding=quickEntry=false;lockedRoom=null;}
        if(Event.current.type==EventType.Repaint&&!finding&&!link.busy&&Time.unscaledTime-foundAt>12){
            finding=true;foundAt=Time.unscaledTime;
            link.Rooms(list=>{finding=false;findFailed=list==null;if(list!=null)foundRooms=list;});
        }
        string name=state.names?.Length>0?state.names[0]:"Player",look=state.actors?.Length>0?state.actors[0]:null;
        void Join(string code,string password){RoomLink.Password=password??"";link.Enter("join",name,code,null,look);}
        // Quick play: the first open room with a free place, or a new one.
        if(quickEntry&&!finding){
            quickEntry=false;
            var open=foundRooms?.FirstOrDefault(r=>!r.locked&&r.count<12);
            if(open!=null)Join(open.code,null);else if(!findFailed)link.Enter("create",name,null,null,look);
        }
        int n=foundRooms?.Count??0;
        Words(new Rect(box.x+16,box.y+6,300,30),"Available rooms · "+n,15,Cream,TextAnchor.MiddleLeft);
        foreach(var option in state.options)if(option.StartsWith("Name: ")&&Choice(new Rect(box.xMax-414,box.y+8,186,34),option,null,0x29354c,Ice,13))return;
        if(WebButton(new Rect(box.xMax-220,box.y+8,108,34),"Quick play",0x8a6420,Ice,13)&&!link.busy){quickEntry=true;foundAt=-99;return;}
        if(WebButton(new Rect(box.xMax-104,box.y+8,92,34),"Refresh",0x29354c,Ice,13))foundAt=-99;
        if(!string.IsNullOrEmpty(link.error))Words(new Rect(box.x+16,box.yMax-26,box.width-32,22),link.error,13,0xffb3a8);
        if(lockedRoom!=null){
            Words(new Rect(box.x+60,box.y+58,box.width-120,26),"Private room · "+lockedRoom,16,Cream);
            roomPassword=SecretField(new Rect(box.center.x-150,box.y+92,300,42),roomPassword,64);
            if(WebButton(new Rect(box.center.x-150,box.y+144,144,42),"Cancel")){lockedRoom=null;roomPassword="";return;}
            if(WebButton(new Rect(box.center.x+6,box.y+144,144,42),"Join",0x2357b8)&&roomPassword.Trim().Length>=4){Join(lockedRoom,roomPassword.Trim());lockedRoom=null;roomPassword="";}
            return;
        }
        if(n==0){
            string head=findFailed?"Could not load rooms. Tap refresh to retry.":foundRooms==null?"Finding rooms…":"No rooms waiting";
            Words(new Rect(box.x+30,box.y+88,box.width-60,30),head,16);
            if(!findFailed&&foundRooms!=null)Words(new Rect(box.x+30,box.y+116,box.width-60,24),"Create a room and invite your friends.",14,Soft);
            return;
        }
        var view=new Rect(box.x+10,box.y+50,box.width-20,box.height-(string.IsNullOrEmpty(link.error)?60:80));
        float most=Mathf.Max(0,n*52-view.height);var e=Event.current;
        if(e.type==EventType.ScrollWheel&&view.Contains(e.mousePosition)){foundScroll+=e.delta.y*14;e.Use();}
        if(Input.touchCount==1&&e.type==EventType.Repaint)foundScroll+=Input.GetTouch(0).deltaPosition.y*390/Screen.height;
        foundScroll=Mathf.Clamp(foundScroll,0,most);
        GUI.BeginGroup(view);
        for(int i=0;i<n;i++){
            var room=foundRooms[i];var r=new Rect(0,i*52-foundScroll,view.width,47);
            if(r.yMax<0||r.y>view.height)continue;
            bool hit=WebButton(r,"",0x1a2c4a,Ice,13,0x35517c);
            Likeness(new Rect(r.x+10,r.y+5,37,37),Art("People/"+room.avatar)?room.avatar:"cat",null,null);
            Words(new Rect(r.x+58,r.y+4,260,22),room.host,15,Ice,TextAnchor.MiddleLeft);
            Words(new Rect(r.x+58,r.y+24,260,18),"Host · "+room.code,12,Soft,TextAnchor.MiddleLeft);
            Words(new Rect(r.xMax-300,r.y,90,47),room.locked?"Private":"Public",13,room.locked?0xffc27a:Mint);
            Words(new Rect(r.xMax-205,r.y,90,47),room.count+" / 12",15);
            Words(new Rect(r.xMax-100,r.y,84,47),"Join",15,Cream);
            if(hit&&!link.busy){if(room.locked){lockedRoom=room.code;roomPassword="";}else Join(room.code,null);}
        }
        GUI.EndGroup();
    }
    string SecretField(Rect r,string value,int limit){
        Tile(r,0x070f22,0xe7ce92,11);
        var style=new GUIStyle(GUI.skin.textField){fontSize=17,alignment=TextAnchor.MiddleLeft,richText=false};
        style.normal.background=style.focused.background=style.hover.background=null;
        style.normal.textColor=style.focused.textColor=style.hover.textColor=Color.white;
        return GUI.PasswordField(new Rect(r.x+10,r.y+3,r.width-20,r.height-6),value,'•',limit,style);
    }
    // Under the name or the code: an optional password, which makes a new room private.
    void PasswordLine(Rect r,bool create,ref bool missing){
        Tile(r,0x11203c,0x3d5e85,15);
        if(create){
            if(WebButton(new Rect(r.x+10,r.y+9,160,40),privateRoom?"Private room":"Public room",privateRoom?0x6b4a1c:0x29354c,Ice,14)){privateRoom=!privateRoom;roomPassword="";}
            if(!privateRoom){Words(new Rect(r.x+180,r.y+9,288,40),"Tap to make it private.",13,Soft,TextAnchor.MiddleLeft);return;}
            missing=roomPassword.Trim().Length<4;
        }else Words(new Rect(r.x+14,r.y+9,160,40),"Password if private",13,Soft,TextAnchor.MiddleLeft);
        roomPassword=SecretField(new Rect(r.x+180,r.y+9,288,40),roomPassword,create?10:64);
        if(create&&missing&&roomPassword.Length==0)Words(new Rect(r.x+192,r.y+9,270,40),"Password (4–10 characters)",13,0x8d9ab4,TextAnchor.MiddleLeft);
    }
    // These games are only played sideways.
    void RotatePage(){
        float w=Screen.width,h=Screen.height,u=Mathf.Min(w/390f,h/700f);
        var old=GUI.matrix;
        GUI.matrix=Matrix4x4.TRS(new Vector3(w/2,h/2,0),Quaternion.identity,Vector3.one*u);
        float W=w/u,H=h/u;
        Fill(new Rect(-W/2,-H/2,W,H),0x080f22);
        for(int i=0;i<9;i++)Fill(new Rect(-250+i*24,-290+i*24,500-i*48,500-i*48),0x2065ab,250-i*24,.05f);
        string game=Club?ClubTitle.ToUpperInvariant():state.train?"LAST TRAIN":"CROWN CLASH";
        Words(new Rect(-180,-250,360,50),game,34,0xffda82,TextAnchor.MiddleCenter,true);
        float turn=reduce?90:Mathf.SmoothStep(0,90,Mathf.Clamp01(Mathf.PingPong(Time.unscaledTime*.8f,1.8f)-.4f));
        var here=GUI.matrix;
        GUI.matrix=here*Matrix4x4.TRS(new Vector3(0,-50,0),Quaternion.Euler(0,0,turn),Vector3.one);
        Fill(new Rect(-62,-108,124,216),0xffda82,22);Fill(new Rect(-58,-104,116,208),0x0c1830,19);Fill(new Rect(-16,-99,32,5),0xffda82,2.5f,.6f);
        GUI.matrix=here;
        var face=Art("People/"+(state.actors?.Length>0?state.actors[0]:"cat"))??Art("People/cat");
        if(face)GUI.DrawTexture(new Rect(-42,-92,84,84),face,ScaleMode.ScaleToFit);
        bool phone=Application.isMobilePlatform;
        Words(new Rect(-185,110,370,44),language.Pick(phone?"Rotate to landscape":"Make the window wider","请将设备转为横向","請將裝置轉為橫向"),27);
        Words(new Rect(-185,152,370,30),language.Pick(phone?"Still upright? Turn off rotation lock.":"This game is played sideways.","屏幕没转动？请开启自动旋转。","畫面沒轉動？請關閉直向鎖定。"),15,Soft);
        if(menu!=null&&WebButton(new Rect(-95,206,190,46),language.Pick("← Back to games","← 返回游戏大厅","← 返回遊戲大廳"))&&!waiting)Send(-3);
        GUI.matrix=old;
    }
}
#endif
