# Don’t Press It! • Prototype only

Build after the Draw & Guess acceptance pass. The goal is to prove a second game can plug into the platform with no new joining, translation or connection logic.

**Two phones, one untimed wave.** Start in the standard lobby with two seats. More than two participants must choose a different game for this prototype. Never silently drop a player. Show one reactor picture and 0/2 repairs on the TV. No timer, heat, red button, role shuffle, score, stages or animation work.

| Phone | Read aloud | Your only control |
| --- | --- | --- |
| Mia | Set “Banana” to 7! | Chicken switch, initially connected |
| Leo | Disconnect “Chicken”! | Banana dial, initially 4, with Set |

Use existing touch handling and translate both sides through the host-selected game language. In Polish use Banan and Kurczak throughout. Send only control IDs and values. A wrong value shows local feedback and permits retry. Completing a task checks off the caller’s instruction and locks just the successful control. Leave the other job active. Update TV progress exactly once. At 2/2 show Machine saved and offer Replay or Lobby. On loss of either player pause and use the shared reconnect policy. If the grace period expires return to the lobby.

The static gallery represents this reduced scope. Use the included purple reactor as the only machine pose. Other keys in the starter catalogs are reserved for future content.
