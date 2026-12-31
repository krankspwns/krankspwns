using UnityEngine;

// Included only in the Last Laugh and arcade players.
public sealed partial class PartyTable {
    static readonly Color Ruby=new Color(.58f,.09f,.25f);
    static readonly Color Velvet=new Color(.18f,.07f,.18f);
    static readonly Color Pearl=new Color(1,.97f,.88f);

    static void CardFrame(Rect r,Color border,Color fill){
        Box(new Rect(r.x+2,r.y+4,r.width,r.height),Color.black);
        Box(r,border);
        Box(new Rect(r.x+3,r.y+3,r.width-6,r.height-6),fill);
    }
    static void Back(Rect r,string number,bool hover){
        CardFrame(r,hover?Pearl:Gold,Ruby);
        Box(new Rect(r.x+7,r.y+7,r.width-14,r.height-14),Velvet);
        var old=GUI.matrix;
        GUIUtility.RotateAroundPivot(45,r.center);
        float size=r.width*.56f;
        var square=new Rect(r.center.x-size/2,r.center.y-size/2,size,size);
        Box(square,Gold);
        Box(new Rect(square.x+2,square.y+2,size-4,size-4),Ruby);
        GUI.matrix=old;
        Label(r,number,19,Pearl);
    }
    float SeatX(int seat,int seats)=>640+(seat-(seats-1)*.5f)*1.95f*SeatScale*800/7.1f;
    void DrawTransfer(float time){
        if(reduce||time>=.85f||state.sourceSeat<0||state.targetSeat<0)return;
        float x0=SeatX(state.sourceSeat,state.names.Length);
        float x1=SeatX(state.targetSeat,state.names.Length);
        if(time<.42f){
            float u=Mathf.SmoothStep(0,1,time/.42f);
            float x=Mathf.Lerp(x0,x1,u);
            float y=190-85*4*u*(1-u);
            Back(new Rect(x-23,y,46,62),"?",false);
        }else if(state.pairRank!=null){
            float u=(time-.42f)/.43f;
            for(int side=-1;side<=1;side+=2){
                float dx=side*Mathf.Lerp(62,23,Mathf.SmoothStep(0,1,u));
                var r=new Rect(x1+dx-20,182-72*u,40,56);
                CardFrame(r,Gold,Pearl);
                Label(r,state.pairRank,21,Ruby);
            }
            Label(new Rect(x1-90,194,180,50),"PAIR!",24,Gold);
        }
    }
    partial void DrawCardTable(ref bool handled){
        if(state.game!="last-laugh"||state.drawNotice==null||privateOpen)return;
        float t=Time.time-changed;
        DrawTransfer(t);
        if(state.cards==null){
            Label(new Rect(45,66,1190,30),state.drawNotice,18,Gold);
            return;
        }
        handled=true;
        Box(new Rect(38,368,1204,146),Velvet);
        if(state.hiddenCount>0){
            int count=state.hiddenCount;
            float pitch=Mathf.Min(96,1140f/count);
            for(int i=0;i<count;i++){
                var r=new Rect(640+(i-count*.5f)*pitch+4,383,pitch-8,110);
                bool hot=r.Contains(Event.current.mousePosition);
                var draw=r;
                if(hot&&!reduce)draw.y-=8;
                Back(draw,(i+1).ToString(),hot);
                if(GUI.Button(r,GUIContent.none,GUIStyle.none)&&!waiting)Send(i);
            }
        }else{
            Label(new Rect(60,378,1160,67),state.drawNotice,24,Gold);
            Label(new Rect(60,441,1160,52),state.cards.Length==0?
                "You’re out safely. Watch who gets the Joker.":"Waiting for the next draw",19,Pearl);
        }
        string hint=state.detail;
        if(state.hiddenCount==0&&hint.StartsWith(state.drawNotice))
            hint=hint.Substring(state.drawNotice.Length).Trim(' ','•');
        Label(new Rect(40,518,1200,44),hint,18,Pearl);
        int n=state.cards.Length;
        if(n==0)return;
        float spacing=Mathf.Min(105,1150f/n);
        for(int i=0;i<n;i++){
            string code=state.cards[i];
            bool joker=code=="JK";
            string suit=joker?"Joker":code.Substring(code.Length-1);
            string rank=joker?"J":code.Substring(0,code.Length-1);
            string mark=suit switch{"S"=>"Spades","H"=>"Hearts","D"=>"Diamonds","C"=>"Clubs",_=>suit};
            bool selected=i==state.selected;
            Color tint=joker||suit=="D"||suit=="H"?Ruby:Ink;
            float x=640+(i-n*.5f)*spacing+4,y=588-(selected?14:0);
            var slot=new Rect(x,y,spacing-8,120);
            var r=slot;
            if(!reduce&&state.drawNumber==0){
                float u=Mathf.SmoothStep(0,1,(t-i*.032f)/.26f);
                r.x=Mathf.Lerp(640-r.width/2,x,u);
                r.y+=42*(1-u);
            }
            CardFrame(r,selected?Gold:Ruby,selected?Gold:Pearl);
            Label(new Rect(r.x,r.y+9,r.width,60),rank,34,tint);
            Label(new Rect(r.x,r.y+70,r.width,32),mark,15,tint);
            if(state.handActions!=null&&GUI.Button(r,GUIContent.none,GUIStyle.none)&&!waiting)
                Send(state.handActions[i]);
        }
        if(state.shuffleAction>=0&&Button(new Rect(495,728,290,44),"Shuffle my hand")&&!waiting)
            Send(state.shuffleAction);
    }
}
