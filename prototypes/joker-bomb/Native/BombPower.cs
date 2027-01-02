#if UNITY_5_3_OR_NEWER
using UnityEngine;
using System.Collections.Generic;

// What the secret abilities look like in the arena: a bubble of hexagons, a puff of
// smoke and a ghost, a boxing glove on a folding arm, ice, and a ring of arrows that
// only its owner sees until it throws the Joker back.
public sealed partial class PartyTable {
    static readonly Color IceBlue=new Color(.55f,.9f,1),IceWhite=new Color(.93f,.99f,1),GhostInk=new Color(.62f,.38f,.98f),ReturnGold=new Color(1,.84f,.28f);
    sealed class Aura {
        public Renderer bubble,ice,reach,ring;
        public Transform arm,glove,fold;
        // When the shield was struck, the return sprang and the ice formed. Ice breaks once.
        public float hit=-9,sprung=-9,ghosted=-9;
        public bool cold,gone;
    }
    Aura[] bombAuras;
    Renderer bombMark;
    Material bombShield,bombIceBlock,bombGhost;
    Mesh bombSphere,bombIceMesh,bombSpikeMesh,bombArrows,bombFoldMesh,bombGloveMesh,bombReachMesh;
    readonly List<(Transform t,float born)> bombSpikes=new();
    // Arms on their way out and back: who reached whom, when, and whether it came back.
    readonly List<(int from,int to,float born)> bombArms=new();
    readonly Dictionary<int,(int to,float at)> bombBounced=new();
    AudioClip bombChime,bombPoof,bombSpring,bombCold,bombPing,bombFlick,bombShatter;

    Material AuraPaint(Color body,Color rim,float edge,float hex,float facet,bool solid){
        var paint=new Material(Resources.Load<Shader>("BombAura")){renderQueue=solid?2990:3005};
        paint.SetColor("_Color",body);paint.SetColor("_Rim",rim);paint.SetFloat("_Edge",edge);paint.SetFloat("_Hex",hex);paint.SetFloat("_Facet",facet);paint.SetFloat("_Write",solid?1:0);
        return paint;
    }
    void BuildPowers(){
        bombAuras=new Aura[runners.Length];
        for(int i=0;i<runners.Length;i++)bombAuras[i]=new Aura();
        bombShield=AuraPaint(new Color(.2f,.5f,1,.1f),new Color(.62f,.88f,1,.92f),2.6f,1,0,false);
        bombIceBlock=AuraPaint(new Color(.45f,.82f,1,.3f),new Color(.95f,1,1,.9f),1.8f,0,.75f,false);
        bombGhost=AuraPaint(new Color(.5f,.3f,.9f,.16f),new Color(.9f,.8f,1,.9f),1.5f,0,0,true);
    }
    Renderer AuraPart(string name,Mesh mesh,Material paint){var r=BombPart(bombRoot,name,mesh,paint).GetComponent<Renderer>();return r;}
    // A rough six-sided block with a broken top, its flat sides catching the light.
    Mesh IceMesh(){
        var v=new List<Vector3>();var tri=new List<int>();var rng=new BombRng(12);
        float R(float a,float b)=>a+(float)rng.Next()*(b-a);
        void Face(Vector3 a,Vector3 b,Vector3 c){int k=v.Count;v.Add(a);v.Add(b);v.Add(c);tri.Add(k);tri.Add(k+1);tri.Add(k+2);}
        void Shard(Vector3 foot,Vector3 tip,float r,int n,float waist){
            var low=new Vector3[n];var mid=new Vector3[n];var along=tip-foot;
            for(int i=0;i<n;i++){float a=(i+R(-.16f,.16f))*Mathf.PI*2/n;var d=new Vector3(Mathf.Cos(a),0,Mathf.Sin(a));low[i]=foot+d*r*R(.94f,1.08f);mid[i]=foot+along*(waist+R(-.05f,.05f))+d*r*R(.8f,1);}
            for(int i=0;i<n;i++){int j=(i+1)%n;Face(low[i],mid[i],low[j]);Face(low[j],mid[i],mid[j]);Face(mid[i],tip,mid[j]);}
        }
        Shard(Vector3.zero,new Vector3(.08f,1.98f,-.05f),.74f,7,.78f);
        for(int i=0;i<6;i++){float a=i*1.05f+.3f;var d=new Vector3(Mathf.Cos(a),0,Mathf.Sin(a));Shard(d*.66f,d*R(.9f,1.06f)+Vector3.up*R(.45f,.95f),R(.15f,.22f),4,.4f);}
        var mesh=new Mesh{name="Ice"};mesh.SetVertices(v);mesh.SetTriangles(tri,0);mesh.RecalculateNormals();mesh.RecalculateBounds();bombMeshes.Add(mesh);return mesh;
    }
    // Shards that stand up out of the floor as the cold runs outwards.
    Mesh SpikeMesh(){
        var v=new List<Vector3>();var tri=new List<int>();var rng=new BombRng(31);
        for(int i=0;i<34;i++){
            float a=i*2.4f,far=Mathf.Lerp(1.1f,(float)BombRules.FreezeRadius-.25f,Mathf.Sqrt((i+.5f)/34)),high=.25f+.55f*(float)rng.Next(),w=.08f+.1f*(float)rng.Next();
            var d=new Vector3(Mathf.Cos(a),0,Mathf.Sin(a));var at=d*far;var tip=at+d*high*.45f+Vector3.up*high;var foot=new Vector3[3];
            for(int k=0;k<3;k++){float b=a+k*Mathf.PI*2/3;foot[k]=at+new Vector3(Mathf.Cos(b),0,Mathf.Sin(b))*w;}
            for(int k=0;k<3;k++){int p=v.Count;v.Add(foot[k]);v.Add(tip);v.Add(foot[(k+1)%3]);tri.Add(p);tri.Add(p+1);tri.Add(p+2);}
        }
        var mesh=new Mesh{name="Ice spikes"};mesh.SetVertices(v);mesh.SetTriangles(tri,0);mesh.RecalculateNormals();mesh.RecalculateBounds();bombMeshes.Add(mesh);return mesh;
    }
    // Three curved arrows that chase each other round.
    Mesh ArrowRing(){
        var v=new List<Vector3>();var n=new List<Vector3>();var uv=new List<Vector2>();var tri=new List<int>();
        void Quad(Vector3 a,Vector3 b,Vector3 c,Vector3 d){int k=v.Count;foreach(var p in new[]{a,b,c,d}){v.Add(p);n.Add(Vector3.up);uv.Add(new Vector2(0,1));}tri.AddRange(new[]{k,k+1,k+2,k+2,k+1,k+3,k,k+2,k+1,k+2,k+3,k+1});}
        Vector3 At(float a,float r,float y)=>new Vector3(Mathf.Cos(a)*r,y,Mathf.Sin(a)*r);
        for(int i=0;i<3;i++){
            float from=i*Mathf.PI*2/3;const float span=1.35f;const int cut=12;
            for(int k=0;k<cut;k++){
                float a=from+span*k/cut,b=from+span*(k+1)/cut;
                // It thickens towards the head. Seen edge-on and from above.
                float wa=.03f+.07f*k/cut,wb=.03f+.07f*(k+1)/cut;
                Quad(At(a,1,-wa),At(a,1,wa),At(b,1,-wb),At(b,1,wb));
                Quad(At(a,1-wa,0),At(a,1+wa,0),At(b,1-wb,0),At(b,1+wb,0));
            }
            float end=from+span,tip=end+.42f;
            Quad(At(end,1,-.24f),At(end,1,.24f),At(tip,1,0),At(tip,1,0));
            Quad(At(end,.76f,0),At(end,1.24f,0),At(tip,1,0),At(tip,1,0));
        }
        var mesh=new Mesh{name="Arrows"};mesh.SetVertices(v);mesh.SetNormals(n);mesh.SetUVs(0,uv);mesh.SetTriangles(tri,0);mesh.RecalculateBounds();bombMeshes.Add(mesh);return mesh;
    }
    // The folding arm is one metre long and is stretched to fit. The glove keeps its shape.
    static Mesh FoldMesh(){
        var g=new BombClay{polish=.8f};var steel=new Color(.82f,.86f,.93f);const int cross=7;
        for(int i=0;i<cross;i++){
            float a=i/(float)cross,b=(i+1f)/cross,x=.02f;
            g.Tube(t=>new Vector3(x,Mathf.Lerp(-.15f,.15f,t),Mathf.Lerp(a,b,t)),_=>.022f,steel,Vector3.right,1,6);
            g.Tube(t=>new Vector3(-x,Mathf.Lerp(.15f,-.15f,t),Mathf.Lerp(a,b,t)),_=>.022f,steel*.82f,Vector3.right,1,6);
        }
        return g.Build("Folding arm");
    }
    static Mesh GloveMesh(){
        var g=new BombClay{polish=.75f};var red=new Color(.93f,.13f,.18f);
        g.Ball(new Vector3(0,.02f,.27f),new Vector3(.25f,.23f,.27f),red,18,12);
        g.Ball(new Vector3(0,.11f,.33f),new Vector3(.21f,.15f,.2f),red,14,10);
        g.Ball(new Vector3(.2f,.07f,.2f),new Vector3(.09f,.1f,.17f),Color.Lerp(red,Color.white,.1f),12,8);
        g.polish=.3f;g.Tube(t=>new Vector3(0,0,-.1f+.19f*t),t=>.15f+.02f*Mathf.Sin(t*Mathf.PI),new Color(1,.97f,.92f),Vector3.right,4,16);
        g.Ball(new Vector3(0,0,-.1f),new Vector3(.15f,.15f,.02f),new Color(.9f,.86f,.8f),16,4);
        return g.Build("Glove");
    }

    // ---- The moment one is used. The player who used it sees it at once, everyone else when they hear of it.
    void ShowPower(int seat,int power){
        var at=runners[seat].Position;bool mine=seat==bomb.me;float loud=mine?1:Mathf.Lerp(.7f,.15f,(at-runners[bomb.me].Position).magnitude/14);
        var ground=new Vector3(at.x,BombFloor(at.x,at.z)+.04f,at.z);var tint=PowerTint(power);string id=BombRules.Powers[power];
        bool unseen=!mine&&InDark(at);
        var card=BombLook.Power(id);
        // You know what yours does by now. Others hear who did what, so they know it is spent.
        BombSay(mine?card.hint:unseen?"Someone used "+card.name:BombName(seat)+" used "+card.name,tint,mine);
        switch(id){
            case "shield":BombSound(bombChime,loud);if(!unseen)Wave(ground,new Color(.5f,.8f,1,.8f),.5f,2.4f,.4f);break;
            case "vanish":BombSound(bombPoof,loud);if(!unseen)Puff(at,reduce?4:13);break;
            case "long":BombSound(bombSpring,loud);break;
            case "return":BombSound(bombPing,.5f);break;
            case "freeze":
                BombSound(bombCold,loud);if(mine&&!reduce)bombShake=Mathf.Max(bombShake,.2f);
                if(unseen)break;
                Wave(ground,new Color(.8f,.97f,1,.95f),.4f,(float)BombRules.FreezeRadius*1.06f,.45f);
                var frost=new Color(.72f,.93f,1,.75f);BombGrow(BombGlow("Frost",Haze,ground,frost),frost,1.9f,(float)BombRules.FreezeRadius*.8f,(float)BombRules.FreezeRadius*1.3f);
                if(!bombSpikeMesh)bombSpikeMesh=SpikeMesh();
                var spikes=AuraPart("Ice spikes",bombSpikeMesh,bombIceBlock).transform;spikes.localPosition=ground;spikes.localRotation=Quaternion.Euler(0,Random.value*360,0);spikes.localScale=new Vector3(1,.01f,1);bombSpikes.Add((spikes,Time.time));
                BombBurst(at+Vector3.up*.6f,26,new[]{Color.white,IceBlue,IceWhite});break;
        }
    }
    void Wave(Vector3 at,Color tint,float from,float to,float life){
        if(!bombRing)bombRing=BombFlat("Shock",.8f,0,1);
        BombGrow(BombGlow("Wave",bombRing,at,tint),tint,life,reduce?to*.9f:from,to);
    }
    void Puff(Vector3 at,int count){
        for(int i=0;i<count;i++){
            var way=Random.onUnitSphere;way.y=Mathf.Abs(way.y)*.8f;
            var tint=i%3==0?new Color(.86f,.76f,1,.85f):i%3==1?new Color(.58f,.36f,.92f,.85f):new Color(.36f,.2f,.62f,.85f);
            BombGrow(BombGlow("Smoke",null,at+Vector3.up*.8f+way*.35f,tint),tint,Random.Range(.5f,.95f),.7f,Random.Range(1.3f,2),way*Random.Range(1.2f,2.6f));
        }
        BombBurst(at+Vector3.up*.9f,12,new[]{new Color(1,.9f,.5f),GhostInk,Color.white});
    }
    void BombFroze(BombEvent e){
        bool mine=e.a==bomb.me;
        if(mine)BombSay(BombName(e.b)+" froze you!",IceBlue,true);
        else if(e.b==bomb.me)Cheer(.5f);
    }
    // The return springs: for everyone now, with the Joker flying there and back.
    void BombReturned(BombEvent e,long now){
        float ago=Mathf.Clamp((now-e.t)/1000f,0,1);
        bombAuras[e.b].sprung=Time.time-ago;bombBounced[e.a]=(e.b,Time.time-ago);
        if(e.x>.5)bombArms.Add((e.a,e.b,Time.time-ago));
        bool mine=e.a==bomb.me,sent=e.b==bomb.me;
        BombSound(bombPing,mine||sent?1:.5f);Cheer(.9f);
        if(mine)BombSay(BombName(e.b)+" sent it back!",ReturnGold,true);
        else if(sent)BombSay("Returned to "+BombName(e.a)+"!",ReturnGold,true);
        else BombSay(BombName(e.b)+" sent it back to "+BombName(e.a),ReturnGold,false);
        var at=runners[e.b].Position;if(!InDark(at))Wave(at+Vector3.up*.9f,new Color(1,.9f,.5f,.9f),.5f,2.4f,.45f);
    }
    // Where a Joker that was thrown back is, or nothing once it is home.
    const float ThereAndBack=.5f;
    Vector3? Returning(int holder){
        if(reduce||!bombBounced.TryGetValue(holder,out var b))return null;
        float u=(Time.time-b.at)/ThereAndBack;
        if(u>=1){bombBounced.Remove(holder);return null;}
        float way=1-Mathf.Abs(u*2-1);
        return Vector3.Lerp(runners[holder].Position,runners[b.to].Position,way)+Vector3.up*(.8f*Mathf.Sin(u*Mathf.PI*2)*(u<.5f?1:-1));
    }
    // Whether a runner is invisible to you. Players who are out still see a ghost, and so do you of yourself.
    bool Vanished(int seat)=>bomb.match.phase=="live"&&bomb.match.players[seat].alive&&bomb.Now<bomb.match.players[seat].vanishUntil;
    bool Unseen(int seat)=>seat!=bomb.me&&bomb.Me.alive&&Vanished(seat);

    // ---- While they last.
    static float Spring(float u){u=Mathf.Clamp01(u);return 1+2.2f*Mathf.Pow(u-1,3)+1.2f*Mathf.Pow(u-1,2);}
    void BombDrawPowers(){
        var m=bomb.match;long now=bomb.Now;float t=reduce?0:Time.time;
        for(int i=0;i<runners.Length;i++){
            var p=m.players[i];var a=bombAuras[i];var r=runners[i];bool live=m.phase=="live"&&p.alive;
            var at=r.Position;bool dark=i!=bomb.me&&InDark(at);
            // Shield.
            long left=live?p.shieldUntil-now:0;bool on=left>0&&!dark;
            if(on&&!a.bubble){
                if(!bombSphere){var g=new BombClay();g.Ball(Vector3.zero,Vector3.one,Color.white,32,20);bombSphere=g.Build("Bubble");bombMeshes.Add(bombSphere);}
                a.bubble=AuraPart("Shield",bombSphere,bombShield);
            }
            if(a.bubble){
                a.bubble.gameObject.SetActive(on);
                if(on){
                    float age=(BombRules.Shield-left)/1000f,hit=Mathf.Clamp01(1-(Time.time-a.hit)/.4f);
                    float size=reduce?1:Spring(age/.35f)*(1+.02f*Mathf.Sin(t*4)+.1f*hit*Mathf.Sin(hit*12));
                    a.bubble.transform.localPosition=at+Vector3.up*.88f;a.bubble.transform.localScale=new Vector3(1.02f,1.1f,1.02f)*size;a.bubble.transform.localRotation=Quaternion.Euler(0,t*24,0);
                    // It flickers in its last second.
                    bool faint=left<1000&&Mathf.Repeat(left/1000f*5,1)<.4f;
                    bombFade??=new MaterialPropertyBlock();bombFade.Clear();bombFade.SetFloat("_Hit",hit);bombFade.SetColor("_Rim",new Color(.62f,.88f,1,faint?.3f:.92f));a.bubble.SetPropertyBlock(bombFade);bombFade.Clear();
                }
            }
            // Vanish.
            bool gone=Vanished(i);
            r.Show(!gone?0:Unseen(i)?1:2,bombGhost);
            if(a.gone&&!gone&&live&&!dark){Puff(at,reduce?2:7);BombSound(bombPoof,i==bomb.me?.7f:.25f);}
            a.gone=gone;
            // Ice.
            left=live?p.frozenUntil-now:0;on=left>0&&!dark;
            if(on&&!a.ice){if(!bombIceMesh)bombIceMesh=IceMesh();a.ice=AuraPart("Ice",bombIceMesh,bombIceBlock);}
            if(a.ice){
                a.ice.gameObject.SetActive(on);
                if(on){
                    float age=(BombRules.Freeze-left)/1000f,shake=reduce||left>350?0:.025f*Mathf.Sin(t*70);
                    a.ice.transform.localPosition=at+new Vector3(shake,-.03f,0);a.ice.transform.localScale=Vector3.one*(reduce?1:Mathf.Min(1.12f,.35f+Spring(age/.22f)*.65f));
                    a.ice.transform.localRotation=Quaternion.Euler(0,i*67,0);
                }
            }
            if(a.cold&&!(left>0)&&!dark){BombBurst(at+Vector3.up*.9f,16,new[]{IceBlue,IceWhite,Color.white});BombSound(bombShatter,i==bomb.me?.9f:.3f);}
            a.cold=left>0;
            // Long arm: how far it reaches, and the glove at the ready.
            left=live?p.longUntil-now:0;on=left>0&&!dark;
            if(on&&!a.reach){
                if(!bombReachMesh)bombReachMesh=BombFlat("Reach",.945f,.2f,1);
                a.reach=BombGlow("Reach",bombReachMesh,Vector3.zero,Color.red);
            }
            if(a.reach){
                a.reach.gameObject.SetActive(on&&!Unseen(i));
                if(on){
                    float age=(BombRules.Long-left)/1000f,wide=(float)BombRules.LongReach*(reduce?1:Mathf.SmoothStep(.1f,1,age/.3f));
                    a.reach.transform.localPosition=new Vector3(at.x,.05f,at.z);a.reach.transform.localScale=new Vector3(wide,1,wide);
                    BombTint(a.reach,new Color(1,.24f,.28f,(i==bomb.me?.8f:.6f)*(reduce?1:.75f+.25f*Mathf.Sin(t*7))));
                }
            }
            float shot=-1;int to=-1;
            foreach(var s in bombArms)if(s.from==i){shot=Time.time-s.born;to=s.to;}
            bool arm=(on||shot>=0)&&!Unseen(i)&&!dark;
            if(arm&&!a.arm)BuildArm(a);
            if(a.arm){
                a.arm.gameObject.SetActive(arm);
                if(arm){
                    var from=at+Vector3.up*.95f;Vector3 way=r.Facing*Vector3.forward;float length=.42f+(reduce?0:.05f*Mathf.Sin(t*9));
                    if(shot>=0){
                        var there=runners[to].Position+Vector3.up*.95f-from;float full=Mathf.Max(.5f,there.magnitude-.75f);way=there.normalized;
                        length=shot<ArmOut?Mathf.Lerp(.42f,full,1-Mathf.Pow(1-shot/ArmOut,3)):Mathf.Lerp(full,.1f,Mathf.SmoothStep(0,1,(shot-ArmOut-.1f)/(ArmLife-ArmOut-.1f)));
                    }
                    a.arm.localPosition=from+way*.38f;a.arm.localRotation=Quaternion.LookRotation(way);
                    a.fold.localScale=new Vector3(1,1,length);a.glove.localPosition=Vector3.forward*length;a.glove.localScale=Vector3.one*(shot>=0?1.45f:1);
                }
            }
            // Return: only its owner sees it waiting. Everyone sees it spring.
            float since=Time.time-a.sprung;bool spring=since<.6f&&!dark;
            on=i==bomb.me&&live&&p.mirrorUntil>now||spring;
            if(on&&!a.ring){if(!bombArrows)bombArrows=ArrowRing();a.ring=BombGlow("Return",bombArrows,Vector3.zero,ReturnGold);}
            if(a.ring){
                a.ring.gameObject.SetActive(on);
                if(on){
                    float pop=spring&&!reduce?1+.5f*Mathf.Sin(Mathf.Clamp01(since/.6f)*Mathf.PI):1,age=(BombRules.Return-(p.mirrorUntil-now))/1000f;
                    a.ring.transform.localPosition=at+Vector3.up*.85f;a.ring.transform.localScale=Vector3.one*(.95f*pop*(reduce||spring?1:Spring(age/.3f)));
                    a.ring.transform.localRotation=Quaternion.Euler(reduce?0:7*Mathf.Sin(t*3),-t*(spring?700:210),0);
                    BombTint(a.ring,new Color(ReturnGold.r,ReturnGold.g,ReturnGold.b,spring?1-Mathf.Clamp01((since-.3f)/.3f):p.mirrorUntil-now<700&&Mathf.Repeat(t*6,1)<.4f?.35f:.92f));
                }
            }
        }
        // Who a long arm would reach right now.
        int mark=bomb.Me.alive&&now<bomb.Me.longUntil&&bomb.PassLit?bomb.PassTo:-1;
        if(mark>=0&&!bombMark){if(!bombAimEdge)BuildAim();bombMark=BombGlow("Reached",bombAimEdge.GetComponent<MeshFilter>().sharedMesh,Vector3.zero,AimRed);}
        if(bombMark){
            bombMark.gameObject.SetActive(mark>=0);
            if(mark>=0){var at=runners[mark].Position;bombMark.transform.localPosition=new Vector3(at.x,BombFloor(at.x,at.z)+.05f,at.z);bombMark.transform.localScale=Vector3.one*(.85f+(reduce?0:.08f*Mathf.Sin(t*10)));}
        }
        for(int k=bombArms.Count-1;k>=0;k--)if(Time.time-bombArms[k].born>ArmLife)bombArms.RemoveAt(k);
        for(int k=bombSpikes.Count-1;k>=0;k--){
            float age=Time.time-bombSpikes[k].born;
            if(age>1.5f){Destroy(bombSpikes[k].t.gameObject);bombSpikes.RemoveAt(k);continue;}
            bombSpikes[k].t.localScale=new Vector3(1,Mathf.Max(.01f,reduce?1:Spring(age/.25f)*(1-Mathf.SmoothStep(0,1,(age-1)/.5f))),1);
        }
    }
    const float ArmOut=.15f,ArmLife=.55f;
    void BuildArm(Aura a){
        if(!bombFoldMesh){bombFoldMesh=FoldMesh();bombGloveMesh=GloveMesh();bombMeshes.Add(bombFoldMesh);bombMeshes.Add(bombGloveMesh);}
        a.arm=BombGroup("Long arm",bombRoot);
        a.fold=BombPart(a.arm,"Arm",bombFoldMesh,jokerPaint[0]);a.glove=BombPart(a.arm,"Glove",bombGloveMesh,jokerPaint[0]);
    }
    void ClearPowers(){
        bombAuras=null;bombMark=null;bombSpikes.Clear();bombArms.Clear();bombBounced.Clear();
        bombSphere=bombIceMesh=bombSpikeMesh=bombArrows=bombFoldMesh=bombGloveMesh=bombReachMesh=null;
        Destroy(bombShield);Destroy(bombIceBlock);Destroy(bombGhost);ClearHand();
    }
}
#endif
