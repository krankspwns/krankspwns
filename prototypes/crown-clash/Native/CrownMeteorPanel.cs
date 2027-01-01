#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    Texture2D meteorSheet,meteorTrails;
    (int small,int giants,int impacts,int rings) meteorSample;
    void DrawMeteors(CrownShowdown show,float elapsed,int columns,float pitch){
        if(elapsed<0||elapsed>=CrownMeteors.Impact(show.tier)+1.3f+(show.targets.Length-1)*CrownMeteors.Interval)return;
        if(!meteorSheet)meteorSheet=Resources.Load<Texture2D>("Crown/meteors");
        if(!meteorTrails)meteorTrails=Resources.Load<Texture2D>("Crown/meteor-trails");
        if(!meteorSheet||!meteorTrails)return;
        // Keep the header controls and next-row button outside the shower.
        var board=GUI.matrix;GUI.matrix=board*Matrix4x4.Translate(new Vector3(0,64,0));
        var prior=GUI.color;
        for(int i=0;i<show.targets.Length;i++){
            var shower=new CrownMeteors(elapsed,show.tier,i,show.targets.Length,false);
            if(!shower.Visible)continue;
            int seat=show.targets[i];
            var target=new Vector2(StrikeSpots.X(seat,48+seat%columns*pitch+29+22*(show.cards[seat].Length-1)),StrikeSpots.Y(seat,342+seat/columns*112));
            for(int n=0;n<shower.Count;n++)DrawMeteor(shower,shower.At(n),target);
        }
        GUI.color=prior;
        GUI.matrix=board;
    }
    void MeteorLight(Vector2 center,float radius,Color tint,bool ring=false){
        GUI.color=tint;
        GUI.DrawTextureWithTexCoords(new Rect(center.x-radius,center.y-radius,2*radius,2*radius),
            meteorTrails,new Rect(ring?.25f:0,0,.25f,.25f));
    }
    void DrawMeteor(CrownMeteors shower,CrownMeteors.Rock rock,Vector2 target){
        float age=shower.age;
        if(age<rock.launch)return;
        int level=shower.tier;
        var hit=new Vector2(Mathf.Clamp(target.x+rock.x,20,1260),target.y+rock.y);
        Color fire=level==3?new Color(.8f,.34f,1):level==2?new Color(1,.25f,.2f):new Color(1,.5f,.16f);
        float t=age-rock.Hit;
        if(t<0){
            var dir=rock.giant&&!rock.final?new Vector2(-.45f,-.89f):new Vector2(target.x>640?-.62f:.62f,-.78f);
            var center=hit+dir*(800*rock.Remaining(age));
            if(center.y< -80||center.y>726||center.x< -80||center.x>1360)return;
            float angle=Mathf.Atan2(dir.y,dir.x)*Mathf.Rad2Deg;
            float stretch=(181+27*Mathf.Sin(age*12+rock.phase*40))/200;
            var saved=GUI.matrix;
            GUI.color=Color.white;
            GUI.matrix=saved*Matrix4x4.TRS(center,Quaternion.Euler(0,0,angle),Vector3.one*rock.size);
            GUI.DrawTextureWithTexCoords(new Rect(-26*stretch,-35,256*stretch,70),meteorTrails,new Rect(0,1-level*.25f,1,.25f));
            MeteorLight(Vector2.zero,47,fire);
            float spin=(age*4+rock.phase*24)*Mathf.Rad2Deg;
            GUI.matrix=saved*Matrix4x4.TRS(center,Quaternion.Euler(0,0,angle+spin),Vector3.one*rock.size);
            GUI.color=Color.white;
            int frame=rock.Frame(age);
            GUI.DrawTextureWithTexCoords(new Rect(-41,-82f/3,82,164f/3),meteorSheet,
                new Rect(frame%4*.25f,frame<4?.5f:0,.25f,.5f));
            GUI.matrix=saved;
            if(center.x>=0&&center.x<1280&&center.y>=0&&center.y<646){
                if(rock.giant)meteorSample.giants++;else meteorSample.small++;
            }
            return;
        }
        if(t>=(rock.giant?1.3f:.65f))return;
        if(rock.giant&&t<.42f)meteorSample.impacts++;
        if(t<.42f){
            fire.a=1-t/.42f;
            MeteorLight(hit,(35+125*t)*rock.size,fire);
            MeteorLight(hit,(21+60*t)*rock.size,new Color(1,.93f,.75f,fire.a));
        }
        if(rock.final){
            void Wave(float radius,float life,Color color){
                if(t>=life)return;
                color.a=1-t/life;
                MeteorLight(target,12+radius*t/life,color,true);
                meteorSample.rings++;
            }
            Wave(320+45*level,.54f,Color.white);
            Wave(220+35*level,.48f,level==3?new Color(.88f,.65f,1):Gold);
            if(level==3)Wave(440,.7f,Gold);
        }
        int count=rock.final?30+10*level:rock.giant?24:9;
        for(int j=0;j<count;j++){
            float a=j*2.39996f+rock.phase*8;
            float seed=Mathf.Repeat(j*.618f+rock.phase,1);
            float life=rock.giant?.7f+.6f*seed:.3f+.35f*seed;
            if(t>=life)continue;
            float speed=rock.giant?160+500*seed:60+180*seed;
            var p=hit+new Vector2(Mathf.Cos(a),Mathf.Sin(a))*(speed*t)+Vector2.up*((rock.giant?400:110)*t*t);
            var color=j%3==0?Gold:fire;
            color.a=1-t/life;
            MeteorLight(p,rock.giant?8:4,color);
        }
    }
}
#endif
