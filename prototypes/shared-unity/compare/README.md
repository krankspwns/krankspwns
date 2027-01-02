# Is the Unity version the same as the web version?

This plays both versions at once, as the same player in the same room with the same cards, and measures how alike they are.
It uses a private room server on this computer only. Needs Chrome and ffmpeg.

1. Build the game for WebGL and put the output in a folder, for example `games/crown-clash/`.
2. `GAMES=games node chosen-cards.cjs 4212`
3. Attacks: `UB=http://127.0.0.1:4212 node attacks.cjs chrome out dragon:2 ice:1` (any of the 18 attacks, rank 1 to 3; `webkit` in place of `chrome` for Safari's engine).
4. `node score.cjs out sheets` prints, for each attack, how closely tone and position match and how much fine detail Unity shows against the web, and writes a picture of six moments: web above, Unity below.
5. Avatars: start step 2 with `ALLFACES=1`, then `UB=… node faces.cjs chrome out a dog fox bear` saves the lobby and the table of both versions.

Look at the pictures as well as the numbers: a match of 92 to 95% is normal for moving sparks, and a missing small part hardly changes it.
