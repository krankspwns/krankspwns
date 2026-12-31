#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
public sealed partial class PartyTable {
    public partial class View {
        public CrownPacket crown;
        public PredictionPacket prediction;
        public PublicCallsPacket publicCalls;
    }
    [System.Serializable] public sealed class PublicCallsPacket {
        public int[] seats,targets,late,lossMasks,penalties;
    }
    static void BindPublicCalls(View next,PublicCallsPacket p){
        int n=p.seats?.Length??0,rows=p.penalties?.Length??-1;
        if(!next.localRoom||next.game!="crown-clash"||next.phase!="Table predictions"||
           next.prediction!=null||next.crown!=null||next.cards!=null||next.names==null||
           next.names.Length>12||n<2||n>next.names.Length||p.targets?.Length!=4*n||
           p.late?.Length!=n||rows<0||rows>4||p.lossMasks?.Length!=rows||
           next.options?.Length!=1||next.options[0]!="Back to table")return;
        int seen=0;
        var calls=new int[n,4];
        for(int i=0;i<n;i++){
            int seat=p.seats[i];
            if(seat<0||seat>=next.names.Length||(seen&(1<<seat))!=0||p.late[i]<0||p.late[i]>1)return;
            seen|=1<<seat;
            for(int r=0;r<4;r++){
                int target=p.targets[i*4+r];
                if(target<CrownCalls.Blank||target>=n||target==i)return;
                calls[i,r]=target;
            }
        }
        var losses=new int[rows][];
        for(int r=0;r<rows;r++){
            int mask=p.lossMasks[r],penalty=p.penalties[r];
            if(mask<0||mask>=(1<<n)||penalty<0||penalty>10000||(mask==0)!=(penalty==0))return;
            var losers=new System.Collections.Generic.List<int>();
            for(int i=0;i<n;i++)if((mask&(1<<i))!=0)losers.Add(i);
            losses[r]=losers.ToArray();
        }
        next.activity=new CrownCallSheet(n,calls,losses,p.penalties,-1,rows,roomSeats:p.seats,latePoints:p.late);
    }
    [System.Serializable] public sealed class PredictionPacket {
        public int[] seats,targets;
        public int first,chatPlusOne,complete,remaining,duration;
    }
    static void BindPrediction(View next,PredictionPacket p){
        // Only active opponents have a column. Spectators may be interspersed
        // in the visible roster, whose first entry is always the local seat.
        int n=p.seats?.Length??0;
        if(!next.localRoom||next.game!="crown-clash"||next.cards!=null||next.crown!=null||
           next.names==null||next.names.Length>12||n<2||n>next.names.Length||p.seats[0]!=0||
           p.targets?.Length!=4||p.remaining<=0||p.remaining>p.duration||p.duration>30000||
           p.complete<0||p.complete>n||p.first<0||next.options?.Length!=p.first+4*n||
           p.chatPlusOne<0||p.chatPlusOne>p.first)return;
        int seen=0;
        foreach(int seat in p.seats){
            if(seat<0||seat>=next.names.Length||(seen&(1<<seat))!=0)return;
            seen|=1<<seat;
        }
        int decided=0,current=4;
        for(int r=0;r<4;r++){
            int target=p.targets[r];
            if(target==CrownCalls.Blank){if(current==4)current=r;continue;}
            if(target!=CrownCalls.Skip&&(target<1||target>=n))return;
            decided++;
        }
        System.Array.Resize(ref next.options,p.first);
        next.activity=new CrownCalls{seats=n,roomSeats=p.seats,targets=p.targets,
            current=current,decided=decided,remaining=p.remaining,duration=p.duration,
            roomComplete=p.complete,roomFirst=p.first,roomChat=p.chatPlusOne-1};
    }
    [System.Serializable] public sealed class CrownPacket {
        public string[] pocket;
        // Source 0..6 is the board, 7..13 the hand. Column 7 returns to hand.
        public int[] moves;
        public int buttons;
    }
    partial void BindCrownRoom(View next){
        if(next.reveal!=null){BindReveal(next);return;}
        guestStrike=null;
        if(next.publicCalls!=null){BindPublicCalls(next,next.publicCalls);return;}
        if(next.prediction!=null){BindPrediction(next,next.prediction);return;}
        var packet=next.crown;
        if(!next.localRoom||next.game!="crown-clash"||next.phase!="dealt"||
           packet?.pocket==null||packet.pocket.Length>7||packet.moves?.Length!=112||
           next.cards?.Length!=7||next.options==null||packet.buttons<7||
           packet.buttons>9||packet.buttons>next.options.Length)return;
        int empty=0;
        for(int i=0;i<7;i++)if(string.IsNullOrEmpty(next.cards[i])){
            next.cards[i]=null;empty++;
        }
        if(empty!=packet.pocket.Length)return;
        foreach(string card in packet.pocket)if(string.IsNullOrEmpty(card))return;
        foreach(int index in packet.moves)if(index<0||index>next.options.Length)return;
        // Drag actions are socket options, never numbered keyboard shortcuts.
        System.Array.Resize(ref next.options,packet.buttons);
        next.activity=new CrownArrange(next.cards,packet.pocket){roomMoves=packet.moves};
    }
}
#endif
