using System;
using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using UnityEngine;
using static UnityEngine.Mathf;

// The end of a run: winners on the podium, and the scores beside them.
public partial class Encounter
{
    static readonly int[] Stars={500,1000,1600}; // solo targets, the same as the web game
    HdStage stage; Quaternion daylight; bool awards; float shownAt;
    bool Finished=>Online&&link!=null&&lobby!=null&&(string)lobby["phase"]=="results"&&lobby["players"] is JArray all&&all.Any(q=>!Yes(q,"departed"));
    // The results leave out players who left, as the web's people and the saved record do (play.js:387, lib/player-record.js:55).
    static List<JToken> Staying(JObject room)=>((JArray)room["players"]).Where(q=>!Yes(q,"departed")).ToList();

    // Where the podium goes, in the match screen's units.
    static Rect StageBox(float w,float h){
        float tall=h-12,wide=(w-30)*54/97,across=Min(wide,tall*HdStage.Wide/HdStage.Tall),high=across*HdStage.Tall/HdStage.Wide;
        return new(10+(wide-across)/2,6+(tall-high)/2,across,high);
    }
    static List<(int side,List<JToken> members,int total)> Ranking(JObject room){
        bool team=Yes(room,"team");var all=Staying(room);
        return Enumerable.Range(0,team?2:1).Select(side=>{
            var m=all.Where(q=>!team||(int)Num(q,"side")==side).OrderByDescending(q=>Num(q,"score")).ToList();
            return (side,m,m.Count==0?0:team?m.Sum(q=>(int)Num(q,"score")):(int)Num(m[0],"score"));
        }).OrderByDescending(t=>t.Item3).ToList();
    }
    // Returns true while the podium has the camera.
    bool DrawStage(){
        if(!Finished){CloseStage();return false;}
        var ranks=Ranking(lobby);bool team=Yes(lobby,"team"),draw=team&&ranks[0].total==ranks[1].total;
        if(stage==null){
            foreach(var a in actors.Values)a.root.gameObject.SetActive(false);
            foreach(var g in guardians)if(g!=null)g.root.gameObject.SetActive(false);
            var best=draw?new List<JToken>():ranks[0].members.Take(team?6:3).ToList();
            var built=System.Diagnostics.Stopwatch.StartNew();
            stage=new HdStage(Presentation,best.Select(q=>new HdStage.Winner{body=Equipment.Body(Name(q,"av"),Name(q,"acc")),worn=Name(q,"acc"),name=Name(q,"name"),score=(int)Num(q,"score")}).ToList(),team&&ranks[0].side==1);
            var sun=RenderSettings.sun.transform;daylight=sun.rotation;sun.rotation=Quaternion.LookRotation(new Vector3(-HdStage.Sun.x,-HdStage.Sun.y,HdStage.Sun.z));
            shownAt=Time.unscaledTime;awards=false;
            Debug.Log($"Podium built in {built.ElapsedMilliseconds} ms for {best.Count} winners"); // the first draw follows this frame
        }
        if(paint==null)return true;
        var b=paint.Bleed;var box=StageBox(paint.W,paint.H);
        stage.Draw(view,new((box.x-b.x)/b.width,1-(box.yMax-b.y)/b.height,box.width/b.width,box.height/b.height),Time.unscaledTime-shownAt,Min(.1f,Time.unscaledDeltaTime));
        return true;
    }
    // Called from RoomFrame too, before the lobby or a new run builds its avatars, so the
    // teardown never clears what that frame has just set up (hd-play-003, R2).
    void CloseStage(){
        if(stage==null)return;
        stage.Dispose();stage=null;Presentation.Relight();view.orthographic=false;RenderSettings.sun.transform.rotation=daylight;
        view.transform.position=new Vector3(0,4,-10);view.transform.LookAt(Vector3.up);
        foreach(var a in actors.Values)a.Drop();
        actors.Clear();poses.Clear();strikes.Clear();
    }
    string Fit(string s,float room,float size,int weight=1){
        s??="";if(paint.Width(s,size,weight)<=room)return s;
        while(s.Length>1&&paint.Width(s+"…",size,weight)>room)s=s[..^1];
        return s+"…";
    }
    static string Thousands(int n)=>n.ToString("N0",System.Globalization.CultureInfo.InvariantCulture);

    Texture2D coinArt;
    void Results(){
        drawn=0;sound.Mood(-1,0,Time.unscaledDeltaTime);
        var ranks=Ranking(lobby);bool team=Yes(lobby,"team");var first=ranks[0];var me=((JArray)lobby["players"]).FirstOrDefault(q=>Name(q,"id")==link.id);
        int margin=first.total-(team?ranks[1].total:first.members.Count>1?(int)Num(first.members[1],"score"):0);bool alone=!team&&first.members.Count==1;
        Color gold=Hex(0xffda72),pale=Hex(0xa9bad4),tint=team?first.side==0?Hex(0x6ff5cf):Hex(0xff8d9b):Hex(0xffe27a);
        int stars=Stars.Count(n=>first.total>=n);string rating=new string('★',stars)+new string('☆',3-stars);
        var s=StageBox(paint.W,paint.H);float c=s.width/100,mid=s.center.x;

        // Title over the podium
        float brand=Max(9,2.25f*c),wide=paint.Width("HALL OF FAME",brand);
        paint.Text("HALL OF FAME",mid,s.y+4.8f*c,brand,Hex(0xffdf8c));
        foreach(int k in new[]{-1,1})paint.Put("white",mid+k*(wide/2+2*c+5*c)-5*c,s.y+4.8f*c-.5f,10*c,1,Hex(0xffdf8c,.6f));
        string lead=team?margin==0?"DRAW":first.side==0?"JADE":"CORAL":alone?"SOLO":margin==0?"DRAW":Name(first.members[0],"name").ToUpperInvariant(),end=margin==0&&!alone?"":alone?"RUN":"WINS!";
        float title=8.4f*c,gap=2*c,tail=end==""?0:paint.Width(end,title,3)+gap;lead=Fit(lead,s.width*.94f-tail,title,3);float lw=paint.Width(lead,title,3),x=mid-(lw+tail)/2;
        foreach(var (dy,shade) in new[]{(.55f*c,Hex(0x57311c)),(0f,Color.white)}){
            bool top=dy==0;paint.Text(lead,x,s.y+11.6f*c+dy,title,top?tint:shade,0,3);if(end!="")paint.Text(end,x+lw+gap,s.y+11.6f*c+dy,title,top?Hex(0xffd766):shade,0,3);
        }
        string total=Thousands(first.total)+" gold",how=alone?rating:margin>0?"Won by "+Thousands(margin):"Joint first";float small=Max(9,2.25f*c),coin=small*1.45f,tw=paint.Width(total,small)+coin,hw=paint.Width(how,small),pw=tw+hw+small*3.4f;
        paint.Pill("note",mid-pw/2,s.y+18*c,pw,small*2);float px=mid-(tw+hw+small*1.1f)/2;if(coinArt==null)coinArt=Resources.Load<Texture2D>("HUD/coin");paint.Picture(coinArt,new Rect(0,0,1,1),px,s.y+18*c+small*.4f,small*1.2f,small*1.2f);paint.Text(total,px+coin,s.y+18*c+small,small,gold,0);paint.Text(how,px+tw+small*1.1f,s.y+18*c+small,small,White,0);

        // Names on the plinths
        if(stage!=null)foreach(var q in stage.seats){
            float at=s.x+(355+q.x*100)/710*s.width,y=s.y+(590-(q.high+.17f)*50+(stage.seats.Count>4?2:q.rank>0?11:16))/590*s.height,big=Max(9,2.8f*c),room=q.round*(q.round>.9f?17:24)*c;
            paint.Text(Fit(q.who.name,room,big),at,y-big*.55f,big,White);paint.Text(Thousands(q.who.score)+" G",at,y+big*.55f,Max(8,2.1f*c),Hex(0xffde86));
        }

        // Scores on the right
        float X=10+(paint.W-30)*54/97+10,W=paint.W-X-10,foot=paint.H-46;bool host=link.id==(string)lobby["hostId"];
        if(awards)Awards(X,10,W,foot-34);
        else{
            int rows=ranks.Sum(t=>t.members.Count);float room=foot-34,k=Clamp(room/(ranks.Count*56f+rows*26f),1,Max(1,paint.H/390)),head=29*k,sub=16*k,line=Clamp((room-ranks.Count*(head+sub+9))/Max(1,rows),14,25.5f*k),height=ranks.Count*(head+sub+9)-9+rows*line,y=Max(6,10+(room-height)/2),font=Min(12.5f*k,line*.56f),tiny=8*k;
            foreach(var t in ranks){
                float tall=head+sub+t.members.Count*line;var mine=team?t.side==0?Hex(0x5ff0c8):Hex(0xff8d9b):Hex(0x6ff5cf);
                // The web's card: a thin teal edge, a lit heading and a deep blue body.
                paint.Shade(X,y,W,tall+2,9*k,Color.Lerp(Hex(0x3a6f8f),mine,.35f));
                paint.Shade(X+1,y+1,W-2,tall,8*k,Hex(0x122650),Hex(0x0e1e42));
                paint.Shade(X+1,y+1,W-2,head,8*k,Color.Lerp(Hex(0x12375a),mine,.2f),Hex(0x133256));
                string word=alone?rating+(stars==3?" Master thief":stars>0?" Clean getaway":" Try again"):!team?"Final standings":(t.side==0?"Jade":"Coral")+(me!=null&&(int)Num(me,"side")==t.side?" · Your team":"");
                paint.Text(word,X+12,y+head/2+1,13.5f*k,mine,0);string sum=Thousands(t.total);paint.Text(sum,X+W-12,y+head/2+1,15*k,gold,2);paint.Picture(coinArt,new Rect(0,0,1,1),X+W-12-paint.Width(sum,15*k)-24*k,y+head/2-9*k,19*k,19*k);
                float share=X+W*.72f,kos=X+W*.82f;y+=head;
                paint.Text("PLAYER",X+10,y+sub/2,tiny,pale,0,0);paint.Text(team?"SHARE":"RANK",share,y+sub/2,tiny,pale,2,0);paint.Text("KOS",kos,y+sub/2,tiny,pale,2,0);paint.Text("GOLD",X+W-12,y+sub/2,tiny,pale,2,0);y+=sub;
                foreach(var q in t.members){
                    bool own=Name(q,"id")==link.id;float cy=y+line/2,part=t.total>0?Num(q,"score")/t.total:0;var note=new Color(mine.r,mine.g,mine.b,1);
                    paint.Put("white",X+3,y,W-6,.7f,Hex(0x91adcc,.22f));
                    if(own){paint.Put("white",X+3,y,W-6,line,new Color(mine.r,mine.g,mine.b,.2f));paint.Put("white",X+3,y,2,line,mine);}
                    paint.Face(Name(q,"av"),X+9,cy-line*.41f,line*.82f);
                    float left=X+13+line*.82f,most=share-W*.1f-left-(own?font*2.2f:0);string name=Fit(Name(q,"name"),most,font);
                    paint.Text(name,left,cy,font,White,0);if(own)paint.Text("You",left+paint.Width(name,font)+5,cy,font,mine,0);
                    paint.Text(team?FloorToInt(part*100+.5f)+"%":"#"+(1+t.members.FindIndex(o=>(int)Num(o,"score")==(int)Num(q,"score"))),share,cy-1,font,note,2);
                    float bar=W*.1f;paint.Put("white",share-bar,y+line-3.2f,bar,1.4f,Hex(0xffffff,.13f));paint.Put("white",share-bar,y+line-3.2f,bar*Clamp01(part),1.4f,mine);
                    paint.Text(Count((int)Num(q["st"]??new JObject(),"kos")),kos,cy,font,White,2);paint.Text(Thousands((int)Num(q,"score")),X+W-12,cy,font,gold,2);
                    y+=line;
                }
                y+=9;
            }
        }
        paint.Text(alone?stars==3?"Master thief":"Next star at "+Thousands(Stars[stars])+" gold":"Gold includes KO bonuses",X+W/2,foot-13,10,Hex(0xd8e5f4),1,0);
        float half=(W-10)/2;
        if(Press("slate",awards?team?"Team scores":"Standings":"Match awards",X,foot,half,36,13,false,default))awards=!awards;
        if(link.failed||!host){if(Press("lob_start","Leave room",X+half+10,foot,half,36,14))Leave();}
        else if(Press("lob_start",link.again?"Opening…":"Back to lobby",X+half+10,foot,half,36,14,link.again))link.again=true;
        if(host&&!link.failed&&Press("lob_invite","Leave",10,10,64,28,11))Leave();
    }
    void Awards(float X,float y,float W,float room){
        var all=Staying(lobby);float Stat(JToken q,string k)=>Num(q["st"]??new JObject(),k);
        paint.Sheet("panel",X,y,W,room,20);float at=y+20;
        foreach(var (title,key,unit) in new[]{("Biggest haul","best"," gold"),("Most punches landed","hits","")}){
            var top=all.OrderByDescending(q=>Stat(q,key)).FirstOrDefault();if(top==null||Stat(top,key)<=0)continue;
            string worth=" · "+Thousands((int)Stat(top,key))+unit;
            paint.Text(title,X+16,at,10,Hex(0xa9bad4),0,0);paint.Text(Fit(Name(top,"name"),W-32-paint.Width(worth,14),14)+worth,X+16,at+16,14,Hex(0xffda72),0);at+=40;
        }
        if(all.Count<2)return;
        paint.Text("KO rank · bonus included",X+16,at,10,Hex(0xa9bad4),0,0);at+=16;
        var ranked=all.OrderByDescending(q=>Stat(q,"kos")).ToList();float line=Min(20,(y+room-10-at)/ranked.Count),font=Min(12,line*.7f);
        foreach(var q in ranked){
            int kos=(int)Stat(q,"kos");
            paint.Text(Fit(1+ranked.FindIndex(o=>(int)Stat(o,"kos")==kos)+". "+Name(q,"name"),W*.5f,font),X+16,at+line/2,font,White,0);
            paint.Text(kos+" KO",X+W*.72f,at+line/2,font,White,2);paint.Text("+"+Thousands(kos*150)+" gold",X+W-16,at+line/2,font,Hex(0xffda72),2);at+=line;
        }
    }
}
