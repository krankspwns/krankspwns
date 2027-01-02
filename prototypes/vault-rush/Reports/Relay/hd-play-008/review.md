NEXT_CHECK

## HD play 008 · review

Request and tested source both match `1f5e410b9c1139d3afea70da55999d15959525c1`. Quick suite passed with no exception in 18 player logs. Lobby framing, places and rings match the web at 2, 4, 8 and 12 seats. Every plate sat over its own player with the full name. Plates stay hidden under the Players sheet and confirmation.

- **L1 plate size, changed.** Unity plates were larger and lower than the web's, so rear pills touched at 8 seats and neighbouring names ran together at 12. Plates now use the web's label: text at clamp(10px, 1.6vw, 14px) in Inter, 1.4 line height, 7px side padding, cut at 12em, with the bottom edge on the web's anchor 2.24 m above the feet. On a desktop window one CSS pixel is taken as one screen pixel; on phones it follows the screen's density.
- **L2 host plate under the panel, changed.** At 720p the host plate reached about 40 px into the panel. The web panel keeps a fixed CSS size and Unity's grows with the window, so a plate that would reach the panel now slides right just enough to clear it.
- **Ring brightness and avatar height.** Noted; not changed in this round.

Next: `hd-play-009`, quick, on the commit that requests it.
