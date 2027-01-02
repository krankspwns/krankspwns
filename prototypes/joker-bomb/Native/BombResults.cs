#if UNITY_5_3_OR_NEWER
using UnityEngine;

// Joker Bomb's results: the top three on a podium in the ring, and everyone else beside it.
public sealed partial class PartyTable {
    Transform bombParty,bombPodium,bombPedestal,bombRays;
    JokerHead bombMascot;
    Mesh bombPartyMesh;
    Material bombPartyPaint;
    float bombPartyAge;
    string bombPodiumKey;
    const float PartyLife=9;
    // Podium places from first to third: across from the middle, how high, and how big they stand.
    static readonly float[] PlaceX={0,-1.98f,1.98f},PlaceHigh={2.34f,1.9f,1.52f},PlaceBig={1.12f,1.04f,1};
    static readonly Color[] PlaceTint={new Color(1,.76f,.24f),new Color(.78f,.83f,.9f),new Color(.85f,.52f,.28f)};
    const float Across=640,SideLeft=806,SideWide=450,BombFoot=604;
    // The table camera shows 7.1 units on 800 points of screen.
    static Vector3 TablePoint(float x,float y,float z)=>new((x-640)*7.1f/800,(400-y)*7.1f/800-.9f,z);
    static float PodiumMiddle(int n)=>n>3?404:Across;
    static Rect SideRow(int i,int n){
        int rest=n-3;float high=Mathf.Min(80,560f/rest);
        return new Rect(SideLeft,Mathf.Max(96,390-rest*high/2)+i*high,SideWide,high-7);
    }

    partial void CheerStandings(){
        if(state.setup is BombSetup setup){ClearParty();bombPartyAge=0;PoseSetup(setup);return;}
        var places=state.standings;
        if(places==null||places.Length==0){ClearPodium();bombPartyAge=0;return;}
        int n=places.Length;
        string key=n+":"+System.Array.FindIndex(places,p=>p.me);
        if(!bombPodium||bombPodiumKey!=key){ClearPodium();BuildPodium(places);bombPodiumKey=key;}
        stage.Show(false);
        bombPartyAge+=Time.deltaTime;
        float t=reduce?0:Time.time;
        if(!reduce)bombRays.localRotation=Quaternion.Euler(0,0,Time.time*3);
        TickBulbs();
        for(int i=0;i<seats.Length;i++){
            int place=System.Array.FindIndex(places,p=>p.seat==i);
            var a=seats[i];
            // Someone who joined since has no place yet.
            if(a.root.gameObject.activeSelf!=place>=0)a.root.gameObject.SetActive(place>=0);
            if(place<0)continue;
            a.root.rotation=bombPedestal.rotation;
            if(place>2){
                var row=SideRow(place-3,n);
                a.root.position=TablePoint(row.x+86,row.yMax-7,0);
                a.root.localScale=Vector3.one*((row.height-10)/182);
                continue;
            }
            // Third steps up first and the winner last.
            float step=reduce?1:Mathf.Clamp01((bombPartyAge-.25f-(2-place)*.35f)/.3f);
            float hop=place==0?.16f*Mathf.Abs(Mathf.Sin(t*4.5f)):.05f*Mathf.Abs(Mathf.Sin(t*3+place));
            a.root.position=bombPedestal.TransformPoint(new Vector3(PlaceX[place],PlaceHigh[place]+.04f+hop+1.4f*(1-step)*(1-step),place==0?-.18f:0));
            a.root.localScale=Vector3.one*(PlaceBig[place]*Mathf.SmoothStep(0,1,step));
            float wave=Mathf.Sin(t*9+place)*14;
            // Both arms for the winner, one for the others. Out to the sides, where a big head cannot hide them.
            foreach(string name in place==0?new[]{"Arm_L","Arm_R"}:new[]{"Arm_L"}){
                var arm=a.Joint(name);
                arm.localRotation=Quaternion.Euler(-15,0,Mathf.Sign(arm.position.x-a.root.position.x)*(118+wave));
            }
        }
        // Confetti behind everyone for the first few seconds, then nothing left to draw.
        if(reduce||bombPartyAge>=PartyLife){ClearParty();return;}
        if(!bombParty)BuildParty();
        bombParty.position=new Vector3(cam.transform.position.x,cam.transform.position.y,3.8f);
        bombPartyPaint.SetFloat("_Age",bombPartyAge);
        bombPartyPaint.SetFloat("_Show",Mathf.Clamp01(Mathf.Min(bombPartyAge*4,(PartyLife-bombPartyAge)*.7f)));
    }
    void ClearParty(){
        if(!bombParty)return;
        Destroy(bombParty.gameObject);Destroy(bombPartyMesh);Destroy(bombPartyPaint);bombParty=null;
    }
    // One mesh of paper scraps. The shader drops them, so no script touches them again.
    void BuildParty(){
        const int n=110;
        Color[] paper={JokerPurple,JokerGreen,JokerGold,JokerRed,Color.white,new Color(.35f,.75f,1)};
        var v=new Vector3[n*4];var c=new Color[n*4];var seed=new Vector2[n*4];var how=new Vector3[n*4];var tri=new int[n*6];
        var r=new System.Random(7);
        float R(float a,float b)=>a+(float)r.NextDouble()*(b-a);
        for(int i=0;i<n;i++){
            var at=new Vector2(R(-6,6),R(0,1));var act=new Vector3(R(.28f,.5f),R(2,7),R(.1f,.35f));
            var tint=BombVertex(paper[i%paper.Length]);float w=R(.05f,.08f),h=R(.08f,.13f);
            for(int k=0;k<4;k++){
                int q=i*4+k;
                v[q]=new Vector3(k%2==0?-w:w,k<2?-h:h,0);c[q]=tint;seed[q]=at;how[q]=act;
            }
            int p=i*4,j=i*6;
            tri[j]=p;tri[j+1]=p+2;tri[j+2]=p+1;tri[j+3]=p+1;tri[j+4]=p+2;tri[j+5]=p+3;
        }
        bombPartyMesh=new Mesh{name="Confetti",vertices=v,colors=c,uv=seed,normals=how,triangles=tri,bounds=new Bounds(Vector3.zero,Vector3.one*20)};
        bombPartyPaint=new Material(Resources.Load<Shader>("BombConfetti"));
        bombParty=new GameObject("Confetti").transform;
        bombParty.gameObject.AddComponent<MeshFilter>().sharedMesh=bombPartyMesh;
        bombParty.gameObject.AddComponent<MeshRenderer>().sharedMaterial=bombPartyPaint;
    }
    void ClearPodium(){
        if(!bombPodium){ClearParty();return;}
        ClearParty();
        bombPodium.gameObject.SetActive(false);Destroy(bombPodium.gameObject);bombPodium=null;bombMascot=null;bombBulbsA=bombBulbsB=null;
        // With no arena up, its paints and meshes were ours alone.
        if(!bombRoot){
            foreach(var paint in bombPaint.Values)Destroy(paint);
            foreach(var mesh in bombMeshes)Destroy(mesh);
            bombPaint.Clear();bombMeshes.Clear();
        }
        // Everyone back to the table.
        stage?.Show(true);
        if(seats!=null)for(int i=0;i<seats.Length;i++){
            var root=seats[i].root;root.gameObject.SetActive(true);root.rotation=Quaternion.identity;root.localScale=Vector3.one*SeatScale;
            root.position=new Vector3((i-(seats.Length-1)*.5f)*1.95f*SeatScale,.42f,0);
        }
    }
    void BuildPodium(Standing[] places){
        int n=places.Length;float middle=PodiumMiddle(n);
        bombPodium=new GameObject("Podium").transform;
        BuildBigTop(middle);
        // The stage and its three places, seen from a little above.
        bombPedestal=BombGroup("Pedestal",bombPodium);
        bombPedestal.position=TablePoint(middle,BombFoot,0);bombPedestal.localRotation=Quaternion.Euler(-12,0,0);
        var set=BombGroup("Set",bombPedestal);
        BuildStage(bombPedestal,3.3f);
        for(int k=0;k<3;k++)BuildDrum(set,new Vector3(PlaceX[k],0,k==0?-.18f:0),k==0?.98f:.88f,PlaceHigh[k],PlaceTint[k],k==0?new Color(.5f,.13f,.66f):BombPlum);
        // A red carpet up to the winner.
        BombShape(set,new Vector3(0,.02f,-2.2f),new Vector3(.9f,.02f,1.9f),StageRed);
        foreach(int edge in new[]{-1,1})BombPart(set,"Trim",Lathe(4,0,0,.03f,0,.03f,1.9f),Shine(Brass,.87f),new Vector3(edge*.45f,.03f,-3.15f)).localRotation=Quaternion.Euler(90,0,0);
        BombMerge(set);
        // A shelf for each of the others.
        if(n<=3)return;
        var side=BombGroup("Side",bombPodium);
        for(int i=3;i<n;i++){
            var row=SideRow(i-3,n);const float unit=7.1f/800;
            BombShape(side,TablePoint(row.center.x,row.center.y,3.5f),new Vector3(row.width*unit,row.height*unit,.05f),places[i].me?new Color(.2f,.42f,.66f):new Color(.1f,.09f,.2f));
            BombShape(side,TablePoint(row.x+2,row.center.y,3.4f),new Vector3(5*unit,row.height*unit,.05f),places[i].me?Gold:JokerPurple);
        }
        BombMerge(side);
    }
    static string Points(Standing p)=>(p.wins>0?p.wins+(p.wins==1?" win   ·   ":" wins   ·   "):"")+p.points+(p.points==1?" point":" points");
    partial void DrawResults(ref bool drawn){
        if(state.setup is BombSetup setup){drawn=true;DrawSetup(setup);return;}
        var places=state.standings;
        if(places==null||places.Length==0||!bombPodium)return;
        drawn=true;
        int n=places.Length;float middle=PodiumMiddle(n);
        string Name(Standing p)=>(p.me&&p.name!="You"?p.name+" (you)":p.name).Replace('\n',' ');
        string title=state.phase??"";title=title.Substring(title.LastIndexOf('/')+1).Trim();
        Plate(new Rect(middle-225,76,450,50),0x2a1142,0xffc857,25);
        Words(new Rect(middle-210,76,420,50),title,27,0xffdf8e,TextAnchor.MiddleCenter,true);
        for(int k=0;k<Mathf.Min(3,n);k++){
            var p=places[k];
            float x=middle+PlaceX[k]*800/7.1f;
            Vector2 On(float y,float z){var at=bombPedestal.TransformPoint(new Vector3(0,y,z));return new Vector2(x,400-(at.y+.9f)*800/7.1f);}
            var medal=On(PlaceHigh[k]-.68f,k==0?-1.25f:-1);
            Words(new Rect(medal.x-40,medal.y-30,80,60),(k+1).ToString(),36,0x38165a,TextAnchor.MiddleCenter,true);
            float y=medal.y+44,w=k==0?212:196;
            Plate(new Rect(x-w/2,y,w,52),p.me?0x1f5fa8:0x2a1142,new[]{0xffc857,0xcfd8e6,0xd98b4c}[k],12);
            Words(new Rect(x-w/2+8,y+3,w-16,25),Name(p),20,0xffffff,TextAnchor.MiddleCenter,true);
            Words(new Rect(x-w/2+8,y+27,w-16,22),Points(p),16,0xe2d6f2);
        }
        for(int i=3;i<n;i++){
            var p=places[i];var row=SideRow(i-3,n);
            Words(new Rect(row.x+10,row.y,40,row.height),(i+1).ToString(),26,0xffc857,TextAnchor.MiddleCenter,true);
            Words(new Rect(row.x+132,row.y,146,row.height),Name(p),20,0xffffff,TextAnchor.MiddleLeft,true);
            Words(new Rect(row.x+280,row.y,row.width-294,row.height),Points(p),16,0xe2d6f2,TextAnchor.MiddleRight);
        }
        // A room's codes are the last line of the text.
        if(state.localRoom){int cut=(state.detail??"").LastIndexOf('\n');if(cut>=0)Words(new Rect(SideLeft,684,SideWide,24),state.detail.Substring(cut+1),18,0xe2d6f2,TextAnchor.MiddleRight);}
        if(state.arcade&&Button(new Rect(284,10,106,42),Caption(menu!=null&&menu.game!="arcade"?"Back":"Games"))&&!waiting){Send(-3);return;}
        int total=state.options.Length,gold=state.goldPlusOne==0?total-1:state.goldPlusOne-1;
        float each=1160f/Mathf.Max(1,total);
        for(int i=0;i<total;i++)if(Candy(new Rect(60+i*each,722,each-14,58),state.options[i],i==gold?0:3,22)&&!waiting)Send(i);
    }
}
#endif
