#if UNITY_5_3_OR_NEWER
using UnityEngine;

// A single flat-shaded hexagonal bipyramid shared by the entire effect.
public sealed class CrownCrystal : MonoBehaviour {
    Mesh crystal;
    public Mesh Build(){
        var points=new Vector3[36];
        var indices=new int[36];
        Vector3 Rim(int side){
            float angle=side*Mathf.PI/3;
            return new Vector3(-.24f,Mathf.Cos(angle),Mathf.Sin(angle));
        }
        for(int i=0;i<6;i++){
            int j=i*6;
            points[j]=Vector3.right*.5f;
            points[j+1]=Rim(i);
            points[j+2]=Rim(i+1);
            points[j+3]=Vector3.left*.5f;
            points[j+4]=Rim(i+1);
            points[j+5]=Rim(i);
        }
        for(int i=0;i<indices.Length;i++)indices[i]=i;
        crystal=new Mesh{name="Crown ice",vertices=points,triangles=indices};
        crystal.RecalculateNormals();crystal.RecalculateBounds();
        return crystal;
    }
    void OnDestroy(){if(crystal)Destroy(crystal);}
}
#endif
