using System;
using System.IO;
using System.Net.Sockets;
using System.Text;
using System.Threading.Tasks;

// One connection per seat, only to the launcher's temporary Unix socket.
// No account data, network listener or service credentials in the player.
internal sealed class LocalSeat : IDisposable {
    readonly Socket socket=new Socket(AddressFamily.Unix,SocketType.Stream,ProtocolType.Unspecified);
    readonly UnixDomainSocketEndPoint endpoint;
    readonly byte[] block=new byte[4096];
    static readonly Encoding utf8=new UTF8Encoding(false,true);
    Task<string> request;
    public static bool Supported(string path){
        const string prefix="/tmp/party.",suffix="/table.sock";
        if(path==null||path.Length!=prefix.Length+8+suffix.Length||
            !path.StartsWith(prefix,StringComparison.Ordinal)||!path.EndsWith(suffix,StringComparison.Ordinal))return false;
        for(int i=prefix.Length;i<prefix.Length+8;i++){
            char c=path[i];
            if(!(c>='a'&&c<='z'||c>='A'&&c<='Z'||c>='0'&&c<='9'))return false;
        }
        return true;
    }
    public LocalSeat(string path){
        if(!Supported(path))throw new ArgumentException(nameof(path));
        endpoint=new UnixDomainSocketEndPoint(path);
        socket.ReceiveTimeout=socket.SendTimeout=6000;
    }
    public void Send(string line){
        if(request!=null||line.Length>8192||line.Contains("\r")||line.Contains("\n"))throw new InvalidOperationException();
        request=Task.Run(()=>{
            try{return Exchange(line);}
            catch(Exception){return null;}
        });
    }
    public bool Read(out string line){
        line=null;
        if(request==null||!request.IsCompleted)return false;
        line=request.Result;request=null;
        return true;
    }
    string Exchange(string line){
        if(!socket.Connected)socket.Connect(endpoint);
        byte[] bytes=utf8.GetBytes(line+"\n");
        for(int i=0;i<bytes.Length;){
            int sent=socket.Send(bytes,i,bytes.Length-i,SocketFlags.None);
            if(sent<=0)throw new EndOfStreamException();
            i+=sent;
        }
        using var data=new MemoryStream();
        while(true){
            int count=socket.Receive(block);
            if(count<=0||data.Length+count>1024*1024)throw new InvalidDataException();
            int end=Array.IndexOf(block,(byte)10,0,count);
            if(end>=0&&end!=count-1)throw new InvalidDataException();
            data.Write(block,0,end<0?count:end);
            if(end>=0)return utf8.GetString(data.GetBuffer(),0,(int)data.Length);
        }
    }
    // EOF invokes the service's normal leave handler even if a poll is outstanding.
    public void Dispose()=>socket.Dispose();
}
