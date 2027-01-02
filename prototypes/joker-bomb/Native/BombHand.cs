#if UNITY_5_3_OR_NEWER
using UnityEngine;

// The secret cards: a hand of five to pick from before each round, and the one you
// picked as a button beside Dodge. Their pictures are drawn in code, once.
public sealed partial class PartyTable {
    const int CardPaperInk=0xfff8ea,CardDark=0x2b1638;
    static readonly int[] PowerInk={0x1f6fe0,0x7b3fd6,0xd92f45,0x0f9fd0,0x1f9a52};
    static readonly string[] PowerRank={"A","K","Q","J","10"};
    // Which suit each card wears: spade, heart, diamond, club.
    static readonly int[] PowerSuit={0,3,1,2,3};
    static int PowerIndex(string id)=>System.Array.IndexOf(BombRules.Powers,id);
    static Color PowerTint(int k)=>Color.Lerp(Tone(PowerInk[k]),Color.white,.58f);
    readonly Texture2D[] bombPowerArt=new Texture2D[5],bombSuitArt=new Texture2D[4];
    GUIStyle bombCardText;
    // The round the hand was dealt for, when, and the card that is on its way to its place.
    int bombDealt,bombFlying=-1;
    float bombReadyAt,bombDealAt,bombFlyAt=-9,bombUsedAt=-9;
    bool bombHand;

    // ---- The pictures: shapes laid over each other, each with a dark line round it.
    sealed class BombInk {
        readonly int n;public readonly Color[] px;public float x,y;int i;
        public BombInk(int n){this.n=n;px=new Color[n*n];}
        public Texture2D Draw(System.Action<BombInk> shape){
            for(int b=0;b<n;b++)for(int a=0;a<n;a++){i=b*n+a;x=(a+.5f)/n*2-1;y=(b+.5f)/n*2-1;shape(this);}
            var t=new Texture2D(n,n,TextureFormat.RGBA32,true){wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
            t.SetPixels(px);t.Apply(true,true);return t;
        }
        // d is the distance to the shape's edge, below zero inside.
        public void Fill(float d,Color c){
            float a=c.a*Mathf.Clamp01(.5f-d*n/2);if(a<=0)return;
            var p=px[i];float all=a+p.a*(1-a);
            px[i]=new Color((c.r*a+p.r*p.a*(1-a))/all,(c.g*a+p.g*p.a*(1-a))/all,(c.b*a+p.b*p.a*(1-a))/all,all);
        }
        public void Shape(float d,Color c,float line=.05f){Fill(d-line,Line);Fill(d,c);}
        public static readonly Color Line=new Color(.13f,.05f,.18f);
        public float Ring(float cx,float cy,float r)=>Mathf.Sqrt((x-cx)*(x-cx)+(y-cy)*(y-cy))-r;
        public float Rod(float ax,float ay,float bx,float by,float r){
            float ux=bx-ax,uy=by-ay,u=Mathf.Clamp01(((x-ax)*ux+(y-ay)*uy)/(ux*ux+uy*uy)),dx=x-ax-ux*u,dy=y-ay-uy*u;
            return Mathf.Sqrt(dx*dx+dy*dy)-r;
        }
        public float Box(float cx,float cy,float w,float h,float turn,float r){
            float c=Mathf.Cos(turn),s=Mathf.Sin(turn),u=Mathf.Abs((x-cx)*c+(y-cy)*s)-w+r,v=Mathf.Abs((y-cy)*c-(x-cx)*s)-h+r;
            float ou=Mathf.Max(u,0),ov=Mathf.Max(v,0);return Mathf.Sqrt(ou*ou+ov*ov)+Mathf.Min(Mathf.Max(u,v),0)-r;
        }
        // A star of five points.
        public float Star(float cx,float cy,float r){
            float a=Mathf.Atan2(x-cx,y-cy),d=Mathf.Sqrt((x-cx)*(x-cx)+(y-cy)*(y-cy)),step=Mathf.PI*2/5;
            a=Mathf.Abs(Mathf.Repeat(a+step/2,step)-step/2);
            Vector2 p=new(d*Mathf.Sin(a),d*Mathf.Cos(a)),tip=new(0,r),dent=new Vector2(Mathf.Sin(step/2),Mathf.Cos(step/2))*(r*.45f),along=(dent-tip).normalized;
            return (p.x-tip.x)*-along.y+(p.y-tip.y)*along.x;
        }
        public float Heart(float cy,float size){
            float u=Mathf.Abs(x)/size,v=(y-cy)/size;const float h=.45f;
            float sq=Mathf.Max(Mathf.Abs((u+v)*.7071f),Mathf.Abs((u-v)*.7071f))-h,lobe=Mathf.Sqrt((u-.318f)*(u-.318f)+(v-.318f)*(v-.318f))-h;
            return Mathf.Min(sq,lobe)*size;
        }
        // The card's own colour, with light fanning out from the middle.
        public void Panel(Color c){
            float d=Mathf.Sqrt(x*x+y*y),ray=Mathf.Repeat(Mathf.Atan2(y,x)/(Mathf.PI*2)*12+.25f,1)<.5f?.1f:0;
            var tint=Color.Lerp(Color.Lerp(c,Color.white,.42f),Color.Lerp(c,Color.black,.16f),Mathf.Clamp01(d/1.25f));
            tint=Color.Lerp(tint,Color.white,ray*Mathf.Clamp01(1.2f-d*.6f));tint.a=1;
            Fill(Box(0,0,1,1,0,.16f),tint);
        }
    }
    static void DrawPower(BombInk k,int power){
        Color white=Color.white,gold=new(1,.78f,.25f);float x=k.x,y=k.y;
        k.Panel(Tone(PowerInk[power]));
        switch(power){
            case 0:{
                // A heraldic shield: gold rim, two halves of blue and a star.
                float ax=Mathf.Abs(x),d=y>.15f?Mathf.Max(ax-.6f,y-.7f):Mathf.Sqrt((ax+.45f)*(ax+.45f)+(y-.15f)*(y-.15f))-1.05f;
                k.Shape(d,gold,.06f);k.Fill(d+.1f,BombInk.Line);
                k.Fill(d+.13f,x<0?new Color(.3f,.62f,1):new Color(.13f,.4f,.88f));
                k.Fill(Mathf.Max(d+.13f,Mathf.Abs(x+y*.55f+.2f)-.07f),new Color(1,1,1,.3f));
                k.Shape(k.Star(0,.02f,.38f),white,.045f);break;
            }
            case 1:{
                // A ghost that is fading from the feet up.
                float body=y>.16f?k.Ring(0,.16f,.47f):Mathf.Max(Mathf.Abs(x)-.47f,-.6f+.1f*Mathf.Cos(x*13.4f)-y);
                float fade=Mathf.Clamp01((y+.72f)/.75f);
                k.Fill(body-.055f,new Color(.13f,.05f,.18f,fade));k.Fill(body,new Color(.97f,.94f,1,.25f+.75f*fade));
                k.Fill(Mathf.Max(body,-k.Ring(-.1f,.24f,.5f)),new Color(.72f,.6f,.95f,.55f*fade));
                foreach(float s in new[]{-.17f,.17f}){float ex=(x-s)/.085f,ey=(y-.2f)/.13f;k.Fill((Mathf.Sqrt(ex*ex+ey*ey)-1)*.09f,BombInk.Line);k.Fill(k.Ring(s+.025f,.25f,.03f),white);}
                k.Fill(Mathf.Max(k.Ring(0,.02f,.1f),y-.02f),BombInk.Line);
                foreach(var p in new[]{new Vector3(-.66f,.5f,.16f),new Vector3(.68f,.24f,.12f),new Vector3(-.7f,-.3f,.1f),new Vector3(.62f,-.5f,.15f)}){
                    float u=Mathf.Abs(x-p.x)/p.z,v=Mathf.Abs(y-p.y)/p.z;k.Fill((Mathf.Sqrt(u)+Mathf.Sqrt(v)-1)*p.z*.5f,white);
                }
                break;
            }
            case 2:{
                // A boxing glove on a folding arm.
                Vector2 from=new(-.86f,-.8f),to=new(.2f,.16f),along=(to-from)/4,side=new Vector2(-along.y,along.x).normalized*.17f;
                var steel=new Color(.86f,.9f,.96f);
                for(int pass=0;pass<2;pass++)for(int i=0;i<4;i++){
                    Vector2 a=from+along*i,b=a+along;
                    Vector2 p=a+side,q=b-side,r=a-side,s=b+side;
                    float one=k.Rod(p.x,p.y,q.x,q.y,.042f),two=k.Rod(r.x,r.y,s.x,s.y,.042f);
                    if(pass==0){k.Shape(one,Color.Lerp(steel,Color.black,.2f),.04f);k.Shape(two,steel,.04f);}
                    else k.Shape(k.Ring((a.x+b.x)/2,(a.y+b.y)/2,.045f),gold,.03f);
                }
                k.Shape(k.Box(.2f,.16f,.1f,.25f,.736f,.06f),white,.05f);
                var red=new Color(.96f,.2f,.24f);
                float fist=Mathf.Min(k.Box(.48f,.42f,.33f,.31f,.736f,.24f),k.Ring(.56f,.5f,.3f));
                k.Shape(fist,red,.055f);
                k.Shape(k.Rod(.24f,.5f,.4f,.68f,.105f),Color.Lerp(red,Color.white,.12f),.045f);
                k.Fill(k.Rod(.66f,.6f,.72f,.44f,.035f),new Color(1,1,1,.7f));break;
            }
            case 3:{
                // A snowflake: one arm, folded round six times.
                float a=Mathf.Atan2(x,y),r=Mathf.Sqrt(x*x+y*y),six=Mathf.PI/3;a=Mathf.Abs(Mathf.Repeat(a+six/2,six)-six/2);
                float ox=k.x,oy=k.y;k.x=r*Mathf.Sin(a);k.y=r*Mathf.Cos(a);
                float d=Mathf.Min(k.Rod(0,0,0,.8f,.06f),Mathf.Min(k.Rod(0,.36f,.19f,.55f,.05f),k.Rod(0,.58f,.14f,.72f,.045f)));
                float hex=k.y-.2f;
                k.x=ox;k.y=oy;
                k.Fill(d-.06f,new Color(.03f,.25f,.5f));k.Fill(hex-.05f,new Color(.03f,.25f,.5f));
                k.Fill(Mathf.Min(d,hex),new Color(.93f,.99f,1));k.Fill(hex+.07f,new Color(.45f,.85f,1));break;
            }
            default:{
                // A bomb inside an arrow that turns back on itself.
                float r=Mathf.Sqrt(x*x+y*y),a=Mathf.Repeat(Mathf.Atan2(y,x)*Mathf.Rad2Deg-70,360);
                float arc=a<282?Mathf.Abs(r-.68f)-.1f:9;
                // The head points the way it came from.
                float h=(70+282)*Mathf.Deg2Rad;Vector2 tip=new(Mathf.Cos(h)*.68f,Mathf.Sin(h)*.68f),fwd=new(-Mathf.Sin(h),Mathf.Cos(h)),off=new Vector2(x,y)-tip;
                float u=Vector2.Dot(off,fwd),v=Mathf.Abs(off.x*-fwd.y+off.y*fwd.x),head=Mathf.Max(-u-.04f,(v-.29f+u*.8f)*.78f);
                float arrow=Mathf.Min(arc,head);
                k.Fill(arrow-.055f,BombInk.Line);k.Fill(arrow,gold);
                k.Shape(k.Rod(.12f,.24f,.22f,.38f,.05f),new Color(.9f,.82f,.62f),.03f);
                k.Shape(k.Ring(0,-.04f,.32f),new Color(.13f,.12f,.17f),.05f);
                k.Fill(k.Ring(-.12f,.1f,.075f),new Color(1,1,1,.85f));
                k.Fill(k.Star(.27f,.43f,.13f),new Color(1,.5f,.15f));k.Fill(k.Star(.27f,.43f,.07f),white);break;
            }
        }
    }
    static void DrawSuit(BombInk k,int suit){
        float stem=Mathf.Max(Mathf.Abs(k.x)-.07f-Mathf.Max(0,-.35f-k.y)*.5f,Mathf.Max(k.y-.1f,-.86f-k.y)),d;
        if(suit==1)d=k.Heart(-.12f,1);
        else if(suit==2)d=(Mathf.Abs(k.x)*1.3f+Mathf.Abs(k.y)-.9f)*.6f;
        else if(suit==0){k.y=-k.y;d=k.Heart(-.24f,.95f);k.y=-k.y;d=Mathf.Min(d,stem);}
        else d=Mathf.Min(stem,Mathf.Min(k.Ring(0,.42f,.38f),Mathf.Min(k.Ring(-.42f,-.16f,.38f),Mathf.Min(k.Ring(.42f,-.16f,.38f),k.Ring(0,0,.2f)))));
        k.Fill(d,Color.white);
    }
    // Made while the arena is being built, so nothing stutters later, and kept between matches.
    void BuildHand(){
        for(int i=0;i<5;i++)if(!bombPowerArt[i]){int p=i;bombPowerArt[i]=new BombInk(176).Draw(k=>DrawPower(k,p));}
        for(int i=0;i<4;i++)if(!bombSuitArt[i]){int s=i;bombSuitArt[i]=new BombInk(48).Draw(k=>DrawSuit(k,s));}
    }

    // ---- The cards themselves.
    const float HandWide=214,HandHigh=326;
    // Turn and size what is drawn next about a point.
    static Matrix4x4 About(Vector2 at,float turn,float size)=>Matrix4x4.TRS(at,Quaternion.Euler(0,0,turn),new Vector3(size,size,1));
    // A poker card about the middle of the screen's matrix: rank and suit in two corners, a picture and what it does.
    void PokerCard(int k,bool lit,float show){
        var r=new Rect(-HandWide/2,-HandHigh/2,HandWide,HandHigh);int ink=PowerInk[k];
        Fill(new Rect(r.x+3,r.y+9,r.width,r.height),0x090213,18,.5f*show);
        Fill(new Rect(r.x-(lit?5:0),r.y-(lit?5:0),r.width+(lit?10:0),r.height+(lit?10:0)),lit?SetupGold:0x8a6a2a,lit?22:18,show);
        Fill(new Rect(r.x+2,r.y+2,r.width-4,r.height-4),CardPaperInk,16,show);
        void Corner(){
            Words(new Rect(r.x+4,r.y+8,36,36),PowerRank[k],PowerRank[k].Length>1?25:31,ink,TextAnchor.MiddleCenter,true);
            GUI.color=Paint(ink,show);GUI.DrawTexture(new Rect(r.x+12,r.y+44,20,20),bombSuitArt[PowerSuit[k]]);GUI.color=Color.white;
        }
        Corner();
        var was=GUI.matrix;GUI.matrix=was*Matrix4x4.Rotate(Quaternion.Euler(0,0,180));Corner();GUI.matrix=was;
        GUI.color=new Color(1,1,1,show);GUI.DrawTexture(new Rect(-67,r.y+16,134,134),bombPowerArt[k]);GUI.color=Color.white;
        var (name,line,_)=BombLook.Power(BombRules.Powers[k]);
        Words(new Rect(r.x+8,r.y+158,r.width-16,36),name,29,CardDark,TextAnchor.MiddleCenter,true);
        bombCardText??=new GUIStyle{wordWrap=true,richText=false,alignment=TextAnchor.UpperCenter,fontSize=19};
        bombCardText.font=inter;bombCardText.normal.textColor=Tone(0x4b3a58);
        GUI.Label(new Rect(r.x+18,r.y+197,r.width-36,80),line,bombCardText);
    }
    // Deal a hand when a round gets ready. It closes when a card is picked or the round starts.
    void DealHand(){
        var m=bomb.match;
        if(m.phase!="ready"){bombHand=false;if(m.phase!="live")bombDealt=0;return;}
        if(bombDealt==m.round)return;
        bombDealt=m.round;bombReadyAt=Time.time;bombFlying=-1;bombUsedAt=-9;
        if(!bomb.Me.picked)OpenHand();
    }
    void OpenHand(){bombHand=true;bombDealAt=Time.time;BombSound(bombFlick,.7f);}
    static Vector2 HandSpot(int i)=>new Vector2(640+(i-2)*(HandWide+10),556+(i-2)*(i-2)*5);
    Vector2 PowerSpot=>new Vector2((float)bombTouch.right-BombTouch.PowerX,BombTouch.PowerY);
    const float MiniWide=112;
    void DrawPowerHand(){
        var m=bomb.match;
        if(m.phase!="ready")return;
        var screen=GUI.matrix;
        // The card you picked flies to its place beside Dodge while the rest drop away.
        float gone=Time.time-bombFlyAt;
        if(bombFlying>=0&&gone<.5f&&!reduce){
            for(int i=0;i<5;i++){
                var from=HandSpot(i);bool mine=i==bombFlying;float u=Mathf.SmoothStep(0,1,(gone-(mine?.12f:0))/.36f);
                var at=mine?Vector2.Lerp(from+Vector2.down*26,PowerSpot,u):from+Vector2.up*(460*u);
                GUI.matrix=screen*About(at,mine?0:(i-2)*3,mine?Mathf.Lerp(1.06f,MiniWide/HandWide,u):1);PokerCard(i,mine,1);
            }
            GUI.matrix=screen;
        }
        if(!bombHand){
            string wait=bomb.Me.picked&&m.picking>0?"Waiting for "+m.picking+(m.picking==1?" player":" players")+" to pick":null;
            if(wait!=null){Fill(new Rect(440,350,400,46),0x0d0519,16,.78f);Words(new Rect(450,350,380,46),wait,24,0xffffff,TextAnchor.MiddleCenter,true);}
            return;
        }
        Fill(new Rect(394,346,492,40),0x0d0519,16,.78f);
        Words(new Rect(404,346,472,40),"Pick a secret card to use once this round",24,SetupGold,TextAnchor.MiddleCenter,true);
        int kept=PowerIndex(bomb.Me.power),press=-1;
        for(int i=0;i<5;i++){
            float age=Time.time-bombDealAt-i*.06f,u=reduce?1:1-Mathf.Pow(1-Mathf.Clamp01(age/.3f),3);
            var at=HandSpot(i)+Vector2.up*(430*(1-u));
            var place=new Rect(at.x-HandWide/2,at.y-HandHigh/2,HandWide,HandHigh);
            bool over=u>=1&&place.Contains(Event.current.mousePosition)&&!Application.isMobilePlatform;
            GUI.matrix=screen*About(at+Vector2.down*(over?14:0),(i-2)*3*u+(1-u)*24,over?1.04f:1);
            PokerCard(i,over||i==kept,1);
            GUI.matrix=screen;
            if(i==kept){Fill(new Rect(at.x-62,at.y+HandHigh/2-34,124,28),SetupGold,12);Words(new Rect(at.x-60,at.y+HandHigh/2-34,120,28),bomb.Me.picked?"Your pick":"Last time",17,0x3a1650,TextAnchor.MiddleCenter,true);}
            if(u>=1&&GUI.Button(place,GUIContent.none,GUIStyle.none))press=i;
        }
        if(press>=0)PickCard(press);
    }
    void PickCard(int i){
        if(!bomb.Pick(BombRules.Powers[i]))return;
        bombHand=false;bombFlying=i;bombFlyAt=Time.time;Tap();BuzzBy(1);BombSound(bombFlick,1);
    }
    // Your card, in reach of the thumb on Dodge: lit when it would work, draining while it does, turned over once spent.
    void DrawBombPower(){
        var me=bomb.Me;int k=PowerIndex(me.power);var phase=bomb.match.phase;
        if(k<0||bombHand||phase=="ready"&&!me.picked||Time.time-bombFlyAt<.5f&&!reduce&&bombFlying>=0)return;
        var at=PowerSpot;const float w=MiniWide,h=BombTouch.PowerHalfY*2;
        var (left,whole)=BombLook.Lasting(me,bomb.Now);
        bool on=phase=="live"&&bomb.CanUse,active=phase=="live"&&left>0,spent=me.used&&!active;
        float since=Time.time-bombUsedAt,size=on&&!reduce?1+.025f*Mathf.Sin(Time.time*5):since<.15f&&!reduce?1.14f-since:1;
        var was=GUI.matrix;
        // Turning over takes a third of a second.
        GUI.matrix=was*Matrix4x4.TRS(at,Quaternion.identity,new Vector3(size,size,1));
        var r=new Rect(-w/2,-h/2,w,h);
        Fill(new Rect(r.x+1,r.y+6,w,h),0x090213,15,.5f);
        if(spent){
            Fill(r,0x6a5a2c,14,.8f);Fill(new Rect(r.x+3,r.y+3,w-6,h-6),0x38184f,11,.9f);
            GUI.color=new Color(1,1,1,.3f);GUI.DrawTexture(new Rect(-36,-52,72,72),bombSuitArt[PowerSuit[k]]);GUI.color=Color.white;
            Words(new Rect(r.x+4,r.yMax-44,w-8,34),"Used",22,0xbfaed0,TextAnchor.MiddleCenter,true);
        }else{
            if(on||active)Fill(new Rect(r.x-4,r.y-4,w+8,h+8),active?PowerInk[k]:SetupGold,18);
            else Fill(r,0x8a6a2a,14);
            Fill(new Rect(r.x+3,r.y+3,w-6,h-6),CardPaperInk,11);
            GUI.DrawTexture(new Rect(-45,r.y+10,90,90),bombPowerArt[k]);
            string name=BombLook.Power(me.power).name;
            Words(new Rect(r.x+6,r.y+103,w-12,26),name=="Return to Sender"?"Return":name,21,CardDark,TextAnchor.MiddleCenter,true);
            if(active){
                float share=Mathf.Clamp01(left/(float)whole);
                Fill(new Rect(r.x+9,r.yMax-19,w-18,10),0xd9ccb8,5);Fill(new Rect(r.x+9,r.yMax-19,Mathf.Max(10,(w-18)*share),10),PowerInk[k],5);
            }else Words(new Rect(r.x+6,r.yMax-28,w-12,20),phase=="ready"?"Change":on?"Tap to use":me.power=="long"?"Needs Joker":"Not now",15,0x6c5a78);
            if(!on&&!active&&phase=="live")Fill(r,0x120820,14,.46f);
        }
        GUI.matrix=was;
    }
    // The card was pressed: change your mind before the round, use it in the round.
    void PlayCard(){
        if(bomb.match.phase=="ready"){if(bomb.Me.picked)OpenHand();return;}
        if(!bomb.CanUse){
            var me=bomb.Me;
            if(!me.used)BombSay(bomb.Now<me.frozenUntil?"You are frozen!":me.power=="long"?"Use Long Arm when you have the Joker":"Not while you have the Joker",Color.white,true);
            return;
        }
        int k=PowerIndex(bomb.Me.power);
        if(!bomb.UsePower())return;
        bombUsedAt=Time.time;Tap();BuzzBy(2);ShowPower(bomb.me,k);
    }
    void ClearHand(){bombDealt=0;bombHand=false;bombFlying=-1;bombFlyAt=bombUsedAt=-9;}
}
#endif
