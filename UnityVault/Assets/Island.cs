using System.Runtime.InteropServices;
using UnityEngine;

// Unity renders the unarmed view model. The arena and equipped items remain
// in the shared client until their materials and effects can be ported.
public class Island : MonoBehaviour {
    [DllImport("__Internal")] static extern int VaultHands([Out] float[] matrices);
    [DllImport("__Internal")] static extern void VaultMesh(int index, [Out] Vector3[] points, [Out] Vector3[] normals, [Out] int[] triangles);
    const int MaxParts=8, Stride=19;
    readonly float[] frame=new float[1+MaxParts*Stride];
    readonly Mesh[] parts=new Mesh[MaxParts];
    readonly int[] ids=new int[MaxParts];
    Camera cam;
    Material surface;

    void Start(){
        cam=gameObject.AddComponent<Camera>();
        cam.clearFlags=CameraClearFlags.SolidColor;
        cam.backgroundColor=Color.clear;
        cam.nearClipPlane=.06f;
        cam.farClipPlane=3;
        cam.allowHDR=false;
        cam.allowMSAA=false;
        surface=new Material(Resources.Load<Shader>("Daylight"));
        surface.SetColor("_Tint",new Color(.95f,.94f,1));
    }

    void Update(){
#if UNITY_WEBGL && !UNITY_EDITOR
        int count=VaultHands(frame);
        if(count<=0)return;
        cam.fieldOfView=frame[0];
        for(int i=0;i<count;i++){
            int k=1+i*Stride;
            int id=(int)frame[k];
            if(parts[i]==null||ids[i]!=id){
                if(parts[i]!=null)Destroy(parts[i]);
                ids[i]=id;
                var vertices=new Vector3[(int)frame[k+1]];
                var normals=new Vector3[vertices.Length];
                var triangles=new int[(int)frame[k+2]];
                VaultMesh(i,vertices,normals,triangles);
                parts[i]=new Mesh{vertices=vertices,normals=normals,triangles=triangles};
            }
            Matrix4x4 pose=new Matrix4x4();
            // Three looks down negative Z. Unity looks down positive Z.
            for(int j=0;j<16;j++)pose[j]=frame[k+3+j]*(j%4==2?-1:1);
            Graphics.DrawMesh(parts[i],pose,surface,0,cam);
        }
#endif
    }
}
