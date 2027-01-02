#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using UnityEngine;
using J=System.Collections.Generic.Dictionary<string,object>;

// The rest of the ending page: Crowns earned, the room's scoreboard, claims against the truth, ghost guesses,
// what was said and how every round went. The last two can also be read while the journey runs.
public sealed partial class PartyTable {
    const string SaidSheet="Conversations Aboard",LogSheet="Along The Way";
    string SaidText(object m)=>m.Flag("gagged")?Say("Gagged by a Saboteur. No words this round."):m.Map("audio")!=null?Say("Voice message"):m.Text("text")??"";
    string WhoIs(J s,string id)=>id==s.Text("meId")?"You":s.List("players")?.Find(q=>q.Text("id")==id).Text("name")??"Former traveller";
    string RoleNow(J s,string id)=>s.List("players")?.Find(q=>q.Text("id")==id).Text("role");
    void FaceOf(float x,float y,float size,string id){int seat=PlaceOf(id);if(seat>=0)Portrait(x,y,size,seat);}
    void Section(float x,float y,float w,float h,string small,string big){
        Tile(new Rect(x,y,w,h),0x1a2c42,0x5a5a4c,20);
        Bold(new Rect(x+18,y+11,400,14),small,9,0xf2ce86,TextAnchor.MiddleLeft);Bold(new Rect(x+18,y+24,500,32),big,20,0xfff0d2,TextAnchor.MiddleLeft);
    }
    float EarnedPages(J s,float x,float y,float w,bool paint){
        var earned=s.Map("me").Map("wallet").List("earnings");
        if(earned?.Count>0){
            float h=66+(earned.Count+1)/2*28;
            if(paint){
                Section(x,y,w,h,"CROWNS","Your Crowns this journey");
                Fill(new Rect(x+w-92,y+20,74,26),0xf0cf82,13);Bold(new Rect(x+w-92,y+20,74,26),"+"+earned.Sum(e=>e.Int("n"))+" C",14,0x2a1c04);
                for(int i=0;i<earned.Count;i++){var r=new Rect(x+14+i%2*374,y+58+i/2*28,370,25);Fill(r,0x152238,8);Words(new Rect(r.x+12,r.y,300,25),earned[i].Text("reason"),12,0xe2e8f0,TextAnchor.MiddleLeft);Bold(new Rect(r.xMax-60,r.y,50,25),"+"+earned[i].Int("n"),13,0xffe3a0,TextAnchor.MiddleRight);}
            }
            y+=h+10;
        }
        var session=s.Map("session");
        int Sum(J t)=>t.Int("eye")+t.Int("liar")+t.Int("guard");
        var rows=s.List("players").Where(p=>session.Map(p.Text("id")).Int("journeys")>0).OrderByDescending(p=>session.Map(p.Text("id")).Int("wins")).ThenByDescending(p=>Sum(session.Map(p.Text("id")))).ToArray();
        if(rows.Length>0){
            float h=90+rows.Length*30;
            if(paint){
                Section(x,y,w,h,"THIS ROOM SO FAR","Scoreboard");
                float[] cols={x+440,x+540,x+620,x+700};
                Bold(new Rect(cols[0]-40,y+58,80,24),"Wins",11,0xb9c6d4);
                medalArt??=Resources.Load<Texture2D>("TrainArt/medals");
                for(int k=0;k<3;k++)if(medalArt)GUI.DrawTextureWithTexCoords(new Rect(cols[k+1]-13,y+57,26,26),medalArt,new Rect(k/3f,0,1/3f,1));
                for(int i=0;i<rows.Length;i++){
                    string id=rows[i].Text("id");var t=session.Map(id);var r=new Rect(x+14,y+86+i*30,w-28,27);
                    Fill(r,id==s.Text("meId")?0x3a3a2a:0x152238,8);FaceOf(r.x+20,r.y+13.5f,23,id);Bold(new Rect(r.x+40,r.y,300,27),WhoIs(s,id),13,0xffffff,TextAnchor.MiddleLeft);
                    Bold(new Rect(cols[0]-40,r.y,80,27),t.Int("wins")+"/"+t.Int("journeys"),13,0xffe3a0);
                    string[] keys={"eye","liar","guard"};for(int k=0;k<3;k++)Bold(new Rect(cols[k+1]-25,r.y,50,27),t.Int(keys[k]).ToString(),13,t.Int(keys[k])>0?0xffffff:0x6f7b8d);
                }
            }
            y+=h+10;
        }
        return y;
    }
    static readonly Regex Claim=new(@"(?:\bI(?:'m|’m| am)|\bmy role is|\bI was|\bjust a|\bonly a)\s+(?:a |an |the |only a |just a )?("+string.Join("|",new[]{"passenger","careful","brave","witness","speaker","inspector","medic","trainee","conductor","porter","guard","steward","signalman","saboteur","blocker","forger","framer","silencer","smuggler"}.Select(k=>Regex.Escape(RoleTitle(k))).OrderByDescending(t=>t.Length))+@")\b",RegexOptions.IgnoreCase);
    string storiesFor;(string id,string said,string verdict)[] storiesTold;
    float StoryPages(J s,float x,float y,float w,bool paint){
        var speeches=s.List("speeches");if(s.Map("settings").Text("discussion")!="chat"||speeches==null)return y;
        string key=s.Text("code")+"/"+s.Int("match")+"/"+speeches.Count;
        if(storiesFor!=key){
            storiesFor=key;var order=new[]{"Bluffed","Honest","Quiet"};
            storiesTold=s.List("players").Where(p=>p.Text("role")!=null).Select(p=>{
                string said=null,truth=p.Text("role");
                foreach(var m in speeches)if(m.Text("id")==p.Text("id")&&m.Text("text")!=null)foreach(Match hit in Claim.Matches(m.Text("text")))said=hit.Groups[1].Value;
                bool honest=said!=null&&(string.Equals(said,RoleTitle(truth),StringComparison.OrdinalIgnoreCase)||said.ToLowerInvariant()=="trainee"&&truth is "inspector" or "medic");
                return (p.Text("id"),said,said==null?"Quiet":honest?"Honest":"Bluffed");
            }).OrderBy(r=>Array.IndexOf(order,r.Item3)).ToArray();
        }
        if(storiesTold.All(r=>r.said==null))return y;
        float h=66+(storiesTold.Length+1)/2*50;
        if(paint){
            Section(x,y,w,h,"WHAT REALLY HAPPENED","The Stories They Told");
            for(int i=0;i<storiesTold.Length;i++){
                var (id,said,verdict)=storiesTold[i];var r=new Rect(x+14+i%2*374,y+60+i/2*50,370,45);string truth=RoleNow(s,id);
                int ink=verdict=="Bluffed"?0xff8fa3:verdict=="Honest"?0x8ff5c4:0xaab4c2;
                Tile(r,verdict=="Bluffed"?0x341c2f:verdict=="Honest"?0x17382f:0x152238,0x3a475e,10);FaceOf(r.x+24,r.y+22,32,id);
                Bold(new Rect(r.x+47,r.y+4,140,18),WhoIs(s,id),12,0xffffff,TextAnchor.MiddleLeft);
                Words(new Rect(r.x+47,r.y+21,150,18),said==null?"Never claimed a role":"Said: "+said,10,0xb9c6d4,TextAnchor.MiddleLeft);
                Words(new Rect(r.x+196,r.y+4,100,16),"Really",10,0xb9c6d4,TextAnchor.MiddleLeft);Bold(new Rect(r.x+196,r.y+20,112,18),Fit(RoleTitle(truth),108,12),12,BadRole(truth)?0xff8fa3:0x8ff5c4,TextAnchor.MiddleLeft);
                Bold(new Rect(r.xMax-66,r.y,58,45),verdict,11,ink,TextAnchor.MiddleRight);
            }
        }
        return y+h+10;
    }
    float GhostPages(J s,float x,float y,float w,bool paint){
        var ghosts=s.Map("ghosts");if(ghosts==null||ghosts.Count==0)return y;
        float h=66+ghosts.Count*44;
        if(paint){
            Section(x,y,w,h,"FROM BEYOND THE TRAIN","Ghost Guesses");int i=0;
            foreach(var kv in ghosts){
                var g=kv.Value as J;var r=new Rect(x+14,y+60+i++*44,w-28,40);Tile(r,0x231d3d,0x5d4f8c,10);FaceOf(r.x+22,r.y+20,29,kv.Key);
                bool powers=g.Text("kind")=="powers";Bold(new Rect(r.x+44,r.y,150,40),WhoIs(s,kv.Key),13,0xffffff,TextAnchor.MiddleLeft);
                var ids=g.Strings("ids");var roles=g.Strings("roles");float at=r.x+200,step=Mathf.Min(184,(r.xMax-at-6)/Mathf.Max(1,ids.Length));
                for(int k=0;k<ids.Length;k++){
                    var p=s.List("players").Find(q=>q.Text("id")==ids[k]);
                    bool right=powers?k<roles.Length&&(p.Text("role")==roles[k]||p.Text("originalRole")==roles[k]):BadRole(p.Text("role"));
                    string text=powers&&k<roles.Length?RoleTitle(roles[k]):WhoIs(s,ids[k]);
                    Fill(new Rect(at,r.y+6,step-6,28),right?0x1f5a4c:0x5a2638,14);FaceOf(at+15,r.y+20,23,ids[k]);
                    Bold(new Rect(at+30,r.y+6,step-54,28),Fit(text,step-56,11),11,0xffffff,TextAnchor.MiddleLeft);Bold(new Rect(at+step-26,r.y+6,18,28),right?"✓":"✗",13,right?0x8ff5c4:0xff9aa8);at+=step;
                }
            }
        }
        return y+h+10;
    }
    void NightBadge(float x,float y,int round){Fill(new Rect(x,y,74,20),0x3a3560,10);Bold(new Rect(x,y,74,20),"Night "+round,11,0xcfc8ff);}
    // What everyone said, round by round.
    float SaidPages(J s,float x,float y,float w,bool paint){
        var all=s.List("speeches");if(all==null||all.Count==0)return y;
        float text=w-96,h=66;float High(object m)=>Mathf.Max(34,Tall(SaidText(m),12,text)+22);
        var rounds=all.GroupBy(m=>m.Int("round")).ToArray();
        foreach(var g in rounds){h+=30;foreach(var m in g)h+=High(m)+4;}
        if(paint){
            Section(x,y,w,h,"ONE VOICE AT A TIME","Conversations Aboard");float at=y+60;
            foreach(var g in rounds){
                NightBadge(x+16,at+3,g.Key);Words(new Rect(x+98,at+3,300,20),"The Morning Conversation",12,0xb9c6d4,TextAnchor.MiddleLeft);at+=30;
                foreach(var m in g){
                    float tall=High(m);Fill(new Rect(x+50,at,w-66,tall),m.Text("id")==s.Text("meId")?0x2f4a3c:0x152238,9);FaceOf(x+31,at+17,28,m.Text("id"));
                    Bold(new Rect(x+60,at+2,300,17),WhoIs(s,m.Text("id")),11,0xffe3a0,TextAnchor.MiddleLeft);
                    Passage(new Rect(x+60,at+18,text,tall),SaidText(m),12,0xffffff);at+=tall+4;
                }
            }
        }
        return y+h+10;
    }
    // Who left, and who voted for whom, in every round.
    float LogPages(J s,float x,float y,float w,bool paint){
        var all=s.List("history");if(all==null||all.Count==0)return y;
        var entries=all.Select(e=>{
            var votes=e.List("votes");
            var groups=votes?.GroupBy(v=>v.Text("targetId")??"").OrderBy(g=>g.Key=="").ThenByDescending(g=>g.Sum(v=>Mathf.Max(1,v.Int("weight",1)))).ToArray();
            return (e,groups,outs:e.List("outs")??new List<object>());
        }).ToArray();
        float High((object e,IGrouping<string,object>[] groups,List<object> outs) q)=>32+(q.groups?.Length??0)*32+6;
        float h=66+entries.Sum(High);
        if(paint){
            Section(x,y,w,h,"THE JOURNEY LOG","Along The Way");float at=y+60;
            foreach(var q in entries){
                bool night=q.e.Text("type")=="night";NightBadge(x+16,at+3,q.e.Int("round"));
                Words(new Rect(x+98,at+3,150,20),night?"At Daybreak":q.e.Text("reason")=="revote"?"First vote · tied":q.e.Int("attempt")==2?"Re-vote":"The group’s vote",12,0xb9c6d4,TextAnchor.MiddleLeft);
                float a=x+250;
                if(q.outs.Count==0)Words(new Rect(a,at+3,320,20),q.e.Flag("sealed")?"Sealed ballots. They open in the final journey log.":"Everyone is still aboard.",12,0x8ff5c4,TextAnchor.MiddleLeft);
                foreach(var o in q.outs){
                    string side=o.Text("alignment"),name=WhoIs(s,o.Text("id"));bool bad=side=="bad";FaceOf(a+11,at+13,22,o.Text("id"));
                    string line=name+(name=="You"?" are out":" is out")+(side==null?"":" · "+(bad?"BAD":"GOOD"));Bold(new Rect(a+27,at+3,200,20),line,12,side==null?0xffffff:bad?0xff8fa3:0x8ff5c4,TextAnchor.MiddleLeft);a+=BoldWidth(line,12)+44;
                }
                at+=32;
                if(q.groups!=null)foreach(var g in q.groups){
                    bool skip=g.Key=="";int total=g.Sum(v=>Mathf.Max(1,v.Int("weight",1)));
                    Fill(new Rect(x+98,at,w-114,28),0x152238,8);if(!skip)FaceOf(x+114,at+14,23,g.Key);
                    Bold(new Rect(x+130,at,120,28),skip?"Skip":Fit(WhoIs(s,g.Key),116,12),12,0xffffff,TextAnchor.MiddleLeft);
                    Bold(new Rect(x+250,at,84,28),skip?g.Count()+" skipped":total+(total==1?" vote":" votes"),11,0xffe3a0,TextAnchor.MiddleLeft);
                    float f=x+348;foreach(var v in g){FaceOf(f,at+14,22,v.Text("id"));if(v.Int("weight",1)>1){Bold(new Rect(f+10,at+4,20,20),"×2",10,0xffe3a0);f+=18;}f+=28;}
                    at+=32;
                }
                at+=6;
            }
        }
        return y+h+10;
    }
    bool ReadingSheets(string current){
        if(current!=SaidSheet&&current!=LogSheet)return false;
        var s=Room;if(s==null){sheet=null;return true;}
        if(SheetFrame(new Rect(20,8,804,374),""))return true;
        if(WebButton(new Rect(46,18,200,32),"Conversations",current==SaidSheet?0x8a6420:0x29344a,Ice,14,current==SaidSheet?0xffdf9c:0x454d62))ShowSheet(SaidSheet);
        if(WebButton(new Rect(254,18,200,32),"Journey Log",current==LogSheet?0x8a6420:0x29344a,Ice,14,current==LogSheet?0xffdf9c:0x454d62))ShowSheet(LogSheet);
        if(menuFor!=current){menuFor=current;menuScroll=Vector2.zero;}
        var view=new Rect(32,58,780,316);float Draw(float y,bool paint)=>current==SaidSheet?SaidPages(s,3,y,774,paint):LogPages(s,3,y,774,paint);
        float tall=Draw(0,false);menuScroll=Dragged(view,menuScroll,tall);
        if(tall<1){Words(new Rect(32,190,780,30),current==SaidSheet?"Nobody has spoken yet.":"No entries this journey.",15,0xb9bfd0);return true;}
        GUI.BeginGroup(view);Draw(-menuScroll.y,true);GUI.EndGroup();
        return true;
    }
}
#endif
