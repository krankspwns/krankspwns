using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;

// Small JSON reader and writer for the web room protocol. Room views use
// maps keyed by player ID, which JsonUtility cannot read. Values become
// Dictionary<string,object>, List<object>, string, double, bool or null.
public static class RoomJson {
    public static object Parse(string text){
        if(text==null)throw new FormatException("Empty reply");
        int i=0;
        var value=Value(text,ref i);
        Space(text,ref i);
        if(i!=text.Length)throw new FormatException("Trailing data");
        return value;
    }
    static void Space(string s,ref int i){while(i<s.Length&&(s[i]==' '||s[i]=='\n'||s[i]=='\r'||s[i]=='\t'))i++;}
    static object Value(string s,ref int i){
        Space(s,ref i);
        if(i>=s.Length)throw new FormatException("Unexpected end");
        char c=s[i];
        if(c=='{'){
            var map=new Dictionary<string,object>();i++;Space(s,ref i);
            if(i<s.Length&&s[i]=='}'){i++;return map;}
            while(true){
                Space(s,ref i);
                if(i>=s.Length||s[i]!='"')throw new FormatException("Expected key");
                string key=Str(s,ref i);Space(s,ref i);
                if(i>=s.Length||s[i]!=':')throw new FormatException("Expected colon");
                i++;map[key]=Value(s,ref i);Space(s,ref i);
                if(i<s.Length&&s[i]==','){i++;continue;}
                if(i<s.Length&&s[i]=='}'){i++;return map;}
                throw new FormatException("Expected comma");
            }
        }
        if(c=='['){
            var list=new List<object>();i++;Space(s,ref i);
            if(i<s.Length&&s[i]==']'){i++;return list;}
            while(true){
                list.Add(Value(s,ref i));Space(s,ref i);
                if(i<s.Length&&s[i]==','){i++;continue;}
                if(i<s.Length&&s[i]==']'){i++;return list;}
                throw new FormatException("Expected comma");
            }
        }
        if(c=='"')return Str(s,ref i);
        if(Word(s,ref i,"true"))return true;
        if(Word(s,ref i,"false"))return false;
        if(Word(s,ref i,"null"))return null;
        int start=i;
        while(i<s.Length&&"+-0123456789.eE".IndexOf(s[i])>=0)i++;
        if(start==i)throw new FormatException("Unexpected character");
        return double.Parse(s.Substring(start,i-start),NumberStyles.Float,CultureInfo.InvariantCulture);
    }
    static bool Word(string s,ref int i,string w){
        if(string.CompareOrdinal(s,i,w,0,w.Length)!=0)return false;
        i+=w.Length;return true;
    }
    static string Str(string s,ref int i){
        var b=new StringBuilder();i++;
        while(i<s.Length){
            char c=s[i++];
            if(c=='"')return b.ToString();
            if(c!='\\'){b.Append(c);continue;}
            if(i>=s.Length)break;
            char e=s[i++];
            switch(e){
                case 'n':b.Append('\n');break;
                case 'r':b.Append('\r');break;
                case 't':b.Append('\t');break;
                case 'b':b.Append('\b');break;
                case 'f':b.Append('\f');break;
                case 'u':
                    if(i+4>s.Length)throw new FormatException("Bad escape");
                    b.Append((char)int.Parse(s.Substring(i,4),NumberStyles.HexNumber,CultureInfo.InvariantCulture));i+=4;break;
                default:b.Append(e);break;
            }
        }
        throw new FormatException("Unterminated string");
    }
    public static string Write(object value){
        var b=new StringBuilder();Emit(b,value);return b.ToString();
    }
    static void Emit(StringBuilder b,object v){
        switch(v){
            case null:b.Append("null");break;
            case bool x:b.Append(x?"true":"false");break;
            case string x:Quote(b,x);break;
            case int x:b.Append(x.ToString(CultureInfo.InvariantCulture));break;
            case long x:b.Append(x.ToString(CultureInfo.InvariantCulture));break;
            case double x:b.Append(x.ToString("R",CultureInfo.InvariantCulture));break;
            case IDictionary<string,object> map:
                b.Append('{');bool first=true;
                foreach(var kv in map){if(!first)b.Append(',');first=false;Quote(b,kv.Key);b.Append(':');Emit(b,kv.Value);}
                b.Append('}');break;
            case System.Collections.IEnumerable list:
                b.Append('[');bool head=true;
                foreach(var item in list){if(!head)b.Append(',');head=false;Emit(b,item);}
                b.Append(']');break;
            default:Quote(b,Convert.ToString(v,CultureInfo.InvariantCulture));break;
        }
    }
    static void Quote(StringBuilder b,string s){
        b.Append('"');
        foreach(char c in s){
            if(c=='"'||c=='\\'){b.Append('\\').Append(c);}
            else if(c<' '){b.Append("\\u").Append(((int)c).ToString("x4",CultureInfo.InvariantCulture));}
            else b.Append(c);
        }
        b.Append('"');
    }
    // Typed reads that tolerate missing fields.
    public static Dictionary<string,object> Map(this object o,string key)=>
        (o as Dictionary<string,object>)!=null&&((Dictionary<string,object>)o).TryGetValue(key,out var v)?v as Dictionary<string,object>:null;
    public static List<object> List(this object o,string key)=>
        (o as Dictionary<string,object>)!=null&&((Dictionary<string,object>)o).TryGetValue(key,out var v)?v as List<object>:null;
    public static string Text(this object o,string key)=>
        (o as Dictionary<string,object>)!=null&&((Dictionary<string,object>)o).TryGetValue(key,out var v)?v as string:null;
    public static int Int(this object o,string key,int fallback=0)=>
        (o as Dictionary<string,object>)!=null&&((Dictionary<string,object>)o).TryGetValue(key,out var v)&&v is double d?(int)d:fallback;
    public static long Long(this object o,string key,long fallback=0)=>
        (o as Dictionary<string,object>)!=null&&((Dictionary<string,object>)o).TryGetValue(key,out var v)&&v is double d?(long)d:fallback;
    public static bool Flag(this object o,string key)=>
        (o as Dictionary<string,object>)!=null&&((Dictionary<string,object>)o).TryGetValue(key,out var v)&&v is bool x&&x;
    public static bool Has(this object o,string key)=>
        o is Dictionary<string,object> m&&m.TryGetValue(key,out var v)&&v!=null;
    public static string[] Strings(this object o,string key){
        var list=o.List(key);
        if(list==null)return Array.Empty<string>();
        var result=new string[list.Count];
        for(int i=0;i<list.Count;i++)result[i]=list[i] as string??"";
        return result;
    }
}
