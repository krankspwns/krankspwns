#if UNITY_5_3_OR_NEWER
using UnityEngine;
using System.Collections.Generic;

// The Joker's casino: a card table under a neon city, a roulette wheel to ride,
// poker chip trampolines and giant cards that swing round as you run through.
public sealed partial class PartyTable {
    static readonly Color BombFelt=new Color(.05f,.4f,.31f),ChipRed=new Color(.86f,.18f,.28f),ChipCream=new Color(.97f,.94f,.87f),
        CardPaper=new Color(.99f,.96f,.9f),CardInk=new Color(.1f,.07f,.15f),NightSky=new Color(.075f,.035f,.17f);
    static readonly Color[] Neon={new Color(1,.31f,.6f),new Color(.2f,.86f,1),new Color(1,.79f,.25f),new Color(.6f,.42f,1)};
    Transform bombBall;

    // Outlines, going round against the clock from the right.
    static Vector2[] Outline(int n,System.Func<float,Vector2> at){var p=new Vector2[n];for(int i=0;i<n;i++)p[i]=at(i*2*Mathf.PI/n);return p;}
    static Vector2[] Disc(float r,Vector2 at=default)=>Outline(24,a=>at+new Vector2(Mathf.Cos(a),Mathf.Sin(a))*r);
    static Vector2[] RoundBox(float wide,float high,float r){
        var p=new List<Vector2>();
        for(int c=0;c<4;c++)for(int i=0;i<=5;i++){
            float a=(c*90+i*18)*Mathf.Deg2Rad;
            p.Add(new Vector2((c==0||c==3?1:-1)*(wide/2-r)+Mathf.Cos(a)*r,(c<2?1:-1)*(high/2-r)+Mathf.Sin(a)*r));
        }
        return p.ToArray();
    }
    static Vector2[] Heart(float k,bool flip=false)=>Outline(36,a=>{
        if(flip)a=-a;
        return new Vector2(-.9f*Mathf.Pow(Mathf.Sin(a),3),(flip?-1:1)*(13*Mathf.Cos(a)-5*Mathf.Cos(2*a)-2*Mathf.Cos(3*a)-Mathf.Cos(4*a))/17)*k;
    });
    // Hearts, diamonds, spades and clubs, flat and facing -z.
    static void Suit(BombSoup soup,int suit,Vector2 at,float k,float z,Color tint,bool down=false){
        void Part(Vector2[] p){
            if(down)for(int i=0;i<p.Length;i++)p[i]=-p[i];
            soup.Plate(p,at,z,tint);
        }
        if(suit==0){Part(Heart(k));return;}
        if(suit==1){Part(new[]{new Vector2(.72f,0)*k,new Vector2(0,1)*k,new Vector2(-.72f,0)*k,new Vector2(0,-1)*k});return;}
        Part(new[]{new Vector2(.32f,-1)*k,new Vector2(0,.1f)*k,new Vector2(-.32f,-1)*k});
        if(suit==2)Part(Heart(.85f*k,true));
        else foreach(var c in new[]{new Vector2(0,.48f),new Vector2(-.45f,-.15f),new Vector2(.45f,-.15f)})Part(Disc(.43f*k,c*k));
    }

    void BuildCasino(Transform set){
        var a=bomb.match.arena;float ring=(float)a.ring;
        var gold=Shine(Brass,.87f);
        // Plain felt and thin gold lines, so runners and peels stand out.
        BombPart(set,"Felt",Lathe(96,0,0,ring+1,0,0,0),Shine(BombFelt,.03f));
        foreach(float r in new[]{ring-1.2f,(float)a.carouselRadius+1.1f})
            BombPart(set,"Line",Lathe(96,0,0,r,.008f,r-.11f,.008f),gold);
        BombWall(set);
        // Each card stands on a small gold foot.
        foreach(var c in a.cards)
            BombPart(set,"Foot",Lathe(20,0,0,.34f,0,.34f,.05f,.1f,.1f,.07f,CardLow+.02f),gold,ArenaPoint(c.x,c.z));
        // The stands, where players who are out cheer and throw.
        Color low=new Color(.17f,.085f,.33f),high=new Color(.22f,.11f,.41f);
        for(int row=0;row<3;row++){
            float r=ring+.95f+row*1.3f,top=.8f+row*1.1f;
            BombPart(set,"Step",Lathe(96,0,0,r+1.3f,top,r,top),BombPaint(row%2==0?high:low));
            BombPart(set,"Riser",Bowl(96,r,row==0?0:top-1.1f,top),BombPaint(row%2==0?low:high));
            BombPart(set,"Lip",Bowl(96,r-.01f,top-.07f,top+.01f),gold);
        }
        BuildWheel((float)a.carouselRadius);
        bombPads=BombGroup("Trampolines",bombRoot);
        for(int i=0;i<a.pads.Length;i++)BuildChip(ArenaPoint(a.pads[i].x,a.pads[i].z),new[]{ChipRed,new Color(.2f,.42f,.95f),new Color(.96f,.62f,.1f),new Color(.55f,.25f,.9f)}[i%4]);
    }
    // A round wall seen from inside.
    Mesh Bowl(int n,float r,float low,float high){
        var v=new List<Vector3>();var tri=new List<int>();
        for(int i=0;i<=n;i++){float a=i*Mathf.PI*2/n;var d=new Vector3(Mathf.Cos(a)*r,0,Mathf.Sin(a)*r);v.Add(d+Vector3.up*low);v.Add(d+Vector3.up*high);}
        for(int i=0;i<n;i++){int p=i*2;tri.AddRange(new[]{p,p+2,p+1,p+1,p+2,p+3});}
        return BombMesh("Bowl",v,tri);
    }
    // The ring wall: chips laid end to end under a gold rail.
    void BombWall(Transform parent){
        float ring=(float)bomb.match.arena.ring;
        for(int i=0;i<60;i++){
            float ang=i*Mathf.PI*2/60;
            BombShape(parent,new Vector3(Mathf.Cos(ang)*(ring+.25f),.33f,Mathf.Sin(ang)*(ring+.25f)),new Vector3(.35f,.66f,ring*2*Mathf.PI/60+.05f),
                i%2==0?ChipRed:ChipCream).localRotation=Quaternion.Euler(0,-ang*Mathf.Rad2Deg,0);
        }
        BombPart(parent,"Rail",Lathe(96,0,0,ring+.5f,.62f,ring+.52f,.74f,ring+.25f,.83f,ring-.01f,.74f,ring+.03f,.62f),Shine(Brass,.87f));
    }
    // A roulette wheel you can ride. Its flat deck is as high as the rules say.
    void BuildWheel(float cr){
        bombCarousel=BombGroup("Wheel",bombRoot);
        var gold=Shine(Brass,.87f);
        BombPart(bombCarousel,"Bowl",Lathe(72,0,0,cr,0,cr,.15f,cr-.1f,.21f,cr-.3f,.21f,cr-.3f,.17f),gold);
        const int slots=20;
        for(int i=0;i<slots;i++){
            var v=new List<Vector3>();float from=i*Mathf.PI*2/slots,to=(i+1)*Mathf.PI*2/slots;
            foreach(float r in new[]{cr-.28f,1f})foreach(float an in new[]{from,(from+to)/2,to})v.Add(new Vector3(Mathf.Cos(an)*r,.18f,Mathf.Sin(an)*r));
            BombPart(bombCarousel,"Slot",BombMesh("Slot",v,new List<int>{0,3,1,1,3,4,1,4,2,2,4,5}),
                Shine(i==0||i==slots/2?new Color(.1f,.62f,.34f):i%2==0?new Color(.8f,.14f,.24f):new Color(.1f,.075f,.13f),.3f));
            BombShape(bombCarousel,new Vector3(Mathf.Cos(from)*(cr+.72f)/2,.19f,Mathf.Sin(from)*(cr+.72f)/2),new Vector3(.045f,.03f,cr-1.28f),Brass).localRotation=Quaternion.Euler(0,90-from*Mathf.Rad2Deg,0);
        }
        // A slim turned post, with its arms above everyone's head.
        BombPart(bombCarousel,"Hub",Lathe(40,0,0,1.02f,.18f,.98f,.21f,.55f,.25f,.45f,.5f,.28f,.85f,.24f,2.1f,.4f,2.25f,.4f,2.5f,.22f,2.75f,.14f,3.1f),gold);
        for(int i=0;i<4;i++){
            float an=i*Mathf.PI/2;var d=new Vector3(Mathf.Cos(an),0,Mathf.Sin(an));
            BombShape(bombCarousel,d*.45f+Vector3.up*2.38f,new Vector3(.11f,.45f,.11f),Brass,PrimitiveType.Cylinder).localRotation=Quaternion.FromToRotation(Vector3.up,d);
            Gloss(bombCarousel,d*.95f+Vector3.up*2.38f,.28f,ChipRed);
        }
        Gloss(bombCarousel,Vector3.up*3.3f,.55f,new Color(.5f,.22f,.85f));
        BombMerge(bombCarousel);
        // The ball runs the other way round the rim.
        bombBall=BombGroup("Ball",bombRoot);
        Gloss(bombBall,new Vector3(cr-.17f,.33f,0),.25f,Color.white);
    }
    void Gloss(Transform parent,Vector3 at,float size,Color tint)=>
        BombShape(parent,at,Vector3.one*size,tint,PrimitiveType.Sphere).GetComponent<Renderer>().sharedMaterial=Shine(tint,.8f);
    // A poker chip with a springy middle.
    void BuildChip(Vector3 at,Color tint){
        var body=Shine(tint,.3f);var pale=Shine(Color.Lerp(tint,Color.white,.62f),.25f);
        BombPart(bombPads,"Chip",Lathe(48,0,0,1.13f,0,1.17f,.05f,1.17f,.22f,1.13f,.27f,.84f,.27f,.84f,.2f),body,at);
        BombPart(bombPads,"Middle",Lathe(48,0,0,.85f,.235f,.5f,.215f,0,.21f),pale,at);
        BombPart(bombPads,"Line",Lathe(48,0,0,.58f,.235f,.48f,.23f),body,at);
        for(int i=0;i<8;i++){
            float a=i*Mathf.PI/4;
            BombShape(bombPads,at+new Vector3(Mathf.Cos(a)*1.01f,.139f,Mathf.Sin(a)*1.01f),new Vector3(.35f,.275f,.34f),ChipCream).localRotation=Quaternion.Euler(0,-a*Mathf.Rad2Deg,0);
        }
    }

    // The city round the table, in the same draw as the crowd. Lit windows and signs twinkle with it.
    static void BuildCity(BombSoup soup,float ring){
        var r=new System.Random(4);
        float R(float a,float b)=>a+(float)r.NextDouble()*(b-a);
        void Lit()=>soup.act=new Vector2(R(0,1),-1);
        const int towers=30;
        for(int i=0;i<towers;i++){
            float a=i*Mathf.PI*2/towers,far=ring+18+R(-1,2.5f),high=R(8,21),wide=R(3.6f,5.6f);
            var turn=Quaternion.LookRotation(new Vector3(Mathf.Cos(a),0,Mathf.Sin(a)));
            soup.place=Matrix4x4.TRS(turn*Vector3.forward*far,turn,Vector3.one);
            soup.act=Vector2.zero;
            soup.Slab(new Vector3(0,high/2-1.5f,1.5f),new Vector3(wide,high+3,3),i%2==0?new Color(.12f,.065f,.27f):new Color(.16f,.085f,.36f));
            var neon=Neon[i%4];Lit();
            soup.Slab(new Vector3(0,high+.05f,1.5f),new Vector3(wide+.16f,.16f,3.2f),neon);
            int across=wide>4.6f?4:3;
            for(float y=2.6f;y<high-.8f;y+=1.25f)for(int x=0;x<across;x++){
                if(R(0,1)>.62f)continue;
                Lit();
                soup.Plate(RoundWindow,new Vector2(((x+.5f)/across-.5f)*wide*.92f,y),-.05f,R(0,1)>.75f?Neon[r.Next(4)]:new Color(1,.86f,.6f)*R(.55f,1));
            }
            // A neon suit on every fourth roof.
            if(i%4==1){Lit();Suit(soup,i/4%4,new Vector2(0,high+2.1f),1.7f,1.2f,Neon[(i/4+1)%4]);}
        }
        for(int i=0;i<90;i++){
            float a=R(0,Mathf.PI*2),up=R(14,46);
            soup.place=Matrix4x4.identity;Lit();
            soup.AddGem(new Vector3(Mathf.Cos(a)*62,up,Mathf.Sin(a)*62),Vector3.one*R(.1f,.24f),new Color(.85f,.85f,1));
        }
        // Two great dice float over the far stands.
        soup.act=Vector2.zero;
        Die(soup,new Vector3(-.62f,0,.79f)*(ring+9.5f)+Vector3.up*7.4f,Quaternion.Euler(28,-15,15),CardPaper,CardInk);
        Die(soup,new Vector3(.8f,0,-.6f)*(ring+9.5f)+Vector3.up*7.8f,Quaternion.Euler(-24,140,-18),ChipRed,Color.white);
        soup.place=Matrix4x4.identity;
    }
    static readonly Vector2[] RoundWindow={new(.34f,-.3f),new(.34f,.3f),new(-.34f,.3f),new(-.34f,-.3f)};
    static void Die(BombSoup soup,Vector3 at,Quaternion turn,Color tint,Color pip){
        var whole=Matrix4x4.TRS(at,turn,Vector3.one);
        soup.place=whole;soup.Slab(Vector3.zero,Vector3.one*1.94f,tint*.82f);
        Quaternion[] side={Quaternion.identity,Quaternion.Euler(0,90,0),Quaternion.Euler(90,0,0),Quaternion.Euler(-90,0,0),Quaternion.Euler(0,-90,0),Quaternion.Euler(0,180,0)};
        for(int f=0;f<6;f++){
            soup.place=whole*Matrix4x4.Rotate(side[f]);int n=f+1;
            soup.Plate(RoundBox(2,2,.34f),Vector2.zero,-1,tint);
            void Pip(float x,float y)=>soup.Plate(Disc(.19f),new Vector2(x,y)*.52f,-1.03f,pip);
            if(n%2==1)Pip(0,0);
            if(n>1){Pip(-1,1);Pip(1,-1);}
            if(n>3){Pip(1,1);Pip(-1,-1);}
            if(n==6){Pip(-1,0);Pip(1,0);}
        }
    }

    // ---- The giant cards ----
    // Low enough that a Joker on someone's head peeks over the top.
    const float CardWide=2.4f,CardHigh=2.95f,CardLow=.15f;
    Material bombCardPaint,bombCardClear;
    static readonly int CardFade=Shader.PropertyToID("_Fade");
    sealed class TallCard {
        public Transform t;
        public Renderer r;
        public Quaternion rest;
        public float turn,speed,home,side=1,hand=1,fade=1;
        public bool pushed;
    }
    readonly List<TallCard> bombCards=new();
    void BuildCards(){
        bombCardPaint=new Material(Resources.Load<Shader>("BombCard"));
        bombCardClear=new Material(bombCardPaint){renderQueue=2980};
        bombCardClear.SetFloat("_Src",(float)UnityEngine.Rendering.BlendMode.SrcAlpha);bombCardClear.SetFloat("_Dst",(float)UnityEngine.Rendering.BlendMode.OneMinusSrcAlpha);
        var cards=bomb.match.arena.cards;
        for(int i=0;i<cards.Length;i++){
            var c=cards[i];var soup=new BombSoup();int suit=new[]{0,2,1}[i%3];
            var ink=suit<2?ChipRed:CardInk;
            // The nearest parts first, so a card in your way is see-through only once.
            foreach(bool back in new[]{false,true}){
                soup.place=Matrix4x4.Rotate(Quaternion.Euler(0,back?180:0,0));
                Suit(soup,suit,Vector2.zero,.66f,-.1f,ink);
                Suit(soup,suit,new Vector2(-CardWide/2+.36f,CardHigh/2-.42f),.23f,-.1f,ink);
                Suit(soup,suit,new Vector2(CardWide/2-.36f,-CardHigh/2+.42f),.23f,-.1f,ink,true);
                soup.Plate(RoundBox(CardWide-.16f,CardHigh-.16f,.25f),Vector2.zero,-.08f,CardPaper,.12f);
                soup.Plate(RoundBox(CardWide,CardHigh,.3f),Vector2.zero,-.06f,Brass,.8f);
            }
            soup.place=Matrix4x4.identity;soup.Edge(RoundBox(CardWide,CardHigh,.3f),.06f,Brass,.8f);
            var mesh=soup.Build("Card");bombMeshes.Add(mesh);
            var t=BombGroup("Card",bombRoot);
            t.localPosition=ArenaPoint(c.x,c.z,CardLow+CardHigh/2);
            t.gameObject.AddComponent<MeshFilter>().sharedMesh=mesh;
            var r=t.gameObject.AddComponent<MeshRenderer>();r.sharedMaterial=bombCardPaint;
            var rest=Quaternion.LookRotation(new Vector3((float)-c.dz,0,(float)c.dx));t.localRotation=rest;
            bombCards.Add(new TallCard{t=t,r=r,rest=rest});
        }
    }
    // A runner pushes one side of a card ahead of them, and it swings on round once they are past.
    void MoveCards(float dt){
        var me=bomb.Me;
        if(bombBall&&!reduce)bombBall.localRotation=Quaternion.Euler(0,Time.time*95,0);
        foreach(var d in bombCards){
            float best=1.15f,want=0;bool push=false;
            for(int i=0;i<runners.Length;i++){
                if(!bomb.match.players[i].alive||runners[i].Position.y>2.4f)continue;
                var at=Quaternion.Inverse(d.rest)*(runners[i].Position-new Vector3(d.t.localPosition.x,0,d.t.localPosition.z));
                if(Mathf.Abs(at.x)>CardWide/2+.15f||Mathf.Abs(at.z)>=best)continue;
                if(!d.pushed){d.side=at.z<0?1:-1;d.hand=at.x<0?-1:1;d.home=Mathf.Round(d.turn/180)*180;}
                best=Mathf.Abs(at.z);push=true;
                float ahead=Mathf.Max(0,at.z*d.side+.65f);
                want=d.home-d.side*d.hand*Mathf.Atan2(ahead,Mathf.Max(.3f,at.x*d.hand))*Mathf.Rad2Deg;
            }
            // Let go, it settles the nearest way: back again, or right round.
            if(d.pushed&&!push)d.home=Mathf.Round((d.turn+d.speed*.12f)/180)*180;
            d.pushed=push;
            if(!push)want=d.home;
            if(reduce){d.turn=want;d.speed=0;}
            else{
                int steps=Mathf.CeilToInt(dt/.02f);float h=steps>0?dt/steps:0;
                for(int k=0;k<steps;k++){d.speed+=((want-d.turn)*(push?420:38)-d.speed*(push?36:4.2f))*h;d.turn+=d.speed*h;}
            }
            d.t.localRotation=d.rest*Quaternion.Euler(0,d.turn,0);
            // See through a card that stands between you and your own view.
            bool inWay=me.alive&&CardBetween(d,bombCam.transform.localPosition,runners[bomb.me].Position+Vector3.up);
            d.fade=Mathf.MoveTowards(d.fade,inWay?.3f:1,dt*5);
            d.r.sharedMaterial=d.fade<1?bombCardClear:bombCardPaint;
            bombFade??=new MaterialPropertyBlock();
            bombFade.Clear();bombFade.SetFloat(CardFade,d.fade);d.r.SetPropertyBlock(bombFade);
        }
    }
    static bool CardBetween(TallCard d,Vector3 from,Vector3 to){
        var back=Quaternion.Inverse(d.t.localRotation);
        var a=back*(from-d.t.localPosition);var b=back*(to-d.t.localPosition);
        if(a.z*b.z>=0)return false;
        var at=Vector3.Lerp(a,b,a.z/(a.z-b.z));
        return Mathf.Abs(at.x)<CardWide/2&&Mathf.Abs(at.y)<CardHigh/2;
    }
    void ClearCards(){Destroy(bombCardPaint);Destroy(bombCardClear);bombCards.Clear();bombBall=null;}
}
#endif
