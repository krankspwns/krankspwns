#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using J=System.Collections.Generic.Dictionary<string,object>;

// Crowns belong to this room only, as on the web: portrait frames, throwables, and how both are seen by everyone.
public sealed partial class PartyTable {
    const string TrainShopSheet="Train Shop",TraySheet="Reactions";
    static readonly string[] Throwables={"tomato","rose","snowball","popper","balloon","kiss","pie","bomb","fireworks"},
        EmoteKeys={"laugh","wow","cry","think","angry","cool","sus","shh","eyes","heart","oof","rip","aiyo","steady","faster","gg","wp","gl"},
        FrameKeys={"silver","gold","emerald","ice","neon","royal","fire","rainbow"};
    static readonly int[][] FrameInks={new[]{0xffffff,0x9aa4b8,0xe9edf5},new[]{0xfff1a8,0xd9a21b,0xffe27a},new[]{0x7dffc0,0x0c8a54,0x9dffd2},new[]{0xe7fbff,0x4fb7ff,0xd6f4ff},
        new[]{0xff3dcb,0x3df2ff,0xff3dcb},new[]{0xa98bff,0x4a2bbf,0xc6b2ff},new[]{0xffe27a,0xff7a1f,0xe8352e},new[]{0xff5a5a,0xffd23f,0x7be08f,0x4fc3ff,0xb77bff,0xff5a5a}};
    static readonly int[] GiftInks={0xe8352e,0xff4d6d,0xdff3ff,0xffd23f,0x3aa8ff,0xff3d7f,0xfff1d0,0xff7a1f,0xff4d8d};
    Texture2D giftArt,emoteArt;readonly Dictionary<string,Texture2D> frameArt=new();
    string shopKind="frame",trayTab="react",throwItem;long giftHeard=-1;
    int Purse=>Room.Map("me").Map("wallet").Int("wp");
    static string ShopTitle(string key)=>key switch{"popper"=>"Party popper","balloon"=>"Water balloon","pie"=>"Cream pie","rose"=>"Roses",_=>char.ToUpperInvariant(key[0])+key.Substring(1)};
    void Cell(ref Texture2D art,string file,int cols,int rows,int i,Rect r){
        if(!art)art=Resources.Load<Texture2D>("TrainArt/"+file);
        if(art&&i>=0&&Event.current.type==EventType.Repaint)GUI.DrawTextureWithTexCoords(r,art,new Rect(i%cols/(float)cols,1-(i/cols+1)/(float)rows,1f/cols,1f/rows));
    }
    void ThrowArt(string key,Rect r)=>Cell(ref giftArt,"gifts",3,3,Array.IndexOf(Throwables,key),r);
    void EmoteArt(string key,Rect r)=>Cell(ref emoteArt,"emotes",6,3,Array.IndexOf(EmoteKeys,key),r);
    void FrameRing(string key,Rect face){
        int k=Array.IndexOf(FrameKeys,key);if(k<0||Event.current.type!=EventType.Repaint)return;
        if(!frameArt.TryGetValue(key,out var art)||!art){
            const int n=128;art=new Texture2D(n,n,TextureFormat.RGBA32,true,GuiTone.Plain){wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
            var inks=FrameInks[k];
            for(int y=0;y<n;y++)for(int x=0;x<n;x++){
                float dx=x-63.5f,dy=63.5f-y,d=Mathf.Sqrt(dx*dx+dy*dy);
                float u=key=="rainbow"?(Mathf.Atan2(dx,-dy)/(2*Mathf.PI)+1)%1:key=="fire"?Mathf.Clamp01(dy/120+.5f):Mathf.Clamp01((dx+dy)/170+.5f);
                float at=u*(inks.Length-1);int i=Mathf.Min((int)at,inks.Length-2);
                var c=Color.Lerp(TextInk(inks[i]),TextInk(inks[i+1]),at-i);
                float ring=Mathf.Clamp01(61-d)*Mathf.Clamp01(d-52);
                float glow=d>60?Mathf.Clamp01(1-(d-60)/3.5f)*.5f:0;
                c.a=Mathf.Max(ring,glow);art.SetPixel(x,y,c);
            }
            art.Apply();frameArt[key]=art;
        }
        float s=face.width*.13f;GUI.DrawTexture(new Rect(face.x-s,face.y-s,face.width+2*s,face.height+2*s),art);
    }
    partial void PortraitRing(int seat,Rect r){
        if(!state.train||!state.localRoom||seat<0)return;
        string frame=PersonAt(seat).Text("frame");
        if(!string.IsNullOrEmpty(frame))FrameRing(frame,r);
    }
    bool ShopSheets(string current){
        if(current==TrainShopSheet){DrawTrainShop();return true;}
        if(current==TraySheet&&state.localRoom){DrawTray();return true;}
        return false;
    }
    void OpenTrainShop(string kind){shopKind=kind;ShowSheet(TrainShopSheet);menuFor=null;}
    void CrownChip(Rect r,int n){
        Fill(new Rect(r.x-1,r.y-1,r.width+2,r.height+2),0x6d5524,r.height/2+1);Fill(r,0xf0cf82,r.height/2);
        float c=r.height-4;Fill(new Rect(r.x+2,r.y+2,c,c),0x4a3408,c/2);Bold(new Rect(r.x+2,r.y+2,c,c),"C",Mathf.RoundToInt(c*.7f),0xffe3a0);
        Bold(new Rect(r.x+c+2,r.y,r.width-c-5,r.height),n.ToString(),Mathf.RoundToInt(r.height*.72f),0x2a1c04);
    }
    void DrawTrainShop(){
        var s=Room;if(s==null){sheet=null;return;}
        if(SheetFrame(new Rect(92,10,660,370),"Shop"))return;
        var purse=s.Map("me").Map("wallet");var prices=s.Map("prices");
        CrownChip(new Rect(604,18,86,28),purse.Int("wp"));
        string[] kinds={"frame","gift","earn"};
        for(int i=0;i<3;i++)if(WebButton(new Rect(190+i*134,17,128,30),new[]{"Frames","Throwables","How to earn"}[i],shopKind==kinds[i]?0x8a6420:0x29344a,Ice,13,shopKind==kinds[i]?0xffdf9c:0x454d62)){shopKind=kinds[i];menuScroll=Vector2.zero;}
        if(shopKind=="earn"){
            string[] how={"Your team wins: +15 (5–7 players), +20 (8–10), +25 (11–12)","Still aboard at the end: +5","Your vote removes a Saboteur: +5","Saboteurs: a good player is voted out: +5","Side quest done: +10","Everyone starts with 25 C. Crowns stay in this room only."};
            for(int i=0;i<how.Length;i++){Fill(new Rect(116,66+i*34,612,30),0x16273b,9);Words(new Rect(130,66+i*34,590,30),how[i],14,0xffffff,TextAnchor.MiddleLeft);}
            var earned=purse.List("earnings");
            if(earned?.Count>0)Passage(new Rect(118,278,608,90),Say("Earned this journey")+" · +"+earned.Sum(e=>e.Int("n"))+" C\n"+string.Join("  ·  ",earned.Select(e=>Say(e.Text("reason"))+" +"+e.Int("n"))),13,0xffe3a0);
            return;
        }
        bool frames=shopKind=="frame";
        Words(new Rect(116,56,612,20),frames?"A ring around your portrait, seen by everyone in this room.":"Each pack is "+prices.Int("uses",3)+" throws. Throw from the reaction button in the lounge. Never at night.",12,0xb9bfd0,TextAnchor.MiddleLeft);
        var keys=frames?FrameKeys:Throwables;int cols=frames?4:5;float w=612f/cols,h=142;
        var owned=purse.Strings("frames");string worn=purse.Text("frame")??"";var packs=purse.Map("gifts");
        for(int i=0;i<keys.Length;i++){
            string key=keys[i];var r=new Rect(116+i%cols*w,80+i/cols*(h+4),w-6,h);
            bool have=frames&&owned.Contains(key),on=frames&&worn==key;int price=prices.Map(frames?"frames":"gifts").Int(key);
            Tile(r,on?0x3d3a22:0x1a2a40,on?0xffdf9c:0x3f5570,12);
            if(frames){var face=new Rect(r.center.x-28,r.y+14,56,56);string who=state.actors?.Length>0?state.actors[0]:"cat";Likeness(face,who,null,null);FrameRing(key,face);}
            else ThrowArt(key,new Rect(r.center.x-32,r.y+6,64,64));
            Bold(new Rect(r.x+4,r.y+78,r.width-8,20),ShopTitle(key)+(!frames&&packs.Int(key)>0?" · "+packs.Int(key):""),13);
            bool can=have||purse.Int("wp")>=price;
            if(WebButton(new Rect(r.x+9,r.y+102,r.width-18,31),on?"Take off":have?"Wear":price+" C",on?0x1f5a4c:can?0x8a6420:0x29344a,can?Ice:0x9aa3b5,13,can?0xffdf9c:0x454d62)&&!RoomWeb.Current.busy){
                if(have)RoomWeb.Current.Act("wear",new J{["frame"]=on?"":key});
                else if(can)RoomWeb.Current.Act("buy",new J{["kind"]=shopKind,["key"]=key});
                else Toast("You need "+(price-purse.Int("wp"))+" more Crowns.","Win journeys, vote out Saboteurs and stay aboard to earn more.");
            }
        }
    }
    // Reactions, and what you can throw at someone.
    void DrawTray(){
        var s=Room;if(s==null||!s.Flag("socialOpen")){sheet=null;return;}
        var packs=s.Map("me").Map("wallet").Map("gifts");int total=Throwables.Sum(k=>packs.Int(k));
        var box=new Rect(142,70,560,250);
        if(SheetFrame(box,""))return;
        if(WebButton(new Rect(166,84,150,34),"Reactions",trayTab=="react"?0x8a6420:0x29344a,Ice,14,trayTab=="react"?0xffdf9c:0x454d62))trayTab="react";
        if(WebButton(new Rect(322,84,150,34),"Throw · "+total,trayTab=="throw"?0x8a6420:0x29344a,Ice,14,trayTab=="throw"?0xffdf9c:0x454d62))trayTab="throw";
        if(WebButton(new Rect(478,84,160,34),"Visit The Shop",0x29344a,Ice,13)){OpenTrainShop("gift");return;}
        if(trayTab=="react"){
            var keys=s.Strings("emoteKeys");if(keys.Length==0)keys=EmoteKeys;
            for(int i=0;i<keys.Length&&i<18;i++){
                var r=new Rect(163+i%9*58,132+i/9*84,56,76);if(r.Contains(Event.current.mousePosition))Fill(r,0x2e425a,12);
                EmoteArt(keys[i],new Rect(r.x+2,r.y+10,52,52));
                if(Press(r)){if(RoomWeb.Current.Act("emote",new J{["e"]=keys[i]}))TrainEmote(keys[i]);sheet=null;return;}
            }
            return;
        }
        bool may=s.Map("me").Flag("alive")||!s.Map("me").Has("alive")||s.Text("phase") is "lobby" or "finished";
        if(s.Map("me").Flag("observer"))may=false;
        if(!may){Words(new Rect(166,180,512,30),"Players who are out can only react.",15);return;}
        if(total==0){Words(new Rect(166,180,512,30),"You have nothing to throw yet.",15);return;}
        var mine=Throwables.Where(k=>packs.Int(k)>0).ToArray();if(!mine.Contains(throwItem))throwItem=mine[0];
        for(int i=0;i<mine.Length;i++){
            var r=new Rect(163+i*58,124,56,62);if(throwItem==mine[i])Tile(r,0x5b4a1c,0xffdf9c,11);
            ThrowArt(mine[i],new Rect(r.x+6,r.y+3,44,44));Bold(new Rect(r.x,r.y+45,56,15),"×"+packs.Int(mine[i]),11,0xffe3a0);if(Press(r))throwItem=mine[i];
        }
        int shown=0;
        for(int i=1;i<state.names.Length;i++){
            var p=PersonAt(i);if(p==null||p.Flag("departed"))continue;
            var r=new Rect(163+shown%6*88,190+shown/6*62,84,58);shown++;
            if(r.Contains(Event.current.mousePosition))Fill(r,0x2e425a,11);
            Portrait(r.center.x,r.y+21,36,i);Bold(new Rect(r.x+2,r.y+40,80,17),Fit(p.Text("name"),78,11),11);
            if(Press(r)&&RoomWeb.Current.Act("throw",new J{["item"]=throwItem,["targetId"]=p.Text("id")})){sheet=null;return;}
        }
    }
    // Everyone sees reactions over the traveller who sent them, and throws crossing the room.
    void ShowSocial(J s){
        if(Event.current.type!=EventType.Repaint||sheet!=null)return;
        long now=RoomWeb.Current.ServerNow();
        Vector2 Spot(string id,bool head){
            int seat=PlaceOf(id);
            if(seat>=0&&StandingAt(seat,out var f,out float tall))return new Vector2(f.x,f.y-tall*(head?1.05f:.6f));
            return new Vector2(seat==0?422:120+seat*55,head?300:330);
        }
        foreach(var m in s.List("emotes")??new List<object>()){
            float t=(now-m.Long("at"))/1000f;if(t<0||t>3.4f)continue;
            var at=Spot(m.Text("id"),true);float pop=reduce?1:Mathf.Min(1,t*6)*(1+.14f*Mathf.Max(0,1-t*3)),size=46*pop,fade=Mathf.Clamp01((3.4f-t)*2.5f);
            var old=GUI.color;GUI.color=new Color(1,1,1,fade);
            EmoteArt(m.Text("e"),new Rect(at.x-size/2,Mathf.Max(6,at.y-size-(reduce?0:t*5)),size,size));GUI.color=old;
        }
        foreach(var g in s.List("gifts")??new List<object>()){
            float t=(now-g.Long("at"))/1000f;if(t<0||t>2.8f)continue;
            string item=g.Text("item");int k=Array.IndexOf(Throwables,item);if(k<0)continue;
            Vector2 a=Spot(g.Text("from"),false),b=Spot(g.Text("to"),false);const float fly=.62f;
            if(t<fly&&!reduce){
                float u=t/fly,e=u<.5f?2*u*u:1-(2-2*u)*(2-2*u)/2;var p=Vector2.Lerp(a,b,e);p.y-=Mathf.Min(110,Vector2.Distance(a,b)*.35f)*4*u*(1-u);
                var old=GUI.matrix;GUI.matrix=old*Matrix4x4.TRS(p,Quaternion.Euler(0,0,u*380),Vector3.one);ThrowArt(item,new Rect(-22,-22,44,44));GUI.matrix=old;
            }else{
                float v=reduce?t:t-fly;
                if(giftHeard<g.Long("n")){if(t<1.5f)TrainPlay(item is "bomb" or "fireworks"?"boom":"pop",.7f);giftHeard=g.Long("n");}
                if(v<1.1f){
                    float fade=1-v/1.1f;if(!reduce)for(int i=0;i<12;i++){float ang=i*Mathf.PI/6+i%3*.2f,far=(40+i%4*18)*(1-Mathf.Pow(1-v/1.1f,3));float z=5+i%3*2;Fill(new Rect(b.x+Mathf.Cos(ang)*far-z/2,b.y+Mathf.Sin(ang)*far+v*v*45-z/2,z,z),i%2==0?GiftInks[k]:0xffffff,z/2,fade);}
                    float size=reduce?44:Mathf.Lerp(62,48,Mathf.Min(1,v*5));var old=GUI.color;GUI.color=new Color(1,1,1,Mathf.Clamp01(fade*1.6f));ThrowArt(item,new Rect(b.x-size/2,b.y-size/2,size,size));GUI.color=old;
                }
            }
            string line=NameOf(g.Text("from"))+" threw "+ShopTitle(item)+" at "+NameOf(g.Text("to"));
            float w=BoldWidth(line,13)+24;Fill(new Rect(422-w/2,306,w,26),0x0d1727,13,.88f);Bold(new Rect(422-w/2,306,w,26),line,13,0xffe3a0);
        }
    }
}
#endif
