using UnityEngine;
using System.Collections.Generic;

// Explicit Resources material on every primitive, including dynamically spawned bases.
public sealed partial class PartyStage {
 readonly Shader shader=Resources.Load<Shader>("StageMetal");
 readonly Dictionary<Color,Material> finishes=new();
 readonly List<Transform> details=new();
 readonly Color brass=new Color(.98f,.67f,.24f),wood=new Color(.48f,.25f,.15f);
 readonly Color dark=new Color(.09f,.11f,.18f),glass=new Color(.12f,.35f,.46f);
 readonly bool train;
 readonly Color accent;
 readonly Transform set=new GameObject("Scenery").transform;
 Transform Part(PrimitiveType type,Vector3 p,Vector3 size,Color c){
    var o=GameObject.CreatePrimitive(type);
    Object.Destroy(o.GetComponent<Collider>());
    o.transform.SetParent(set,false);
    o.transform.localPosition=p;
    o.transform.localScale=size;
    if(!finishes.TryGetValue(c,out var mat)){
       mat=new Material(shader){color=c};
       mat.SetFloat("_Polish",c==brass ? .87f : .12f);
       finishes.Add(c,mat);
    }
    o.GetComponent<Renderer>().sharedMaterial=mat;
    return o.transform;
 }
 Transform Panel(float x,float y,float z,float w,float h,Color c)=>
    Part(PrimitiveType.Cube,new Vector3(x,y,z),new Vector3(w,h,.09f),c);
 public PartyStage(string game){
    if(!shader||!shader.isSupported)throw new System.InvalidOperationException("StageMetal unavailable");
    train=game=="last-train";
    accent=game switch {
       "last-train"=>new Color(.09f,.32f,.31f),
       "bridge"=>new Color(.09f,.35f,.26f),
       "last-laugh"=>new Color(.5f,.15f,.33f),
       "joker-bomb"=>new Color(.36f,.14f,.5f),
       "gallery"=>new Color(.36f,.17f,.15f),
       "grand-con"=>new Color(.12f,.24f,.39f),
       "museum-hide"=>new Color(.14f,.16f,.36f),
       _=>new Color(.18f,.21f,.46f)
    };
    Panel(0,1,4,20,6,dark);
    Panel(0,.22f,2.8f,20,.69f,train?wood:accent);
    for(int i=-3;i<=3;i++){
       float x=i*1.95f;
       Panel(x,1.44f,3.6f,1.81f,1.94f,train?wood:accent);
       Panel(x,1.44f,3.4f,1.68f,1.82f,train?glass:dark);
       if(train){
          Panel(x,1.28f,3.2f,1.65f,.04f,brass);
          Panel(x,1.44f,3.2f,.04f,1.82f,brass);
          Panel(x,.59f,2.6f,1.73f,.19f,wood);
       }else{
          var diamond=Panel(x,1.52f,3.1f,.88f,.88f,accent);
          diamond.localRotation=Quaternion.Euler(0,0,45);
          Panel(x,1.53f,3,.34f,.34f,brass).localRotation=diamond.localRotation;
       }
       float side=x+.975f;
       Panel(side,1.48f,2.7f,.105f,2.02f,brass);
       Panel(side,1.48f,2.5f,.054f,1.9f,wood);
       details.Add(Part(PrimitiveType.Sphere,new Vector3(side,2.1f,2.3f),Vector3.one*.14f,brass));
    }
    Panel(0,2.45f,2.1f,20,.05f,brass);
    Panel(0,.45f,2.1f,20,.05f,brass);
 }
 public void Base(Vector3 p,float scale){
    var kind=train?PrimitiveType.Cube:PrimitiveType.Cylinder;
    float h=train ? .085f : .045f;
    Part(kind,p-Vector3.up*.05f,new Vector3(1.71f*scale,h,1.48f),train?wood:brass);
    Part(kind,p-Vector3.up*.118f,new Vector3(1.82f*scale,h*.53f,1.55f),train?brass:accent);
    Part(PrimitiveType.Sphere,p+Vector3.back*.04f,new Vector3(.94f*scale,.035f,.54f),dark);
 }
 public void Animate(float time){
    for(int i=0;i<details.Count;i++)
       details[i].localScale=Vector3.one*(.15f+.012f*Mathf.Sin(time*2+i));
 }
 readonly List<Transform> swords=new();
 Transform Blade(){
    var pivot=new GameObject("Royal strike").transform;
    pivot.SetParent(set,false);
    void Piece(float y,float w,float h,Color color){
       var t=Panel(0,y,0,w,h,color);
       t.SetParent(pivot,false);
    }
    Piece(.08f,.089f,.66f,Color.white);
    Piece(.08f,.029f,.68f,brass);
    Piece(.48f,.38f,.077f,brass);
    Piece(.62f,.075f,.23f,wood);
    Piece(.77f,.12f,.09f,brass);
    return pivot;
 }
 readonly List<Transform> bursts=new();
 Transform Burst(){
    var pivot=new GameObject("Impact rays").transform;
    pivot.SetParent(set,false);
    for(int i=0;i<8;i++){
       var rotation=Quaternion.Euler(0,0,45*i);
       var ray=Panel(0,0,0,.046f,.23f,i%2==0?brass:Color.white);
       ray.SetParent(pivot,false);
       ray.localPosition=rotation*Vector3.up*.48f;
       ray.localRotation=rotation;
    }
    return pivot;
 }
 public void Strike(int[] hits,int[] champions,AvatarRig[] seats,float u,float scale){
    int count=hits==null||u>=1?0:hits.Length;
    while(swords.Count<count){swords.Add(Blade());bursts.Add(Burst());}
    bool directed=champions!=null&&champions.Length>0;
    int tier=directed?Mathf.Min(3,champions.Length):1;
    for(int i=0;i<swords.Count;i++){
       var blade=swords[i];
       var burst=bursts[i];
       burst.gameObject.SetActive(i<count&&directed&&u>=.47f&&u<.84f);
       blade.gameObject.SetActive(i<count);
       if(i>=count)continue;
       float down=Mathf.SmoothStep(0,1,u/.47f);
       float recover=Mathf.Clamp01((u-.5f)*2);
       var target=seats[hits[i]].root.position+Vector3.up*(.78f*scale)+Vector3.back*1.4f;
       var origin=directed?seats[champions[i%champions.Length]].root.position+Vector3.up*(1.25f*scale)+Vector3.back*1.4f:
          target+new Vector3(-1.45f,1.1f,0);
       float side=origin.x<target.x?1:-1;
       blade.position=Vector3.Lerp(origin,target,down)+Vector3.up*scale*(.85f*Mathf.Sin(down*Mathf.PI)+recover*.48f);
       blade.localRotation=Quaternion.Euler(0,0,side*(80-133*down+recover*34));
       blade.localScale=Vector3.one*(1-recover)*scale*(.9f+.15f*tier);
       float pulse=Mathf.Clamp01((u-.47f)/.37f);
       burst.position=target+Vector3.back*.12f;
       burst.localRotation=Quaternion.Euler(0,0,35*pulse);
       burst.localScale=Vector3.one*scale*(1+.25f*tier)*Mathf.Sin(pulse*Mathf.PI);
    }
 }
 // A game with a set of its own puts this one away.
 public void Show(bool on){if(set.gameObject.activeSelf!=on)set.gameObject.SetActive(on);}
 public void Dispose(){
    if(set)Object.Destroy(set.gameObject);
    foreach(var m in finishes.Values)Object.Destroy(m);
 }
}
