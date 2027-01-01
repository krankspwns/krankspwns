#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
using System;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

public sealed partial class PartyTable {
    public partial class View {
        public RevealPacket reveal;
    }
    [Serializable] public sealed class RevealPacket {
        public int[] seats,points,losses,ages;
        public int row;
        public StrikePacket strike;
        public string[] faces;
        [NonSerialized] public float received;
        // Practice only: your own seven cards, everyone's calls and who called this row.
        [NonSerialized] public string[] own;
        [NonSerialized] public int[,] calls;
        [NonSerialized] public System.Collections.Generic.Dictionary<string,object> result;
        static readonly int[] edges={0,1,2,4,7};
        static readonly System.Collections.Generic.HashSet<string> deck=new(CrownRules.Deck());
        public bool Valid(int count){
            int n=seats?.Length??0;
            if(n<2||n>count||count>12||row<0||row>4||faces?.Length!=7*n||
               ages?.Length!=7*n||points?.Length!=n||losses?.Length!=n)return false;
            int seen=0;
            for(int i=0;i<n;i++){
                int seat=seats[i];
                if(seat<0||seat>=count||(seen&(1<<seat))!=0||points[i]<0||
                   losses[i]<0||losses[i]>=(1<<row))return false;
                seen|=1<<seat;
                for(int j=0;j<7;j++){
                    int k=i*7+j;
                    if(string.IsNullOrEmpty(faces[k])){
                        if(j<edges[row]||ages[k]!=-1)return false;
                    }else if(j>=edges[Math.Min(4,row+1)]||!deck.Contains(faces[k])||ages[k]<0||ages[k]>1000)return false;
                }
            }
            return true;
        }
        public static int Group(int j)=>j<2?j:j<4?2:3;
        public float Flip(int index,float now,bool reduced){
            if(ages[index]<0)return 0;
            if(reduced)return 1;
            // The socket tracks each public card from its first appearance,
            // including while chat or a score sheet covers the table.
            float age=ages[index]*.001f+Math.Max(0,now-received);
            float delay=(index/7)*.014f+(index%7-edges[Group(index%7)])*.032f;
            return Math.Min(1,Math.Max(0,(age-delay)/.22f));
        }
    }
    void BindReveal(View next){
        var board=next.reveal;
        if(!next.localRoom||next.game!="crown-clash"||next.prediction!=null||next.publicCalls!=null||
           next.crown!=null||next.cards!=null||next.names==null||next.options==null||
           next.options.Length<1||next.options.Length>10||!board.Valid(next.names.Length))return;
#if UNITY_5_3_OR_NEWER
        board.received=Time.unscaledTime;
#endif
        next.activity=board;
        guestStrike=GuestStrike.Bind(next,guestStrike);
    }
#if UNITY_5_3_OR_NEWER
    bool roomDetails;
    void DrawRoomReveal(RevealPacket board){
        if(Button(new Rect(1000,16,235,49),roomDetails?CallText("Show cards","显示手牌","顯示手牌"):
            CallText("Row details","每行详情","每行詳情"))&&!waiting){
            roomDetails=!roomDetails;scroll=Vector2.zero;
        }
        if(roomDetails){
            var style=new GUIStyle(GUI.skin.label){fontSize=21,wordWrap=true,richText=false};
            if(tableFont)style.font=tableFont;
            float height=Mathf.Max(282,style.CalcHeight(new GUIContent(state.detail),1120)+16);
            scroll=GUI.BeginScrollView(new Rect(55,366,1170,282),scroll,new Rect(0,0,1130,height));
            Label(new Rect(0,0,1130,height),state.detail,21,Color.white);
            GUI.EndScrollView();
        }else{
            int columns=Math.Min(4,board.seats.Length);
            float pitch=1188f/columns;
            int lines=(board.seats.Length+columns-1)/columns;
            float scale=Mathf.Min(1.5f,Mathf.Min((pitch-10)/284f,280f/(lines*96)));
            for(int i=0;i<board.seats.Length;i++){
                float x=46+(i%columns+.5f)*pitch-142*scale;
                float y=363+(i/columns+.5f)*(286f/lines)-46*scale;
                Box(new Rect(x,y,284*scale,92*scale),crownFelt);
                Label(new Rect(x+6*scale,y,213*scale,28*scale),state.names[board.seats[i]],(int)(17*scale),Color.white);
                Label(new Rect(x+219*scale,y,60*scale,28*scale),"+"+board.points[i],(int)(17*scale),Gold);
                for(int j=0;j<7;j++){
                    int group=RevealPacket.Group(j),index=i*7+j;
                    float flip=board.Flip(index,Time.unscaledTime,reduce);
                    float width=35*scale*Mathf.Abs(Mathf.Cos(Mathf.PI*flip));
                    float cx=x+(24+j*37+group*6)*scale;
                    var rect=new Rect(cx-width/2,y+29*scale,width,54*scale);
                    if(flip<.5f){
                        Box(rect,group==board.row?Gold:Ink);
                        if(width>9)Box(new Rect(rect.x+3,rect.y+3,width-6,rect.height-6),new Color(.15f,.27f,.39f));
                    }else if(width>=18)DrawFace(rect,board.faces[index],
                        (board.losses[i]&(1<<group))!=0?crownLoss:Ink,Color.white);
                }
            }
        }
        int count=state.options.Length,cols=count>5?(count+1)/2:count;
        float w=1180f/cols;
        for(int i=0;i<count;i++)
            if(Button(new Rect(54+i%cols*w,656+i/cols*61,w-8,55),state.options[i],i==0)&&!waiting){Send(i);return;}
    }
#endif
}
#endif
