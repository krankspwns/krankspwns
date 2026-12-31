// Public instructions only. No view, role, seat or hand data enters this panel.
internal sealed class PracticeGuide {
    internal sealed class Page {
        public readonly string title,goal;
        public readonly (string heading,string text)[] steps;
        public Page(string title,string goal,params (string,string)[] steps){
            this.title=title;this.goal=goal;this.steps=steps;
        }
    }
    static readonly System.Collections.Generic.Dictionary<string,Page> pages=new(){
        ["grand-con"]=new Page("The Grand Con","Staff win by finishing jobs or catching every thief. Thieves win at equal numbers.",
            ("Check your role","Read your private card. Staff should compare routes and watch who was nearby when someone disappeared."),
            ("Explore the museum","Tap the map or move with WASD or arrows. Inspect shows footprints. E uses the displayed action, including attacks or reports. R reports a nearby body."),
            ("Call a vote","Share what you saw during the meeting. Compare accounts before voting. If you become a staff ghost, keep finishing your jobs.")),
        ["gallery"]=new Page("Grand Con Gallery","The House wants correct verdicts. The Ring wants wrong ones. First to three wins.",
            ("Inspect the lot","One document changes each lot. Read your private card for your team and clue. If you are the rotating forger, choose whose clue to alter."),
            ("Check a claim","Audit a player to see their original clue on your private card. Compare it with their claim. To post, type a claim, pick an opinion and press Share claim."),
            ("Decide","Press Start vote when ready. Choose REAL or FAKE, then confirm. A tie rejects the lot. Check the case file to see what changed.")),
        ["crown-clash"]=new Page("Crown Clash","Keep your penalty score low. The lowest total after four rows wins.",
            ("Arrange seven cards","Tap two cards to swap them or use Auto arrange. The first card competes for high rank and the second for low rank."),
            ("Build the last two rows","Place the pair closest to 10.5 in slots 3 and 4. Save your strongest three-card pattern for slots 5 through 7. Lock your hand when ready."),
            ("Call the losers","Predict which opponent will lose each row, or skip a call. Check the reveal for penalties and correct calls before the next row.")),
        ["bridge"]=new Page("Hidden Alliance","The declarer and a hidden partner must win six tricks plus the bid level.",
            ("Bid or pass","Raise the contract or pass. The winning bid sets the trump suit or no trump. A bid at level two needs eight tricks."),
            ("Find your partner","The declarer calls a card. Its holder plays on the declarer's side. Watch for the called card to reveal the partnership."),
            ("Play a trick","Follow the first suit if possible. The highest trump wins, otherwise the highest card of the first suit wins. The winner leads next.")),
        ["last-laugh"]=new Page("Last Laugh","Get rid of all your cards. The last player holding the Joker loses.",
            ("Draw blind","On your turn, choose a numbered card back from your neighbour. Its face is hidden until the draw."),
            ("Shed pairs","Two cards of the same rank leave your hand automatically. Suits do not matter. The Joker has no match."),
            ("Keep them guessing","When available, tap two of your own cards to move them or shuffle your hand. Once your hand is empty, watch the remaining players.")),
        ["last-train"]=new Page("Last Train","Find the Saboteurs before they wipe out either the Crew or the Passengers.",
            ("Read your role","Check your private card for your ability and objective. In Shared Night, choose a move before everyone responds."),
            ("Investigate","Compare night reports with what travellers say in the lounge. A visit alone does not prove an attack. Keep private evidence in mind."),
            ("Vote","Use the ballot to remove a suspect. Saboteurs need to deflect suspicion and coordinate attacks. Check the results before the next night."))
    };
    public static Page Find(string game)=>game!=null&&pages.TryGetValue(game,out var page)?page:null;
    public Page Current{get;private set;}
    public bool Open=>Current!=null;
    public void Show(string game)=>Current=Find(game);
    public void Close()=>Current=null;
}
