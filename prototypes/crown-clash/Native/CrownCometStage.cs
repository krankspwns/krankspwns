#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyStage {
    sealed class CometRig {
        public Transform root,body,halo,flash,blast,echo;
        public Renderer shell,tail;
        public readonly Transform[] moons=new Transform[2],rocks=new Transform[10];
    }
    readonly CometRig[] comets=new CometRig[3];
    readonly Color[] starColors={Color.white,new Color(1,.36f,.05f),new Color(.12f,.68f,1),new Color(.87f,.23f,1)};
    CometRig BuildComet(){
        var r=new CometRig();
        Transform Root(string name,Transform parent){
            var t=new GameObject(name).transform;
            t.SetParent(parent,false);
            return t;
        }
        r.root=Root("Starfall",set);
        r.body=Root("Nucleus",r.root);
        Transform Orb(Transform parent,Vector3 pos,Vector3 size,Color color){
            var t=Part(PrimitiveType.Sphere,pos,size,color);
            t.SetParent(parent,false);
            return t;
        }
        foreach(var color in starColors)
            if(!finishes.ContainsKey(color))finishes.Add(color,new Material(shader){color=color});
        r.shell=Orb(r.body,Vector3.zero,.26f*Vector3.one,Color.white).GetComponent<Renderer>();
        Orb(r.body,Vector3.back*.085f,.16f*Vector3.one,Color.white);
        r.tail=Orb(r.body,Vector3.right*.44f,new Vector3(1,.19f,.12f),Color.white).GetComponent<Renderer>();
        Orb(r.body,new Vector3(.34f,0,-.07f),new Vector3(.78f,.07f,.045f),Color.white);
        r.halo=Root("Corona",r.body);
        for(int j=0;j<16;j++){
            float a=j*Mathf.PI/8;
            Orb(r.halo,new Vector3(.29f*Mathf.Cos(a),.09f*Mathf.Sin(a),.19f*Mathf.Sin(a)),Vector3.one*.032f,brass);
        }
        for(int j=0;j<2;j++)r.moons[j]=Orb(r.body,Vector3.zero,.082f*Vector3.one,Color.white);
        r.flash=Orb(r.root,Vector3.zero,Vector3.one,Color.white);
        r.blast=Burst();r.echo=Burst();
        r.blast.SetParent(r.root,false);r.echo.SetParent(r.root,false);
        for(int j=0;j<10;j++)r.rocks[j]=Orb(r.root,Vector3.zero,Vector3.one,j%2==0?brass:dark);
        return r;
    }
    internal void HideComet(int i){
        if(comets[i]?.root)comets[i].root.gameObject.SetActive(false);
    }
    internal void ClearComets(){for(int i=0;i<comets.Length;i++)HideComet(i);}
    internal void DrawComet(int i,CrownComet c,Vector3 seat,float scale){
        if(!comets[i]?.root)comets[i]=BuildComet();
        var r=comets[i];
        r.root.gameObject.SetActive(true);
        var hit=seat+new Vector3(0,.77f*scale,-1.75f);
        var path=new Vector3(seat.x>0?-6:6,1.96f,hit.z)-hit;
        r.root.position=hit;
        r.body.gameObject.SetActive(c.Flying);
        if(c.Flying){
            r.body.localPosition=path*(1-c.distance);
            r.body.localRotation=Quaternion.FromToRotation(Vector3.right,path);
            r.body.localScale=Vector3.one*(c.size*scale);
            r.shell.sharedMaterial=r.tail.sharedMaterial=finishes[starColors[c.tier]];
            r.halo.gameObject.SetActive(c.tier==3);
            r.halo.localRotation=Quaternion.Euler(0,0,c.progress*344);
            for(int j=0;j<2;j++){
                float a=c.progress*14+j*Mathf.PI;
                r.moons[j].localPosition=new Vector3(.36f*Mathf.Cos(a),(.23f+.12f*c.progress)*Mathf.Sin(a),-.09f);
                r.moons[j].localScale=Vector3.one*(c.tier==2?.14f:.082f);
            }
        }
        float t=c.sinceHit;
        r.flash.gameObject.SetActive(!c.Flying&&t<.20f);
        r.flash.localScale=Vector3.one*(scale*c.size*.31f*(1-Mathf.Clamp01(t/.2f)));
        r.blast.gameObject.SetActive(t>=0&&t<.54f);
        r.blast.localScale=Vector3.one*(scale*c.size*(.25f+Mathf.Clamp01(t/.54f)));
        r.echo.gameObject.SetActive(c.Supernova);
        r.echo.localRotation=Quaternion.Euler(0,0,22.5f);
        r.echo.localScale=Vector3.one*(scale*(.58f+2*Mathf.Clamp01((t-CrownComet.Echo)/.54f)));
        for(int j=0;j<r.rocks.Length;j++){
            var rock=r.rocks[j];
            rock.gameObject.SetActive(t>=0);
            if(t<0)continue;
            float a=j*2.4f;
            rock.localPosition=scale*t*new Vector3(1.8f*Mathf.Cos(a),1.3f+1.7f*Mathf.Sin(a)-3*t,-.4f);
            rock.localScale=Vector3.one*(scale*.085f*(1-t/1.3f));
        }
    }
}
#endif
