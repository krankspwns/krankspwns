#if UNITY_5_3_OR_NEWER
using UnityEngine;

// One material per room, shared by both framed prints.
public sealed class MuseumCanvas : MonoBehaviour {
    readonly Material[] prints=new Material[6];
    public void Frame(Transform panel,int room){
        if(!prints[room]){
            int index=MuseumFloor.Exhibit(MuseumWorld.Rooms[room].name);
            var atlas=Resources.Load<Texture2D>("Museum/exhibits");
            var shader=Resources.Load<Shader>("Museum/Canvas");
            if(!shader||!shader.isSupported||!atlas)return;
            prints[room]=new Material(shader){
                mainTexture=atlas,mainTextureScale=new Vector2(48/256f,43/256f),
                mainTextureOffset=new Vector2((index%4*64+8)/256f,1-(index/4*64+53)/256f)
            };
        }
        panel.GetComponent<Renderer>().sharedMaterial=prints[room];
    }
    public bool Ready(){
        foreach(var print in prints)if(!print||!print.mainTexture)return false;
        return true;
    }
    readonly System.Collections.Generic.Dictionary<Color,Material> clay=new();
    public Material VisitorFinish(Shader shader,Color tint){
        if(!clay.TryGetValue(tint,out var material)){
            material=new Material(shader){color=tint};
            clay.Add(tint,material);
        }
        return material;
    }
    void OnDestroy(){
        foreach(var print in prints)if(print)Destroy(print);
        foreach(var finish in clay.Values)if(finish)Destroy(finish);
    }
}
#endif
