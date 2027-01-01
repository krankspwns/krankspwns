using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using UnityEngine;
using static UnityEngine.Mathf;

// Turns what the server says happened into banners, messages, hints and sounds, as the web game does.
public partial class Encounter {
    readonly Dictionary<string,long> heard=new(); long heardRound;
    int actNow=-2,tickNow; string banner="",bannerSub="",bannerTone="",note=""; float bannerAt=-9,noteAt=-9,gainShown=-9; int gainGold;
    float threatNear,threatTurn; long jingled,poured,stepped; bool wasDown,grounded=true;
    sealed class Kill { public string left,right; public int kind; public float at; }
    readonly List<Kill> feed=new();

    float BannerY=>106+(paint.H-390)*.3f;
    // Names step aside while a banner is up, so neither is written over the other.
    bool UnderBanner(Vector2 s,float half,float tall){
        if(Time.unscaledTime-bannerAt>=3)return false;
        float wide=Mathf.Max(Mathf.Min(paint.Width(banner,45.5f),paint.W-250),paint.Width(bannerSub,15.2f,0))/2+8;
        return Mathf.Abs(s.x-paint.W/2)<wide+half&&s.y>BannerY-26&&s.y-tall<BannerY+42;
    }
    void Announce(string title,string sub,string tone=""){banner=title.ToUpperInvariant();bannerSub=sub;bannerTone=tone;bannerAt=Time.unscaledTime;}
    void Tell(string text){note=text;noteAt=Time.unscaledTime;}
    bool News(JToken p,string id,string key,long now,long limit=500){return Fresh2(id+key,Ms(p,key),now,limit);}
    bool Fresh2(string key,long stamp,long now,long limit){
        if(!heard.TryGetValue(key,out long old)){heard[key]=stamp;return false;}
        if(stamp<=old)return false;heard[key]=stamp;return now-stamp<limit;
    }
    HudSound.Spot Ear(JToken me,JToken q,float yaw,float range=15){
        float dx=Num(q,"x")-Num(me,"x"),dz=Num(q,"z")-Num(me,"z"),d=Sqrt(dx*dx+dz*dz);if(d>range)return new HudSound.Spot{far=d};
        float a=Atan2(dx,-dz)-yaw;return new HudSound.Spot{gain=Pow(1-d/range,1.6f),pan=Clamp(Sin(a)*Min(1,d/2.5f),-1,1),behind=Cos(a)<-.2f,angle=a,far=d};
    }
    string Who(string id,string fallback){foreach(var q in snapshot["players"])if((string)q["id"]==id)return id==link.id?"You":(string)q["name"];return fallback;}

    void Happen(JToken me,JToken w,long now,long left,float yaw){
        if(heardRound!=roundStart){heardRound=roundStart;heard.Clear();feed.Clear();actNow=-2;shown=-1;gained=-1;bannerAt=noteAt=-9;}
        int act=now<roundStart?-1:left>150000?0:left>60000?1:2;bool gone=Yes(me,"out"),trip=Yes(w,"expedition");string own=link.id;
        if(act!=actNow){
            if(act==0)Announce("Sneak in","Fill your sack. Bank it before someone takes it.");
            if(act==1){if(w["summoners"]!=null)Announce("Summon a Guardian","Break the crystal on Inferno or Glacier.","gold");else Announce("The vault wakes","Two Guardians hunt nearby runners.","gold");sound.Play("roar");}
            if(act==2){Announce("Final minute","Bank for a multiplier or hunt rivals for +150 gold.","red");sound.Play("horn");}
            actNow=act;
        }
        sound.Mood(act,Min(1,new Vector2(Num(me,"dx"),Num(me,"dz")).magnitude/14),Time.unscaledDeltaTime);
        int secs=Secs(left);
        if(secs!=tickNow){if(secs<=10&&secs>0&&!gone)sound.Play("tick");if(secs<=30&&secs>=27&&tickNow>30)sound.Play("horn");tickNow=secs;}
        if(w["drop"] is JObject drop&&Fresh2("drop",Ms(drop,"at"),now,1800)&&!gone){sound.Play("horn");Announce("Supply drop","Hold the gold circle for "+(trip?150:100)+" gold","gold");}
        else if(w["drop"] is not JObject&&!heard.ContainsKey("drop"))heard["drop"]=0;
        threatNear=0;var tossed=w["toss"] as JArray;
        foreach(var p in snapshot["players"]){
            if(Yes(p,"departed"))continue;
            string id=(string)p["id"];bool mine=id==own;var at=mine?HudSound.Here:Ear(me,p,yaw);
            bool New(string key,long limit=500)=>News(p,id,key,now,limit);
            bool ko=New("ko",900);
            if(ko){
                string by=Name(p,"by"),name=Who(by,by=="guard"?"Guardian":by=="vent"?"Vent":by=="ember"?"Lava":"Arena");
                if(feed.Count>=2)feed.RemoveAt(0);feed.Add(new Kill{left=name,right=Who(id,""),kind=by==own?1:mine?2:0,at=Time.unscaledTime});
            }
            if(!mine&&at.gain<=0&&!Yes(p,"crown")){foreach(var k in Distant)heard[id+k]=System.Math.Max(heard.TryGetValue(id+k,out long o)?o:0,Ms(p,k));continue;}
            if(New("pick")&&mine)sound.Play("coin",1,Pow(2,Min(Num(p,"chain"),14)/12));
            if(New("jackpot",900)&&mine){sound.Play("crown");Tell("You have the crown! Bank it.");}
            if(New("swing")){
                bool threw=false;if(!Yes(p,"crown")&&tossed!=null)foreach(var t in tossed)threw|=Name(t,"by")==id;
                sound.Play(threw?"throw":"swing",at);
            }
            if(mine){
                if(New("landed")){
                    sound.Play(Ms(p,"heavy")==Ms(p,"swing")||Name(p,"item")=="hammer"?"hit_heavy":"hit");
                    JToken q=Seat(snapshot,Name(p,"struck"));long hit=Ms(p,"landed");popAt=Time.unscaledTime;
                    popped=RoundToInt(Ms(p,"guardHit")==hit||Ms(p,"chestHit")==hit?Num(p,"dealt"):q!=null&&Ms(q,"hit")>now-400?Num(q,"taken"):0);poppedKo=q!=null&&Num(q,"hp",1)<=0;
                    if(Ms(p,"heavy")==Ms(p,"swing"))VaultBuzz.Buzz(35,20,35);else VaultBuzz.Buzz(22);
                }
                if(New("parry")){sound.Play("item");VaultBuzz.Buzz(24);}
                if(New("repelled"))Tell("Blocked!");
                if(New("finish"))Tell("3-hit finisher!");
                if(New("warp")){sound.Play("dash");Tell("Secret passage");}
                if(New("cache")){sound.Play("crown");Tell("+"+(trip?150:100)+" gold · speed boost");}
                if(New("goldRush")){sound.Play("crown");Tell("Gold Rush · +250 banked!");}
                if(New("returned")){sound.Play("dash");VaultBuzz.Buzz(22);}
                if(New("islandBonus"))Tell("Island treasure · +75 banked");
                if(New("guardPaidAt"))Tell("Guardian · +"+Count((int)Num(p,"guardGold"))+" banked");
                if(New("pinned"))Tell("Pinned to the wall!");
                if(New("bounty")){sound.Play("crown");Tell("Bounty · +60 gold");}
                if(New("smashed"))Tell("Crate smashed · +15 gold");
                if(New("revived")){sound.Play("heal");Tell("A teammate revived you");}
                if(New("aided"))Tell("Teammate revived");
                if(New("opened")){sound.Play("crown");if(Num(p,"chestBonus")>0)Tell("+"+Count((int)Num(p,"chestBonus"))+" in your bag · Grab the gems!");}
                if(New("healing"))sound.Play("heal");
                if(New("used")){
                    string cue=Name(p,"usedKind") switch{"magnet"=>"Magnet · 7s","mine"=>"Landmine · arms after landing · 40s","banana"=>"Banana thrown · 40s trap","medkit"=>"Deploying healing field · 10s",_=>""};
                    if(cue!="")Tell(cue);
                }else if(New("broke")&&Ms(p,"broke")!=Ms(p,"used"))Tell("It broke");
            }
            if(New("netHit")&&mine){sound.Play("item");VaultBuzz.Buzz(25);}
            if(New("usedNet"))sound.Play("dash",at);
            if(New("launch"))sound.Play("dash",at);
            if(New("hit",700)){if(mine){sound.Play("hurt");VaultBuzz.Buzz(70,40,90);string by=Name(p,"by");Tell(by=="guard"?"The Guardian got you!":"Hit by "+Who(by,"a rival")+"!");}else sound.Play("hit",at);}
            if(ko){
                sound.Play("ko",at);int lost=(int)Num(p,"lost");if(lost>0)sound.Play("spill");
                if(mine){VaultBuzz.Buzz(140,60,140);Announce("Knocked out",lost>0?"You dropped "+lost+" gold":"Your banked gold is safe","red");}
            }
            if(New("slip",700)){sound.Play("slip",at);if(mine){Tell("Slipped on a banana!");VaultBuzz.Buzz(60);}}
            if(New("bounce"))sound.Play("bounce",at);
            if(New("dash"))sound.Play("dash",at);
            if(mine){
                if(New("koed",900)){
                    sound.Play("crown");JToken foe=null;foreach(var q in snapshot["players"])if(Name(q,"by")==own&&Ms(q,"ko")>0&&(foe==null||Ms(q,"ko")>Ms(foe,"ko")))foe=q;
                    Announce("KO · +150 gold",foe!=null&&Num(foe,"lost")>0?foe["name"]+" dropped "+(int)Num(foe,"lost")+" gold":"","gold");
                }
                if(New("up",700)&&Ms(p,"revived")!=Ms(p,"up"))Tell("Back up! Safe for a moment.");
                if(New("banked",900)){sound.Play("bank");VaultBuzz.Buzz(20,30,20);gainGold=(int)Num(p,"gain");gainShown=Time.unscaledTime;}
                string item=Name(p,"item"),spare=Name(p,"spare");
                if(New("got",800)&&item!=""&&Ms(p,"got")!=Ms(p,"smashed")){
                    sound.Play("item");
                    Tell(spare!=""&&Gear.TryGetValue(spare,out var held)?(Gear.TryGetValue(item,out var now0)?now0:item)+" equipped · "+held+" in reserve":(Gear.TryGetValue(item,out var kind)?kind:item)+" · "+Tip(item,Yes(w,"rocketRide")));
                }
                if(New("popped",800)){sound.Play("item");VaultBuzz.Buzz(28,35,55);}
                else if(New("shieldHit")&&Ms(p,"shield")>now){sound.Play("item");VaultBuzz.Buzz(18);}
                long boost=Ms(p,"boost");heard.TryGetValue("boost",out long before);if(boost>before+400){heard["boost"]=boost;if(boost>now)sound.Play("boost");}
                if(New("charge"))sound.Play("charge");
                if(New("ejected"))Tell("Hull destroyed · Ejected");
                float speed=new Vector2(Num(p,"dx"),Num(p,"dz")).magnitude;bool feet=Num(p,"y")-WebFloor(Num(p,"x"),Num(p,"z"))<.05f;
                if(feet&&!grounded)sound.Play("land");grounded=feet;
                if(feet&&speed>1&&!Lies(p,now)&&now-stepped>330){stepped=now;sound.Play("step");}
                if(Yes(p,"pour")&&now-poured>95){poured=now;sound.Play("pour",1,1+.064f*Floor(Clamp01(Num(p,"fill")/PourTime)*14));}
            }else if(!Yes(p,"out")&&!Lies(p,now)){
                float speed=new Vector2(Num(p,"dx"),Num(p,"dz")).magnitude;heard.TryGetValue("step"+id,out long last);
                if(speed>1&&Num(p,"y")-WebFloor(Num(p,"x"),Num(p,"z"))<.05f&&now-last>330){
                    heard["step"+id]=now;int bag=Haul(p);sound.Play(bag>=100?"step_heavy":"step_far",at);if(bag>=60&&now-jingled>260){jingled=now;sound.Play("jingle",at,.44f);}
                }
                bool foe=!(Yes(lobby,"team")&&Num(p,"side")==Num(me,"side"));
                if(foe&&!gone&&at.far<5.2f&&Cos(at.angle)<.1f&&(threatNear==0||at.far<threatNear)){threatNear=Max(.01f,at.far);threatTurn=at.angle;}
            }
        }
        // The suit's tech fires, and the five-part assembly cue (hud.js:178-191, sound.js play.suit).
        if(Fresh2("fired",me["tech"] is JObject tech?Ms(tech,"at"):0,now,500)&&Yes(me,"robot")){sound.Play("item");VaultBuzz.Buzz(26);}
        if(Ms(me,"assembleUntil")>now){
            long age=now-Ms(me,"boarded");int part=age<810?0:age<1320?1:age<1870?2:age<2220?3:4;long cue=Ms(me,"boarded")+part;
            if(!heard.TryGetValue("suit",out long suitWas)||suitWas!=cue){
                heard["suit"]=cue;sound.Play("suit_"+(part==0?"open":part==4?"core":"part")+(Name(me,"robot")=="astral"?"_astral":"_verdant"));
                if(part>0)VaultBuzz.Buzz(part==4?42:12);
            }
        }
        if(w["blasts"] is JArray blasts)foreach(var b in blasts){string key="b"+Ms(b,"at")+"/"+(int)Num(b,"x");if(!heard.ContainsKey(key)&&now-Ms(b,"at")<500){heard[key]=1;sound.Play("boom",Ear(me,b,yaw,24));}}
        if(w["guards"] is JArray guards)for(int i=0;i<guards.Count;i++){
            var g=guards[i];string mode=Name(g,"mode"),skill=Name(g,"skill"),title=i==1?"Obsidian":"Golden";var at=Ear(me,g,yaw,20);
            if(Name(g,"owner")!=""&&Changed("tier"+i,(long)Num(g,"tier"))&&now-Ms(g,"at")<3000&&mode=="rise"){
                sound.Play("roar");Announce(title+" · Tier "+(int)Num(g,"tier"),Who(Name(g,"owner"),"A runner")+" summoned "+(int)Num(g,"hp")+" HP · "+(Num(g,"side")==Num(me,"side")?"Friendly":"Rival"),i==1?"obsidian":"golden");
            }
            if(Changed("foot"+i,(long)Floor(Num(g,"steps")*2.1f/PI)))sound.Play("stomp",at);
            if(mode=="wind"&&Fresh2("wind"+i,Ms(g,"at"),now,900)&&skill!="")sound.Play(sound.Knows("windup_"+skill)?"windup_"+skill:"windup_titan",at);
            if(Fresh2("slam"+i,Ms(g,"slam"),now,900)&&at.gain>0){sound.Play(skill is "dimension" or "barrage"?"slam_rain":skill is "beam" or "blink"?"slam_beam":skill is "crystal" or "gravity"?"slam_crystal":"slam",at);if(at.far<7)VaultBuzz.Buzz(90);}
            if(Fresh2("ghit"+i,Ms(g,"hit"),now,900))sound.Play("hit_heavy",at);
            if(mode is "daze" or "dead"&&Changed("fall"+i,Ms(g,"at"))&&now-Ms(g,"at")<1200){
                sound.Play("crown");int lives=(int)Num(g,"lives"),share=lives>0?150:225;
                Announce(title+(lives>0?" down!":" defeated!"),trip?Who(Name(g,"by"),"Finisher")+" +"+share+" banked · +25 max HP · "+share+" in gems":lives>0?"300 gold in gems · "+lives+(lives==1?" life left":" lives left"):"450 gold in gems · Final drop","gold");
            }
        }
    }
    // What a new pick-up does (hud.js:112).
    static string Tip(string item,bool ride)=>item switch{"mine"=>"Deploy ahead · armed after landing","net"=>"Catches friends and rivals for 3s","spear"=>"Throw · Aim for 1s before launch","hammer"=>"7 hits · Tap Rush and aim for 1s","bomb"=>"50 damage · 4.2 m blast","hook"=>"Aim and grapple","medkit"=>"Deploy a 10s healing field","rocket"=>ride?"Ride for 4s · Jump to hop off":"Leap up and forward",_=>"Tap Use"};
    static readonly string[] Distant={"pick","hit","swing","dash","bounce","slip"};
    bool Changed(string key,long value){if(!heard.TryGetValue(key,out long old)){heard[key]=value;return false;}if(old==value)return false;heard[key]=value;return true;}

    void Messages(JToken p,JToken w,long at,long wait,bool air,bool robot,float M,float D){
        float mid=paint.W/2,time=Time.unscaledTime;
        for(int i=0;i<feed.Count;i++){
            var k=feed[i];float f=(time-k.at)/2.85f;if(f>=1){feed.RemoveAt(i--);continue;}
            float a=f<.07f?f/.07f:f>.88f?(1-f)/.12f:1,dx=f<.07f&&!VaultOptions.Gentle?-22*(1-f/.07f):0,y=i*28f; // reduced motion: no slide (arcade.js:52)
            paint.Art(k.kind==1?"feed_win":k.kind==2?"feed_loss":"feed_plain",dx,y,a);
            float mw=paint.Width(k.left,11.5f);paint.Text(k.left,20+dx,123.8f+y,11.5f,new Color(1,1,1,a),0);paint.Text("KO",30+mw+dx,123.8f+y,10.5f,new Color(1,.6f,.5f,a),0);paint.Text(k.right,52+mw+dx,123.8f+y,11.5f,new Color(1,1,1,a),0);
        }
        paint.Over();
        float b=time-bannerAt;
        if(b<3.1f){
            float t=VaultOptions.Gentle?1:Clamp01(b/.45f),grow=1+.35f*Pow(1-t,3)*Cos(t*4),a=Min(1,t*2.5f),y=BannerY;
            if(bannerTone is "golden" or "obsidian"){float bw=Max(paint.Width(banner,27),paint.Width(bannerSub,15.2f,0))+72;paint.Put("banner_"+bannerTone,mid-bw/2,y-24,bw,70,a);}
            float size=(bannerTone is "golden" or "obsidian"?27:45.5f)*grow;float fit=Min(1,(paint.W-250)/paint.Width(banner,size));
            paint.Text(banner,mid,y,size*fit,Alpha(bannerTone switch{"gold"=>Hex(0xffd45e),"red"=>Hex(0xff8261),"golden"=>Hex(0xffd56f),"obsidian"=>Hex(0xcf9aff),_=>White},a));
            paint.Text(bannerSub,mid,y+30,15.2f,Alpha(Pale,a),1,0);
        }else if(time-noteAt<2.3f){float w0=paint.Width(note,12,0)+30;paint.Pill("note",mid-w0/2-6,102,w0+12,45);paint.Text(note,mid,124.5f,12,Hex(0xffe6a3),1,0);} // hidden while a banner shows, as the web's output (style.css:191)
        float g=(time-gainShown)/1.3f;
        if(g<1&&gainGold>0){
            float k=g<.18f?Lerp(.6f,1.14f,g/.18f):g<.3f?Lerp(1.14f,1,(g-.18f)/.12f):1,y=g<.18f?24*(1-g/.18f):g>.3f?-34*(g-.3f)/.7f:0,a=g<.18f?g/.18f:g>.75f?(1-g)/.25f:1;
            paint.Text("+"+Count(gainGold),mid,196+(paint.H-390)/2+y,50.6f*k,Alpha(Amber,a));
        }
        int idle=Yes(w,"idleLimit")?Secs((Ms(p,"activeAt")>0?Ms(p,"activeAt"):roundStart)+(long)Num(w,"idleLimit")-at):99;
        if(idle<=10&&!Yes(p,"out")&&!Yes(p,"departed")){string say="Move or act to stay · "+Max(0,idle)+"s";float iw=paint.Width(say,14)+30,iy=paint.H*.32f;paint.Pill("hunted",mid-iw/2,iy,iw,34,1,.3f);paint.Text(say,mid,iy+17,14,Hex(0xfff0c0));} // top:32% (style.css:427)
        string hint=Hint(p,w,at,wait,air,robot);
        if(hint!=""&&!(Ms(p,"assembleUntil")>at)){float hw=paint.Width(hint,10.3f,0)+28,x=369.3f+M;paint.Pill("hint",x-hw/2,288.6f+D,hw,24.6f);paint.Text(hint,x,301+D,10.3f,Pale,1,0);}
    }
    static Color Alpha(Color c,float a){c.a*=a;return c;}

    string Hint(JToken p,JToken w,long at,long wait,bool air,bool robot){
        bool mouse=!Touches,locked=Cursor.lockState==CursorLockMode.Locked;string item=Name(p,"item"),own=link.id;
        if(wait>0)return (mouse?locked?"Left click punches · Right click uses items · ":"Click to aim with the mouse · ":"Drag to look around · ")+Secs(wait);
        if(DockFor(p,w,at)!=null)return "Board your robot · "+(mouse?"Press E":"Tap Board");
        if(robot)return (Name(p,"robot")=="astral"?"Gravity + Plasma":"Quake + Thorns")+" · "+(mouse?"Shift to exit":"Tap Exit");
        if(w["sites"] is JArray sites)foreach(var s in sites)if(Away(p,s)<4&&Num(s,"hp")>0){
            int type=(int)Num(s,"type");if(type<2)return "Break the crystal to claim this robot";
            bool did=false;if(w["summoners"] is JArray all&&3-type<all.Count&&all[3-type] is JArray who)foreach(var q in who)did|=(string)q==own;
            return did?"You already summoned here":"Break the crystal to summon a Guardian";
        }
        int near=Near(p,springSpots,3.5f);JToken pad=near>=0&&w["springs"] is JArray springs&&near<springs.Count&&springs[near].Type==JTokenType.Object?springs[near]:null;
        bool mine=pad!=null&&Name(pad,"owner")==own,hurt=Num(p,"hp")<FullHP(p),healing=Yes(p,"healing");
        if(mine&&at<Ms(pad,"sealed")+SpringHold)return (!hurt?"Full HP":healing?"Healing +30 HP/s":"Pause attacks to heal")+" · Exit in "+Secs(Ms(pad,"sealed")+SpringHold-at)+"s";
        if(Yes(p,"returnTrip"))return "Returning to the court";
        if(Ms(p,"netUntil")>at)return "Caught · Move inside the net · "+Secs(Ms(p,"netUntil")-at)+"s";
        if(p["dive"] is JObject dive)return Yes(dive,"land")?"":"Aim at the ground · Look down for a closer hit";
        if(Yes(p,"throwAt"))return "Aim · Spear launches automatically";
        if(Yes(p,"rushDue"))return "Aim · Bull rush launches automatically";
        if(Yes(w,"chargedGear")&&Yes(p,"charge")&&item is "spear" or "hammer"&&!Yes(p,"crown")&&Yes(p,"charge"))return at-Ms(p,"charge")>=1000?"Release to smash":"Hold for a charged strike";
        if(Ms(p,"rocketUntil")>at)return "Rocket · "+Secs(Ms(p,"rocketUntil")-at)+"s · Steer with "+(mouse?"WASD":"the stick");
        if(Yes(p,"pour"))return "Banking…";
        if(Ms(p,"stun")>at)return Ms(p,"pinned")>at-2000?"Pinned · "+Secs(Ms(p,"stun")-at)+"s":"";
        if(Near(p,launchSpots,1.48f)>=0&&!air)return "Cannon · Tap Launch to fly back to the bank";
        if(rescueNear)return "Tap Revive to help your teammate";
        if(Ms(p,"counter")>at)return "Parried! Tap Counter";
        if(w["drop"] is JObject drop&&Away(p,dropSpots[(int)Num(drop,"i")])<2.1f)return at<Ms(drop,"at")+2500?"Supply drop incoming":Yes(drop,"contested")?"Contested · clear the circle":"Hold for "+(Yes(w,"expedition")?150:100)+" gold · "+(int)(Num(drop,"progress")/20)+"%";
        if(Yes(p,"wall"))return "Wall run · jump to break away";
        if(Near(p,gateSpots,3.4f)>=0&&!(Ms(p,"warp")>at-3000))return "Slide into the violet ring";
        var g=NearGuard(w,p);
        if(g!=null&&Name(g,"mode")=="wind"&&Name(g,"target")==own&&Aimed(g,p,.6f))return Cue.TryGetValue(Name(g,"skill"),out var cue)?cue:"Dodge!";
        if(g!=null&&Name(g,"mode")=="rest"&&(g["side"]==null||Num(g,"side",-1)!=Num(p,"side"))&&Away(p,g)<4)return "Smash it now!";
        if(mine)return healing?"Spring · +30 HP/s":"Spring reserved · Stay out of combat";
        if(pad!=null&&Name(pad,"owner")!="")return "Spring occupied · Move around";
        if(w["stations"] is JArray fields)foreach(var s in fields)if(at>=Ms(s,"active")&&at<Ms(s,"until")&&Away(p,s)<3.4f&&(Name(s,"by")==own||Yes(lobby,"team")&&Num(s,"side")==Num(p,"side")))return "Healing field · "+Secs(Ms(s,"until")-at)+"s";
        if(pad!=null&&Ms(pad,"until")>at)return "Spring recharging · "+Secs(Ms(pad,"until")-at)+"s";
        if(Near(p,springSpots,1.85f)>=0&&hurt&&!air)return healing?"Healing · +30 HP/s":"Stay out of combat to heal";
        if(Num(p,"hp",100)<=.3f*FullHP(p))return item=="medkit"?"Low health! Tap Deploy":"Low health! Find a green + on the radar";
        if(Name(w,"wanted")==own)return "60 gold bounty on you!";
        if(Yes(p,"crown"))return "Bank the crown";
        int bag=Haul(p);
        return bag>=200?"Full sack! Bank now for ×1.5":bag>=100?"Bank now for ×1.25, or push to 200":at-roundStart<9000?"Follow the gold arrow · claim 250 gold":"";
    }
}
