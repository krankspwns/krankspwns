#if UNITY_5_3_OR_NEWER
using UnityEngine;
public sealed partial class PartyStage {
    // Puts the 3D attack pieces where only the table's own camera sees them.
    internal void StrikeLayer(int layer){
        void Move(Transform root){
            if(!root||!root.gameObject.activeSelf)return;
            foreach(var part in root.GetComponentsInChildren<Transform>(true))part.gameObject.layer=layer;
        }
        foreach(var c in comets)if(c!=null)Move(c.root);
        Move(hammerRoot);Move(iceRoot);Move(artillery);Move(fleet);Move(volleyRoot);
    }
}
#endif
