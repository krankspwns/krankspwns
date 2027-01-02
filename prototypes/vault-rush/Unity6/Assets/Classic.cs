using UnityEngine;
using static UnityEngine.Mathf;

public partial class Encounter
{
    // Keep the Mac's original matched scene available for every legacy benchmark.
    static bool Classic => Polished || !LabMode || modeLab=="inspectOld" || modeLab=="captureWalk" || modeLab=="captureClassic" || modeLab=="classic";
    [System.Serializable] struct Solid { public float x,z,ux,uz,r,h; }
    [System.Serializable] class Obstacles { public Solid[] solids; }
    Solid[] solids,solidsHome;
    VaultModel classicMap;
    int[] dealtIslands;
    float orbit;
    bool overview;

    void LoadClassic()
    {
        var classic=classicMap??=new VaultModel("classic");
        solids=JsonUtility.FromJson<Obstacles>(Resources.Load<TextAsset>("Obstacles").text).solids;
        solidsHome=(Solid[])solids.Clone();
        var sky=new Material(Resources.Load<Shader>("Archipelago"));
        var panorama=Resources.Load<Texture2D>("Horizon");
        if (!panorama) throw new System.InvalidOperationException("Horizon.jpg must import as a 2D texture, not a cubemap.");
        panorama.wrapModeU=TextureWrapMode.Repeat;
        panorama.wrapModeV=TextureWrapMode.Clamp;
        sky.SetTexture("_Sky",panorama);
        RenderSettings.skybox=sky;
        Shader.SetGlobalTexture("_VaultHorizon",panorama);
        view.clearFlags=CameraClearFlags.Skybox;
        view.farClipPlane=300;
        if(HdOn)LoadHd(classic);
        else if(Online)classicLooks=new HdMap(presentationOnly:true);
    }

    // Each match deals the four islands to different corners. Their solid parts go with them, on either map.
    void DealIslands(int[] tricks)
    {
        if(tricks==null||tricks.Length!=4||dealtIslands!=null&&System.Linq.Enumerable.SequenceEqual(tricks,dealtIslands))return;
        dealtIslands=tricks;
        if(hd==null)classicMap?.Deal(tricks);
        for(int i=0;i<solids.Length;i++){
            var o=solidsHome[i];int kind=VaultModel.IslandOf(o.x,o.z),turns=kind<0?0:(System.Array.IndexOf(tricks,kind)-kind+4)%4;
            for(;turns>0;turns--){(o.x,o.z)=(-o.z,o.x);(o.ux,o.uz)=(-o.uz,o.ux);}
            solids[i]=o;
        }
    }

    // Map 43. Geometry is mirrored in Z going from Three to Unity.
    static bool Inside(Vector3 p)
    {
        float x=Abs(p.x), z=Abs(p.z), along=(x+z)*.70710678f;
        return x*x+z*z<=28.6f*28.6f ||
            (along>=27 && along<=36 && Abs(x-z)*.70710678f<=5.15f) ||
            (x-31)*(x-31)+(z-31)*(z-31)<=10.9f*10.9f;
    }

    // Rest-pose soles are at local Y=0. Bridge trim is 0.018 above the deck,
    // island pads are 0.016 above their dais. Keep legacy lab poses independent.
    static float ClassicFootY(Vector3 p) => Ground(p)+.018f;

    static float Ground(Vector3 p)
    {
        float x=Abs(p.x), z=Abs(p.z);
        if (x>22 && z>22)
        {
            float dais=4.12f-new Vector2(x-31,z-31).magnitude;
            float lookout=4.9f-new Vector2(x-38.9f,z-38.9f).magnitude;
            return Max(Clamp(dais/.3f,0,6),Clamp(lookout/.3f,0,10))*.16f;
        }
        if (new Vector2(Max(x,z)-14,Min(x,z)).sqrMagnitude<1.44f*1.44f) return 1;
        if (p.z<=17.4f) return 0;
        float d=8.6f-new Vector2(Max(0,x-3),Max(0,26-p.z)).magnitude;
        return .5f*(Clamp(d,0,2.8f)+Clamp(d-4.4f,0,2.8f));
    }

    Vector3 Constrain(Vector3 previous, Vector3 next)
    {
        previous.y=next.y=0;
        if (next.sqrMagnitude<144) return next;
        foreach (var o in solids)
        {
            float x=next.x-o.x,z=-next.z-o.z;
            if (Abs(x)>2.7f || Abs(z)>2.7f || height>=o.h) continue;
            if (o.ux!=0 || o.uz!=0)
            {
                float u=x*o.ux+z*o.uz,v=z*o.ux-x*o.uz;
                float a=u-Clamp(u,-2.05f,2.05f),b=v-Clamp(v,-.575f,.575f);
                if (a==0 && b==0)
                {
                    float shift=(v<0?-.91f:.91f)-v;
                    next.x-=o.uz*shift;
                    next.z-=o.ux*shift;
                    continue;
                }
                x=a*o.ux-b*o.uz;
                z=a*o.uz+b*o.ux;
            }
            float dist=Sqrt(x*x+z*z),range=o.r+.33f;
            if (dist>=range) continue;
            next+=dist<.00001f ? Vector3.right*range : new Vector3(x,0,-z)*(range/dist-1);
        }
        if (Inside(next)) return next;
        if (Polished)
        {
            // Preserve the longitudinal component when brushing a diagonal rail.
            Vector3 axis=new Vector3(Sign(next.x),0,Sign(next.z))*.70710678f;
            float along=Vector3.Dot(next,axis);
            if(along>=27 && along<=36){
                Vector3 side=new Vector3(axis.z,0,-axis.x);
                return axis*along+side*Clamp(Vector3.Dot(next,side),-5.149f,5.149f);
            }
            var origin=along>36?new Vector3(Sign(next.x)*31,0,Sign(next.z)*31):Vector3.zero;
            Vector3 edge=origin+Vector3.ClampMagnitude(next-origin,along>36?10.899f:28.599f);
            if(Inside(edge)&&(edge-previous).sqrMagnitude<.35f)return edge;
        }
        var slide=new Vector3(next.x,0,previous.z);
        if (Inside(slide)) return slide;
        slide=new Vector3(previous.x,0,next.z);
        return Inside(slide)?slide:previous;
    }

    void FollowClassic(Vector3 p,float dt)
    {
        if (overview)
        {
            ShowMap();
            return;
        }
        float travel=SmoothStep(0,1,InverseLerp(3,10,p.magnitude));
        var target=Vector3.Lerp(new Vector3(0,2.02f,0)+(p-start[0])*.45f,p,travel);
        target.y=Ground(p)+Lerp(2.02f,1.25f,travel);
        var offset=Vector3.Lerp(new Vector3(0,2.58f,-13.4f),new Vector3(0,4.6f,-7.4f),travel);
        view.fieldOfView=Lerp(27,53,travel);
        view.transform.position=Vector3.Lerp(view.transform.position,target+Quaternion.Euler(0,orbit,0)*offset,1-Exp(-9*dt));
        view.transform.LookAt(target);
    }

    // Called by the automated capture before saving the island views.
    void VerifyCrossings()
    {
        foreach (int x in new[]{-1,1}) foreach (int z in new[]{-1,1})
        {
            Vector3 axis=new Vector3(x,0,z);
            Vector3 at=axis*9;
            for(int i=1;i<=220;i++)
            {
                var next=at+axis*.1f;
                at=Constrain(at,next);
                if(!Inside(at)) throw new System.Exception("Left Classic map");
            }
            if((at-axis*31).magnitude>.2f || Abs(Ground(at)-.96f)>.01f)
                throw new System.Exception("Blocked bridge "+axis);
        }
        if(Abs(Ground(Vector3.forward*26)-2.8f)>.01f) throw new System.Exception("Vault stair height");
        Debug.Log("Classic map crossings and vault height passed");
    }

    void ShowMap()
    {
        if(Polished){
            float aspect=Max(.45f,view.aspect);
            float fov=2*Atan(Max(.435f,.56f/aspect))*Rad2Deg;
            view.fieldOfView=fov;
            view.transform.position=new Vector3(0,95,-80);
            view.transform.LookAt(new Vector3(0,-6,0));
            return;
        }
        view.fieldOfView=44;
        view.transform.position=new Vector3(0,100,-83);
        view.transform.LookAt(new Vector3(0,-8,0));
    }
}
