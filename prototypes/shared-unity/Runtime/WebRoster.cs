#if UNITY_WEBGL && !UNITY_EDITOR
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Networking;

// Keep the previous view until every actor in the next packet can be constructed.
public sealed partial class PartyTable {
    internal static readonly Dictionary<string,byte[]> WebModels=new();
    readonly HashSet<string> fetching=new();
    bool ModelsReady(string[] actors){
        if(actors==null)return true;
        bool ready=true;
        foreach(string id in actors){
            if(WebModels.ContainsKey(id))continue;
            ready=false;
            if(fetching.Add(id))StartCoroutine(FetchModel(id));
        }
        return ready;
    }
    System.Collections.IEnumerator FetchModel(string id){
        string url=Application.streamingAssetsPath+"/Roster/"+Uri.EscapeDataString(id)+".bytes";
        for(int attempt=0;attempt<3;attempt++){
            using(var request=UnityWebRequest.Get(url)){
                request.timeout=20;
                yield return request.SendWebRequest();
                if(request.result==UnityWebRequest.Result.Success){
                    WebModels[id]=request.downloadHandler.data;
                    fetching.Remove(id);
                    yield break;
                }
            }
            yield return new WaitForSecondsRealtime(1+attempt);
        }
        error="Could not load a character. Reload to reconnect.";
    }
}
#endif
