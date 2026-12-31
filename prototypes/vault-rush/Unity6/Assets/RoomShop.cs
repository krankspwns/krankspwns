using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using UnityEngine;
using static UnityEngine.Mathf;

// The web's shop for a signed-in account (platform.js openShop and openGems), opened from the account sheet.
// Crowns: the same six tabs, items, prices and Buy / Use / Wear / Take off buttons as the web. Royal Shop: the
// Legendary and Immortal items, unlocked with Royals already in the account after a confirm, as on the web.
// Topping up Royals costs money, so it only opens the site in the player's browser, where they pay themselves.
public partial class Encounter
{
    bool shopOpen,royalOpen,topUp,toppingUp,shopFocus=true; int shopPage; Task shopWork; string shopPending,shopSound,shopNote;
    string shopTab="av",royalTierKey="immortal",royalKind="av",royalPick; int packPick;
    static readonly (string key,string name)[] ShopTabs={("av","Avatars"),("bd","Borders"),("acc","Accessories"),("gift","Gifts"),("table","Tables"),("deck","Cards")};
    static readonly Dictionary<string,string> RoyalKindNames=new(){{"av","Avatars"},{"bd","Borders"},{"acc","Gear"},{"deck","Cards"},{"table","Tables"}};
    static readonly Dictionary<string,string> DesignNames=new(){{"rose","Rosewood"},{"pine","Pine"},{"tide","Azure Tide"},{"coral","Coral Reef"},{"frost","Frost"},{"ember","Firebird"},{"lotus","Lotus"},{"viper","Viper"},{"astral","Celestial"},{"eclipse","Eclipse"},{"sovereign","Sovereign"}};
    static readonly Dictionary<string,string> DesignTiers=new(){{"","basic"},{"rose","basic"},{"pine","basic"},{"tide","rare"},{"coral","rare"},{"frost","rare"},{"ember","epic"},{"lotus","epic"},{"viper","epic"},{"astral","legendary"},{"eclipse","legendary"},{"sovereign","legendary"}};
    // Stand-ins for the web's border, gift and design art, which this build doesn't have.
    static readonly Dictionary<string,int> Swatches=new(){
        {"silver",0xc9d3e0},{"gold",0xffc94a},{"emerald",0x2ecc71},{"ice",0x9fe6ff},{"neon",0x39ff8a},{"royal",0x7a5cff},{"fire",0xff5a1f},{"rainbow",0xff6ad5},
        {"jade",0x45c48b},{"solar",0xffb300},{"prism",0xc08bff},{"abyss",0x2a4fb8},
        {"rose",0xb5485d},{"pine",0x2f6b4a},{"tide",0x2c7fb8},{"coral",0xff7f6a},{"frost",0x9fd8f0},{"ember",0xff6a2a},{"lotus",0xe38bd2},{"viper",0x4fb34a},
        {"astral",0x6d5bd0},{"eclipse",0x3a3358},{"sovereign",0xd9a933},{"solstice",0xffc94a},{"seraph",0xfff0c2},{"leviathan",0x1b4f72}};
    static string Cap(string s)=>string.IsNullOrEmpty(s)?s:char.ToUpperInvariant(s[0])+System.Text.RegularExpressions.Regex.Replace(s[1..],"([a-z])([A-Z])","$1 $2");
    static string TierName(string tier)=>tier=="legendary"?"Legendary":"Immortal";
    static string Money(int cents)=>"S$"+(cents/100f).ToString("0.##",System.Globalization.CultureInfo.InvariantCulture);
    string DesignName(string kind,string key)=>key==""?kind=="table"?"Green Felt":"Classic":DesignNames.TryGetValue(key,out var n)?n:ItemName(key);

    void OpenShop(){shopOpen=true;royalOpen=false;topUp=false;royalPick=null;packPick=0;shopPage=0;shopNote=null;Account.error=null;shopWork=Account.LoadShop();}
    void OpenRoyal(string kind,string key){
        var a=Account;royalOpen=true;topUp=false;shopPage=0;shopNote=null;a.error=null;
        royalKind=kind;royalTierKey=a.RoyalTier(kind,key)??"immortal";
        royalPick=key!=null&&!a.Owns(kind,key)?key:null;
    }
    // One change at a time, as the web's shop: the pressed button reads Saving… until the site answers.
    void ShopAct(Task work,string item,string sound){shopWork=work;shopPending=item;shopSound=sound;Account.error=null;shopNote=null;}

    void ShopSheet(){
        var a=Account;
        if(shopWork!=null&&shopWork.IsCompleted){
            if(a.error==null&&shopSound!=null){sound.Play(shopSound);if(shopSound=="coin"&&royalOpen)shopNote="Unlocked. Tap Use to equip.";}
            else if(a.error!=null&&royalOpen&&shopPending!=null){shopNote=a.error;_=a.LoadShop();} // as the web, refresh after a failed Royals step
            shopWork=null;shopPending=null;shopSound=null;
        }
        if(!a.SignedIn&&!a.busy){shopOpen=false;return;} // signed out: the account sheet says why
        // Back from paying in the browser: read the balance again, as the web does when Checkout returns.
        bool focus=Application.isFocused;if(focus&&!shopFocus&&toppingUp&&shopWork==null&&!a.busy)shopWork=a.LoadShop();shopFocus=focus;
        paint.Top();drawn=500;var b=paint.Bleed;paint.Put("white",b.x,b.y,b.width,b.height,Hex(0x060c1d,.62f));
        float w=Min(680,paint.W-20),h=Min(376,paint.H-12),x=(paint.W-w)/2,y=(paint.H-h)/2;
        paint.Solid(x,y,w,h,24,Hex(0x0c1730));paint.Sheet("panel",x,y,w,h,24);
        // A confirm step on top takes the presses, as the web's dialog does; Escape closes it first.
        bool modal=royalOpen&&(royalPick!=null||packPick>0);inert=modal;
        bool close=Press("lob_roomCode","×",x+w-16-34,y+12,34,30,19)||Input.GetKeyDown(KeyCode.Escape)&&!modal;
        if(a.catalog==null||a.gems==null){
            paint.Text(royalOpen?"Royal Shop":"Shop",x+18,y+26,18,Hex(0xffdf8c),0,2);
            paint.Text(a.busy||shopWork!=null?"Loading the shop…":a.error??"Shop unavailable. Try again.",x+w/2,y+h/2-20,12,a.error!=null?Coral:Hex(0xc8def6),1,0);
            if(!a.busy&&shopWork==null&&Press("lob_invite","Try again",x+w/2-70,y+h/2+4,140,36,13))shopWork=a.LoadShop();
        }else if(royalOpen)RoyalShop(a,x,y,w,h);
        else CrownShop(a,x,y,w,h);
        inert=false;
        if(close){shopOpen=false;accountOpen=false;}
    }

    // A grid of cards with the web's paging: wheel or ‹ › to turn pages.
    delegate void ShopCard(int i,float cx,float cy,float cw,float ch);
    void ShopGrid(int count,float x,float y,float w,float h,ShopCard card){
        const float cw0=104,ch=108,gap=6;
        int cols=Max(1,FloorToInt((w+gap)/(cw0+gap))),rows=Max(1,FloorToInt((h+gap)/(ch+gap))),per=cols*rows,pages=Max(1,CeilToInt(count/(float)per));
        float cw=(w+gap)/cols-gap;
        float wheel=inert?0:Input.mouseScrollDelta.y;if(wheel<0)shopPage++;else if(wheel>0)shopPage--;
        shopPage=Clamp(shopPage,0,pages-1);
        for(int i=shopPage*per;i<Min(count,(shopPage+1)*per);i++){int k=i-shopPage*per;card(i,x+k%cols*(cw+gap),y+k/cols*(ch+gap),cw,ch);}
        if(pages>1){
            float py=y+h+6,px=x+w-150;
            if(Press("lob_roomCode","‹",px,py,40,26,15,shopPage==0))shopPage--;
            paint.Text((shopPage+1)+" / "+pages,px+75,py+13,12,White,1,0);
            if(Press("lob_roomCode","›",px+110,py,40,26,15,shopPage>=pages-1))shopPage++;
        }
    }
    void CardBack(float cx,float cy,float cw,float ch,bool on){
        paint.Put("white",cx,cy,cw,ch,Hex(0x0b1630,.62f));
        if(on){var j=Hex(0x45ffcf,.9f);paint.Put("white",cx,cy,cw,2,j);paint.Put("white",cx,cy+ch-2,cw,2,j);paint.Put("white",cx,cy,2,ch,j);paint.Put("white",cx+cw-2,cy,2,ch,j);}
    }
    // The web's previews: a portrait, the portrait in a border, a gift token or a table / card colour.
    void Preview(string kind,string key,float cx,float cy,float size){
        var a=Account;string face=a.Wearing("av")==""?"cat":a.Wearing("av"),bd=a.Wearing("bd");
        void Ring(string k){if(k!=""&&Swatches.TryGetValue(k,out int c))paint.Put("disc",cx-3,cy-3,size+6,size+6,Hex(c));}
        if(kind=="av"){Ring(bd);paint.Face(key,cx,cy,size);}
        else if(kind=="bd"){Ring(key);paint.Face(face,cx,cy,size);}
        else if(kind=="acc"){Ring(bd);paint.Face(face,cx,cy,size);paint.Text(ItemName(key),cx+size/2,cy+size-5,8.5f,Hex(0xffdf8c),1,0);}
        else if(kind=="gift"){paint.Put("disc",cx,cy,size,size,Hex(0xff8a96));paint.Text(Cap(key)[..1],cx+size/2,cy+size/2,size*.5f,White,1,2);}
        else{float sw=size*1.5f;paint.Put("white",cx-(sw-size)/2,cy+4,sw,size-8,Hex(Swatches.TryGetValue(key,out int c)?c:kind=="table"?0x2e7d4f:0x3557a8));}
    }
    bool ShopButton(string item,string art,string word,float x,float y,float w,bool off,Color tint=default){
        var a=Account;bool busy=shopWork!=null||a.busy;
        return Press(art,shopPending==item?"Saving…":word,x,y,w,24,10.5f,off||busy,tint==default?new Color(1,.97f,.9f):tint);
    }

    void CrownShop(VaultAccount a,float x,float y,float w,float h){
        paint.Text("Shop",x+18,y+26,18,Hex(0xffdf8c),0,2);
        float tx=x+18+paint.Width("Shop",18,2)+14;paint.Put("crown",tx,y+16,26,19);
        paint.Text(a.Crowns+" Crowns",tx+30,y+26,13,White,0);
        string link="Royal Shop · "+a.Royals.ToString("N0",System.Globalization.CultureInfo.InvariantCulture)+" Royals ›";
        float lw=Min(230,paint.Width(link,11)+30);
        if(Press("note",link,x+w-58-lw,y+12,lw,30,11,shopWork!=null||a.busy))OpenRoyal("av",null);
        // Tabs
        float tw=(w-32-5*6)/6;
        for(int i=0;i<ShopTabs.Length;i++){var (k,n)=ShopTabs[i];
            if(Press(k==shopTab?"lob_start":"lob_roomCode",n,x+16+i*(tw+6),y+50,tw,28,11.5f,false,k==shopTab?new Color(1,.97f,.9f):default)&&k!=shopTab){shopTab=k;shopPage=0;a.error=null;}
        }
        bool designs=shopTab=="table"||shopTab=="deck";float gy=y+88;
        if(designs){paint.Text(shopTab=="deck"?"Crown Clash · Everyone sees this design on your cards only.":"Crown Clash · Only you see your table design.",x+18,gy+6,10,Hex(0xa9bad4),0,0);gy+=16;}
        // The web's items for this tab, in its order.
        var items=new List<(string key,string name,string sub,string word,string action,bool off,int? royal)>();
        string kind=shopTab;int pts=a.Crowns;
        if(designs){
            foreach(var (k,price) in new[]{("",(int?)0)}.Concat(a.Prices(kind))){
                bool own=price==0||a.Owns(kind,k),using_=a.Wearing(kind)==k;
                string sub=Cap(DesignTiers.TryGetValue(k,out var t)?t:"");
                if(price==null&&!own)items.Add((k,DesignName(kind,k),sub,null,null,false,a.RoyalPrice(a.RoyalTier(kind,k)??"",kind)));
                else items.Add((k,DesignName(kind,k),sub,using_?"In use":own?"Use":"Buy · "+price+" C",own?"equip":"buy",using_||(!own&&pts<price),null));
            }
        }else{
            var sorted=a.Prices(kind).OrderBy(p=>p.price??0).ToList(); // JavaScript sorts null as 0
            if(kind=="av"){
                foreach(var k in a.FreeAvatars){bool u=a.Wearing("av")==k;items.Add((k,Cap(k),"Free",u?"In use":"Use","equip",u,null));}
                foreach(var (k,price) in sorted){bool own=a.Owns("av",k),u=a.Wearing("av")==k;
                    string sub=own?"Owned":price==null?TierName(a.RoyalTier("av",k)):price+" C";
                    if(own)items.Add((k,ItemName(k),sub,u?"In use":"Use","equip",u,null));
                    else if(price==null)items.Add((k,ItemName(k),sub,null,null,false,a.RoyalPrice(a.RoyalTier("av",k)??"","av")));
                    else items.Add((k,ItemName(k),sub,"Buy · "+price,"buy",pts<price,null));
                }
            }else if(kind=="bd"||kind=="acc"){
                string cur=a.Wearing(kind);
                foreach(var (k,price) in sorted){bool own=a.Owns(kind,k);
                    string sub=own?cur==k?"Wearing":"Owned":price==null?TierName(a.RoyalTier(kind,k)):price+" C";
                    if(own)items.Add((k,ItemName(k),sub,cur==k?"Take off":"Wear","equip",false,null));
                    else if(price==null)items.Add((k,ItemName(k),sub,null,null,false,a.RoyalPrice(a.RoyalTier(kind,k)??"",kind)));
                    else items.Add((k,ItemName(k),sub,"Buy · "+price,"buy",pts<price,null));
                }
            }else foreach(var (k,price) in sorted){int left=a.GiftsLeft(k);
                items.Add((k,Cap(k),left>0?left+" left":"Pack of "+a.GiftUses,"Buy · "+price,"buy",pts<(price??0),null));}
        }
        float bottom=y+h-44;
        ShopGrid(items.Count,x+16,gy,w-32,bottom-gy-4,(i,cx,cy,cw,ch)=>{
            var it=items[i];string item=kind+":"+it.key;
            bool on=(kind=="bd"||kind=="acc"||kind=="av"||designs)&&a.Wearing(kind)==it.key&&(it.key!=""||designs);
            CardBack(cx,cy,cw,ch,on);
            float size=36;Preview(kind,it.key,cx+(cw-size)/2,cy+6,size);
            paint.Text(Fit(it.name,cw-8,11.5f),cx+cw/2,cy+size+16,11.5f,White,1);
            paint.Text(Fit(it.sub,cw-8,9.5f,0),cx+cw/2,cy+size+31,9.5f,Hex(0xa9bad4),1,0);
            float by=cy+ch-30;
            if(it.royal!=null){
                // The web's Royals price pill: it opens the Royal Shop at this item.
                if(ShopButton(item,"lob_invite",it.royal>0?it.royal+" Royals":"Royals",cx+6,by,cw-12,false,Hex(0xd9c2ff)))OpenRoyal(kind,it.key);
            }else if(ShopButton(item,it.action=="buy"?"lob_start":it.word=="In use"?"note":"lob_invite",it.word,cx+6,by,cw-12,it.off)){
                // Take off sends an empty key, as the web's Wear button does for the item you have on.
                string key=it.action=="equip"&&it.word=="Take off"?"":it.key;
                ShopAct(it.action=="buy"?a.Buy(kind,key):a.Equip(kind,key),item,it.action=="buy"?"coin":"item");
            }
        });
        if(a.error!=null&&shopWork==null)paint.Text(Fit(a.error,w-200,11,0),x+18,bottom+19,11,Coral,0,0);
    }

    void RoyalShop(VaultAccount a,float x,float y,float w,float h){
        var inv=System.Globalization.CultureInfo.InvariantCulture;bool busy=shopWork!=null||a.busy;
        paint.Text("Royal Shop",x+18,y+26,18,Hex(0xffdf8c),0,2);
        if(Press("lob_roomCode","‹ Shop",x+w-58-80,y+12,80,30,12,busy)){royalOpen=false;royalPick=null;packPick=0;shopPage=0;a.error=null;}
        // Wallet: balance, the rate, and + Top up
        paint.Text(a.Royals.ToString("N0",inv)+" Royals",x+18,y+58,14,White,0);
        paint.Text(Money(100)+" = 100 Royals",x+18+paint.Width(a.Royals.ToString("N0",inv)+" Royals",14)+14,y+58,10.5f,Hex(0xa9bad4),0,0);
        if(Press("lob_invite",topUp?"Back":"+ Top up",x+w-16-110,y+44,110,28,12,busy)){topUp=!topUp;shopPage=0;}
        float bottom=y+h-44;
        if(topUp){
            // The web's funding section. Paying happens on the site, in the player's own browser.
            paint.Text("Get Royals"+(a.RoyalsTest?" · TEST":""),x+18,y+92,14,Hex(0xffdf8c),0);
            int i=0;float pw=(w-32-2*10)/3;
            foreach(var amount in a.Packs){
                float px=x+16+i*(pw+10);i++;
                if(Press("lob_invite","",px,y+108,pw,62,12,busy||!a.RoyalsOn))packPick=amount;
                paint.Text(amount.ToString("N0",inv)+" Royals",px+pw/2,y+128,13,a.RoyalsOn?White:Hex(0xffffff,.5f));
                paint.Text(Money(amount),px+pw/2,y+150,11,a.RoyalsOn?Hex(0xffdf8c):Hex(0xffdf8c,.5f),1,0);
            }
            paint.Text(a.RoyalsOn?"Stripe Checkout · Cosmetics only. No cash value.":"Royals purchases are not available yet.",x+18,y+190,10.5f,Hex(0xc8def6),0,0);
            paint.Text("Paying opens the site in your browser. You pay there, not in the game.",x+18,y+208,10.5f,Hex(0xc8def6),0,0);
            if(Press("lob_roomCode","Payments and refunds",x+16,y+226,200,28,11))Application.OpenURL(a.PaymentTerms);
            if(toppingUp&&Press("lob_invite",busy?"…":"Refresh balance",x+226,y+226,150,28,11,busy))shopWork=a.LoadShop();
        }else{
            // Tier tabs, then the kinds the tier has, as the web.
            float ty=y+82,tx=x+16;
            foreach(var t in new[]{"legendary","immortal"}){
                if(Press(royalTierKey==t?"lob_start":"lob_roomCode",TierName(t),tx,ty,92,28,11.5f,false,royalTierKey==t?new Color(1,.97f,.9f):default)&&royalTierKey!=t){
                    royalTierKey=t;if(!a.RoyalKinds(t).Contains(royalKind))royalKind="av";royalPick=null;shopNote=null;shopPage=0;}
                tx+=98;
            }
            tx+=8;var kinds=a.RoyalKinds(royalTierKey).ToList();float kw=Min(92,(x+w-16-tx-(kinds.Count-1)*6)/Max(1,kinds.Count));
            foreach(var k in kinds){
                if(Press(royalKind==k?"note":"lob_roomCode",RoyalKindNames.TryGetValue(k,out var n)?n:Cap(k),tx,ty,kw,28,11,false)&&royalKind!=k){royalKind=k;royalPick=null;shopNote=null;shopPage=0;}
                tx+=kw+6;
            }
            paint.Text(royalKind=="deck"?"Crown Clash · Others see your deck design.":royalKind!="table"?"Equip on your account across games.":"Crown Clash · Only you see your table.",x+18,y+122,10,Hex(0xa9bad4),0,0);
            var list=a.RoyalItems(royalTierKey,royalKind).ToList();int price=a.RoyalPrice(royalTierKey,royalKind);
            ShopGrid(list.Count,x+16,y+134,w-32,bottom-y-138,(i,cx,cy,cw,ch)=>{
                string key=list[i],item=royalKind+":"+key;bool own=a.Owns(royalKind,key),u=a.Wearing(royalKind)==key;
                CardBack(cx,cy,cw,ch,u||royalPick==key);
                float size=40;Preview(royalKind,key,cx+(cw-size)/2,cy+6,size);
                paint.Text(Fit(ItemName(key),cw-8,11.5f),cx+cw/2,cy+size+20,11.5f,White,1);
                if(ShopButton(item,own?u?"note":"lob_invite":"lob_invite",u?"In use":own?"Use":price+" Royals",cx+6,cy+ch-30,cw-12,u,own?default:Hex(0xd9c2ff))){
                    if(own)ShopAct(a.Equip(royalKind,key),item,"item");else royalPick=key;
                }
            });
        }
        string status=shopNote??(shopWork==null?a.error:null);
        if(!string.IsNullOrEmpty(status))paint.Text(Fit(status,w-200,11,0),x+18,bottom+19,11,status==shopNote&&status.StartsWith("Unlocked")?Mint:Coral,0,0);
        inert=false;
        if(royalPick!=null)RoyalReview(a,x,y,w,h,royalPick,0);
        else if(packPick>0)RoyalReview(a,x,y,w,h,null,packPick);
    }

    // The web's confirm step before Royals are spent, and before a pack sends the player to pay.
    void RoyalReview(VaultAccount a,float x,float y,float w,float h,string key,int amount){
        // Its own front layer and a solid fill, so the catalogue's text and prices can't show through (hd-play-012).
        paint.Front();drawn=700;var inv=System.Globalization.CultureInfo.InvariantCulture;bool pack=key==null,busy=shopWork!=null||a.busy;
        paint.Put("white",x+8,y+8,w-16,h-16,Hex(0x060c1d,.7f));
        float dw=Min(340,w-40),dh=230,dx=x+(w-dw)/2,dy=y+(h-dh)/2;
        paint.Solid(dx,dy,dw,dh,24,Hex(0x0c1730));paint.Sheet("panel",dx,dy,dw,dh,24);
        int cost=pack?amount:a.RoyalPrice(royalTierKey,royalKind),left=a.Royals-cost;
        paint.Text(pack?"Get Royals":TierName(royalTierKey)+" · "+(RoyalKindNames.TryGetValue(royalKind,out var n)?n:Cap(royalKind)),dx+dw/2,dy+24,10.5f,Hex(0xa9bad4),1,0);
        if(pack){paint.Put("crown",dx+dw/2-18,dy+38,36,26);}else Preview(royalKind,key,dx+dw/2-22,dy+36,44);
        paint.Text(pack?cost.ToString("N0",inv)+" Royals":ItemName(key),dx+dw/2,dy+98,17,White,1,2);
        paint.Text(pack?Money(cost):cost+" Royals",dx+dw/2,dy+122,13,Hex(0xffdf8c),1);
        string summary=pack?"You pay on the site in your browser, with Stripe Checkout.":left<0?"Need "+(-left).ToString("N0",inv)+" Royals":"Balance after purchase · "+left.ToString("N0",inv)+" Royals";
        paint.Text(Fit(summary,dw-24,10.5f,0),dx+dw/2,dy+144,10.5f,Hex(0xc8def6),1,0);
        if(pack)paint.Text("Get Royals in the Royal Shop there, then refresh here.",dx+dw/2,dy+160,10,Hex(0xacc2e0),1,0);
        float half=(dw-42)/2,by=dy+dh-54;
        if(Press("lob_roomCode","Cancel",dx+16,by,half,38,13,busy)||Input.GetKeyDown(KeyCode.Escape)){royalPick=null;packPick=0;return;}
        if(pack){
            // Never a payment request from the game: the browser opens the site's shop and the player pays there.
            if(Press("lob_start","Continue in browser",dx+26+half,by,half,38,12,busy,new Color(1,.97f,.9f))){
                Application.OpenURL(a.RoyalsPage);toppingUp=true;packPick=0;
                shopNote=null;a.error=null;
            }
        }else if(left>=0){
            if(Press("lob_start",shopPending==royalKind+":"+key?"Saving…":"Confirm",dx+26+half,by,half,38,14,busy,new Color(1,.97f,.9f))){
                ShopAct(a.RoyalBuy(royalKind,key),royalKind+":"+key,"coin");royalPick=null;
            }
        }else if(Press("lob_invite","Get Royals",dx+26+half,by,half,38,13,busy)){royalPick=null;topUp=true;}
    }
}
