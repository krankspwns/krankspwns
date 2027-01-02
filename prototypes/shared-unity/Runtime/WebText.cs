#if UNITY_5_3_OR_NEWER
using UnityEngine;

// Lettering, writing fields and scrolling that both web tables share.
public sealed partial class PartyTable {
    // The web sets sentences in the regular weight, and labels, names and buttons in the heavy one.
    Font plainFace;
    Font BodyFont(string text){
        char end=text[text.Length-1];
        bool sentence=text.Length>11&&(end=='.'||end=='…')&&text.IndexOf(' ')>0;
        if(!sentence)return inter;
        if(!plainFace)plainFace=Resources.Load<Font>("Legacy/InterBody");
        return plainFace?plainFace:inter;
    }
    GUIStyle bold;
    GUIStyle BoldStyle(string text){
        if(!inter)inter=Resources.Load<Font>("Legacy/Inter");
        bold??=new GUIStyle{wordWrap=false,clipping=TextClipping.Clip,richText=false};
        bold.font=inter;
        for(int j=0;j<text.Length;j++)if(text[j]>0x2fff){bold.font=tableFont;break;}
        return bold;
    }
    float BoldWidth(string text,int size){if(string.IsNullOrEmpty(text))return 0;TextTweak(ref text,ref size);var s=BoldStyle(text);s.fontSize=size;return s.CalcSize(new GUIContent(text)).x;}
    void Bold(Rect r,string text,int size,int ink=0xffffff,TextAnchor align=TextAnchor.MiddleCenter,bool shade=false){
        if(Event.current.type!=EventType.Repaint||string.IsNullOrEmpty(text))return;
        float w=BoldWidth(text,size);
        TextTweak(ref text,ref size);
        var s=BoldStyle(text);
        s.fontSize=w>r.width?Mathf.Max(8,Mathf.FloorToInt(size*r.width/w)):size;
        s.alignment=align;
        if(shade){s.normal.textColor=new Color(0,0,0,.8f);GUI.Label(new Rect(r.x,r.y+1.5f,r.width,r.height),text,s);}
        s.normal.textColor=TextInk(ink);
        GUI.Label(r,text,s);
    }
    GUIStyle passage;
    void Passage(Rect r,string text,int size,int ink){
        if(Event.current.type!=EventType.Repaint||string.IsNullOrEmpty(text))return;
        if(!inter)inter=Resources.Load<Font>("Legacy/Inter");
        passage??=new GUIStyle{wordWrap=true,alignment=TextAnchor.UpperLeft,clipping=TextClipping.Overflow};
        TextTweak(ref text,ref size);
        passage.font=string.IsNullOrEmpty(text)?inter:BodyFont(text);foreach(char c in text)if(c>0x2fff){passage.font=tableFont;break;}
        passage.fontSize=size;passage.normal.textColor=TextInk(ink);
        GUI.Label(r,text,passage);
    }
    float Tall(string text,int size,float width){
        if(!inter)inter=Resources.Load<Font>("Legacy/Inter");
        passage??=new GUIStyle{wordWrap=true,alignment=TextAnchor.UpperLeft,clipping=TextClipping.Overflow};
        TextTweak(ref text,ref size);
        passage.font=string.IsNullOrEmpty(text)?inter:BodyFont(text);foreach(char c in text)if(c>0x2fff){passage.font=tableFont;break;}
        passage.fontSize=size;return passage.CalcHeight(new GUIContent(text),width);
    }
    GUIStyle fieldStyle;
    string Field(Rect r,string value,int limit,string hint,bool lines=false){
        Tile(r,0x070f22,0xb99a5e,11);
        fieldStyle??=new GUIStyle{richText=false};
        if(!inter)inter=Resources.Load<Font>("Legacy/Inter");
        fieldStyle.font=inter;fieldStyle.fontSize=14;fieldStyle.wordWrap=lines;fieldStyle.alignment=lines?TextAnchor.UpperLeft:TextAnchor.MiddleLeft;fieldStyle.clipping=TextClipping.Clip;
        fieldStyle.normal.textColor=fieldStyle.focused.textColor=fieldStyle.hover.textColor=Color.white;
        var inside=new Rect(r.x+12,r.y+(lines?9:3),r.width-24,r.height-(lines?18:6));
        value=lines?GUI.TextArea(inside,value,limit*2,fieldStyle):GUI.TextField(inside,value,limit*2,fieldStyle);
        value=PartyText.Limit(value,limit,out _);
        if(value.Length==0)Words(new Rect(inside.x,inside.y,inside.width,lines?22:inside.height),hint,14,0x8d9ab4,TextAnchor.MiddleLeft);
        return value;
    }
    // Everything that scrolls also follows a finger.
    float dragFrom=-1,dragStart;
    bool dragging;
    Vector2 Dragged(Rect view,Vector2 scroll,float tall){
        var e=Event.current;float most=Mathf.Max(0,tall-view.height);
        if(e.type==EventType.ScrollWheel&&view.Contains(e.mousePosition)){scroll.y+=e.delta.y*14;e.Use();}
        else if(e.type==EventType.MouseDown&&view.Contains(e.mousePosition)){dragFrom=e.mousePosition.y;dragStart=scroll.y;dragging=false;}
        else if(e.type==EventType.MouseDrag&&dragFrom>=0){
            if(!dragging&&Mathf.Abs(e.mousePosition.y-dragFrom)>6){dragging=true;GUIUtility.hotControl=0;}
            if(dragging){scroll.y=dragStart+dragFrom-e.mousePosition.y;e.Use();}
        }else if(e.rawType==EventType.MouseUp){dragFrom=-1;if(dragging){dragging=false;if(e.type==EventType.MouseUp)e.Use();}}
        scroll.y=Mathf.Clamp(scroll.y,0,most);return scroll;
    }
}
#endif
