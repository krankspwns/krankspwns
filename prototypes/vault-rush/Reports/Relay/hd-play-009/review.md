ACCEPTED

## HD play 009 · review

Request and tested source both match `7a04df29f93da0fae7a13c58288eba38c1c32b59`. Quick suite passed with no exception in 18 player logs, zero snaps and locked resets.

- **Lobby name plates, accepted.** Both clients use 14 px text and the same plate height. No Unity-only collision at 2, 4, 8 or 12 seats; at 12 seats both clients overlap rows, and the web hides more of the middle row. Every plate keeps its full name over its own player.
- **Panel clearance, accepted.** The host plate clears the panel at every size; it slid at most 10.8 px to do so, at 720p.
- **Left as they are.** Unity's plate backing looks thinner and more see-through, and plates leave more air over shorter avatars. Heavier backing would hide more of the middle row at 12 seats, so neither is changed.

The lobby work that started at hd-play-004 is closed. No new request.
