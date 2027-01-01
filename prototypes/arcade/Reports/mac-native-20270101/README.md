# Crown Clash and Last Train · Mac native integration

This is a partial verification of the two games. Keep Arcade 002 open until the full UI check and separate interactive scenarios pass.

Unity 6000.0.62f1, Apple M5 Ultra, Metal. Arcade f4c2ec7, Crown d83035d and Train c2d1d75 with the exact shared runtime tree from 4360576. Integrated as 34966a1, c372d51 and 43bed4e respectively for Crown, Train and Arcade.

- Fixed missing audio and UnityWebRequest modules, a shutdown exception when Unity had already destroyed stage objects, and temporary window reuse of saved room credentials. Normal seat persistence stays enabled.
- Both standalone universal players passed code signature and five-second Metal launch checks. They start C# practice without a Node helper.
- Crown tested 110 deals and 18 attack styles. Two C# seats played through reveals, chat and a second deal. Train tested 441 journeys. Two C# seats reached a journey summary with letters, votes and patrol views.
- In a separate Unity test player, two in-process clients per title used RoomWeb against the loopback web handlers. Created and joined a room, checked host-only start, added bots and entered gameplay at three and six seats. Temporary links had no stored seat or persistence callback. These checks do not certify two interactive windows.
- The locked desktop timed out in windowed Arcade. Batch mode returned a flat first UI frame. No ARCADE_CHECK_PASS. Offscreen Metal camera captures below exclude the IMGUI overlay. Bases look gold and wood with zero saturated magenta pixels in both frames. No performance testing.
- Run the two RoomTests/Room.csproj projects, then repeat HANDOFF.md on an unlocked desktop. The full interface, mobile behavior, voice and final art remain open.

![Crown stage](crown-clash.png)
![Train stage](last-train.png)
