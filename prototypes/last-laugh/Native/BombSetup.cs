// What Joker Bomb's first screen and lobby show. The screens themselves are in
// BombLobby.cs; every button on them is one of the view's options.
public sealed class BombSetup {
    public sealed class Seat {public string name;public bool bot,host,me;}
    // The first screen: create a room, join one or practise. Otherwise the lobby.
    public bool home;
    // The home screen can reach a room service. In the lobby: this is a room, and we lead it.
    public bool rooms,online,host,busy;
    public string name,code,recovery,arena,error;
    public int rounds=BombRules.Rounds;
    public Seat[] seats=System.Array.Empty<Seat>();
    public const int Min=3,Max=10;
    public int Missing=>System.Math.Max(0,Min-seats.Length);
    public int Bots=>System.Array.FindAll(seats,s=>s.bot).Length;
    public static string Rounds(int n)=>n==1?"1 round":n+" rounds";
    public static string Goal(int n)=>n==1?"One round decides it":"First to win "+(n+1)/2+" rounds";
}
