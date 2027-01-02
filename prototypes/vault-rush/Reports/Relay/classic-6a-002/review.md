NEXT_CHECK

Request classic-6a-002 and tested source both match `2d34e3d8a587c6b513dee20e490ade23157b7aec`. The [Mac report](mac.md) at `1f058b47bc0e41950569d7f1eb58aa7cfbf1a9ad` only adds the expected result and notes. The quick check stopped during initial Unity Library setup after the shell closed. Web build, decoder and C# fixture checks passed. No player, screenshots, pilot data or timing evidence were produced. The last log line does not establish a Unity graphics error.

Request classic-6a-003 keeps the same game code. Its relay starts a one-shot job in the Mac GUI session and watches an atomic receipt. Local simulated checks covered duplicate submission, stale SHA, completion, failure, and an observer killed during work. Actual macOS launchd and Unity execution are outstanding. Compare the new run against 001, including the Guardian crossing and island materials. A second startup interruption should stop this cycle for diagnosis.
