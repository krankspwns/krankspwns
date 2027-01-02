#if UNITY_5_3_OR_NEWER
using UnityEngine;

// Joker Bomb's results: places in columns, and the winner jumping in confetti.
public sealed partial class PartyTable {
    Transform bombParty;
    Mesh bombPartyMesh;
    Material bombPartyPaint;
    float bombPartyAge;
    int bombCheered=-1;
    GUIStyle bombRow;
    const float PartyLife=9;

    partial void CheerStandings(){
        var places=state.standings;
        int winner=places!=null&&places.Length>0?places[0].seat:-1;
        if(bombCheered>=0&&bombCheered!=winner){
            // Put the last winner back on the ground.
            if(bombCheered<seats.Length){var old=seats[bombCheered].root;old.position=new Vector3(old.position.x,.42f,old.position.z);}
            bombCheered=-1;
        }
        if(places==null){ClearParty();bombPartyAge=0;return;}
        if(winner>=0&&winner<seats.Length){
            var a=seats[winner];
            float t=reduce?0:Time.time;
            float wave=Mathf.Sin(t*9)*14;
            // Out to the sides, where a big head cannot hide them.
            foreach(string name in new[]{"Arm_L","Arm_R"}){
                var arm=a.Joint(name);
                arm.localRotation=Quaternion.Euler(-15,0,Mathf.Sign(arm.position.x-a.root.position.x)*(118+wave));
            }
            a.root.position=new Vector3(a.root.position.x,.42f+.13f*SeatScale*Mathf.Abs(Mathf.Sin(t*4.5f)),a.root.position.z);
            bombCheered=winner;
        }
        // Confetti for the first few seconds, then nothing left to draw.
        bombPartyAge+=Time.deltaTime;
        if(reduce||bombPartyAge>=PartyLife){ClearParty();return;}
        if(!bombParty)BuildParty();
        bombParty.position=new Vector3(cam.transform.position.x,cam.transform.position.y,-3);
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
    static void Dot(Rect r,Color c)=>GUI.DrawTexture(r,Texture2D.whiteTexture,ScaleMode.StretchToFill,true,0,c,0,r.width/2);
    void RowText(Rect r,string text,Color c,TextAnchor side){
        bombRow.alignment=side;bombRow.normal.textColor=c;GUI.Label(r,text,bombRow);
    }
    // Up to five places in one wide column, or ten in two, so nobody has to scroll.
    // Each run of ranks, names and scores is one label, so the table costs little to draw.
    Standing[] bombListed;
    readonly string[,] bombColumns=new string[2,3];
    partial void DrawStandings(ref bool drawn){
        var places=state.standings;
        if(places==null||places.Length==0)return;
        drawn=true;
        int n=places.Length,half=n>5?(n+1)/2:n;
        string Name(Standing p)=>p.me&&p.name!="You"?p.name+"  (you)":p.name;
        if(bombListed!=places){
            bombListed=places;
            for(int c=0;c<2;c++){
                // The winner's row is drawn apart, in ink on gold.
                string rank="",name="",score="";
                for(int i=Mathf.Max(1,c*half);i<Mathf.Min(n,(c+1)*half);i++){
                    string end=i+1<Mathf.Min(n,(c+1)*half)?"\n":"";
                    rank+=i+1+end;name+=Name(places[i]).Replace('\n',' ')+end;score+="Outlasted "+places[i].points+end;
                }
                bombColumns[c,0]=rank;bombColumns[c,1]=name;bombColumns[c,2]=score;
            }
        }
        bombRow??=new GUIStyle(GUI.skin.label){wordWrap=false,richText=false,clipping=TextClipping.Clip,fontSize=24,padding=new RectOffset(0,0,0,0)};
        if(tableFont)bombRow.font=tableFont;
        float line=bombRow.lineHeight,w=n>5?572:820,left=n>5?60:230,top=372;
        var pale=new Color(.8f,.87f,.95f);
        for(int i=0;i<n;i++){
            var p=places[i];
            float x=left+i/half*(w+16),y=top+i%half*line;
            if(i==0||p.me)Box(new Rect(x,y,w,line),i==0?Gold:new Color(.2f,.36f,.52f));
            // A dot for each round won.
            for(int k=0;k<p.wins;k++)Dot(new Rect(x+w-258+k*22,y+line/2-7,14,14),i==0?Ink:Gold);
        }
        RowText(new Rect(left+10,top,36,line),"1",Ink,TextAnchor.UpperCenter);
        RowText(new Rect(left+62,top,w-330,line),Name(places[0]),Ink,TextAnchor.UpperLeft);
        RowText(new Rect(left+w-190,top,178,line),"Outlasted "+places[0].points,Ink,TextAnchor.UpperRight);
        for(int c=0;c<(n>5?2:1);c++){
            int first=Mathf.Max(1,c*half),rows=Mathf.Min(n,(c+1)*half)-first;
            if(rows<=0)continue;
            float x=left+c*(w+16),y=top+first%half*line;
            RowText(new Rect(x+10,y,36,rows*line),bombColumns[c,0],Gold,TextAnchor.UpperCenter);
            RowText(new Rect(x+62,y,w-330,rows*line),bombColumns[c,1],Color.white,TextAnchor.UpperLeft);
            RowText(new Rect(x+w-190,y,178,rows*line),bombColumns[c,2],pale,TextAnchor.UpperRight);
        }
        // A room's codes follow the places in the text.
        if(state.localRoom){int cut=(state.detail??"").LastIndexOf('\n');if(cut>=0)Label(new Rect(60,536,1160,28),state.detail.Substring(cut+1),16,pale);}
    }
}
#endif
