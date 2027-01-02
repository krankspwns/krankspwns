#if UNITY_5_3_OR_NEWER
using System;
using System.Linq;
using UnityEngine;
// The notebook as the web draws it on a landscape screen: People, Reports, Type and Draw on one dark page.
public sealed partial class PartyTable {
    Texture2D noteArt;
    GUIStyle noteInk;
    static readonly (TrainNotebook.Mark mark,string name,int cell,int ink,int face,float w)[] NoteMarks={
        (TrainNotebook.Mark.Trust,"Trust",0,0x5fd39a,0x203a39,64),(TrainNotebook.Mark.Unsure,"Unsure",1,0xd9b45e,0x343530,74),
        (TrainNotebook.Mark.Suspect,"Suspect",2,0xff6f86,0x3a2a36,80)};
    void NoteIcon(Rect r,int cell,int ink){
        noteArt??=Resources.Load<Texture2D>("TrainArt/notes");
        if(!noteArt||Event.current.type!=EventType.Repaint)return;
        var old=GUI.color;GUI.color=Paint(ink);
        GUI.DrawTextureWithTexCoords(r,noteArt,new Rect(cell/5f,0,.2f,1));GUI.color=old;
    }
    GUIStyle NoteText(int size,int ink,TextAnchor align,string text){
        if(!inter)inter=Resources.Load<Font>("Legacy/Inter");
        noteInk??=new GUIStyle(GUI.skin.textArea){richText=false,padding=new RectOffset(0,0,0,0),margin=new RectOffset(0,0,0,0),border=new RectOffset(0,0,0,0)};
        noteInk.font=text!=null&&text.Any(c=>c>0x2fff)?tableFont:inter;
        noteInk.fontSize=size;noteInk.alignment=align;noteInk.wordWrap=true;
        foreach(var s in new[]{noteInk.normal,noteInk.hover,noteInk.focused,noteInk.active}){s.background=null;s.textColor=TextInk(ink);}
        return noteInk;
    }
    // Bold text in exactly the web's colours.
    void Inked(Rect r,string text,int size,int ink=0xffffff,TextAnchor align=TextAnchor.MiddleCenter){
        if(Event.current.type!=EventType.Repaint||string.IsNullOrEmpty(text))return;
        float w=BoldWidth(text,size);var s=BoldStyle(text);
        s.fontSize=w>r.width?Mathf.Max(8,Mathf.FloorToInt(size*r.width/w)):size;s.alignment=align;s.normal.textColor=TextInk(ink);
        GUI.Label(r,text,s);
    }
    bool WebNotebook=>language.index==0&&Screen.safeArea.width>Screen.safeArea.height*1.7f;
    void DrawWebBook(TrainNotebook book,bool team){
        var area=Screen.safeArea;
        float scale=Mathf.Min(area.width/844,area.height/390);
        var old=GUI.matrix;
        try{
            GUI.matrix=Matrix4x4.TRS(new Vector3(area.center.x-422*scale,Screen.height-area.center.y-195*scale,0),Quaternion.identity,Vector3.one*scale);
            Fill(new Rect(-800,-800,2444,1990),0x070b14);
            Fill(new Rect(14,6,816,378),0x5a5444,22);Fill(new Rect(15,7,814,376),0x1f333e,21);
            // The page darkens towards its foot.
            for(int i=0;i<12;i++)Fill(new Rect(16,70+i*26,812,313-i*26),0x101c27,20,.1f);
            Inked(new Rect(29,19,170,26),"My Notebook",20,0xf4e3c5,TextAnchor.MiddleLeft);
            string when=string.IsNullOrWhiteSpace(state.notebookClock)?state.localRoom?"Your private notes":PracticeTitle():state.notebookClock.Replace("    /    "," · ").Replace("    ",": ").Trim();
            Words(new Rect(28,51,232,18),char.ToUpperInvariant(when[0])+when.Substring(1),11,0xab9aaa,TextAnchor.MiddleLeft);
            int unread=team?UnreadTeam(state):0;
            var tabs=new System.Collections.Generic.List<(string name,int page)>{("People",1),("Reports"+(book.Reports.Count>0?" · "+book.Reports.Count:""),4),("Type",2),("Draw",3)};
            if(team)tabs.Add(("Team"+(unread>0?" · "+unread:""),5));
            Fill(new Rect(267,15,497,46),0x2a3742,14);Fill(new Rect(268,16,495,44),0x131f29,13);
            float step=487f/tabs.Count;
            for(int i=0;i<tabs.Count;i++){
                var r=new Rect(272+i*step,20,step-5,36);bool on=bookPage==tabs[i].page;
                if(on){Fill(r,0x3f7c7c,10);Fill(new Rect(r.x+1,r.y+1,r.width-2,r.height-2),0x274f59,9);Fill(new Rect(r.x+2,r.y+2,r.width-4,16),0x2f5f63,8,.7f);}
                Inked(r,tabs[i].name,12,on?0xe8fff8:0xaebcd0);
                if(Press(r)){BookPage(tabs[i].page);return;}
            }
            Fill(new Rect(777,13,38,38),0x24363f,19);Words(new Rect(777,12,38,38),"×",22,0xd4c1c9);
            if(Press(new Rect(774,10,44,44))||Event.current.type==EventType.KeyDown&&Event.current.keyCode==KeyCode.Escape){privateOpen=false;CloseBook();return;}
            if(bookPage==5){if(unread>0&&Event.current.type==EventType.Repaint){bookScroll=Vector2.zero;ReadTeam(state);}NoteTeam();}
            else if(bookPage==4)NoteReports(book);
            else if(bookPage==3)NoteDraw(book.Sketch);
            else if(bookPage==2)NoteType(book);
            else NotePeople(book);
            Words(new Rect(29,363,300,16),"Cleared when a new journey starts",9,0xcdb783,TextAnchor.MiddleLeft);
            Words(new Rect(515,363,300,16),"Only you · This game · This device",9,0xab9daf,TextAnchor.MiddleRight);
        }finally{GUI.matrix=old;}
    }
    void NotePeople(TrainNotebook book){
        var view=new Rect(29,80,786,277);int n=state.names.Length;
        if(n<2){Words(view,"Your fellow travellers will appear here.",12,0xb8a7b8);return;}
        bookScroll=Dragged(view,bookScroll,(n-1)*154-5);
        // Taps are read against the visible part of the list, and every row keeps its controls while it is
        // scrolled away, so the note being typed never changes owner.
        bool Hit(Rect r){
            r.position+=view.position;
            return Press(Rect.MinMaxRect(r.x,Mathf.Clamp(r.y,view.y,view.yMax),r.xMax,Mathf.Clamp(r.yMax,view.y,view.yMax)));
        }
        for(int i=1;i<n;i++){
            var entry=book.Person(i);if(entry==null)continue;
            float y=2+(i-1)*154-bookScroll.y,x=550;
            foreach(var m in NoteMarks){if(Hit(new Rect(x,y+17,m.w,27)))entry.mark=m.mark;x+=m.w;}
            if(Hit(new Rect(65,y+56,91,25)))entry.path=!entry.path;
            if(Hit(new Rect(163,y+56,94,25)))entry.clash=!entry.clash;
        }
        GUI.BeginGroup(view);
        for(int i=1;i<n;i++){
            var entry=book.Person(i);if(entry==null)continue;
            float y=2+(i-1)*154-bookScroll.y;
            bool gone=state.names[i].EndsWith(" OUT");
            Fill(new Rect(2,y,782,145),0x3d4b56,16,.8f);Fill(new Rect(3,y+1,780,143),0x22333e,15);
            Portrait(35,y+31,40,i);if(gone)Fill(new Rect(15,y+11,40,40),0x22333e,20,.55f);
            Inked(new Rect(65,y+10,400,22),gone?state.names[i].Substring(0,state.names[i].Length-4):state.names[i],14,gone?0x9a9a9a:0xf6eedf,TextAnchor.MiddleLeft);
            int cabin=state.platformOrder!=null&&i<state.platformOrder.Length?state.platformOrder[i]:i+1;
            Words(new Rect(64,y+32,300,17),gone?"Out":"Seat "+cabin,11,0x9eaabc,TextAnchor.MiddleLeft);
            Fill(new Rect(546,y+13,226,35),0x36434d,12);Fill(new Rect(547,y+14,224,33),0x131d26,11);
            float x=550;
            foreach(var m in NoteMarks){
                var r=new Rect(x,y+17,m.w,27);bool on=entry.mark==m.mark;x+=m.w;
                if(on){Fill(r,m.ink,9,.75f);Fill(new Rect(r.x+1,r.y+1,r.width-2,r.height-2),m.face,8);}
                int ink=on?m.ink:0x93a1b4;
                NoteIcon(new Rect(r.x+8,r.y+6,15,15),m.cell,ink);Inked(new Rect(r.x+27,r.y,r.width-29,27),m.name,11,ink,TextAnchor.MiddleLeft);
            }
            void Tag(Rect r,string text,int cell,bool on,int tint,int dark){
                Fill(r,tint,12.5f,on?1:.45f);if(!on)Fill(new Rect(r.x+1,r.y+1,r.width-2,r.height-2),dark,11.5f);
                int ink=on?0x08263a:cell==3?0xd3eeff:0xe2d6ff;
                NoteIcon(new Rect(r.x+9,r.y+5.5f,14,14),cell,ink);Inked(new Rect(r.x+28,r.y,r.width-32,25),text,11,ink,TextAnchor.MiddleLeft);
            }
            Tag(new Rect(65,y+56,91,25),"Walk Path",3,entry.path,0x8fd6ff,0x24404e);
            Tag(new Rect(163,y+56,94,25),"Role Clash",4,entry.clash,0xb89bff,0x302f4b);
            var box=new Rect(65,y+88,706,47);
            Fill(box,0x35434d,10);Fill(new Rect(box.x+1,box.y+1,box.width-2,box.height-2),0x16222b,9);
            if(entry.text.Length==0)Words(new Rect(74,y+88,300,47),"Claims, clues…",15,0x718091,TextAnchor.MiddleLeft);
            GUI.SetNextControlName("TrainPerson"+i);
            string value=GUI.TextField(new Rect(76,y+89,684,45),entry.text,80,NoteText(15,0xe6f0ff,TextAnchor.MiddleLeft,entry.text));
            if(value!=entry.text)entry.Write(value);
        }
        GUI.EndGroup();
    }
    // Cream paper with a gold spine and ruled lines.
    void Paper(Rect r,bool sheet){
        if(sheet){Fill(r,0xbca67b,5);Fill(new Rect(r.x+1,r.y+1,r.width-2,r.height-2),0xf4ecd9,4);}
        for(float y=r.y+29;y<r.yMax-2;y+=30)Fill(new Rect(r.x+5,y,r.width-6,1),0xb4a18a,0,.3f);
        Fill(new Rect(r.x,r.y,5,r.height),0xc1ac85,2);
    }
    void NoteType(TrainNotebook book){
        Inked(new Rect(40,80,200,16),"Your notes",10,0xbaaaae,TextAnchor.MiddleLeft);
        var paper=new Rect(40,105,764,249);Paper(paper,true);
        if(book.text.Length==0)Words(new Rect(65,118,500,30),"Who do you trust? What did you notice?",15,0x8a7d72,TextAnchor.MiddleLeft);
        var style=NoteText(15,0x293248,TextAnchor.UpperLeft,book.text);
        var view=new Rect(66,122,726,226);
        float tall=Mathf.Max(view.height,style.CalcHeight(new GUIContent(book.text+"\n"),706)+8);
        bookScroll=GUI.BeginScrollView(view,bookScroll,new Rect(0,0,706,tall),false,false,GUIStyle.none,tall>view.height?GUI.skin.verticalScrollbar:GUIStyle.none);
        GUI.SetNextControlName("TrainNotes");
        string next=GUI.TextArea(new Rect(0,0,706,tall),book.text,10000,style);
        if(next!=book.text){
            bool end=next.StartsWith(book.text,StringComparison.Ordinal);book.Write(next);
            if(end)bookScroll.y=style.CalcHeight(new GUIContent(next+"\n"),706)+8-view.height;
        }
        GUI.EndScrollView();
    }
    void NoteDraw(TrainSketch sketch){
        bool Tool(Rect r,string text,bool on,bool able=true,int ink=0xf4e3c5){
            if(on){Fill(r,0xd4b176,7);Fill(new Rect(r.x,r.y,r.width,20),0xf0d9a4,7,.6f);}
            else{Fill(r,0x45525b,7,able?1:.5f);Fill(new Rect(r.x+1,r.y+1,r.width-2,r.height-2),0x22323d,6);}
            Inked(r,text,11,on?0x2d2030:able?ink:0x5f6a73);return Press(r)&&able; // always a control, so a stroke keeps its number when Undo wakes up
        }
        if(Tool(new Rect(40,80,47,40),"Pen",!sketch.eraser))sketch.Pen(sketch.ink);
        if(Tool(new Rect(92,80,61,40),"Eraser",sketch.eraser))sketch.Pen(0);
        if(Tool(new Rect(158,80,55,40),"Undo",false,sketch.CanUndo))sketch.Undo();
        if(Tool(new Rect(218,80,103,40),"Clear Drawing",false,true,0xd9b6b6))sketch.Clear();
        for(int i=1;i<TrainSketch.Colors.Length;i++){
            var r=new Rect(585+(i-1)*37,81,34,38);var c=r.center;
            if(!sketch.eraser&&sketch.ink==i){Fill(r,0x9a8c68,7);Fill(new Rect(r.x+1,r.y+1,32,36),0x2c3b45,6);Fill(new Rect(c.x-13,c.y-13,26,26),0x9a9377,13);Fill(new Rect(c.x-12,c.y-12,24,24),0x2c3b45,12);}
            Fill(new Rect(c.x-9.5f,c.y-9.5f,19,19),0x8a949b,9.5f,.6f);Fill(new Rect(c.x-9,c.y-9,18,18),TrainSketch.Colors[i],9);
            if(Press(r))sketch.Pen(i);
        }
        var paper=new Rect(40,131,764,199);
        Fill(new Rect(39,130,766,201),0xbca67b,4);
        var tint=GUI.color;GUI.color=Color.white;
        SketchPaper(sketch,paper);
        GUI.color=tint;Paper(paper,false);
        Words(new Rect(39,337,600,17),"Draw with a finger, pen or mouse. Your notes stay private.",10,0xb8a7b8,TextAnchor.MiddleLeft);
    }
    void NoteReports(TrainNotebook book){
        if(book.Reports.Count==0){
            Fill(new Rect(40,80,764,61),0x35454f,14);Fill(new Rect(41,81,762,59),0x1c2d38,13);
            Words(new Rect(57,80,730,61),"Private results from your night power will appear here, such as a check or a sighting.",13,0xa99ebc,TextAnchor.MiddleLeft);return;
        }
        float Rows(float y,bool draw){
            int night=-1;
            foreach(var r in book.Reports){
                if(night!=r.night){night=r.night;if(draw)Inked(new Rect(2,y,300,22),"NIGHT "+night,10,0xc9a96a,TextAnchor.MiddleLeft);y+=25;}
                string text=r.Text(0);float h=NoteText(14,0xf3ecff,TextAnchor.UpperLeft,text).CalcHeight(new GUIContent(text),728)+38;
                if(draw){
                    Fill(new Rect(0,y,762,h),0x3a4954,14);Fill(new Rect(1,y+1,760,h-2),0x22323e,13);
                    Fill(new Rect(0,y+8,3,h-16),r.kind is "watch" or "glimpse" or "footsteps" or "post"?0x8fd6ff:0xf2ce86,1.5f);
                    Inked(new Rect(15,y+9,600,15),TrainNotebook.Heading(r.kind,0).ToUpperInvariant(),10,0xc9a96a,TextAnchor.MiddleLeft);
                    GUI.Label(new Rect(15,y+27,728,h-32),text,NoteText(14,0xf3ecff,TextAnchor.UpperLeft,text));
                }
                y+=h+8;
            }
            return y;
        }
        var view=new Rect(40,80,764,276);
        bookScroll=Dragged(view,bookScroll,Rows(0,false));
        GUI.BeginGroup(view);Rows(-bookScroll.y,true);GUI.EndGroup();
    }
    void NoteTeam(){
        var view=new Rect(40,80,764,276);string text=state.journal.TeamText(0)??"";
        if(text.Trim().Length==0)text="Your team's night messages will appear here.";
        float tall=NoteText(14,0xf3ecff,TextAnchor.UpperLeft,text).CalcHeight(new GUIContent(text),728)+32;
        bookScroll=Dragged(view,bookScroll,tall);
        GUI.BeginGroup(view);
        Fill(new Rect(0,-bookScroll.y,762,Mathf.Max(61,tall)),0x3a4954,14);Fill(new Rect(1,1-bookScroll.y,760,Mathf.Max(61,tall)-2),0x22323e,13);
        GUI.Label(new Rect(17,15-bookScroll.y,728,tall),text,NoteText(14,0xf3ecff,TextAnchor.UpperLeft,text));
        GUI.EndGroup();
    }
}
#endif
