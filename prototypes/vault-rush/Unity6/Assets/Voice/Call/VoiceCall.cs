using System;
using System.Collections.Generic;
using UnityEngine;

// What the room's voice needs from an audio call. The LiveKit call lives in its own assembly,
// which only compiles when the LiveKit package resolves, so the game still builds without it.
public abstract class VoiceCall : MonoBehaviour
{
    // Set by the LiveKit assembly as it loads. Null when the package is missing.
    public static Func<GameObject,VoiceCall> Make;
    public enum Phase { Connecting, Live, Failed, Dropped, Closed }
    // Connecting until the room is joined and the microphone published, then Live.
    // Failed: it never got there. Dropped: the room went away afterwards.
    public Phase State { get; protected set; }
    readonly Queue<string> notes=new();
    // Short lines for the player, such as Reconnecting voice…, read on the main thread.
    public bool Said(out string note)=>notes.TryDequeue(out note);
    protected void Say(string note){notes.Enqueue(note);}
    // Joins with the server's grant and publishes the microphone.
    public abstract void Join(string url,string token);
    // The participant identities the game still allows (player id + ':' + session). Only they are played.
    public abstract void Allow(ICollection<string> identities);
    public abstract bool Muted { get; set; }
    // The local microphone is above the web's speaking threshold.
    public abstract bool Speaking { get; }
    // Leaves the room, stops the microphone and removes this component.
    public abstract void Close();
}
