#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;

// The web table's shop, its consumables and what bought things change on the
// table. Prices, balances and ownership always come from the room's reply.
// Royals belong to a signed-in web account, so those items are shown, not sold.
public sealed partial class PartyTable {
    static readonly (string kind,string name,float x,float w)[] shopTabs={("av","Avatars",59,108),("bd","Borders",173,108),("acc","Accessories",288,136),("gift","Consumables",430,145),("table","Tables",581,101),("deck","Cards",688,97)};
    static readonly string[] freeLooks={"cat","dog","fox","bear","panda","rabbit","frog","lion","pig","koala","owl","tiger","penguin","monkey","elephant","mouse","chicken","cow","dino","unicorn"};
    static readonly string[] specialLooks={"dragon","robot","alien","ghost","wizard","ninja"};
    static readonly string[] legendLooks={"phoenix","shadowphoenix","moonwolf","samurai","thundertiger","goldlion","reaper","princess","fairy","witch","popstar"};
    static readonly string[] immortalLooks={"chronarch","oni","lotus","sunfox","seraph","leviathan","mermaid","moongoddess"};
    static readonly Dictionary<string,string> shopNames=new(){
        ["av:shadowphoenix"]="Shadow Phoenix",["av:moonwolf"]="Moon Wolf",["av:thundertiger"]="Thunder Tiger",["av:goldlion"]="Golden Lion",["av:princess"]="Rose Princess",
        ["av:fairy"]="Butterfly Fairy",["av:witch"]="Star Witch",["av:popstar"]="Pop Star",["av:oni"]="Cinder Oni",["av:lotus"]="Lotus Queen",["av:sunfox"]="Sun Fox",
        ["av:mermaid"]="Pearl Mermaid",["av:moongoddess"]="Moon Goddess",["av:samurai"]="Cyber Samurai",["av:reaper"]="Void Reaper",["bd:frost"]="Glacier",["bd:neon"]="Neon",
        ["acc:mustache"]="Moustache",["acc:horns"]="Devil horns",["acc:hat"]="Party hat",["acc:firewing"]="Flame Wings",["acc:icecrown"]="Frostspire",["acc:laurel"]="Jade Laurel",["acc:suncrest"]="Sun Crest",["acc:tidehorns"]="Tide Horns",
        ["gift:rose"]="Roses",["gift:popper"]="Party popper",["gift:pie"]="Cream pie",["gift:balloon"]="Water balloon",["gift:zap"]="Lightning",["gift:disco"]="Disco ball",["gift:cash"]="Money rain",
        ["table:"]="Green Felt",["deck:"]="Classic"};
    static string ShopName(string kind,string key){
        if(shopNames.TryGetValue(kind+":"+key,out var n))return n;
        if(kind=="table"||kind=="deck")switch(key){
            case "rose":return "Rosewood";case "tide":return "Azure Tide";case "coral":return "Coral Reef";case "ember":return "Firebird";case "astral":return "Celestial";}
        return key.Length==0?"":char.ToUpperInvariant(key[0])+key.Substring(1);
    }
    string shopTab="av",shopBusy,shopFlash;
    float shopScroll,shopFlashAt,shopDownY,shopFrom;
    bool shopHeld,shopDragged;
    sealed class Ware {public string kind,key,head,action,note;public Rect box,press;public bool own,worn,can;public int price;}
    readonly List<Ware> wares=new();
    Dictionary<string,object> MySeat()=>RoomWeb.Current?.state?.List("players")?.Find(p=>p.Text("id")==RoomWeb.Current.state.Text("meId")) as Dictionary<string,object>;
    void OpenShop(string tab){shopTab=tab;shopScroll=0;shopHeld=false;ShowSheet("Shop");}
    partial void HeaderShop(ref bool shown,ref bool opened){
        var wallet=state.localRoom&&state.game=="crown-clash"?RoomWeb.Current?.state?.Map("wallet"):null;
        if(wallet==null)return;
        shown=true;
        var r=new Rect(790,9,40,40);
        Fill(new Rect(789,8,42,42),0xc9a96a,21);Fill(r,0x8d2f36,20);Pic("Shop",new Rect(796,14,28,28));
        int pts=wallet.Int("pts");
        float wide=Mathf.Max(38,Wide(pts.ToString(),10)+24);
        var chip=new Rect(810-wide/2,45,wide,13);
        Fill(chip,0xe2c98e,6.5f);Fill(new Rect(chip.x+4,chip.y+2,9,9),0x1a1407,4.5f);Words(new Rect(chip.x+2,chip.y+2,13,9),"C",7,0xffe3a0);
        Words(new Rect(chip.x+10,chip.y-1,wide-10,15),pts.ToString(),10,0x1a1407);
        if(GUI.Button(new Rect(786,7,48,52),GUIContent.none,GUIStyle.none)){Tap();OpenShop("av");opened=true;}
    }
    partial void DrawOwnSheet(string current,ref bool drawn){
        if(current!="Shop")return;
        drawn=true;DrawShop();
    }
    static string[] Owned(Dictionary<string,object> wallet,string kind)=>wallet.Map("owned").Strings(kind);
    // One layout for drawing and for taps, so a press always lands on what is shown.
    float StockShop(Dictionary<string,object> room,Dictionary<string,object> wallet){
        wares.Clear();
        var mine=MySeat();
        var sale=room.Map("prices").Map(shopTab);
        int purse=wallet.Int("pts");
        var owned=Owned(wallet,shopTab);
        bool small=shopTab=="av";
        float y=86;
        int column=0,columns=small?6:3;float pitch=small?122.4f:244.7f,width=small?114:237,tall=small?152:184;
        void Head(string text){if(column>0){y+=tall+8;column=0;}wares.Add(new Ware{head=text,box=new Rect(59,y,726,22)});y+=32;}
        void Item(string key,bool free){
            bool priced=sale!=null&&sale.TryGetValue(key,out var raw)&&raw is double;
            int price=priced?sale.Int(key):0;
            free|=priced&&price==0;
            var w=new Ware{kind=shopTab,key=key,price=price,own=free||owned.Contains(key)};
            w.worn=shopTab switch{"av"=>mine.Text("avatar")==key,"bd"=>mine.Text("bd")==key,"acc"=>mine.Text("acc")==key,"gift"=>false,_=>(wallet.Map("eq").Text(shopTab)??"")==key};
            bool royal=!free&&!priced&&!w.own;
            int left=shopTab=="gift"?wallet.Map("gifts").Int(key):0;
            w.box=new Rect(59+column*pitch,y,width,tall);
            float b=small?28:34;w.press=new Rect(w.box.x+7,w.box.yMax-b-7,width-14,b);
            string tier=shopTab=="table"||shopTab=="deck"?key==""||key=="rose"||key=="pine"?"Basic":key=="tide"||key=="coral"||key=="frost"?"Rare":key=="ember"||key=="lotus"||key=="viper"?"Epic":"Legendary":null;
            w.note=tier??(shopTab=="gift"?left>0?left+(left==1?" Throw Left":" Throws Left"):CrownSocial.GiftUses+" Throws Per Pack":
                royal?immortalLooks.Contains(key)||key is "solar" or "prism" or "abyss" or "suncrest" or "aureole" or "tidehorns"?"Immortal":"Legendary":
                w.worn?shopTab=="av"?"In use":"Wearing":free?"Free":w.own?"Owned":price+" C");
            bool toggles=shopTab=="bd"||shopTab=="acc";
            if(w.own&&shopTab!="gift"){w.action=w.worn?toggles?"Take off":"In use":toggles?"Wear":"Use";w.can=!w.worn||toggles;}
            else if(royal){w.action="Royals";w.can=false;}
            else{w.action="Buy";w.can=purse>=price;}
            wares.Add(w);
            if(++column==columns){column=0;y+=tall+8;}
        }
        int Cost(string key)=>sale!=null&&sale.TryGetValue(key,out var v)&&v is double d?(int)d:9999;
        if(small){
            Head("FREE · "+freeLooks.Length);foreach(var k in freeLooks)Item(k,true);
            Head("SPECIAL · "+specialLooks.Length);foreach(var k in specialLooks.OrderBy(Cost))Item(k,false);
            Head("LEGENDARY · "+legendLooks.Length);foreach(var k in legendLooks)Item(k,false);
            Head("IMMORTAL · "+immortalLooks.Length);foreach(var k in immortalLooks)Item(k,false);
        }else{
            if(shopTab=="table"||shopTab=="deck")Item("",true);
            if(sale!=null)foreach(var k in shopTab=="table"||shopTab=="deck"?sale.Keys.ToArray():sale.Keys.OrderBy(Cost).ToArray())Item(k,false);
        }
        if(column>0)y+=tall+8;
        return y+4;
    }
    void DrawShop(){
        var link=RoomWeb.Current;var room=link?.state;var wallet=room.Map("wallet");
        if(wallet==null||MySeat()==null){sheet=null;return;}
        var e=Event.current;
        const float top=110,bottom=331;
        float length=StockShop(room,wallet),far=Mathf.Max(0,length-(bottom-top));
        shopScroll=Mathf.Clamp(shopScroll,0,far);
        float shift=top-shopScroll;
        bool wait=link.busy;
        if(!wait&&shopBusy!=null){
            var parts=shopBusy.Split(':');
            if(link.error.Length==0){shopFlash=parts[0]+":"+parts[1];shopFlashAt=Time.unscaledTime;CrownPlay("safe");}
            shopBusy=null;
        }
        var view=new Rect(42,top,759,bottom-top);
        if(e.type==EventType.KeyDown&&e.keyCode==KeyCode.Escape){sheet=null;return;}
        if(e.type==EventType.ScrollWheel&&view.Contains(e.mousePosition)){shopScroll=Mathf.Clamp(shopScroll+e.delta.y*9,0,far);e.Use();}
        if(e.type==EventType.MouseDown&&view.Contains(e.mousePosition)){shopHeld=true;shopDragged=false;shopDownY=e.mousePosition.y;shopFrom=shopScroll;e.Use();}
        else if(e.type==EventType.MouseDrag&&shopHeld){
            if(Mathf.Abs(e.mousePosition.y-shopDownY)>5)shopDragged=true;
            if(shopDragged)shopScroll=Mathf.Clamp(shopFrom+shopDownY-e.mousePosition.y,0,far);
            e.Use();
        }else if(e.rawType==EventType.MouseUp&&shopHeld){
            shopHeld=false;
            if(!shopDragged&&!wait&&view.Contains(e.mousePosition)){
                var at=new Vector2(e.mousePosition.x,e.mousePosition.y-shift);
                var hit=wares.Find(w=>w.kind!=null&&w.press.Contains(at));
                if(hit!=null&&hit.can){Tap();UseWare(link,hit);}
            }
            e.Use();
        }
        Fill(new Rect(-400,-200,1644,790),0x02050d,0,.9f);
        Fill(new Rect(41,5,761,379),0x3f6fb5,21);Fill(new Rect(42,6,759,377),0x0b1b38,20);
        // The Royal Shop needs the website's sign-in.
        var royal=new Rect(59,5+shift,726,42);
        if(royal.yMax>top-40){
            Fill(royal,0x7a4fd0,10);Fill(new Rect(royal.x+1,royal.y+1,royal.width-2,royal.height-2),0x3a2470,9);
            Words(new Rect(73,royal.y,200,42),"Royal Shop",17,0xffe3a0,TextAnchor.MiddleLeft,true);
            Words(new Rect(330,royal.y,442,42),"Royals items are sold on the website",12,0xe8dcff,TextAnchor.MiddleRight);
        }
        string note=link.error.Length>0?link.error:shopTab switch{
            "av"=>"Every character is yours to play as once you own it.","bd"=>"Colourful rings around your avatar, visible to everyone in this room.",
            "acc"=>"Accessories are yours for the rest of this room. Wear one at a time.","gift"=>"Throw consumables at other players. Every purchase adds "+CrownSocial.GiftUses+" throws.",
            "table"=>"Choose your battle table. Only you see this design.",_=>"Everyone sees this design on your cards only."};
        Words(new Rect(59,55+shift,726,22),note,12,link.error.Length>0?0xff9a8f:0xaab6cf,TextAnchor.MiddleLeft);
        var me=MySeat();string look=me.Text("avatar")??"cat";
        foreach(var w in wares){
            var box=w.box;box.y+=shift;
            if(box.yMax<top-4||box.y>bottom)continue;
            if(w.head!=null){
                Words(new Rect(box.x,box.y,180,22),w.head,13,0xffe3a0,TextAnchor.MiddleLeft);
                Fill(new Rect(box.x+Wide(w.head,13)+10,box.y+11,560-Wide(w.head,13),1),0xa98f55,0,.5f);continue;
            }
            bool lit=shopFlash==w.kind+":"+w.key&&Time.unscaledTime-shopFlashAt<.9f;
            bool royalItem=w.action=="Royals";
            Fill(box,lit?0xffd35a:royalItem?0x8f7be0:w.worn?0xe2c98e:0x3f6ba8,12);
            Fill(new Rect(box.x+1,box.y+1,box.width-2,box.height-2),0x142f5c,11);
            Glow(new Vector2(box.center.x,box.y+44),box.width*.42f,0x3b6ab8,.45f);
            float cx=box.center.x;
            if(w.kind=="av")Likeness(new Rect(cx-30,box.y+12,60,60),w.key,me.Text("bd"),me.Text("acc"));
            else if(w.kind=="bd")Likeness(new Rect(cx-31,box.y+17,62,62),look,w.key,me.Text("acc"));
            else if(w.kind=="acc")Likeness(new Rect(cx-32,box.y+15,64,64),look,me.Text("bd"),w.key);
            else if(w.kind=="gift")GiftArt(w.key,new Rect(cx-34,box.y+12,68,68));
            else{var art=Art("Shop/"+w.kind+"-"+(w.key==""?"basic":w.key));if(art)GUI.DrawTexture(new Rect(cx-98,box.y+9,196,91),art,ScaleMode.ScaleToFit);}
            bool tiny=w.kind=="av";
            Words(new Rect(box.x+2,box.y+(tiny?76:w.kind is "table" or "deck"?101:84),box.width-4,18),ShopName(w.kind,w.key),tiny?12:14,Ice);
            Words(new Rect(box.x+2,box.y+(tiny?94:w.kind is "table" or "deck"?119:103),box.width-4,15),w.note,11,0xb8c6e0);
            var press=w.press;press.y+=shift;
            bool saving=shopBusy!=null&&shopBusy.StartsWith(w.kind+":"+w.key+":");
            bool gold=w.action=="Buy";
            bool over=w.can&&!wait&&press.Contains(e.mousePosition)&&view.Contains(e.mousePosition);
            Fill(press,gold?w.can?over?0xfff0bd:0xffd77a:0x6b624d:over?0x38547b:0x22365c,press.height/2);
            if(saving)Words(press,gold?"Buying…":"Saving…",13,gold?0x1a1407:Ice);
            else if(gold){
                string price=w.price.ToString();float wide=Wide(price,13)+30;
                Words(new Rect(press.x,press.y,press.width/2+2-wide/4,press.height),tiny?"Buy":"Buy",13,0x1a1407,TextAnchor.MiddleRight);
                var pill=new Rect(press.center.x+8-wide/4,press.center.y-9,wide,18);
                Fill(pill,0,9,.14f);Fill(new Rect(pill.x+5,pill.y+3.5f,11,11),0x1a1407,5.5f);Words(new Rect(pill.x+3,pill.y+3.5f,15,11),"C",8,0xffe3a0);
                Words(new Rect(pill.x+15,pill.y,wide-15,18),price,13,0x1a1407);
            }else Words(press,royalItem?tiny?"Royals":"Royals · website":w.action,tiny?12:13,w.can?Ice:0x93a2bf);
        }
        if(far>0){float h=view.height*view.height/length;Fill(new Rect(794,top+(view.height-h)*shopScroll/far,3,h),0xaab6cf,1.5f,.6f);}
        // The frame covers anything scrolled past its edges.
        Fill(new Rect(-400,-200,1644,205),0x02050d);Fill(new Rect(-400,384,1644,200),0x02050d);
        Fill(new Rect(41,5,761,60),0x3f6fb5,21);Fill(new Rect(42,6,759,70),0x102648,20);Fill(new Rect(42,56,759,top-56),0x0b1b38);Fill(new Rect(41,40,1,top-40),0x3f6fb5);Fill(new Rect(801,40,1,top-40),0x3f6fb5);
        Fill(new Rect(42,57,759,1),0x2a4a7c);
        Fill(new Rect(41,bottom+20,761,33),0x3f6fb5,21);Fill(new Rect(42,bottom,759,52),0x081530,20);Fill(new Rect(42,bottom,759,26),0x081530);Fill(new Rect(41,bottom,1,30),0x3f6fb5);Fill(new Rect(801,bottom,1,30),0x3f6fb5);Fill(new Rect(42,bottom,759,1),0x2a4a7c);
        Fill(new Rect(57,19,26,26),0xe2c98e,13);Pic("Shop",new Rect(60,22,20,20));
        Words(new Rect(92,16,200,32),"Shop",18,0xffe9b8,TextAnchor.MiddleLeft);
        int pts=wallet.Int("pts");
        Fill(new Rect(656,17,80,30),0x8a7340,15);Fill(new Rect(657,18,78,28),0x22283a,14);
        Fill(new Rect(669,24,16,16),0xffc933,8);Words(new Rect(667,24,20,16),"C",10,0x1a1407);
        Words(new Rect(686,17,48,30),pts+" C",13,0xffe9b8);
        if(WebButton(new Rect(747,14,40,36),"×",0x14294d,0xff6b6b,18,0x6f6442)){sheet=null;return;}
        foreach(var t in shopTabs){
            bool on=t.kind==shopTab;
            if(WebButton(new Rect(t.x,67,t.w,33),t.name,on?0xeef5ff:0x1a3560,on?0x12305e:Ice,13,on?0xffffff:0x1a3560)&&!on){shopTab=t.kind;shopScroll=0;return;}
        }
        if(shopTab=="av"){
            float x=57;int at=0;
            foreach(var w in wares){
                if(w.head==null)continue;
                string name=new[]{"Free","Special","Legendary","Immortal"}[at++];float wide=Wide(name,12)+22;
                if(WebButton(new Rect(x,342,wide,32),name,0x14294d,Ice,12,0x2d4a78))shopScroll=Mathf.Clamp(w.box.y-4,0,far);
                x+=wide+6;
            }
        }
        if(WebButton(new Rect(717,341,70,34),"Close",0xe2c98e,0x1a1407,13,0xffe9b8))sheet=null;
    }
    // Scrolls an item into view and says where its button is.
    string WareSpot(string kind,string key){
        var w=wares.Find(x=>x.kind==kind&&x.key==key);
        if(w==null)return "none";
        shopScroll=Mathf.Max(0,w.press.yMax-205);
        float far=Mathf.Max(0,wares[wares.Count-1].box.yMax+12-221);shopScroll=Mathf.Min(shopScroll,far);
        var p=w.press.center;
        return FormattableString.Invariant($"{p.x:0.#},{p.y+110-shopScroll:0.#}");
    }
    void UseWare(RoomLink link,Ware w){
        if(w.action=="Buy"){
            if(link.Act("buy",new Dictionary<string,object>{["kind"]=w.kind,["key"]=w.key})){shopBusy=w.kind+":"+w.key+":buy";CrownPlay("ready");}
            return;
        }
        string field=w.kind=="av"?"avatar":w.kind,value=w.worn&&(w.kind=="bd"||w.kind=="acc")?"":w.key;
        if(link.Act("avatar",new Dictionary<string,object>{[field]=value}))shopBusy=w.kind+":"+w.key+":wear";
    }

    // ---- what the table shows ----
    string deckStyle;
    string DeckOf(int seat){
        if(!state.localRoom)return null;
        if(seat==0)return RoomWeb.Current?.state?.Map("wallet").Map("eq").Text("deck");
        string id=PersonId(seat);
        return RoomWeb.Current?.state?.List("players")?.Find(p=>p.Text("id")==id).Text("deck");
    }
    void DeckFace(Rect r){
        var art=string.IsNullOrEmpty(deckStyle)?null:Art("Shop/card-face-"+deckStyle);
        if(art)GUI.DrawTexture(r,art);
    }
    string TableStyle(){
        string own=state.localRoom?RoomWeb.Current?.state?.Map("wallet").Map("eq").Text("table"):null;
        return string.IsNullOrEmpty(own)||!Web("Tables/"+own)?"Felt":"Tables/"+own;
    }
    partial void PortraitLook(int seat,Rect r,ref string border,ref string worn){
        if(!state.localRoom||state.game!="crown-clash"||seat<0)return;
        string id=PersonId(seat);
        var person=id==null?null:RoomWeb.Current?.state?.List("players")?.Find(p=>p.Text("id")==id);
        if(person==null)return;
        border=person.Text("bd");worn=person.Text("acc");
        if(sheet==null&&r.width>=18&&r.x<780)SeatAt(seat,r.center,r.width);
    }

    // ---- consumables ----
    string giftPick;
    bool quietSeats;
    readonly Vector2[] seatSpot=new Vector2[12];
    readonly int[] seatFrame=new int[12];
    readonly float[] seatSize=new float[12];
    readonly SocialFeed giftFeed=new();
    readonly GiftQueue giftLine=new();
    readonly Dictionary<GiftQueue.Play,List<CrownSocial.Bit>> giftBits=new();
    readonly HashSet<GiftQueue.Play> giftHits=new();
    string giftRoom;
    void SeatAt(int seat,Vector2 centre,float size){
        if(quietSeats||seat<0||seat>=12||Event.current.type!=EventType.Repaint)return;
        if(seatFrame[seat]==Time.frameCount&&seatSize[seat]>=size)return;
        seatFrame[seat]=Time.frameCount;seatSize[seat]=size;
        var p=GUI.matrix.MultiplyPoint3x4(centre);seatSpot[seat]=p;
    }
    Vector2 SpotOf(string id){
        int seat=SeatOf(id);
        if(seat>=0&&seat<12&&Time.frameCount-seatFrame[seat]<4)return GUI.matrix.inverse.MultiplyPoint3x4(seatSpot[seat]);
        return seat==0?new Vector2(422,330):new Vector2(422,-20);
    }
    void GiftArt(string key,Rect r){
        var art=CrownArt("Social/gift-"+key);
        if(art)GUI.DrawTexture(r,art,ScaleMode.ScaleToFit);
    }
    readonly Dictionary<string,Texture2D> crownArt=new();
    Texture2D CrownArt(string key){
        if(!crownArt.TryGetValue(key,out var t))crownArt[key]=t=Resources.Load<Texture2D>("Crown/"+key);
        return t;
    }
    Dictionary<string,int> MyGifts(){
        var bag=new Dictionary<string,int>();
        if(state.localRoom&&RoomWeb.Current?.state?.Map("wallet").Map("gifts") is Dictionary<string,object> g)foreach(var kv in g)if(kv.Value is double d&&d>0)bag[kv.Key]=(int)d;
        return bag;
    }
    int GiftCount(){
        if(RoomWeb.Current?.state==null||state.names.Length<2)return 0;
        int n=0;foreach(var v in MyGifts().Values)n+=v;return n;
    }
    long GiftClock=>(long)(Time.realtimeSinceStartupAsDouble*1000);
    long giftLast=-9999;
    void GiftTray(){
        var bag=MyGifts();var owned=GiftQueue.Owned(bag);
        if(giftPick!=null&&!bag.ContainsKey(giftPick))giftPick=null;
        if(owned.Count==0){
            Words(new Rect(180,160,484,30),"Nothing here yet.",16,Soft);
            if(WebButton(new Rect(326,206,192,42),"Open the shop",0xe2c98e,0x1a1407,14,0xffe9b8))OpenShop("gift");
            return;
        }
        if(giftPick==null){
            Words(new Rect(180,100,484,20),"Pick something to throw",12,Soft,TextAnchor.MiddleLeft);
            for(int i=0;i<owned.Count;i++){
                var cell=new Rect(180+i%7*69,123+i/7*84,64,78);
                if(WebButton(cell,""))giftPick=owned[i].item;
                GiftArt(owned[i].item,new Rect(cell.x+11,cell.y+5,42,42));
                Words(new Rect(cell.x,cell.y+48,64,14),ShopName("gift",owned[i].item),9,Ice);
                Words(new Rect(cell.x,cell.y+61,64,14),"×"+owned[i].count,11,Cream);
            }
            if(WebButton(new Rect(530,300,134,38),"Open the shop"))OpenShop("gift");
            return;
        }
        int have=bag[giftPick];
        GiftArt(giftPick,new Rect(180,99,26,26));
        Words(new Rect(212,99,440,26),"Throw "+ShopName("gift",giftPick)+" at…",14,Cream,TextAnchor.MiddleLeft);
        int cellNo=0;
        Rect Next(){var r=new Rect(180+cellNo%4*122,130+cellNo/4*55,116,49);cellNo++;return r;}
        for(int seat=1;seat<state.names.Length&&seat<12;seat++){
            var r=Next();
            if(WebButton(r,"")){Throw(PersonId(seat),have);return;}
            Portrait(r.x+24,r.y+24.5f,34,seat);Words(new Rect(r.x+44,r.y,70,49),state.names[seat],12,Ice,TextAnchor.MiddleLeft);
        }
        var all=Next();bool whole=have>=CrownSocial.GiftUses;
        if(WebButton(all,"",whole?0x345582:0x20283a)&&whole){Throw("all",have);return;}
        Words(new Rect(all.x,all.y+6,116,20),"Everyone",13,whole?Ice:0x8d93a5);
        Words(new Rect(all.x,all.y+25,116,16),(whole?"Uses ":"Needs ")+CrownSocial.GiftUses+" throws",10,Soft);
        if(WebButton(new Rect(180,303,110,36),"Back"))giftPick=null;
    }
    void Throw(string target,int have){
        var link=RoomWeb.Current;
        if(target==null||link==null||link.busy||!GiftQueue.CanThrow(have,target,CrownSocial.GiftUses,GiftClock,giftLast))return;
        if(!link.Act("throw",new Dictionary<string,object>{["item"]=giftPick,["target"]=target}))return;
        giftLast=GiftClock;
        giftLine.me=link.seat.pid;giftLine.players=SeatedIds;giftLine.flight=(g,to)=>null;
        giftLine.Enqueue(new SocialGift{from=link.seat.pid,to=target,item=giftPick,at=GiftClock},GiftClock);
        giftPick=null;sheet=null;
    }
    IList<string> SeatedIds(){var all=new List<string>();for(int i=0;i<state.names.Length;i++)if(PersonId(i) is string id)all.Add(id);return all;}
    // Everything in flight, over the table it is thrown across.
    void ThrownGifts(){
        var link=RoomWeb.Current;
        if(!state.localRoom||link?.state==null||link.seat==null||Event.current.type!=EventType.Repaint)return;
        var room=link.state;
        if(giftRoom!=link.seat.code){giftRoom=link.seat.code;giftFeed.Reset();giftLine.started.Clear();giftLine.banners.Clear();giftBits.Clear();giftHits.Clear();}
        giftLine.me=link.seat.pid;giftLine.players=SeatedIds;
        var seen=(room.List("gifts")??new List<object>()).Select(g=>new SocialGift{from=g.Text("from"),to=g.Text("to"),item=g.Text("item"),at=g.Long("at"),n=g.Int("n")});
        foreach(var g in giftFeed.Gifts(seen,room.Int("giftN"),link.seat.pid,link.ServerNow()))if(CrownSocial.GiftIndex(g.item)>=0)giftLine.Enqueue(g,GiftClock);
        long now=GiftClock;giftLine.Tick(now);
        for(int i=giftLine.started.Count-1;i>=0;i--){
            var play=giftLine.started[i];
            if(play.show==GiftQueue.Show.Lead){giftLine.started.RemoveAt(i);continue;}
            Vector2 from=SpotOf(play.gift.from),to=SpotOf(play.to=="all"?play.gift.from:play.to);
            bool large=play.show==GiftQueue.Show.Full;
            float flight=CrownSocial.FlightMs(Vector2.Distance(from,to)),age=now-play.at;
            if(age<0)continue;
            if(age>flight+2600){giftLine.started.RemoveAt(i);giftBits.Remove(play);giftHits.Remove(play);continue;}
            if(age<flight){
                int trail=reduce?0:play.show==GiftQueue.Show.Volley?CrownSocial.GiftVolleyTrail:CrownSocial.GiftTrail;
                for(int t=trail;t>=0;t--){
                    float k=(age-t*34)/flight;if(k<0)continue;
                    var p=CrownSocial.Flight(from.x,from.y,to.x,to.y,k);float size=CrownSocial.GiftProjectile*p.scale*(large?1.5f:1)*(1-t*.1f);
                    var was=GUI.color;GUI.color=new Color(1,1,1,t==0?1:.34f/t);
                    Turned(reduce?0:p.rotate,new Vector2(p.x,p.y),()=>GiftArt(play.gift.item,new Rect(p.x-size/2,p.y-size/2,size,size)));
                    GUI.color=was;
                }
                continue;
            }
            if(giftHits.Add(play))CrownPlay(CrownSocial.ImpactSound(CrownSocial.GiftKind(play.gift.item)));
            if(!giftBits.TryGetValue(play,out var bits))giftBits[play]=bits=CrownSocial.Impact(play.gift.item,play.show==GiftQueue.Show.Volley,play.gift.n*31+play.to.GetHashCode());
            float after=age-flight,grow=large?1.9f:1;
            if(large&&after<1500){
                float pop=Mathf.Clamp01(after/180)*Mathf.Clamp01((1500-after)/350),s=88*pop;
                var was=GUI.color;GUI.color=new Color(1,1,1,pop);GiftArt(play.gift.item,new Rect(to.x-s/2,to.y-s/2-10,s,s));GUI.color=was;
            }
            foreach(var bit in bits){
                var q=CrownSocial.BitAt(bit,after);if(q.opacity<=0)continue;
                float x=to.x+q.x*grow,y=to.y+q.y*grow,s=bit.size*q.scale*grow;
                switch(bit.kind){
                    case 0:Turned(q.rotate,new Vector2(x,y),()=>Fill(new Rect(x-s/2,y-bit.width*grow/2,s,bit.width*grow),bit.color,bit.round?s/2:1,q.opacity));break;
                    case 1:GUI.DrawTexture(new Rect(x-s/2,y-s/2,s,s),Texture2D.whiteTexture,ScaleMode.StretchToFill,true,0,Paint(bit.color,q.opacity),3,s/2);break;
                    case 2:for(int lobe=0;lobe<7;lobe++){float turn=lobe*.9f+bit.size,far=s*(.3f+.12f*(lobe%3)),part=s*(.22f+.1f*((lobe*5)%3));Fill(new Rect(x+Mathf.Cos(turn)*far-part/2,y+Mathf.Sin(turn)*far*.85f-part/2,part,part),bit.color,part/2,q.opacity*.9f);}Fill(new Rect(x-s*.36f,y-s*.32f,s*.72f,s*.64f),bit.color,s*.32f,q.opacity*.9f);Fill(new Rect(x-s*.3f,y-s*.34f,s*.22f,s*.16f),0xffffff,s*.1f,q.opacity*.35f);Fill(new Rect(x-s*.12f,y+s*.3f,s*.2f,s*.42f),bit.color,s*.1f,q.opacity*.9f);break;
                    case 3:{var was=GUI.color;GUI.color=new Color(1,1,1,q.opacity);GiftArt(bit.art,new Rect(x-s/2,y-s/2,s,s));GUI.color=was;break;}
                    default:if(q.opacity>.1f)Words(new Rect(x-70,y-24,140,48),bit.art,Mathf.RoundToInt(s),0xffffff,TextAnchor.MiddleCenter,true);break;
                }
            }
        }
        float line=62;
        giftLine.banners.RemoveAll(b=>now-b.at>CrownSocial.GiftBannerMs);
        foreach(var (gift,at) in giftLine.banners.Skip(Math.Max(0,giftLine.banners.Count-CrownSocial.GiftBanners))){
            float alpha=Mathf.Clamp01((now-at)/200f)*Mathf.Clamp01((CrownSocial.GiftBannerMs-(now-at))/(float)CrownSocial.GiftBannerOut);
            if(alpha<.5f)continue;
            string who=gift.from==link.seat.pid?"You":link.NameOf(gift.from),whom=gift.to=="all"?"everyone":gift.to==link.seat.pid?"you":link.NameOf(gift.to);
            string text=who+" threw "+ShopName("gift",gift.item)+" at "+whom+"!";float wide=Wide(text,13)+58;
            var pill=new Rect(422-wide/2,line,wide,28);
            Fill(pill,0xc9a96a,14);Fill(new Rect(pill.x+1,pill.y+1,wide-2,26),0x141a30,13);GiftArt(gift.item,new Rect(pill.x+8,pill.y+4,20,20));
            Words(new Rect(pill.x+28,pill.y,wide-36,28),text,13,0xffe9b8);line+=32;
        }
    }
}
#endif
