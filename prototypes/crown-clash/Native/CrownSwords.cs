#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyStage {
    // Pooled under the stage so changing tables also releases the volley and its materials.
    sealed class SkyBlade {
        public Transform sword,trail,spark;
        public Renderer jewel,streak;
    }
    Transform volleyRoot;
    SkyBlade[] fan;
    readonly Color[] aura={Color.white,new Color(.25f,.94f,1),new Color(1,.47f,.13f),new Color(.74f,.54f,1)};
    SkyBlade MakeSword(){
        var sword=Blade();
        sword.SetParent(volleyRoot,false);
        var gem=Panel(0,0,0,.105f,.105f,brass);
        gem.SetParent(sword,false);
        gem.localPosition=new Vector3(0,.48f,-.075f);
        gem.localRotation=Quaternion.Euler(0,0,45);
        var trail=Panel(0,0,0,.02f,1,brass);
        trail.SetParent(volleyRoot,false);
        var spark=Burst();
        spark.SetParent(volleyRoot,false);
        return new SkyBlade{sword=sword,trail=trail,spark=spark,jewel=gem.GetComponent<Renderer>(),streak=trail.GetComponent<Renderer>()};
    }
    internal void ClearVolley(){
        if(volleyRoot&&volleyRoot.gameObject.activeSelf)volleyRoot.gameObject.SetActive(false);
    }
    internal void DrawVolley(CrownVolley motion,Vector3 victim,float scale,int tier){
        if(!volleyRoot){
            volleyRoot=new GameObject("Sky swords").transform;
            volleyRoot.SetParent(set,false);
            fan=new SkyBlade[10];
        }
        if(!volleyRoot.gameObject.activeSelf)volleyRoot.gameObject.SetActive(true);
        Color color=aura[tier];
        if(!finishes.TryGetValue(color,out var glow)){
            glow=new Material(shader){color=color};
            glow.SetFloat("_Polish",.8f);
            finishes.Add(color,glow);
        }
        var target=victim+new Vector3(0,.78f*scale,-1.48f);
        for(int i=0;i<fan.Length;i++){
            bool main=i==motion.count;
            if(i>motion.count){
                if(fan[i]!=null){
                    fan[i].sword.gameObject.SetActive(false);
                    fan[i].trail.gameObject.SetActive(false);
                    fan[i].spark.gameObject.SetActive(false);
                }
                continue;
            }
            var part=fan[i]??(fan[i]=MakeSword());
            float u=main?0:motion.Spread(i);
            float fly=main?motion.Dive:motion.Flight(u);
            float size=main?1.31f*motion.Summon*(1-motion.Recovery):.62f*motion.Draw(u);
            var start=new Vector3(u*4.15f,main?1.18f:1.49f-.47f*u*u,main?-1.94f:-1.52f);
            var end=target+Vector3.right*(u*.39f*scale);
            end.z=start.z;
            var delta=end-start;
            float aim=Mathf.Atan2(delta.x,-delta.y)*Mathf.Rad2Deg;
            float rotation=Mathf.LerpAngle(main?-33:-16*u,aim,Mathf.SmoothStep(0,1,main?fly:fly*3));
            var tip=Vector3.Lerp(start,end,fly*fly);
            if(main)tip-=delta.normalized*(.35f*Mathf.Sin(fly*Mathf.PI));
            part.sword.gameObject.SetActive(size>.001f&&(main||fly<1));
            part.sword.localRotation=Quaternion.Euler(0,0,rotation);
            part.sword.position=tip+part.sword.up*(.25f*size);
            part.sword.localScale=Vector3.one*size;
            part.jewel.sharedMaterial=part.streak.sharedMaterial=glow;
            part.trail.gameObject.SetActive(fly>.15f&&fly<1);
            part.trail.position=(start+tip)*.5f+Vector3.forward*.1f;
            part.trail.localRotation=Quaternion.Euler(0,0,aim);
            part.trail.localScale=new Vector3(main?2.2f:1,(tip-start).magnitude,1);
            float pulse=main?motion.Recovery:motion.Spark(u);
            part.spark.gameObject.SetActive(pulse>0&&pulse<1);
            part.spark.position=end+Vector3.back*.12f;
            part.spark.localRotation=Quaternion.Euler(0,0,55*pulse);
            part.spark.localScale=Vector3.one*(main?1.15f+.27f*tier:.43f)*Mathf.Sin(Mathf.PI*pulse);
        }
    }
}
#endif
