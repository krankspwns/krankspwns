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
            ("Arrange seven cards","Tap to place or return a card. Drag to move or swap. The first slot plays high and the second plays low."),
            ("Build the last two rows","Place the pair closest to 10.5 in slots 3 and 4. Save your strongest three-card pattern for slots 5 through 7. Lock your hand when ready."),
            ("Call the losers","Predict which opponent will lose each row, or skip a call. Check the reveal for penalties and correct calls before the next row.")),
        ["bridge"]=new Page("Hidden Alliance","The declarer and a hidden partner must win six tricks plus the bid level.",
            ("Bid or pass","Raise the contract or pass. The winning bid sets the trump suit or no trump. A bid at level two needs eight tricks."),
            ("Find your partner","The declarer calls a card. Its holder plays on the declarer's side. Watch for the called card to reveal the partnership."),
            ("Play a trick","Follow the first suit if possible. The highest trump wins, otherwise the highest card of the first suit wins. The winner leads next.")),
        ["joker-bomb"]=new Page("Joker Bomb","Don't be holding the Joker when it explodes. The last player standing wins the round. Every round after the first has its own twist.",
            ("Pick a secret card","Before each round, pick one of five cards. Nobody else can see it. Tap your card above Dodge to use it, once a round. Shield, Vanish and Return to Sender keep you safe. Long Arm passes further and Freeze holds everyone close to you."),
            ("Run","Drag the joystick at the bottom left to run. When someone with the Joker gets close, press Dodge to roll clear. It takes three seconds to come back."),
            ("Pass the Joker","When the Joker is over your head, get close to someone and press Pass when it lights up. Press with nobody in reach and you stumble. You can't pass it straight back."),
            ("Throw from the stands","Once you're out, pick Pie to slow runners or Peel to make them slide. Drag Throw to aim, then let go. Hit someone just before they get caught and you earn a point.")),
        ["museum-hide"]=new Page("Museum Hide and Seek","Steal treasure while disguised as part of the museum. Teams swap, and the most treasure wins.",
            ("Hide as an exhibit","Thieves press the gold button or Space near a statue, vase or painting to become one. You can creep while hidden. Stand by a gold plinth for two seconds, out of disguise, to take its treasure."),
            ("Search with a torch","Guards run into a thief to catch them, or check an exhibit that looks wrong. A real one rings the alarm and freezes you, longer each time."),
            ("Swap sides","A caught thief joins the guards, so nobody sits out. After three minutes the teams swap. Most treasure stolen wins, then fewest thieves caught.")),
        ["last-laugh"]=new Page("Last Laugh","Get rid of all your cards. The last player holding the Joker loses.",
            ("Draw blind","On your turn, choose a numbered card back from your neighbour. Its face is hidden until the draw."),
            ("Shed pairs","Two cards of the same rank leave your hand automatically. Suits do not matter. The Joker has no match."),
            ("Keep them guessing","When available, tap two of your own cards to move them or shuffle your hand. Once your hand is empty, watch the remaining players.")),
        ["last-train"]=new Page("Last Train","Find the Saboteurs before they wipe out either the Crew or the Passengers.",
            ("Read your role","Check your private card for your ability and objective. In Shared Night, choose a move before everyone responds."),
            ("Investigate","Compare night reports with what travellers say in the lounge. A visit alone does not prove an attack. Keep private evidence in mind."),
            ("Vote","Use the ballot to remove a suspect. Saboteurs need to deflect suspicion and coordinate attacks. Check the results before the next night."))
    };
    // Use fixed instructions. Never echo a phase, option, draft or player name into the header.
    public static string Hint(string game,string phase,string[] controls,bool map,bool hand,bool writing){
        bool Has(string label)=>controls!=null&&System.Array.IndexOf(controls,label)>=0;
        bool Starts(string prefix)=>phase!=null&&phase.StartsWith(prefix,System.StringComparison.Ordinal);
        switch(game){
            case "grand-con":
                if(Has("Enter museum"))return "Check your private card before entering.";
                if(Has("Practice tasks"))return "Try a task or start a museum match.";
                if(Starts("Meeting ")){
                    if(Has("Skip"))return "Select a suspect or skip. Seal your vote.";
                    if(writing)return "Describe what you saw. Send your message.";
                    return "Follow the discussion and ballot updates.";
                }
                if(phase=="Move Statue Together")return "Keep pulling while your helper is ready.";
                if(phase=="Wires")return "Connect each wire to its matching end.";
                if(phase=="Memory")return "Watch the order, then repeat it.";
                if(phase=="Scan")return "Drag the scanner over the target.";
                if(phase=="Circuit")return "Rotate tiles to connect the circuit.";
                if(map)return "Tap a destination. Use E for the shown action.";
                if(Has("Wires"))return "Choose a task to practise its controls.";
                break;
            case "gallery":
                if(phase=="Choose a table")return "Set the pace, then choose a table size.";
                if(Has("Confirm REAL")||Has("Confirm FAKE"))return "Confirm your verdict or change your pick.";
                if(Has("Vote REAL"))return "Pick REAL or FAKE, then confirm.";
                if(writing)return "Write a claim, pick a stance and share.";
                if(Has("Start vote"))return "Compare claims before starting the vote.";
                if(Has("Next lot"))return "Check the changed clue before the next lot.";
                if(Starts("Lot ")&&!Has("Back"))return "Check your private card for this lot.";
                break;
            case "crown-clash":
                if(Has("Lock hand"))return "Place all seven cards or auto arrange, then lock.";
                if(Has("Skip call"))return "Predict the loser of this row or skip.";
                if(Has("Reveal now"))return "Review calls before revealing the rows.";
                if(Has("Reveal next row"))return "Check penalties, then reveal the next row.";
                if(phase=="Practice settings")return "Choose the table size and timing.";
                break;
            case "bridge":
                if(phase=="Singaporean Bridge")return "Choose the number of deals to begin.";
                if(Starts("Auction"))return Has("Pass")?"Bid above the last call or pass.":"Watch the auction until your turn.";
                if(Starts("Call a partner"))return controls?.Length>0?"Pick a card. Its holder joins your side.":"Watch for the declarer's call.";
                if(hand)return controls?.Length>0?"Follow suit if you can. Confirm the card.":"Watch the trick to see who leads next.";
                if(Has("Next deal"))return "Check the contract result and score.";
                break;
            case "joker-bomb":
                if(Has("Create room"))return "Create a room or join a friend's.";
                if(Starts("Joker Bomb   /   3"))return "Practise against bots.";
                if(Starts("Joker Bomb practice")||Starts("Room "))return "Add bots and pick the rounds, then start.";
                if(Has("Play again"))return "Check the standings or play again.";
                if(phase!=null&&phase.Contains("You have the Joker"))return "Get close and press Pass.";
                if(phase!=null&&phase.Contains("You're out"))return "Drag Throw to aim, then let go.";
                if(Has("End match")||Has("Leave room"))return "Keep away from the Joker. Dodge if it gets close.";
                break;
            case "museum-hide":
                if(Starts("Museum Hide and Seek practice")||Starts("Room "))return "Set the teams and the museum, then start.";
                if(Has("Play again"))return "Check who stole the most, or play again.";
                if(Starts("You're a guard"))return "Wait here while the thieves hide.";
                if(Starts("You're a thief"))return "Stand near an exhibit and hide as one.";
                if(phase!=null&&(phase.Contains(" left ")||phase.Contains("False alarm")))return "Run into thieves and check odd exhibits.";
                if(Has("End match")||Has("Leave room"))return "Steal from the gold plinths, then hide.";
                break;
            case "last-laugh":
                if(Has("Deal"))return "Arrange seats, then deal the cards.";
                if(Has("Cancel"))return "Pick the other seat or cancel the swap.";
                if(Starts("Pass the Joker"))return "Choose a player count to set the seats.";
                if(Starts("Turn "))return Has("Card 1")?"Pick a card back. Pairs leave automatically.":"Watch the draw order around the table.";
                if(Has("Draw history"))return "Review the draws or deal again.";
                break;
            case "last-train":
                if(phase=="Choose your role"||phase=="Choose a role")return "Choose a role to try its night ability.";
                if(phase=="Shared night practice")return "Choose how many travellers to board.";
                if(phase=="Boarding")return "Set your night options before departure.";
                if(Has("Leave cabin"))return "Choose a cabin action or leave.";
                if(Has("Enter cabin"))return "Move to a door and enter the cabin.";
                if(phase=="Cabin actions"||Starts("Night "))return "Read your private card before acting.";
                if(phase=="Morning roll call")return "Compare the report with last night's visits.";
                if(phase=="Lounge")return "Compare accounts before naming a suspect.";
                if(Starts("Vote")||Starts("Runoff"))return "Review the candidates before voting.";
                break;
        }
        return null;
    }
    public static Page Find(string game)=>game!=null&&pages.TryGetValue(game,out var page)?page:null;
    public Page Current{get;private set;}
    public bool Open=>Current!=null;
    internal sealed class Example {
        public readonly string prompt,reason;
        public readonly string[] choices;
        public readonly int correct;
        public Example(string prompt,string a,string b,string c,int correct,string reason){
            this.prompt=prompt;choices=new[]{a,b,c};this.correct=correct;this.reason=reason;
        }
    }
    static readonly System.Collections.Generic.Dictionary<string,Example[]> examples=new(){
        ["grand-con"]=new Example[]{
            new("You are on staff. A guest drops beside you and the report action appears. What calls a meeting?",
                "Open the map","Press R","Turn with Q",1,
                "Press R to report the body. Remember who was nearby and which way they went."),
            new("You saw a guest near the painting before the lights went out. What can you tell the meeting?",
                "Where you saw them","They caused the blackout","Their secret role",0,
                "Give the room and time. Other guests can check your account against their routes."),
            new("You become a staff ghost with two unfinished jobs. How can you still help?",
                "Start a vote","Report a body","Finish the jobs",2,
                "Staff ghosts can keep working toward the team's job target.")
        },
        ["gallery"]=new Example[]{
            new("A guest says the seal is blue. You suspect someone altered their clue. Which action shows the original?",
                "Share claim","Start vote","Audit the guest",2,
                "An audit shows the original clue privately. A mismatch can come from the forger's edit."),
            new("You are with the House. The evidence points to a forgery. Which verdict should you confirm?",
                "FAKE","REAL","Either verdict",0,
                "The House scores for a correct verdict. Reject a forged lot by voting FAKE."),
            new("Three guests vote REAL and three vote FAKE. What happens?",
                "The lot passes","The lot is rejected","The lot is replayed",1,
                "A tie rejects the lot. If it was genuine, the Ring scores.")
        },
        ["crown-clash"]=new Example[]{
            new("Your hand includes a king and a two. Which placement suits the first two contests?",
                "Two then king","King then two","Put both in the last row",1,
                "The first contest rewards a high card. The second rewards a low one."),
            new("Slots three and four are empty. Which pair lands closest to 10.5?",
                "Two and three","Seven and eight","Six and four",2,
                "Six plus four makes ten, only half a point away from the target."),
            new("The final penalty totals are 3, 6 and 9. Who wins?",
                "The player with 3","The player with 6","The player with 9",0,
                "The lowest penalty total wins across all four rows.")
        },
        ["bridge"]=new Example[]{
            new("You win the auction at level three in hearts. How many tricks must your side take?",
                "Three","Nine","Ten",1,
                "Add the bid level to six. Your side needs nine of the thirteen tricks."),
            new("The declarer calls the queen of clubs. It is in your hand. Which side are you on?",
                "The defenders","You play alone","The declarer's side",2,
                "Holding the called card makes you the hidden partner. Playing it reveals the partnership."),
            new("Hearts are trump. A club leads and you hold a club, a heart and a spade. What must you play?",
                "The club","The heart","The spade",0,
                "Follow the led suit whenever possible. You can play a trump here only if you have no clubs.")
        },
        ["joker-bomb"]=new Example[]{
            new("The Joker is over your head and ticking faster. What should you do?",
                "Stand still","Get close and press Pass","Stay behind a pillar",1,
                "Pass sends the Joker to the nearest runner. Whoever holds it when it explodes is out."),
            new("Mei just passed you the Joker. Can you pass it straight back?",
                "Yes, at once","No, find someone else","Only from a trampoline",1,
                "You can't pass it straight back. Chase another runner instead."),
            new("You're out this round. How can you still change it?",
                "Throw pies and peels from the stands","Wait for the next round","Vote for the winner",0,
                "Pies slow runners down and peels make them slide, so the stands can decide who gets caught.")
        },
        ["museum-hide"]=new Example[]{
            new("You are a thief and a torch is coming your way. What is the safest move?",
                "Run past the guard","Hide as a nearby exhibit","Wait by the treasure",1,
                "A disguised thief looks like any other exhibit. Stay still until the guard leaves."),
            new("You are a guard and one vase just moved. What should you do?",
                "Check the vase","Check every exhibit in the room","Turn off your torch",0,
                "Real exhibits never move. Checking them all would freeze you again and again."),
            new("A guard catches you in the first half. What happens next?",
                "You sit out","You start again as a thief","You join the guards",2,
                "Caught thieves help the guards until the teams swap, so nobody sits out.")
        },
        ["last-laugh"]=new Example[]{
            new("It is your turn to draw. What can you choose?",
                "A face-up king","Any guest's hand","A numbered card back",2,
                "Pick a face-down card from the next hand in the draw order. You learn its face after the draw."),
            new("You hold the seven of clubs and draw the seven of hearts. What stays in your hand?",
                "Both sevens","Neither seven","Only the club",1,
                "The two sevens leave automatically. Pairs match by rank regardless of suit."),
            new("You have the Joker and draw a jack. What happens to the Joker?",
                "It stays in your hand","It pairs with the jack","It passes to the next guest",0,
                "The Joker cannot pair. You need someone else to draw it before play ends.")
        },
        ["last-train"]=new Example[]{
            new("You board the train and need to check your ability before night. Where do you look?",
                "Your private card","The ballot","The public lounge",0,
                "Your private card gives your role and objective. Read it before choosing a night move."),
            new("A guest visited a cabin where an attack happened. What does the visit prove by itself?",
                "They attacked","They protected the cabin","Only that they visited",2,
                "Compare visits with reports and testimony. Several abilities can bring a guest to a cabin."),
            new("The Crew is intact but the last Passenger is eliminated. Which group achieves its objective?",
                "The Crew","The Saboteurs","The Passengers",1,
                "The Saboteurs can win by wiping out either the Crew or the Passengers.")
        }
    };
    Example[] deck;
    readonly int[] answers=new int[3];
    public int Index{get;private set;}=-1;
    public Example Active=>Index<0?null:deck[Index];
    public int Answer=>Index<0?-1:answers[Index];
    public int Solved{
        get{
            int count=0;
            if(deck!=null)for(int i=0;i<deck.Length;i++)if(answers[i]==deck[i].correct)count++;
            return count;
        }
    }
    public void Show(string game){
        Close();
        Current=Find(game);
        if(Open)deck=examples[game];
    }
    public void Close(){
        Current=null;deck=null;Index=-1;
        for(int i=0;i<answers.Length;i++)answers[i]=-1;
    }
    public void Go(int index){
        if(Open&&index>=-1&&index<deck.Length)Index=index;
    }
    public void Choose(int slot){
        if(Active!=null&&slot>=0&&slot<Active.choices.Length&&Answer!=Active.correct)answers[Index]=slot;
    }
}
