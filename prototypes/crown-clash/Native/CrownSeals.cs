#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Globalization;
using UnityEngine;

// The rune rings behind the winning hands and the light that joins them (src/showdown.js paintCardSeal and its fusion).
public sealed partial class PartyTable {
    sealed class SealLook {public string art;public Color c0,c1,core;}
    Dictionary<string,SealLook> sealLooks;
    SealLook SealOf(string style,int tier){
        if(sealLooks==null){
            sealLooks=new();
            foreach(var line in (Resources.Load<TextAsset>("Crown/Seals/seals")?.text??"").Split('\n')){
                var p=line.Trim().Split(' ');if(p.Length<9)continue;
                int N(int i)=>int.Parse(p[i],CultureInfo.InvariantCulture);
                sealLooks[p[0]]=new SealLook{art=p[1],c0=CrownSparks.C(N(2),N(3),N(4)),c1=CrownSparks.C(N(5),N(6),N(7)),core=CrownSparks.C(N(8))};
            }
        }
        return sealLooks.TryGetValue(style+"-"+tier,out var look)?look:null;
    }
    static readonly Vector2 Right=new(1,0),Down=new(0,1);
    void Seal(Vector2 at,float r,float turn,float open,float core,string style,int tier){
        var look=open>.01f?SealOf(style,tier):null;if(look==null)return;
        var S=Sparks;float rad=r*(.45f+.55f*Mathf.Min(1,open*1.35f)),a=Mathf.Min(1,open*1.6f);
        if(open>.2f){
            float ka=Mathf.Min(1,(open-.2f)/.5f);
            S.Radial(at,rad*.86f,rad*.67f,(0,look.core,a),(.12f,look.core,a),(.69f,look.c1,.42f*ka*a),(1,Color.black,0));
            S.Flush(false);
        }
        S.Radial(at,rad*1.45f,rad*1.15f,(0,Color.white,.55f*open*a),(.083f,Color.white,.55f*open*a),(.43f,look.c0,.6f*open*a),(.77f,look.c1,.28f*open*a),(1,Color.black,0));
        if(core>.02f){
            float rr=r*.26f*core*(1+.08f*Mathf.Sin(Time.unscaledTime*26))*.9f;
            S.Halo(at,Right,Down,rr*1.95f,rr*1.95f,look.c1,.47f*core);
            S.Radial(at,rr,rr,(0,Color.white,core),(.28f,look.c0,core),(.64f,look.c1,.8f*core),(1,look.c1,0));
        }
        S.Flush(true);
        float half=rad*100/84,c=Mathf.Cos(turn),s=Mathf.Sin(turn);
        var x=new Vector2(c,s*.78f)*half;var y=new Vector2(-s,c*.78f)*half;
        S.Stamp(at-x-y,at+x-y,at+x+y,at-x+y,Color.white,open*a);
        S.Flush(true,CrownArt("Seals/"+look.art+(rad>62?"-wide":"")));
    }
    // `since`: seconds since the verdict. One ring per winner opens first; joined winners then share a large one.
    void Seals(CrownShowdown fight,float since,float age,Func<int,(Vector2 at,float radius)> hand){
        if(fight.tier==0||reduce)return;
        float clock=Time.unscaledTime*3.2f;string style=fight.style;int tier=fight.tier,i=0;
        bool joined=rowShow.fuse-rowShow.turned>Charging+.01f;
        float e=Mathf.Clamp01(since/.44f);e=e*e*(3-2*e);
        float k=(since-Charging)/(Merging-Charging),open=joined?Mathf.Clamp01(1-Mathf.Max(0,(k-.5f)/.38f)):Mathf.Clamp01(1-Mathf.Max(0,age-(style is "dragon" or "eagle" or "kitsune" or "wolf" or "cards" or "kraken" or "swords"?.25f:0))/.32f);
        if(open>0&&since>=0)sparksUnder+=()=>{
            int q=0;
            foreach(int seat in rowShow.strike.leaders){
                var h=hand(seat);Seal(h.at,h.radius,clock*(q++%2==0?1:-1),e*open,Mathf.Pow(e,1.3f)*open,style,tier);
            }
        };
        foreach(int seat in rowShow.strike.leaders){
            var h=hand(seat);if(sparks.Once("flare"+i++,since-.44f))sparks.Ring(h.at.x,h.at.y,h.radius*2.4f,SealOf(style,tier)?.c0??Color.white,420,5);
        }
        if(!joined)return;
        float big=Mathf.Clamp01(1-(since-(rowShow.fuse-rowShow.turned))/.42f);
        if(since>=Merging&&big>0)sparksUnder+=()=>Seal(new Vector2(422,168),tier==3?86:74,clock,big,0,style,tier);
    }
    // The glowing core and the cords that pull the winners into it.
    void FusionLight(float k,Vector2[] from,Vector2[] now,string style,int tier){
        bool three=tier==3;var middle=new Vector2(422,168);
        var c0=three?CrownSparks.C(210,145,255):CrownSparks.C(255,195,70);var c1=three?CrownSparks.C(115,225,255):CrownSparks.C(255,65,35);
        // FST.ringRot grows by .08+.24k at every 60 Hz frame of 1.34 seconds.
        float core=Mathf.Min(1,Mathf.Pow(k,1.15f)*1.12f),turn=80.4f*(.08f*k+.12f*k*k),link=k<.18f?k/.18f:k<.82f?1:Mathf.Max(0,1-(k-.82f)/.18f);
        sparksUnder+=()=>{
            var S=sparks;
            if(core>.02f){
                float r=(34+86*core)*(three?1.24f:1.04f);
                Seal(middle,r*.96f,turn*.55f,Mathf.Min(1,core*1.2f),0,style,tier);
                S.Radial(middle,r,r,(0,CrownSparks.C(255,255,245),.95f),(.36f,c0,.8f*core),(.75f,c1,.34f*core),(1,Color.black,0));
                S.Dashes(middle,r*.96f,turn,16,10,three?3.5f:2.6f,c0,.78f*core);
                if(three)S.Dashes(middle,r*1.28f,-turn*1.2f,10,8,2.4f,CrownSparks.C(140,235,255),.72f*core);
            }
            float seat=Mathf.Max(0,1-Mathf.Max(0,(k-.52f)/.34f));
            if(seat>.02f)for(int i=0;i<now.Length;i++)S.Cord(from[i],now[i],3,c0,.55f*seat,Color.white,.32f*seat);
            if(link>.02f)for(int i=0;i<(now.Length==2?1:now.Length);i++){
                var a=now[i];var b=now[(i+1)%now.Length];
                S.Stretch(a,b,9,c1,.36f*link);S.Stretch(a,b,2.6f,CrownSparks.C(255,250,230),.86f*link);
            }
            foreach(var p in now)S.Cord(p,middle,3+4.5f*k,c0,.78f,Color.white,.92f);
            S.Flush(true);
        };
        foreach(var p in now){
            if(UnityEngine.Random.value<.75f*Time.deltaTime*60)sparks.Drawn(p,middle,c0,c1);
            if(k>.3f&&UnityEngine.Random.value<(three?.52f:.3f)*Time.deltaTime*60/now.Length)sparks.Lightning(p.x,p.y,middle.x,middle.y,three?4.5f:3.2f,130,1,three?CrownSparks.C(190,235,255):CrownSparks.C(255,220,120));
        }
    }
    // A frame from export-fuse.cjs: its ends keep their shape, its middle stretches.
    void Framed(string key,Rect r,float designWidth,float designHeight,float cap,float alpha){
        var t=CrownArt("Strike/"+key);if(!t||Event.current.type!=EventType.Repaint)return;
        var old=GUI.color;GUI.color=new Color(1,1,1,alpha);
        float k=r.height/designHeight,edge=(40+cap)*k,u=(40+cap)/(designWidth+80);var all=new Rect(r.x-40*k,r.y-40*k,r.width+80*k,r.height+80*k);
        GUI.DrawTextureWithTexCoords(new Rect(all.x,all.y,edge,all.height),t,new Rect(0,0,u,1));
        GUI.DrawTextureWithTexCoords(new Rect(all.x+edge,all.y,all.width-2*edge,all.height),t,new Rect(u,0,1-2*u,1));
        GUI.DrawTextureWithTexCoords(new Rect(all.xMax-edge,all.y,edge,all.height),t,new Rect(1-u,0,u,1));
        GUI.color=old;
    }
}
#endif
