// Match Array.from(text).length for text limits that count Unicode code points.
// Keep a surrogate pair together when a paste crosses the boundary.
public static class PartyText {
    public static string Limit(string value,int max,out int count){
        count=0;
        int end=0;
        while(end<value.Length&&count<max){
            if(char.IsHighSurrogate(value[end])&&end+1==value.Length)break;
            end+=char.IsSurrogatePair(value,end)?2:1;
            count++;
        }
        return end==value.Length?value:value.Substring(0,end);
    }
}
