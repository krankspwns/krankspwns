#if UNITY_5_3_OR_NEWER
using UnityEngine;
using System.Collections.Generic;

// How the arena shows a round's surprise: darkness, ice, pies from the roof,
// a wider view at speed, and the card that announces it.
public sealed partial class PartyTable {
    const float Sight=4.2f,DropFrom=13;
    static readonly Color[] BombCream={Color.white,new Color(.95f,.8f,.55f)};
    static readonly int NightSpot=Shader.PropertyToID("_NightSpot"),NightFloor=Shader.PropertyToID("_NightFloor");
    readonly List<Renderer> bombShadows=new();
    Material bombIcePaint;
    Transform bombIce;
    float bombNight,bombPulseAt;
    Color bombSky;
    void DrawTwist(float dt){
        var m=bomb.match;string twist=m.phase=="finished"?"":m.twist;
        // The lights go down while the card is up, and come back when the round is won.
        bool dark=twist=="dark"&&m.phase!="roundEnd";
        if(bombNight==0)bombSky=bombCam.backgroundColor;
        bombNight=reduce?dark?1:0:Mathf.MoveTowards(bombNight,dark?1:0,dt*1.2f);
        if(bombNight>0){
            // Only what is near you is lit, and the rest is as good as black. From the stands the whole ring is dim.
            float floor=Mathf.Lerp(1,bomb.Me.alive?.002f:.1f,bombNight);
            var w=bombRoot.TransformPoint(runners[bomb.me].Position);
            Shader.SetGlobalVector(NightSpot,new Vector4(w.x,w.y,w.z,bomb.Me.alive?Sight:3));Shader.SetGlobalFloat(NightFloor,floor);
            Shader.EnableKeyword("PARTY_NIGHT");
            bombCam.backgroundColor=Color.Lerp(bombSky,bombSky*.02f,bombNight);
        }else if(Shader.IsKeywordEnabled("PARTY_NIGHT")){Shader.DisableKeyword("PARTY_NIGHT");bombCam.backgroundColor=bombSky;}
        // Ice over the sand, with the marks of skates.
        bool ice=twist=="ice";
        if(ice&&!bombIce)BuildIce();
        if(bombIce)bombIce.gameObject.SetActive(ice);
        bool riding=DrawTracks(twist=="tracks",dt);
        // A wider view makes speed feel faster.
        float wide=(riding||twist=="turbo"||twist=="ice")&&m.phase=="live"&&bomb.Me.alive&&!reduce?68:60;
        bombCam.fieldOfView=Mathf.MoveTowards(bombCam.fieldOfView,wide,dt*20);
        // A shadow grows where each pie from the roof will land.
        int n=0;long now=bomb.Now;
        foreach(var pie in m.pies){
            if(pie.by>=0||now>=pie.land)continue;
            if(n==bombShadows.Count)bombShadows.Add(BombGlow("Pie shadow",BombDisc,Vector3.zero,Color.black));
            var r=bombShadows[n++];float u=1-Mathf.Clamp01((pie.land-now)/(float)BombRules.RainFall);
            r.gameObject.SetActive(true);
            r.transform.localPosition=ArenaPoint(pie.x,pie.z,BombFloor(pie.x,pie.z)+.035f);
            r.transform.localScale=Vector3.one*((float)BombRules.PieRadius*(.55f+.6f*u));
            BombTint(r,new Color(.12f,.03f,.1f,.35f+.5f*u));
        }
        for(;n<bombShadows.Count;n++)bombShadows[n].gameObject.SetActive(false);
    }
    // The speed tracks. Each glows yellow for a second before it turns round.
    readonly List<Renderer> bombTracks=new();
    readonly float[] bombRun=new float[4];
    Material bombTrackPaint;
    bool bombRiding;
    bool DrawTracks(bool on,float dt){
        var m=bomb.match;long now=bomb.Now;
        if(bombPads)bombPads.gameObject.SetActive(!on);
        if(on&&bombTracks.Count==0)BuildTracks();
        bool live=m.phase=="live",riding=false;
        for(int k=0;k<bombTracks.Count;k++){
            var r=bombTracks[k];r.gameObject.SetActive(on);
            if(!on)continue;
            // Before the round they already show the way they will run.
            int way=m.TrackWay(k,live?now:m.deadline);
            bool warn=live&&m.TrackWay(k,now+1000)!=way&&(reduce||Mathf.Repeat(Time.time*5,1)<.6f);
            if(!reduce)bombRun[k]=Mathf.Repeat(bombRun[k]+dt*(live?(float)BombRules.Track:1.5f),170);
            bombFade.Clear();bombFade.SetVector("_Flow",new Vector4(bombRun[k],way,warn?1:0,(float)(BombRules.TrackLong*m.TrackScale)));
            r.SetPropertyBlock(bombFade);bombFade.Clear();
        }
        if(on&&live&&bomb.Me.alive&&bomb.Me.hop==null){
            var (x,z)=bomb.Place(bomb.me);var (cx,cz)=m.Carried(x,z,now);riding=cx!=0||cz!=0;
        }
        if(riding&&!bombRiding){BombSound(bombWhoosh,.5f);Buzz(1);}
        bombRiding=riding;
        return riding;
    }
    void BuildTracks(){
        float k=(float)bomb.match.TrackScale,half=(float)BombRules.TrackHalf*k,far=(float)BombRules.TrackLong*k,off=(float)BombRules.TrackOut*k,mid=(float)BombRules.TrackMid*k;
        var mesh=new Mesh{name="Speed track",
            vertices=new[]{new Vector3(-half,0,-far),new Vector3(half,0,-far),new Vector3(-half,0,far),new Vector3(half,0,far)},
            uv=new[]{new Vector2(-1,-far),new Vector2(1,-far),new Vector2(-1,far),new Vector2(1,far)},triangles=new[]{0,2,1,1,2,3}};
        mesh.RecalculateBounds();bombMeshes.Add(mesh);
        // Over the sand, under the runners' shadows.
        bombTrackPaint=new Material(Resources.Load<Shader>("BombTrack")){renderQueue=2440};
        bombFade??=new MaterialPropertyBlock();
        for(int i=0;i<BombRules.Tracks.Length;i++){
            var (ox,oz,dx,dz)=BombRules.Tracks[i];
            var t=BombGroup("Speed track",bombRoot);
            t.localPosition=new Vector3(ox*off+dx*mid,.016f,oz*off+dz*mid);t.localRotation=Quaternion.LookRotation(new Vector3(dx,0,dz));
            t.gameObject.AddComponent<MeshFilter>().sharedMesh=mesh;
            var r=t.gameObject.AddComponent<MeshRenderer>();r.sharedMaterial=bombTrackPaint;r.sortingOrder=i;bombTracks.Add(r);
        }
    }
    void BuildIce(){
        float ring=(float)bomb.match.arena.ring;
        bombIce=BombGroup("Ice",bombRoot);
        void Sheet(string name,Mesh mesh,Vector3 at,Vector3 size,float turn,Color tint,int order){
            var r=BombGlow(name,mesh,at,tint);
            // Under the runners' shadows.
            if(!bombIcePaint)bombIcePaint=new Material(bombGlowFlat){renderQueue=2440};
            r.sharedMaterial=bombIcePaint;r.sortingOrder=order;
            r.transform.SetParent(bombIce,false);r.transform.localScale=size;r.transform.localRotation=Quaternion.Euler(0,turn,0);
        }
        var sheet=BombFlat("Ice sheet",0,1,1);
        Sheet("Ice",sheet,Vector3.up*.012f,Vector3.one*ring,0,new Color(.62f,.86f,.98f,.8f),0);
        // Long pale streaks, the same on every phone.
        var rng=new BombRng(5);
        for(int i=0;i<26;i++){
            float a=(float)rng.Next()*Mathf.PI*2,r=(.3f+.62f*(float)rng.Next())*ring;
            Sheet("Streak",sheet,new Vector3(Mathf.Cos(a)*r,.016f,Mathf.Sin(a)*r),new Vector3(.02f+.03f*(float)rng.Next(),1,.5f+.9f*(float)rng.Next()),(float)rng.Next()*360,new Color(1,1,1,.55f),1);
        }
    }
    // A pie on its way down from the roof. u is the share of the fall still to come.
    void BombDrop(Transform pie,Vector3 at,float u){
        float done=1-u;
        pie.localPosition=at+Vector3.up*(DropFrom*(1-done*done));
        pie.localRotation=Quaternion.Euler(0,reduce?0:done*260+at.x*97,0);
    }
    // Whether the dark hides this spot from you. The light is gone at Sight, and already faint a little before.
    bool InDark(Vector3 at,float share=1)=>bombNight>=.5f&&bomb.Me.alive&&(at-runners[bomb.me].Position).sqrMagnitude>Sight*Sight*share;
    // A name or an arrow would give away someone you cannot see, above all a holder. You can still hear the Joker.
    bool Unlit(int seat)=>InDark(runners[seat].Position,.7f);
    void ClearTwist(){
        Shader.DisableKeyword("PARTY_NIGHT");
        bombNight=0;bombIce=null;bombShadows.Clear();bombTracks.Clear();bombRiding=false;bombPads=null;bombLeft=0;
        if(bombTrackPaint)Destroy(bombTrackPaint);bombTrackPaint=null;
        if(bombIcePaint)Destroy(bombIcePaint);bombIcePaint=null;
    }
    static Color TwistTint(string id)=>id switch{
        "dark"=>new Color(.72f,.66f,1),"quick"=>new Color(1,.55f,.4f),"tracks"=>new Color(.35f,.9f,1),
        "turbo"=>new Color(1,.85f,.35f),"ice"=>new Color(.62f,.9f,1),_=>new Color(1,.82f,.9f)};
    // A card before the round, then a small reminder in the corner while it lasts.
    // Seconds left before the round, as last beeped.
    int bombLeft;
    void CountDown(){
        var m=bomb.match;
        int left=m.phase=="ready"?Mathf.Max(1,(int)((m.deadline-bomb.Now+999)/1000)):0;
        if(left==bombLeft)return;
        if(left>0&&left<=3)BombSound(bombBeep,.8f);
        else if(left==0&&m.phase=="live"&&bomb.Now-m.deadline<800){BombSound(bombGo,.9f);Buzz(1);}
        bombLeft=left;
    }
    // A big number over your runner's head, then "GO!".
    void DrawCount(){
        var m=bomb.match;float left=(m.deadline-bomb.Now)/1000f;
        bool go=m.phase=="live"&&left>-.8f;
        if(m.phase!="ready"&&!go)return;
        // Each number lands big and settles.
        float age=go?-left:1-Mathf.Repeat(left,1),pop=reduce?0:Mathf.Pow(1-Mathf.Clamp01(age/.22f),2),show=go?Mathf.Clamp01((.8f+left)/.25f):1;
        string text=go?"GO!":Mathf.Max(1,Mathf.CeilToInt(left)).ToString();
        int size=(int)((go?76:92)*(1+.5f*pop));
        var box=new Rect(440,204,400,136);
        // A dark dial keeps it clear of the carousel.
        float wide=go?220:136;
        GUI.DrawTexture(new Rect(640-wide/2,box.y,wide,136),Texture2D.whiteTexture,ScaleMode.StretchToFill,true,0,new Color(.05f,.03f,.1f,.72f*show),0,68);
        Label(new Rect(box.x+4,box.y+5,box.width,box.height),text,size,new Color(0,0,0,.6f*show));
        var tint=go?JokerGreen:left<=3?Gold:Color.white;
        Label(box,text,size,new Color(tint.r,tint.g,tint.b,show));
    }
    void DrawTwistCard(){
        var m=bomb.match;var (name,line)=BombLook.Twist(m.twist);
        if(name==null)return;
        var tint=TwistTint(m.twist);
        if(m.phase=="live"){
            Box(new Rect(12,84,170,34),new Color(0,0,0,.45f));
            Box(new Rect(12,84,5,34),tint);
            Label(new Rect(20,84,160,34),name,18,tint);
            return;
        }
        if(m.phase!="ready")return;
        float age=(BombRules.Ready+BombRules.TwistRead-(m.deadline-bomb.Now))/1000f;
        float show=Mathf.Clamp01(age/.18f),pop=reduce?0:Mathf.Sin(Mathf.Clamp01(age/.35f)*Mathf.PI)*12;
        var box=new Rect(350-pop,84-pop/2,580+pop*2,112+pop);
        Box(box,new Color(.05f,.03f,.1f,.86f*show));
        Box(new Rect(box.x,box.y,box.width,5),new Color(tint.r,tint.g,tint.b,show));
        Label(new Rect(350,90,580,60),name,42,new Color(tint.r,tint.g,tint.b,show));
        Label(new Rect(350,150,580,36),line,21,new Color(1,1,1,show));
    }
}
#endif
