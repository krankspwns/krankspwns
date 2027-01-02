#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using UnityEngine;

// Work prepared ahead of time. Everywhere else it runs on a worker thread. A browser player has no
// worker threads, and a Task.Run there never starts, so its jobs run between frames, one at a time.
public static class Later {
#if UNITY_WEBGL && !UNITY_EDITOR
    static readonly Queue<Action> jobs=new();
    sealed class Worker:MonoBehaviour {
        int rest;
        void Update(){
            if(jobs.Count==0||rest-->0)return;
            rest=2;
            jobs.Dequeue()();
        }
    }
    static Worker worker;
    public static Task<T> Run<T>(Func<T> job){
        if(!worker){
            var home=new GameObject("Later"){hideFlags=HideFlags.HideAndDontSave};
            UnityEngine.Object.DontDestroyOnLoad(home);worker=home.AddComponent<Worker>();
        }
        var done=new TaskCompletionSource<T>();
        jobs.Enqueue(()=>{try{done.SetResult(job());}catch(Exception e){done.SetException(e);}});
        return done.Task;
    }
#else
    public static Task<T> Run<T>(Func<T> job)=>Task.Run(job);
#endif
}
#endif
