using System;

// A room address is an origin, never an API path or a URL with credentials.
public static class RoomService {
    public static string Origin(string raw,bool desktop=false){
        if(string.IsNullOrWhiteSpace(raw)||raw.IndexOfAny(new[]{'?', '#', '@', '\\'})>=0||
           !Uri.TryCreate(raw,UriKind.Absolute,out var uri)||uri.AbsolutePath!="/"||
           uri.UserInfo.Length!=0||uri.Port<=0)return null;
        if(uri.IsLoopback){
            if(!desktop||(uri.Scheme!="https"&&uri.Scheme!="http"))return null;
        }else if(uri.Scheme!="https")return null;
        return uri.GetLeftPart(UriPartial.Authority);
    }
    public static string SeatKey(string origin,string game)=>
        "party.rooms.v2."+game+"."+Uri.EscapeDataString(origin);
}
