#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using UnityEngine;

// The web's own Chinese wording (packed by each game's export-words.cjs), its three text sizes,
// each game's five colour schemes and the buzz in the last seconds of a turn.
public sealed partial class PartyTable {
    static readonly float[] TextSizes={1,1.08f,1.16f};
    static readonly (string name,int face,int accent,float hue,float sat)[] TrainSchemes={
        ("Orient Navy",0x1f3157,0xe9c46f,-1,1),("Midnight Plum",0x2b2350,0xf2ce86,.697f,1),("Emerald Sleeper",0x163d34,0xe9c46f,.462f,1.05f),
        ("Oxblood",0x4a1426,0xf2d9a6,.944f,1.1f),("Smoke & Brass",0x2a2d33,0xd9a441,.61f,.28f)},
        CrownSchemes={("Midnight gold",0x18213b,0xc9a96a,-1,1),("Emerald table",0x15402f,0xe0b45a,.43f,1.15f),
        ("Royal purple",0x34215f,0xff8fb8,.72f,1.2f),("Crimson",0x45182a,0xf2b49a,.94f,1.25f),("Ocean",0x0f3b54,0x7fd6ec,.56f,1.5f)};
    static readonly int[][] CrownGold={new[]{0xc9a96a,0xe8d3a2,0x8d7442},new[]{0xe0b45a,0xf3dca0,0x9a7a35},new[]{0xff8fb8,0xffc6dc,0xb55a80},new[]{0xf2b49a,0xffdcc8,0xb5705a},new[]{0x7fd6ec,0xc6f0fa,0x3f93a8}};
    (string name,int face,int accent,float hue,float sat)[] Schemes=>state.train?TrainSchemes:CrownSchemes;
    int textStep,scheme;bool buzz=true,verbatim;string lookFor;
    static bool inkCrown;
    static int inkScheme;
    static readonly Dictionary<int,int> inks=new();
    static int inksFor=-1;
    void ReadLook(){
        string game=state!=null&&state.game=="crown-clash"?"crown":"train";
        inkCrown=game=="crown";
        if(lookFor==game)return;lookFor=game;
        textStep=Mathf.Clamp(PlayerPrefs.GetInt(game+".text",0),0,2);scheme=Mathf.Clamp(PlayerPrefs.GetInt(game+".scheme",0),0,4);buzz=PlayerPrefs.GetInt(game+".buzz",1)==1;
    }
    void SaveLook(){
        PlayerPrefs.SetInt(lookFor+".text",textStep);PlayerPrefs.SetInt(lookFor+".scheme",scheme);PlayerPrefs.SetInt(lookFor+".buzz",buzz?1:0);PlayerPrefs.Save();
    }
    // Only the dark blue panels change colour. Team, warning and picture colours keep their meaning.
    static partial void ThemeInk(ref int rgb){
        if(inkScheme==0)return;
        int set=inkScheme+(inkCrown?10:0);
        if(inksFor!=set){inks.Clear();inksFor=set;}
        if(inks.TryGetValue(rgb,out int kept)){rgb=kept;return;}
        Color.RGBToHSV(new Color(((rgb>>16)&255)/255f,((rgb>>8)&255)/255f,(rgb&255)/255f),out float h,out float s,out float v);
        int made=rgb,gold=inkCrown?Array.IndexOf(CrownGold[0],rgb):-1;
        if(gold>=0)made=CrownGold[inkScheme][gold];else
        if(v<.62f&&s>.18f&&h>.5f&&h<.72f){
            var look=(inkCrown?CrownSchemes:TrainSchemes)[inkScheme];
            var c=Color.HSVToRGB(look.hue,Mathf.Clamp01(s*look.sat),v);
            made=Mathf.RoundToInt(c.r*255)<<16|Mathf.RoundToInt(c.g*255)<<8|Mathf.RoundToInt(c.b*255);
        }
        inks[rgb]=made;rgb=made;
    }
    void Buzz(int ms){
        if(!buzz)return;
#if UNITY_ANDROID && !UNITY_EDITOR
        try{using var player=new AndroidJavaClass("com.unity3d.player.UnityPlayer");using var act=player.GetStatic<AndroidJavaObject>("currentActivity");
            using var motor=act.Call<AndroidJavaObject>("getSystemService","vibrator");motor?.Call("vibrate",(long)ms);}catch(Exception){Handheld.Vibrate();}
#elif UNITY_IOS && !UNITY_EDITOR
        if(ms>20)Handheld.Vibrate();
#endif
    }
    partial void TextTweak(ref string text,ref int size){
        if(state!=null&&Club){text=ClubWords.Say(text,language);return;}
        if(state==null||!state.train&&state.game!="crown-clash")return;
        ReadLook();
        if(textStep>0)size=Mathf.RoundToInt(size*TextSizes[textStep]);
        if(language.index!=0&&!verbatim)text=Say(text);
    }

    // ---- translation: whole strings first, then templates with {0} any text, {N0} a name and {#} a number ----
    sealed class Template{public Regex re;public List<string> order=new();public string to,key;}
    Dictionary<string,string> exactWords;
    List<Template> templates;
    readonly Dictionary<string,string> said=new();
    // English that has no translation yet. Read by the checks.
    internal static readonly HashSet<string> Untranslated=new();
    string wordsFor;
    void LoadWords(){
        string set=lookFor+language.index;
        if(wordsFor==set)return;
        wordsFor=set;exactWords=new();templates=new();said.Clear();
        foreach(string file in lookFor=="crown"?new[]{"Crown/words"}:new[]{"TrainArt/words","TrainArt/words-unity"})foreach(var line in (Resources.Load<TextAsset>(file)?.text??"").Split('\n')){
            var p=line.TrimEnd('\r').Split('\t');if(p.Length<4)continue;
            string from=p[1].Replace("\\n","\n"),to=p[language.index==1?2:3].Replace("\\n","\n");
            if(p[0]=="=")exactWords[from]=to;
            else if(p[0]=="~"){
                var t=new Template{to=to,key=Regex.Replace(from,@"\{[^}]*\}.*","")};
                var made=new System.Text.StringBuilder("^");
                foreach(string part in Regex.Split(from,@"(\{N?\d\}|\{#\})")){
                    if(part=="{#}"){t.order.Add("#");made.Append(@"([\d.,]+)");}
                    else if(Regex.IsMatch(part,@"^\{N?\d\}$")){t.order.Add(part.Substring(part.Length-2,1));made.Append(part[1]=='N'?"([^.!?,:;。]{1,40}?)":"(.+?)");}
                    else made.Append(Regex.Escape(part));
                }
                t.re=new Regex(made.Append('$').ToString(),RegexOptions.CultureInvariant);templates.Add(t);
            }
        }
    }
    static bool Latin(string text){int run=0;foreach(char c in text){if(c>='A'&&c<='Z'||c>='a'&&c<='z'){if(++run>1)return true;}else run=0;}return false;}
    string Say(string text){
        if(language.index==0||string.IsNullOrEmpty(text)||!Latin(text))return text;
        LoadWords();
        if(said.TryGetValue(text,out var kept))return kept;
        string body=text.Trim(),found=Render(body,0);
        if(found==null&&state?.names!=null&&!state.names.Any(n=>n.Replace(" OUT","")==body)&&Untranslated.Count<900)Untranslated.Add(body);
        if(said.Count>5000)said.Clear();
        return said[text]=found==null?text:text.Replace(body,found);
    }
    string Render(string text,int depth){
        if(!Latin(text))return null;
        if(exactWords.TryGetValue(text,out var hit))return hit;
        if(depth>3)return null;
        foreach(var t in templates){
            if(t.key.Length>0&&!text.StartsWith(t.key,StringComparison.Ordinal))continue;
            var m=t.re.Match(text);if(!m.Success)continue;
            var values=new Dictionary<string,string>();int number=0;
            for(int i=0;i<t.order.Count;i++){string v=m.Groups[i+1].Value;if(t.order[i]=="#")values["#"+number++]=v;else values[t.order[i]]=Render(v,depth+1)??v;}
            int next=0;
            return Regex.Replace(t.to,@"\{(\d|#)\}",q=>values.TryGetValue(q.Groups[1].Value=="#"?"#"+next++:q.Groups[1].Value,out var v)?v:"");
        }
        foreach(string cut in new[]{" · ","   /   ","    /    ","\n"})if(text.Contains(cut)){
            var parts=text.Split(new[]{cut},StringSplitOptions.None);bool any=false;
            for(int i=0;i<parts.Length;i++){var got=Render(parts[i].Trim(),depth+1);if(got!=null){parts[i]=got;any=true;}}
            return any?string.Join(cut,parts):null;
        }
        return null;
    }
}
#endif
