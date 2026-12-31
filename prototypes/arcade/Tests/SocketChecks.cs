using System;
using System.Linq;
using System.Threading;
using System.Text.Json;

public sealed partial class PartyTable {
    static void CheckSocket(string path,string absent){
        var json=new JsonSerializerOptions{IncludeFields=true};
        foreach(string invalid in new[]{null,"","/tmp/table.sock",path+"x",path.Replace("party.","party/")}){
            var table=new PartyTable();
            table.OpenOffline(invalid);
            Expect(!table.pending.options.Contains("Local rooms"),"Unexpected socket enabled");
        }
        View Move(PartyTable player,int index,string text=null){
            var current=player.pending;
            player.pending=null;
            string Encode(int action)=>text==null?action.ToString():JsonSerializer.Serialize(new{index=action,current.editor,text});
            if(!player.RouteSeat(current,index,Encode))Expect(player.Dispatch(current,index),"Unexpected delegation");
            for(int i=0;player.pending==null&&i<2000;i++){
                Thread.Sleep(4);
                player.ReadSeat(line=>{
                    Expect(!line.Contains("tokenHash")&&!line.Contains("recoveryCode")&&!line.Contains("\"tok\""),"Unexpected private fields");
                    return JsonSerializer.Deserialize<View>(line,json);
                },false);
            }
            Expect(player.pending!=null,"Socket timeout");
            player.pending.RestoreEditor(current);
            return player.pending;
        }
        View Pick(PartyTable player,string label){
            int index=Array.IndexOf(player.pending.options,label);
            Expect(index>=0,"Missing "+label+" in "+player.pending.phase);
            return Move(player,index);
        }
        var host=new PartyTable();
        var guest=new PartyTable();
        host.OpenOffline(path);guest.OpenOffline(path);
        Pick(host,"Characters");Pick(host,"Next");
        string actor=Pick(host,"Equip").actors[0];
        foreach(string game in new[]{"Crown Clash","Last Train"}){
            Expect(Pick(host,"Local rooms").actors[0]==actor,"Selected character lost at browser");

            var lobby=Pick(host,"Create • "+game);
            string code=lobby.title.Substring(lobby.title.Length-4);
            var menu=Pick(guest,"Local rooms");
            var joined=Pick(guest,menu.options.Single(option=>option.EndsWith(code)));
            Expect(!joined.options.Contains("Start")&&Move(host,-2).names.Length==2,"Host permission or join failure");
            Expect(host.pending.actors.SequenceEqual(new[]{actor,"fox"})&&joined.actors.SequenceEqual(new[]{"fox",actor}),"Guest character mismatch");
            if(game=="Crown Clash"){
                var editor=Pick(host,"Table chat");
                editor.draft="Ready 🦊";
                var refreshed=Move(host,-2);
                Expect(refreshed.draft==editor.draft&&refreshed.textLimit==140,"Draft lost on poll");
                Move(host,refreshed.submitPlusOne-1,refreshed.draft);
                Pick(guest,"Table chat");
                Expect(Move(guest,-2).detail.Contains("Ready 🦊"),"Chat lost");
                Pick(host,"Back to table");Pick(guest,"Back to table");
            }else for(int i=0;i<4;i++)Pick(host,"Add bot");
            var start=Pick(host,"Start");
            var other=Move(guest,-2);
            Expect(start.actors[0]==actor&&other.actors[0]=="fox"&&other.actors[Array.IndexOf(other.names,start.names[0])]==actor,"Character lost on start");
            Expect(start.phase==other.phase&&start.phase==(game=="Crown Clash"?"dealt":"briefing"),"Start mismatch");
            if(game=="Crown Clash"){
                Expect(start.cards.Length==7&&other.cards.Length==7&&!start.cards.Intersect(other.cards).Any(),"Hand separation");
                Move(host,0);Move(host,1);Pick(host,"Lock hand");
                Expect(Pick(host,"Unlock hand").cards.Length==7,"Unlock");
            }else Expect(other.names.Length==6&&start.names.Length==6,"Train count");
            Move(guest,-3);
            var home=Move(host,-3);
            Expect(host.seat==null&&guest.seat==null&&home.actors[0]==actor&&home.routes.Length==6,"Exit or equipment");
        }
        host.OpenOffline(absent);
        var fallback=Pick(host,"Local rooms");
        Expect(host.seat==null&&fallback.routes?.Length==6&&fallback.detail.Contains("unavailable"),"Closed socket fallback");
        Console.WriteLine("C# seats passed both room starts, hand privacy, chat, equipment, exit and failure recovery");
    }
}
