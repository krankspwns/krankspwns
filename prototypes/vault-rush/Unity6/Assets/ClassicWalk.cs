using System.Collections;
using UnityEngine;

public partial class Encounter
{
    // Capture the actual controller and chase camera, with one reset per approach.
    IEnumerator WalkClassic()
    {
        const int fps=30;
        const float dt=1f/fps;
        Time.captureFramerate=fps;
        ResizeLab(1280,720);
        var end=new WaitForEndOfFrame();
        VerifyCrossings();
        int frame=0;
        foreach (var corner in new Vector3[]{new(1,0,-1),new(-1,0,-1),new(-1,0,1),new(1,0,1)})
        {
            VerifyBridgeEdges(corner.normalized);
            ResetFight();
            float heading=Mathf.Atan2(corner.x,corner.z)*Mathf.Rad2Deg;
            var player=party[0].root;
            // Steer clear of the Guardian before joining each diagonal.
            Vector3[] route={new Vector3(4,0,4*corner.z),corner*10,corner*31};
            int leg=0,blocked=0;
            float rise=0;
            for(int tick=0;tick<12*fps;tick++)
            {
                // Apply the same maximum orbit speed as Q/E instead of snapping 135 degrees.
                orbit=Mathf.MoveTowardsAngle(orbit,heading,110*dt);
                var old=player.position;
                var flat=new Vector3(old.x,0,old.z);
                if(leg<route.Length && Vector3.Distance(flat,route[leg])<.12f)leg++;
                var input=leg<route.Length?(route[leg]-flat).normalized:Vector3.zero;
                Advance(dt,input,-1,false,false,false);
                if(!Inside(player.position)) throw new System.Exception("Outside Classic bounds");
                if(input.sqrMagnitude>0 && (player.position-old).sqrMagnitude<.000001f)blocked++;
                rise=Mathf.Max(rise,Mathf.Abs(player.position.y-old.y));
                yield return null;
                yield return end;
                if(frame==0)Debug.Log($"Classic first walk frame {Time.realtimeSinceStartup:F3}s");
                SaveLab("captureWalk"+(frame++).ToString("D4"),true);
            }
            Debug.Log($"Walk {corner} end={player.position} legs={leg} stationaryTicks={blocked} maxStep={rise:F3}");
            if(leg!=route.Length || blocked>0 || Mathf.Abs(player.position.y-.976f)>.01f)throw new System.Exception("Failed island approach "+corner);
        }
        Debug.Log("Classic walk passed");
    }

    void VerifyBridgeEdges(Vector3 axis)
    {
        Vector3 side=new Vector3(axis.z,0,-axis.x);
        foreach (int sign in new[]{-1,1})
        {
            Vector3 at=axis*31;
            for(int i=0;i<45;i++){
                at=Constrain(at,at+side*(.16667f*sign));
                if(!Inside(at))throw new System.Exception("Bridge edge escape");
            }
            float before=Vector3.Dot(at,side)*sign;
            for(int i=0;i<12;i++)at=Constrain(at,at-side*(.16667f*sign));
            if(before<4.8f || Vector3.Dot(at,side)*sign>before-1.8f)
                throw new System.Exception("Bridge edge return failed");
        }
    }
}
