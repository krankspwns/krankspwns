using System;

// Room seats may name any character the web catalog knows. Draw only models
// present in this player's converted roster.
partial class OfflineRoom {
    [UnityEngine.RuntimeInitializeOnLoadMethod(UnityEngine.RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void BindRoomCharacters()=>RoomLink.KnownCharacter=key=>Array.Exists(Roster,item=>item.id==key);
}
