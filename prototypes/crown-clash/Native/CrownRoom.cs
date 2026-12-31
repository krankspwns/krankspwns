#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
public sealed partial class PartyTable {
    public partial class View {
        public CrownPacket crown;
    }
    [System.Serializable] public sealed class CrownPacket {
        public string[] pocket;
        // Source 0..6 is the board, 7..13 the hand. Column 7 returns to hand.
        public int[] moves;
        public int buttons;
    }
    partial void BindCrownRoom(View next){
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
