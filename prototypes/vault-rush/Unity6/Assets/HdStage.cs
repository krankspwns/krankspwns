using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

// The winners' podium behind the results. It stands far below the island with its own lens and light.
public sealed class HdStage : IDisposable
{
    public struct Winner { public string body,worn,name; public int score; }
    public sealed class Seat { public Winner who; public float x,high,round; public int rank,order; public VaultModel actor; public Matrix4x4 at; }
    public readonly List<Seat> seats=new();
    readonly HdMap map; readonly List<(Mesh mesh,Material look,Matrix4x4 at)> plinths=new(); readonly List<UnityEngine.Object> owned=new();
    readonly Mesh wall,paper; readonly Material back,flutter; readonly Color[] tones; readonly Vector3[] flakes=new Vector3[106*4]; readonly Color[] flakeTint=new Color[106*4];
    static readonly Vector3 Home=new(0,-90,0);
    // Front left, as in the web's portrait studio. Web axes.
    public static readonly Vector3 Sun=new Vector3(-4,7,5).normalized;
    public const float Wide=7.1f,Tall=5.9f;
    bool settled;

    // The podium's backdrop and the winner's crown, loaded in the lobby. hd-play-003 saw the first
    // podium take 55 to 160 ms on the rapid fixture and about 15 ms when paced; later ones under 9 ms.
    public static void Prepare(HdMap map){map.Picture("lobby");VaultModel.Ready("crown");}
    public HdStage(HdMap map,List<Winner> best,bool coral)
    {
        this.map=map;
        // The leader stands in the middle, the rest alternate left and right.
        var line=new List<int>();for(int i=0;i<best.Count;i++)if(i%2==1)line.Insert(0,i);else line.Add(i);
        float gap=Min(2.1f,6.5f/line.Count);
        for(int i=0;i<line.Count;i++){
            var who=best[line[i]];int rank=best.FindIndex(o=>o.score==who.score);
            var seat=new Seat{who=who,order=i,rank=rank,x=(i-(line.Count-1)/2f)*gap,high=rank==0?1.72f:Max(1.04f,1.34f-rank*.13f)};
            seat.round=Min(rank>0?1.02f:1.13f,gap*.51f);seats.Add(seat);
            seat.at=Matrix4x4.Translate(Home+new Vector3(seat.x,0,rank>0?0:-.35f));
            Plinth(seat,coral);Cast(seat);
        }
        wall=new Mesh{name="hd-wall"};wall.SetVertices(new[]{new Vector3(-.5f,-.5f,0),new(-.5f,.5f,0),new(.5f,.5f,0),new(.5f,-.5f,0)});wall.SetUVs(0,new[]{new Vector2(0,0),new(0,1),new(1,1),new(1,0)});wall.SetTriangles(new[]{0,1,2,0,2,3},0);wall.bounds=new(Vector3.zero,Vector3.one);owned.Add(wall);
        back=map.Make("HdStage");back.SetTexture("_Map",map.Picture("lobby"));back.SetFloat("_Coral",coral?1:0);
        tones=Array.ConvertAll(new[]{0xffdc59,0xffab43,coral?0xff7086:0x42f6c3,0xfffbce},c=>(Color)HdMap.Linear(c));
        paper=new Mesh{name="hd-paper"};paper.MarkDynamic();owned.Add(paper);
        var ids=new int[106*6];for(int i=0;i<106;i++)for(int k=0;k<6;k++)ids[i*6+k]=i*4+new[]{0,1,2,0,2,3}[k];
        paper.SetVertices(flakes);paper.SetColors(flakeTint);paper.SetUVs(0,new Vector2[flakes.Length]);paper.SetTriangles(ids,0);
        flutter=map.Make("HdLight");
    }
    void Cast(Seat s)
    {
        var a=s.actor=new VaultModel(s.who.body);
        // Measured bare-headed in the rest pose, so a hat never shrinks anyone.
        a.root.position=Vector3.zero;a.root.rotation=Quaternion.identity;
        var bare=a.Span(true);a.Wear(s.rank==0?"crown":s.who.worn);var full=a.Span(false);
        float w=bare.size.x,h=bare.size.y;
        float fit=Min(Min(s.rank>0?1.86f:2.01f,1.86f*s.round*h/Max(w,full.size.x)),(3.95f-s.high)*h/(full.max.y-bare.min.y)),k=fit/h;
        a.root.localScale=Vector3.one*k;
        a.root.position=s.at.MultiplyPoint3x4(new Vector3(0,s.high+.06f-bare.min.y*k,0));
    }
    // Stacked discs and little studs, coloured by place.
    void Plinth(Seat s,bool coral)
    {
        float h=s.high,r=s.round;int gold=s.rank<3?new[]{0xffb92a,0xa9d4ff,0xe78346}[s.rank]:0xc49967,teal=coral?0xff516e:0x18d2ba;
        foreach(bool bright in new[]{false,true}){
            var P=new List<Vector3>();var N=new List<Vector3>();var C=new List<Color>();var I=new List<int>();
            void Corner(Vector3 p,Vector3 n,Color c){P.Add(p);N.Add(n);C.Add(c);}
            Color Root(int hex){var c=HdMap.Linear(hex);return new(Sqrt(c.x),Sqrt(c.y),Sqrt(c.z),1);}
            void Disc(float y,float wide,float thick,int hex,float deep=1){
                var c=Root(hex);int b=P.Count;const int n=64;
                for(int i=0;i<=n;i++){float a=i*2*PI/n;var d=new Vector3(Cos(a),0,Sin(a)*deep);foreach(int e in new[]{-1,1}){var p=d*wide+Vector3.up*(y+e*thick/2);Corner(p,d.normalized,c);Corner(p,Vector3.up*e,c);}}
                int mid=P.Count;Corner(Vector3.up*(y+thick/2),Vector3.up,c);
                for(int i=0;i<n;i++){int k=b+i*4;I.AddRange(new[]{k,k+2,k+6,k,k+6,k+4,mid,k+7,k+3});}
            }
            if(!bright)Disc(h/2+.12f,r*.93f,h-.24f,coral?0x531b38:0x093b50);
            else{
                foreach(var (y,w,t,c) in new[]{(.25f,1f,.13f,0x102947),(.34f,1.02f,.065f,gold),(.41f,.96f,.05f,teal),(h-.18f,.97f,.08f,teal),(h-.105f,1f,.11f,gold),(h-.04f,.99f,.06f,0xffe592),(h,.9f,.04f,0x135367),(h+.024f,.77f,.015f,teal),(h+.034f,.73f,.012f,0x0d5861)})Disc(y,r*w,t,c);
                Disc(h+.049f,.43f*r,.012f,0x082938,.69f);
                if(r>.9f)foreach(int side in new[]{-1,1})for(int a=0;a<3;a++){
                    float turn=side*(.69f+a*.23f);var o=new Vector3(Sin(turn),0,-Cos(turn));var along=new Vector3(Cos(turn),0,Sin(turn));var c=Root(gold);
                    var at=o*(r*.955f)+Vector3.up*(h+.15f)/2;int b=P.Count;var tip=.064f;
                    Corner(at+Vector3.up*tip,o,c);Corner(at+along*tip,o,c);Corner(at-Vector3.up*tip,o,c);Corner(at-along*tip,o,c);I.AddRange(new[]{b,b+1,b+2,b,b+2,b+3});
                }
            }
            var mesh=new Mesh{name="hd-plinth"};mesh.SetVertices(P);mesh.SetNormals(N);mesh.SetColors(C);mesh.SetUVs(0,new Vector2[P.Count]);mesh.SetTriangles(I,0);mesh.RecalculateBounds();owned.Add(mesh);
            var look=map.Make("HdItem");look.SetFloat("_Metal",bright?.45f:.23f);look.SetFloat("_Rough",.32f);look.SetFloat("_Cull",0);plinths.Add((mesh,look,s.at));
        }
    }
    // area is where the stage goes on screen, in parts of the whole screen, counted from the bottom left.
    public void Draw(Camera eye,Rect area,float t,float dt)
    {
        Shader.SetGlobalFloat("_HdStudio",1);
        float aspect=eye.pixelWidth/(float)eye.pixelHeight,half=Tall/area.height/2;
        var look=new Vector3(0,-1.12f,8).normalized;var up=Vector3.Cross(look,Vector3.right);
        var at=Home+new Vector3(0,2.95f,0)+Vector3.right*((.5f-area.center.x)*2*half*aspect)+up*((.5f-area.center.y)*2*half);
        eye.orthographic=true;eye.orthographicSize=half;eye.transform.position=at-look*8.08f;eye.transform.rotation=Quaternion.LookRotation(look,up);
        Shader.SetGlobalFloat("_HdTime",t);Shader.SetGlobalVector("_HdSun",Sun);Shader.SetGlobalVector("_HdSunColor",HdMap.Linear(0xffe6ce)*2.75f);
        Shader.SetGlobalVector("_HdUp",HdMap.Linear(0xfff4ff));Shader.SetGlobalVector("_HdDown",HdMap.Linear(0xffd1e5)*.8f);Shader.SetGlobalVector("_HdTone",Vector4.one);
        void Put(Mesh mesh,Material m,Matrix4x4 where,bool cast)=>Graphics.RenderMesh(new RenderParams(m){camera=eye,receiveShadows=false,shadowCastingMode=ShadowCastingMode.Off,worldBounds=new(Home,Vector3.one*60)},mesh,0,where);
        var far=Matrix4x4.TRS(at+look*7,eye.transform.rotation,Vector3.one);
        back.SetVector("_Area",new(area.x,area.y,area.width,area.height));back.SetFloat("_Aspect",aspect);
        Put(wall,back,far*Matrix4x4.Scale(new(2*half*aspect,2*half,1)),false);
        foreach(var p in plinths)Put(p.mesh,p.look,p.at,true);
        // Paper falls behind the winners and clear of the title.
        for(int i=0;i<106;i++){
            float y=Repeat(i*167+t*(65+i%6*13),590),x=Repeat(i*97+18*Sin(t*2+i),710),a=i+t*3,wide=2*Cos(t*4+i),c=Cos(a),s=Sin(a);if(y<175&&Abs(x-355)<220||y>490)wide=0;
            for(int k=0;k<4;k++){float px=(k is 0 or 1?-1:1)*wide,py=(k is 0 or 3?-1:1)*(wide==0?0:4);flakes[i*4+k]=new((x+px*c-py*s-355)/100,(295-y-px*s-py*c)/100,0);flakeTint[i*4+k]=tones[i%4];}
        }
        paper.SetVertices(flakes);paper.SetColors(flakeTint);
        Put(paper,flutter,Matrix4x4.TRS(Home+new Vector3(0,2.95f,0)+look*3,eye.transform.rotation,Vector3.one),false);
        foreach(var s in seats){
            // Each starts a little further into the same party.
            s.actor.Move(settled?dt:.3f+s.order*.16f,0,true);
            s.actor.root.rotation=Quaternion.Euler(0,-(-s.x*.15f+.12f*Sin(PI*2*(t/2+s.order*.16f)))*Rad2Deg,0);
        }
        settled=true;
    }
    public void Dispose(){Shader.SetGlobalFloat("_HdStudio",0);foreach(var s in seats)if(s.actor?.root)s.actor.Drop();foreach(var o in owned)UnityEngine.Object.Destroy(o);}
}
