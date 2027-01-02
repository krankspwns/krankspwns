using System.Collections;
using UnityEngine;

// Identical fixed lenses and poses for both URP profiles and the WebGL scenery pass.
public partial class Encounter
{
    [System.Serializable] class Lens {public string id;public float[] eye,aim;public float fov;}
    [System.Serializable] class Lenses {public Lens[] shots;}
    static Vector3 WorldPoint(float[] v)=>new Vector3(v[0],v[1],-v[2]);

    IEnumerator InspectWorld()
    {
        ResizeLab(1920,1080);
        var end=new WaitForEndOfFrame();
        foreach(var p in party)p.root.gameObject.SetActive(false);
        boss.root.gameObject.SetActive(false);
        if(Polished){
            fx.Clear();
            Shader.SetGlobalFloat("_RushTime",1);
            Shader.SetGlobalVector("_Runner",new Vector3(0,-20,0));
        }
        var shots=JsonUtility.FromJson<Lenses>(Resources.Load<TextAsset>("Lenses").text);
        foreach(var shot in shots.shots){
            view.fieldOfView=shot.fov;
            view.transform.position=WorldPoint(shot.eye);
            view.transform.LookAt(WorldPoint(shot.aim));
            if(Polished){fx.Begin();fx.Finish(view,0,1,high);}
            yield return null;yield return end;
            SaveLab(modeLab+"-"+shot.id);
        }
    }

    IEnumerator ActionReview()
    {
        ResizeLab(1280,720);
        var end=new WaitForEndOfFrame();
        Time.captureFramerate=60;
        int frames=0;
        for(int k=0;k<720;k++){
            int frame=k%240;
            if(frame==0)ResetFight();
            int scene=k/240;
            Vector3 input=frame<24?(center-start[0]).normalized:Vector3.zero;
            // Turn through the boss in the second sequence. The third dodges the slam.
            if(scene==1) orbit=Mathf.MoveTowardsAngle(orbit,135,110f/60);
            Advance(1f/60,input,frame==0?scene:-1,false,scene==2&&frame==181,frame>=30&&frame<146);
            var body=party[active].root.position+Vector3.up*.8f;
            var screen=view.WorldToViewportPoint(body);
            if(screen.z<=0 || screen.x<.06f || screen.x>.94f || screen.y<.08f || screen.y>.92f)
                throw new System.Exception("Player outside camera at "+k);
            if(frame==199 && (impact<=0 || hp!=(scene==2?100:75) || armor>=150))
                throw new System.Exception("Polished contact timing at "+k);
            yield return null; yield return end;
            if(k%2==0) SaveLab("captureAction"+(frames++).ToString("D4"),true);
            if(k==35 || k==180 || k==199 || k==207 || k==345 || k==679)SaveLab("action-"+k);
        }
        Debug.Log("Polished action passed");
    }
}
