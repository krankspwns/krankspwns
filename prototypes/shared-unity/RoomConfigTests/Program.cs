using System;

class Transport : IRoomTransport {
    public int status=200;
    public int requests;
    public void Send(string method,string url,string body,string token,Action<int,string> done){
        if(method!="GET"||token!="test"||!url.StartsWith("https://one.invalid/api/game?"))throw new Exception("Wrong endpoint or seat");
        requests++;
        done(status,status==200?"{\"code\":\"ABCD\",\"version\":2,\"phase\":\"lobby\"}":"{}");
    }
}
class Program {
    static void Check(bool ok,string name){if(!ok)throw new Exception(name);}
    static void Main(){
        foreach(var bad in new[]{null,"","disabled","http://one.invalid","http://127.0.0.1:3000","https://localhost","https://x:y@one.invalid","https://one.invalid/path","https://one.invalid?token=a","https://one.invalid/#secret"})
            Check(RoomService.Origin(bad)==null,"Unexpected mobile address "+bad);
        Check(RoomService.Origin("http://127.0.0.1:3000/",true)=="http://127.0.0.1:3000","desktop fixture");
        string origin=RoomService.Origin("https://ONE.invalid:443/");
        Check(origin=="https://one.invalid","canonical origin");
        string key=RoomService.SeatKey(origin,"game");
        Check(key!=RoomService.SeatKey(origin,"last-train")&&key!=RoomService.SeatKey("https://two.invalid","game"),"seat isolation");
        foreach(int expired in new[]{401,404,410}){
            var transport=new Transport();
            long now=0;
            var link=new RoomLink(origin,"game",transport,()=>now);
            bool cleared=false;
            link.remember=s=>cleared=s==null;
            link.Resume(new RoomLink.Seat{code="ABCD",pid="p",tok="test"});
            link.Pump();link.Pump();
            Check(link.connected&&link.version==2,"resume");
            link.hidden=true;now+=1200;transport.status=0;link.Pump();link.Pump();
            Check(!link.connected&&!cleared&&link.seat!=null,"retain after timeout");
            link.hidden=false;now+=10001;transport.status=200;link.Pump();link.Pump();
            Check(link.connected&&link.error=="","reconnect");
            transport.status=expired;now+=1200;link.Pump();link.Pump();
            Check(cleared&&!link.connected&&link.seat==null&&link.state==null,"expired seat");
        }
        Console.WriteLine("Room origins, seat isolation, resume, timeout recovery and expired seats passed.");
    }
}
