using UnityEngine;
using UnityEngine.UI;
using static UnityEngine.Mathf;

// Sign-in, as the web's header button and app sign-in have it: Sign in opens the site in the browser, the
// player signs in with Google or Apple there and pastes the code it shows. Signed in, the chip shows the
// account's name and opens their card with their saved stats. The session stays in memory for this launch.
public partial class Encounter
{
    static VaultAccount account; // kept across the scene reload a map switch does
    bool accountOpen; InputField signInBox; float signInAt=-9;
    enum Sheet { SignIn, Mine }
    Sheet sheet;

    VaultAccount Account=>account??=new VaultAccount(Flag("-site",VaultAccount.Live));

    // Top right, left of Leave in the lobby, as the web's account button sits in its header.
    void AccountChip(float right){
        // Under the sheets and cards, and hidden while a player's card is open, so it can't cover its close button (hd-play-013).
        if(automation!=""||(rosterOpen&&profileId!=null))return;
        paint.Base();
        var a=Account;bool on=a.SignedIn,use=on&&CanLinkSeat;string word=use?"Use account":on?a.Nick==""?"Your account":a.Nick:"Sign in";
        float c=paint.Css,face=29*c,size=14*c,w=Min(190*c,paint.Width(word,size)+24*c+face),x=right-w,y=HeaderMid-20*c;
        if(WebButton("",x,y,w,40*c,new[]{Hex(0x303c56),Hex(0x101c35)},Hex(0xc99f59),0,White,40)){if(use)LinkSeat();else{accountOpen=true;sheet=on?Sheet.Mine:Sheet.SignIn;a.error=null;if(!on)OpenSignIn();}}
        if(on)paint.Face(a.Look("av"),x+6*c,y+5.5f*c,face);
        else{guestArt=guestArt?guestArt:Resources.Load<Texture2D>("HUD/guest");if(guestArt)paint.Picture(guestArt,new Rect(0,0,1,1),x+6*c,y+5.5f*c,face,face);}
        paint.Text(Fit(word,w-16*c-face,size),x+(w+face+1*c)/2,y+20*c,size,new Color(1,.96f,.84f));
        FriendBadge(x,w); // the request and invite count and note: RoomFriends.cs
    }
    void OpenSignIn(){Application.OpenURL(Account.SignInPage);signInAt=Time.unscaledTime;}

    // Drawn last, on its own layer. Anything under it takes no presses while it is open.
    void AccountSheet(){
        if(!accountOpen){if(signInBox)signInBox.gameObject.SetActive(false);if(friendBox)friendBox.gameObject.SetActive(false);return;}
        if(shopOpen&&sheet==Sheet.Mine){ShopSheet();return;}
        if(friendsOpen&&sheet==Sheet.Mine){FriendsSheet();return;}
        if(friendBox)friendBox.gameObject.SetActive(false);
        var a=Account;
        if(sheet==Sheet.SignIn&&a.SignedIn&&!a.busy){
            // Signed in: use the account's name for the next room, unless the player typed their own.
            if(guest==""||guest=="Pilot"||guest.StartsWith("Guest")){guest=a.Nick==""?guest:a.Nick;if(nameBox)nameBox.text=guest;}
            if(CanLinkSeat)LinkSeat(); // signed in from a guest seat: take it with the account, as the web does
            sheet=Sheet.Mine;
        }
        paint.Top();drawn=500;var b=paint.Bleed;paint.Put("white",b.x,b.y,b.width,b.height,Hex(0x060c1d,.62f));
        float w=Min(360,paint.W-40),h=Min(sheet==Sheet.Mine?348:250,paint.H-28),x=(paint.W-w)/2,y=(paint.H-h)/2;
        paint.Solid(x,y,w,h,24,Hex(0x0c1730));paint.Sheet("panel",x,y,w,h,24);
        bool close=Press("lob_roomCode","×",x+w-16-34,y+12,34,30,19)||Input.GetKeyDown(KeyCode.Escape);
        if(sheet==Sheet.SignIn){
            if(!signInBox){signInBox=paint.Entry(16);signInBox.contentType=InputField.ContentType.Alphanumeric;}
            if(!signInBox.gameObject.activeSelf){signInBox.gameObject.SetActive(true);signInBox.text="";}
            paint.Text("Sign in",x+18,y+26,18,Hex(0xffdf8c),0,2);
            paint.Text("Sign in with Google or Apple in your browser,",x+18,y+58,11.5f,Hex(0xc8def6),0,0);
            paint.Text("then paste the code it shows here.",x+18,y+74,11.5f,Hex(0xc8def6),0,0);
            paint.Pill("lob_roomCode",x+16,y+92,w-32,44,1,.5f,true);paint.Text("Code",x+34,y+114,11,Hex(0xacc2e0),0);paint.Move(signInBox,x+80,y+94,w-110,40);
            if(a.error!=null)paint.Text(Fit(a.error,w-32,11,0),x+w/2,y+150,11,Coral,1,0);
            float half=(w-42)/2;
            if(Press("note",Time.unscaledTime-signInAt<3?"Opened in browser":"Open browser",x+16,y+h-56,half,40,13))OpenSignIn();
            if(Press("lob_start",a.busy?"Signing in…":"Sign in",x+26+half,y+h-56,half,40,17,a.busy||signInBox.text.Trim().Length!=16))_=a.Redeem(signInBox.text);
        }else{
            if(signInBox)signInBox.gameObject.SetActive(false);
            // The web's player card for your own account: look and saved stats.
            paint.Text(Fit(a.Nick==""?"Your account":a.Nick,w-90,18),x+18,y+26,18,Hex(0xffdf8c),0,2);
            float face=Min(84,h-170);paint.Face(a.Look("av"),x+18,y+52,face);
            var (played,wins,joined)=a.Totals();var (vp,vw)=a.Game("vault");
            float cx=x+30+face,cy=y+58,col=(w-46-face)/2;int i=0;
            foreach(var (label,value) in new[]{("Joined",Month(joined)),("Matches",played.ToString()),("Wins",wins.ToString()),("Win rate",played>0?RoundToInt(100f*wins/played)+"%":"—")}){
                float tx=cx+i%2*col,ty=cy+i/2*36;paint.Text(label,tx,ty,10,Hex(0xa9bad4),0,0);paint.Text(value,tx,ty+15,14,White,0);i++;
            }
            float ry=y+52+Max(face,72)+10;
            paint.Text("Vault Rush",x+18,ry,11,Hex(0xa9bad4),0,0);paint.Text(vp>0?vw+" / "+vp+" won":"No matches yet",x+w-18,ry,12,White,2);
            paint.Text("Outfit · "+ItemName(a.Look("av"))+" · "+ItemName(a.Look("bd"))+" · "+ItemName(a.Look("acc")),x+18,ry+20,10.5f,Hex(0xc8def6),0,0);
            paint.Text(AccountRooms?"Rooms you join use this account's name and look.":"Rooms on this test server use your name only, not your account.",x+w/2,ry+44,10,Hex(0xacc2e0),1,0);
            // The web's Customise Avatar: its shop, with your Crowns.
            float pair=(w-42)/2;int waiting=a.Waiting;
            if(Press("lob_invite","Shop · "+a.Crowns+" Crowns",x+16,y+h-136,pair,40,13,a.busy))OpenShop();
            // The web's Friends, with the count of requests and invites waiting, as its dock shows.
            if(Press("lob_invite",InviteTo!=null?"Invite friends":"Friends"+(waiting>0?" · "+waiting:""),x+26+pair,y+h-136,pair,40,13,a.busy))OpenFriends();
            if(a.error!=null)paint.Text(Fit(a.error,w-32,11,0),x+w/2,y+h-70,11,Coral,1,0);
            float half=(w-42)/2;
            if(Press("note",a.busy?"…":"Refresh",x+16,y+h-56,half,40,13,a.busy))_=a.Refresh();
            if(Press("lob_start","Sign out",x+26+half,y+h-56,half,40,15,a.busy,Hex(0xff8a96)))_=a.SignOut();
            if(!a.SignedIn&&!a.busy&&a.error==null)close=true;
        }
        if(close){accountOpen=false;if(signInBox)signInBox.gameObject.SetActive(false);}
        if(!a.SignedIn){friendsOpen=false;a.friends=null;a.seats.Clear();}
    }
    static string Month(string ym){
        if(string.IsNullOrEmpty(ym)||ym.Length<7||!int.TryParse(ym[5..7],out int m)||m<1||m>12)return "—";
        return new[]{"Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"}[m-1]+" "+ym[..4];
    }
}
