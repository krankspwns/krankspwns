#if UNITY_5_3_OR_NEWER
using UnityEngine;

// Joker Bomb's results: the top three on a podium in the ring, and everyone else beside it.
public sealed partial class PartyTable {
    Transform bombParty,bombPodium,bombPedestal,bombRays;
    Mesh bombPartyMesh;
    Material bombPartyPaint;
    float bombPartyAge;
    string bombPodiumKey;
    GUIStyle bombRow;
    const float PartyLife=9;
    // Podium places from first to third: across from the middle, how high, and how big they stand.
    static readonly float[] PlaceX={0,-1.78f,1.78f},PlaceHigh={2,1.5f,1.08f},PlaceBig={1.25f,1.08f,1};
    static readonly Color[] PlaceTint={new Color(1,.76f,.24f),new Color(.78f,.83f,.9f),new Color(.85f,.52f,.28f)};
    const float Across=640,SideLeft=806,SideWide=450,Foot=630;
    // The table camera shows 7.1 units on 800 points of screen.
    static Vector3 TablePoint(float x,float y,float z)=>new((x-640)*7.1f/800,(400-y)*7.1f/800-.9f,z);
    static float PodiumMiddle(int n)=>n>3?404:Across;
    static Rect SideRow(int i,int n){
        int rest=n-3;float high=Mathf.Min(80,560f/rest);
        return new Rect(SideLeft,Mathf.Max(96,390-rest*high/2)+i*high,SideWide,high-7);
    }

    partial void CheerStandings(){
        var places=state.standings;
        if(places==null||places.Length==0){ClearPodium();bombPartyAge=0;return;}
        int n=places.Length;
        string key=n+":"+System.Array.FindIndex(places,p=>p.me);
        if(!bombPodium||bombPodiumKey!=key){ClearPodium();BuildPodium(places);bombPodiumKey=key;}
        stage.Show(false);
        bombPartyAge+=Time.deltaTime;
        float t=reduce?0:Time.time;
        if(!reduce)bombRays.localRotation=Quaternion.Euler(0,0,Time.time*3);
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
            a.root.position=bombPedestal.TransformPoint(new Vector3(PlaceX[place],PlaceHigh[place]+.06f+hop+1.4f*(1-step)*(1-step),0));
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
        bombPodium.gameObject.SetActive(false);Destroy(bombPodium.gameObject);bombPodium=null;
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
        // Behind everything: the big top's wall with turning beams of light.
        var wall=BombGroup("Wall",bombPodium);
        BombShape(wall,new Vector3(0,0,9),new Vector3(60,40,.1f),new Color(.13f,.06f,.2f));
        BombMerge(wall);
        bombRays=BombGroup("Beams",bombPodium);bombRays.position=TablePoint(middle,330,8);
        const int beams=12;
        var v=new Vector3[beams*3];var normal=new Vector3[beams*3];var tri=new int[beams*3];
        for(int i=0;i<beams;i++){
            float a=i*Mathf.PI*2/beams,wide=Mathf.PI/beams;
            v[i*3]=Vector3.zero;v[i*3+1]=new Vector3(Mathf.Cos(a+wide),Mathf.Sin(a+wide),0)*26;v[i*3+2]=new Vector3(Mathf.Cos(a),Mathf.Sin(a),0)*26;
            for(int k=0;k<3;k++){normal[i*3+k]=Vector3.back;tri[i*3+k]=i*3+k;}
        }
        var fan=new Mesh{name="Beams",vertices=v,normals=normal,triangles=tri};bombMeshes.Add(fan);
        bombRays.gameObject.AddComponent<MeshFilter>().sharedMesh=fan;
        bombRays.gameObject.AddComponent<MeshRenderer>().sharedMaterial=BombPaint(new Color(.24f,.1f,.35f));
        // The ring and the three blocks, seen from a little above.
        bombPedestal=BombGroup("Pedestal",bombPodium);
        bombPedestal.position=TablePoint(middle,Foot,0);bombPedestal.localRotation=Quaternion.Euler(-12,0,0);
        const PrimitiveType Round=PrimitiveType.Cylinder;
        BombShape(bombPedestal,new Vector3(0,-.12f,0),new Vector3(6.5f,.1f,6.5f),Tent1,Round);
        BombShape(bombPedestal,new Vector3(0,-.06f,0),new Vector3(6.15f,.06f,6.15f),Sand,Round);
        for(int k=0;k<3;k++){
            float x=PlaceX[k],high=PlaceHigh[k];
            BombShape(bombPedestal,new Vector3(x,high/2,0),new Vector3(1.72f,high,1.4f),k==0?new Color(.42f,.14f,.56f):new Color(.3f,.12f,.44f));
            BombShape(bombPedestal,new Vector3(x,high,0),new Vector3(1.78f,.12f,1.48f),PlaceTint[k]);
            BombShape(bombPedestal,new Vector3(x,.05f,0),new Vector3(1.76f,.1f,1.46f),PlaceTint[k]);
        }
        BombMerge(bombPedestal);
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
    static void Dot(Rect r,Color c)=>GUI.DrawTexture(r,Texture2D.whiteTexture,ScaleMode.StretchToFill,true,0,c,0,r.width/2);
    void RowText(Rect r,string text,int size,Color c,TextAnchor side){
        bombRow.fontSize=size;bombRow.alignment=side;bombRow.normal.textColor=c;GUI.Label(r,text,bombRow);
    }
    static string Points(int n)=>n+(n==1?" point":" points");
    partial void DrawResults(ref bool drawn){
        var places=state.standings;
        if(places==null||places.Length==0||!bombPodium)return;
        drawn=true;
        int n=places.Length;float middle=PodiumMiddle(n);
        bombRow??=new GUIStyle(GUI.skin.label){wordWrap=false,richText=false,clipping=TextClipping.Clip,padding=new RectOffset(0,0,0,0)};
        if(tableFont)bombRow.font=tableFont;
        var pale=new Color(.84f,.88f,.96f);
        string Name(Standing p)=>(p.me&&p.name!="You"?p.name+" (you)":p.name).Replace('\n',' ');
        string title=state.phase??"";title=title.Substring(title.LastIndexOf('/')+1).Trim();
        RowText(new Rect(middle-390,76,780,44),title,32,Gold,TextAnchor.MiddleCenter);
        // A room's codes are the last line of the text.
        if(state.localRoom){int cut=(state.detail??"").LastIndexOf('\n');if(cut>=0)RowText(new Rect(middle-390,118,780,24),state.detail.Substring(cut+1),16,pale,TextAnchor.MiddleCenter);}
        for(int k=0;k<Mathf.Min(3,n);k++){
            var p=places[k];
            float x=middle+PlaceX[k]*800/7.1f;
            // The front edge of the block's top.
            float y=400-(bombPedestal.TransformPoint(new Vector3(0,PlaceHigh[k],-.74f)).y+.9f)*800/7.1f+8;
            string name=Name(p);
            RowText(new Rect(x-92,y,184,46),(k+1).ToString(),k==0?46:40,PlaceTint[k],TextAnchor.MiddleCenter);
            RowText(new Rect(x-92,y+46,184,28),name,name.Length>18?14:name.Length>13?17:21,p.me?Gold:Color.white,TextAnchor.MiddleCenter);
            RowText(new Rect(x-92,y+72,184,24),Points(p.points),16,pale,TextAnchor.MiddleCenter);
            // A dot for each round won, where the block is tall enough.
            for(int w=0;w<p.wins;w++)Dot(k<2?new Rect(x-p.wins*11+w*22+4,y+106,14,14):new Rect(x-84+w*18,y+18,12,12),Gold);
        }
        for(int i=3;i<n;i++){
            var p=places[i];var row=SideRow(i-3,n);string name=Name(p);
            RowText(new Rect(row.x+12,row.y,34,row.height),(i+1).ToString(),24,Gold,TextAnchor.MiddleCenter);
            RowText(new Rect(row.x+132,row.y,166,row.height),name,name.Length>18?14:name.Length>13?17:21,Color.white,TextAnchor.MiddleLeft);
            for(int w=0;w<p.wins;w++)Dot(new Rect(row.x+304+w*20,row.center.y-7,14,14),Gold);
            RowText(new Rect(row.x+330,row.y,row.width-344,row.height),Points(p.points),18,pale,TextAnchor.MiddleRight);
        }
        if(state.arcade&&Button(new Rect(284,10,106,42),Caption(menu!=null&&menu.game!="arcade"?"Back":"Games"))&&!waiting){Send(-3);return;}
        int total=state.options.Length,gold=state.goldPlusOne==0?total-1:state.goldPlusOne-1;
        float each=1160f/Mathf.Max(1,total);
        for(int i=0;i<total;i++)if(Button(new Rect(60+i*each,718,each-10,64),state.options[i],i==gold)&&!waiting)Send(i);
    }
}
#endif
