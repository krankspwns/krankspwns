using UnityEngine;
using static UnityEngine.Mathf;

public partial class Encounter
{
    // Time-based workloads, separate from E so its historic camera stays fixed.
    Lens[] tourShots;
    int tourIndex=-1, tourLeg;
    Vector3 tourAxis;
    void StartTour(char test)
    {
        ResetFight();
        tourShots ??= JsonUtility.FromJson<Lenses>(Resources.Load<TextAsset>("Lenses").text).shots;
        tourIndex=-1;
        foreach(var a in party)a.root.gameObject.SetActive(test!='V');
        boss.root.gameObject.SetActive(test!='V');
        if(test=='V')fx.Clear();
    }
    void Tour(char test,float elapsed,float dt)
    {
        if(test=='V'){
            // One complete gallery every 30 s, with two seconds of slow parallax per view (approximately).
            var shot=tourShots[FloorToInt(elapsed*tourShots.Length/30)%tourShots.Length];
            view.fieldOfView=shot.fov;
            view.transform.position=WorldPoint(shot.eye)+Vector3.right*.18f*Sin(elapsed*2);
            view.transform.LookAt(WorldPoint(shot.aim));
            Shader.SetGlobalFloat("_RushTime",elapsed);
            fx.Begin();fx.Finish(view,dt,elapsed,high);
            return;
        }
        float duration=test=='T'?15:5;
        int segment=FloorToInt(elapsed/duration);
        if(segment!=tourIndex){
            ResetFight();
            tourIndex=segment;tourLeg=0;
            tourAxis=new Vector3(segment%4==0||segment%4==3?1:-1,0,segment%4<2?-1:1);
        }
        var p=party[0].root.position;p.y=0;
        float phase=Repeat(elapsed,duration);
        if(test=='T'){
            float heading=Atan2(tourAxis.x,tourAxis.z)*Rad2Deg;
            orbit=MoveTowardsAngle(orbit,heading,110*dt);
            Vector3 goal=tourLeg==0?new Vector3(4,0,4*tourAxis.z):tourAxis*(tourLeg==1?10:31);
            Vector3 delta=goal-p;
            if(delta.magnitude<.18f)tourLeg++;
            Advance(dt,tourLeg>=3?Vector3.zero:delta.normalized,-1,false,false,false);
        }else{
            orbit=135*Ease(0,1.4f,phase)-135*Ease(3.6f,5,phase);
            Vector3 inward=center-p;inward.y=0;
            Advance(dt,phase<.4f?inward.normalized:Vector3.zero,-1,false,false,phase>.45f&&phase<2.1f);
        }
    }
}
