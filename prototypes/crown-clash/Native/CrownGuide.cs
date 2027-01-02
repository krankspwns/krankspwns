#if UNITY_5_3_OR_NEWER
using System;
using UnityEngine;

// The web's nine-page "How to play" (src/guide.js), drawn with the table's own cards.
public sealed partial class PartyTable {
    int ruleStep;string ruleFor;
    static readonly string[] CrownPages={"The game in one minute","How a round goes","Placing your cards","Row 1 — lowest card loses","Row 2 — highest card loses","Row 3 — closest to 10.5","Row 4 — best pattern","Call the losers","Good to know"};
    void CrownGuide(){
        var box=new Rect(42,6,760,378);
        if(CrownFrame(box,"How to play",BOOKS))return;
        for(int i=0;i<3;i++){
            var r=new Rect(596+i*48,17,46,30);bool on=i==language.index;
            Pane(r,on?0xdcc080:0x26304c,on?0xf0dca6:0x46506e,15);Bold(r,new[]{"EN","简体","繁體"}[i],12,on?0x1a1407:0xd3dae5);
            if(Hit(r)&&!on){SetLanguage(i,true);return;}
        }
        string key=ruleStep+"/"+language.index;if(ruleFor!=key){ruleFor=key;crownScroll=Vector2.zero;}
        var view=new Rect(58,58,728,270);crownScroll=Dragged(view,crownScroll,crownTall);
        const float W=722;const int Body=0xf4ead2,Gild=0xe8d3a2;
        OpenGroup(view);
        float y=-crownScroll.y+4;deckStyle=null;
        Bold(new Rect(0,y,W,26),CrownPages[ruleStep],17,Gild,TextAnchor.MiddleLeft);y+=29;
        void Say2(string text,int ink=Body){float h=Tall(text,13,W);Passage(new Rect(0,y,W,h),text,13,ink);y+=h+9;}
        void Dots(params string[] lines){foreach(var l in lines){float h=Tall(l,13,W-22);Fill(new Rect(4,y+6,7,7),0xc9a96a,3.5f);Passage(new Rect(20,y,W-22,h),l,13,Body);y+=h+8;}}
        void Blank(Rect r){Fill(r,0x2a3350,4);for(float a=0;a<r.width;a+=6){Fill(new Rect(r.x+a,r.y,3,1),0xc9a96a);Fill(new Rect(r.x+a,r.yMax-1,3,1),0xc9a96a);}for(float a=0;a<r.height;a+=6){Fill(new Rect(r.x,r.y+a,1,3),0xc9a96a);Fill(new Rect(r.xMax-1,r.y+a,1,3),0xc9a96a);}}
        void Cards(float mid,float top,float w,params string[] codes){float all=codes.Length*w+(codes.Length-1)*4;for(int i=0;i<codes.Length;i++)FeltCard(new Rect(mid-all/2+i*(w+4),top,w,w*1.44f),codes[i]);}
        void Samples(params (string name,string[] cards,string sum,string tag,int kind)[] all){
            bool sums=Array.Exists(all,a=>a.sum!=null);float h=sums?142:122;
            for(int i=0;i<3;i++){
                var a=all[i];var r=new Rect(i*243,y,236,h);int edge=a.kind==0?0x4e9a74:a.kind==1?0xe0605c:0xc9a96a;
                Pane(r,a.kind==0?0x1c3040:a.kind==1?0x3a2036:0x33323c,edge,12);verbatim=true;Bold(new Rect(r.x,r.y+6,r.width,22),a.name,13);verbatim=false;
                Cards(r.center.x,r.y+31,42,a.cards);
                if(a.sum!=null)Words(new Rect(r.x,r.y+93,r.width,20),a.sum,12,0xd6d3cb);
                float tw=BoldWidth(a.tag,11)+22;var t=new Rect(r.center.x-tw/2,r.yMax-26,tw,19);Fill(t,a.kind==0?0x24543f:a.kind==1?0x8c2f35:0x6b5a32,9);Bold(t,a.tag,11,a.kind==0?0x9ff0c0:a.kind==1?0xffc9c5:0xffe3a0);
            }
            y+=h+12;
        }
        void Scale(string top){
            string[] ranks={"2","3","4","5","6","7","8","9","10","J","Q","K","A"};float w=(W-12*4)/13;
            for(int i=0;i<13;i++){var r=new Rect(i*(w+4),y,w,25);bool on=ranks[i]==top;Fill(r,on?0xdcc080:0x26304c,6);Bold(r,ranks[i],13,on?0x1a1407:0xe3e8f0);}
            y+=28;Words(new Rect(0,y,40,16),"low",11,0xb9bfd0,TextAnchor.MiddleLeft);Fill(new Rect(38,y+8,W-82,1),0xa98e58);Words(new Rect(W-42,y,42,16),"high",11,0xb9bfd0,TextAnchor.MiddleRight);y+=22;
        }
        void Prices(string note,params string[] names){
            Say2(note);string[] costs={"×1","×2","×4","×6"};
            for(int i=0;i<4;i++){var r=new Rect(i*182,y,176,52);Pane(r,0x1d2540,0x36415f,10);Words(new Rect(r.x,r.y+5,176,20),names[i],12,Body);Bold(new Rect(r.x,r.y+23,176,25),costs[i],18,0xffb04a);}
            y+=60;
        }
        switch(ruleStep){
            case 0:
                Say2("Up to 12 players. Everyone gets 7 cards and fills 4 rows. Each row is its own contest, and its loser takes a penalty.");
                string[] rules={"Lowest Card Loses","Highest Card Loses","Closest To 10.5","Best pattern"};
                Pane(new Rect(0,y,W,220),0x1a2340,0x36415f,12);
                for(int i=0;i<4;i++){
                    int n=CrownArena.Rows[i];float top=y+6+i*53;
                    Fill(new Rect(10,top+10,26,26),0xdcc080,13);Bold(new Rect(10,top+10,26,26),(i+1).ToString(),13,0x1a1407);
                    for(int k=0;k<n;k++)Blank(new Rect(98-(n*37-5)/2f+k*37,top,32,46));
                    Bold(new Rect(162,top+5,400,20),rules[i],14,0xffffff,TextAnchor.MiddleLeft);Words(new Rect(162,top+25,300,17),n==1?"1 card":n+" cards",12,0xb9bfd0,TextAnchor.MiddleLeft);
                }
                y+=228;break;
            case 1:
                string[] names={"Deal","Arrange","Ready","Reveal","Penalty"},notes={"The host taps “Shuffle & Deal”.","Place all 7 cards in the rows.","Tap “I’m Ready”. Your cards flip face down.","The host opens rows 1 to 4, one by one.","The loser of each row takes the penalty."};
                for(int i=0;i<5;i++){
                    var r=new Rect(0,y,W,64);Pane(r,0x1d2540,0x36415f,12);Pane(new Rect(14,y+8,48,48),0x2b344f,0xa98e58,11);CrownIcon(new Rect(17,y+11,42,42),DEALT+i);
                    Fill(new Rect(7,y+4,18,18),0xdcc080,9);Bold(new Rect(7,y+4,18,18),(i+1).ToString(),11,0x1a1407);
                    Bold(new Rect(78,y+10,500,22),names[i],14,0xffffff,TextAnchor.MiddleLeft);Words(new Rect(78,y+32,620,20),notes[i],13,0xd6d3cb,TextAnchor.MiddleLeft);y+=72;
                }
                break;
            case 2:
                Pane(new Rect(0,y,W,170),0x1a2340,0x36415f,12);
                Words(new Rect(200,y+32,190,18),"Your hand",12,0xb9bfd0);Cards(295,y+54,42,"KS","3D","9C");CrownIcon(new Rect(272,y+120,18,18),PALM);Bold(new Rect(292,y+119,60,20),"tap",13,Gild,TextAnchor.MiddleLeft);
                Words(new Rect(385,y+62,50,40),"→",26,Gild);
                FeltCard(new Rect(474,y+10,24,35),"7H");Blank(new Rect(474,y+50,24,35));for(int k=0;k<2;k++)Blank(new Rect(459+k*29,y+90,24,35));for(int k=0;k<3;k++)Blank(new Rect(445+k*29,y+130,24,35));
                y+=182;Dots("Tap a card to place it.","Tap a placed card to take it back.","Or hold and drag a card to any slot.");break;
            case 3:
                Say2("Ace is the highest card and 2 is the lowest. The lowest card in the row loses. If several players share the lowest rank (any suit), they all lose.");
                Samples(("Ann",new[]{"9D"},null,"SAFE",0),("Bob",new[]{"3C"},null,"LOSES",1),("Cy",new[]{"AS"},null,"SAFE",0));Scale("A");
                Prices("Penalty is ×1 — but every Ace anyone has in this row doubles up:","no Ace","1 Ace","2 Aces","3 Aces");break;
            case 4:
                Say2("Here the smallest card wins, so the highest card loses (Ace is the highest). Players sharing the highest rank lose together.");
                Samples(("Ann",new[]{"KH"},null,"LOSES",1),("Bob",new[]{"5C"},null,"SAFE",0),("Cy",new[]{"2D"},null,"SAFE",0));Scale("2");
                Prices("Penalty is ×1 — but every 2 anyone has in this row doubles up:","no 2","1 × 2","2 × 2","3 × 2");break;
            case 5:
                Say2("Add your two cards. Over 10.5 is a bust and always loses. If nobody busts, the lowest total loses. Same lowest total? They lose together.");
                float cx=0;foreach(string c in new[]{"Ace = 1","2 to 10 = face value","J Q K = 0.5"}){float w=BoldWidth(c,13)+24;Pane(new Rect(cx,y,w,27),0x26304c,0x46506e,13);Bold(new Rect(cx,y,w,27),c,13);cx+=w+8;}y+=37;
                Samples(("Ann",new[]{"10S","QH"},"10 + 0.5 = 10.5","PERFECT",2),("Bob",new[]{"9D","5C"},"9 + 5 = 14","BUST",1),("Cy",new[]{"AD","JC"},"1 + 0.5 = 1.5","SAFE",0));
                Prices("Penalty is ×1 — but every exact 10.5 doubles up:","no 10.5","1 × 10.5","2 × 10.5","3 × 10.5");break;
            case 6:
                Say2("Three cards form a hand. Only the weakest hand loses (players sharing the weakest hand lose together). The stronger hands held by the other players make the penalty bigger.");
                Bold(new Rect(0,y,200,18),"Weakest ▼",11,0xff9b94,TextAnchor.MiddleLeft);y+=21;
                var rungs=new (string name,string[] cards,string bonus)[]{("No Pattern",new[]{"2C","5D","9S"},"—"),("Pair",new[]{"7H","7C","KD"},"—"),("Straight",new[]{"4S","5H","6D"},"—"),("Three Of One Suit",new[]{"3H","8H","KH"},"+2"),("Three Of A Kind",new[]{"9S","9H","9D"},"+3"),("Straight Flush",new[]{"4S","5S","6S"},"+4"),("Royal Flush",new[]{"QD","KD","AD"},"+5")};
                for(int i=0;i<7;i++){
                    var g=rungs[i];var r=new Rect(0,y,W,50);Pane(r,i==6?0x3a382f:0x1d2540,i==6?0xc9a96a:0x36415f,10);Words(new Rect(8,y,24,50),(i+1).ToString(),12,0xb9bfd0);
                    Bold(new Rect(40,y,300,50),g.name,14,0xffffff,TextAnchor.MiddleLeft);Cards(W-112,y+5,28,g.cards);
                    var t=new Rect(W-50,y+14,42,22);bool none=g.bonus=="—";Fill(t,none?0x2b344f:0xff9a3a,8);Bold(t,g.bonus,13,none?0x8d93a5:0x2b1300);y+=56;
                }
                Bold(new Rect(W-200,y,200,18),"Strongest ▲",11,Gild,TextAnchor.MiddleRight);y+=26;
                Say2("Penalty = the bonuses of everyone else’s hands added up (×1 if none).");Say2("A-2-3 and Q-K-A both count as straights. Royal flush = 10-J-Q, J-Q-K or Q-K-A in one suit.",0xb9bfd0);break;
            case 7:
                int seconds=Table.Map("settings").Int("predSec",15);if(seconds<=0)seconds=15;
                Say2("Once everyone is ready you get "+seconds+" seconds to call who will lose each of the four rows.");
                Pane(new Rect(0,y,W,112),0x26283a,0xa98e58,12);Bold(new Rect(12,y+8,50,22),"Row 1",13,Gild,TextAnchor.MiddleLeft);Words(new Rect(62,y+8,200,22),"Lowest Card Loses",12,0xb9bfd0,TextAnchor.MiddleLeft);Words(new Rect(W-60,y+8,50,22),"Skip",12,0xb9bfd0);
                for(int i=0;i<3;i++){var r=new Rect(12+i*114,y+36,106,68);Pane(r,i==1?0x55492f:0x2b3048,i==1?0xe8d3a2:0x46506e,9);Likeness(new Rect(r.center.x-20,r.y+5,40,40),new[]{"panda","frog","owl"}[i],null,null);verbatim=true;Bold(new Rect(r.x,r.y+46,106,18),new[]{"Ann","Bob","Cy"}[i],12);verbatim=false;}
                y+=122;
                for(int i=0;i<3;i++){var r=new Rect(186+i*119,y,112,48);Pane(r,i==0?0x1c4237:i==1?0x45243a:0x26304c,i==0?0x5fae86:i==1?0xc0606a:0x46506e,10);Words(new Rect(r.x,r.y+5,112,17),new[]{"Correct","Incorrect","Skip"}[i],11,0xd6d3cb);Bold(new Rect(r.x,r.y+21,112,23),new[]{"+3 C","−1 C","0"}[i],17,i==0?0x9ff0c0:i==1?0xff9b94:0xd6d3cb);}
                y+=60;Dots("Tap a player for each row, or Skip a row you are unsure about.","Correct call: +1 C for every player at the table (+5 with 5 players). Incorrect: −1 C. Skipped: nothing.",
                    "The top three of each round earn Crowns, more at a bigger table: 1st / 2nd / 3rd get 10 / 5 / 0 with 2–3 players, 15 / 10 / 5 with 4–6, 20 / 15 / 10 with 7–9 and 25 / 20 / 15 with 10–12. Last place earns nothing.",
                    "Spend Crowns in the shop on avatars, accessories, borders and consumables to throw.");break;
            default:
                for(int i=0;i<2;i++){var r=new Rect(i*90,y,82,100);Pane(r,0x26304c,0x46506e,10);verbatim=true;Bold(new Rect(r.x,r.y+5,82,20),i==0?"Ann":"Bob",13);verbatim=false;Cards(r.center.x,r.y+30,42,i==0?"KS":"KH");}
                for(int i=0;i<2;i++){string t=i==0?"Tie":"No penalty";float w=BoldWidth(t,13)+24;Pane(new Rect(190,y+20+i*34,w,27),0x26304c,0x46506e,13);Bold(new Rect(190,y+20+i*34,w,27),t,13);}
                y+=112;
                string joker="Each deck has one joker. It turns into the best card for the row it is in, and morphs when the row is opened.";float jh=Tall(joker,13,W-28);
                Pane(new Rect(0,y,W,48+jh+4*62),0x2b2350,0x7a5fc0,12);Bold(new Rect(14,y+8,500,24),"★ Joker (wild card)",15,0xd0b3ff,TextAnchor.MiddleLeft);Passage(new Rect(14,y+36,W-28,jh),joker,13,Body);y+=44+jh;
                var turns=new (string[] from,string[] to,string note)[]{(new[]{"JK"},new[]{"*AS"},"Row 1: Ace"),(new[]{"JK"},new[]{"*2S"},"Row 2: 2 (lowest wins)"),(new[]{"5H","JK"},new[]{"5H","*5S"},"Row 3: the value closest to 10.5"),(new[]{"9H","10H","JK"},new[]{"9H","10H","*8H"},"Row 4: whatever makes the strongest hand")};
                foreach(var t in turns){int n=t.from.Length;Cards(14+(n*40-4)/2f,y+2,36,t.from);Words(new Rect(14+n*40,y+12,34,30),"→",20,0xd0b3ff);Cards(50+n*40+(n*40-4)/2f,y+2,36,t.to);Words(new Rect(66+n*80,y+8,400,40),t.note,13,Body,TextAnchor.MiddleLeft);y+=62;}
                y+=14;
                Dots("If every player would lose a row (everyone has the same), it’s a tie — no penalty for anyone.","Penalties start fresh on every row; they don’t add up across rows.","After row 4 a final board shows all rows, coloured by who lost what.","Joined while a game is in progress? You watch until the next round, then you’re dealt in.",
                    "The last player to get ready (or anyone the timer has to arrange) gets 1 penalty point added to their round total.","Pop-ups, torn cards and the “You lose!” screen are just for fun — the rules above decide who loses.");
                float lx=Tag(0,y,"Lost",0x5a2638,0xffc9c5,0xe0605c);lx=Tag(lx,y,"Safe",0x1c4237,0x9ff0c0,0x5fae86);Tag(lx,y,"Tie",0x2b344f,0xd3dae5,0x46506e);y+=28;break;
        }
        crownTall=y+crownScroll.y+6;
        ShutGroup();
        Fill(new Rect(43,332,758,1),0x36415f);
        if(ruleStep>0&&WebButton(new Rect(56,340,78,36),"‹ Back",0x26304c,Ice,13))ruleStep--;
        for(int i=0;i<9;i++){var d=new Rect(350+i*16,354,i==ruleStep?0:9,9);if(i==ruleStep)Fill(new Rect(d.x-3,354,15,9),0xe8d3a2,4.5f);else Fill(d,0x46506e,4.5f);if(Hit(new Rect(d.x-3,340,16,36)))ruleStep=i;}
        if(GoldButton(new Rect(714,340,74,36),ruleStep==8?"Got it!":"Next ›",13)){if(ruleStep==8){ruleStep=0;sheet=null;}else ruleStep++;}
    }
}
#endif
