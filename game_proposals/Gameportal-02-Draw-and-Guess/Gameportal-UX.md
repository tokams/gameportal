# Draw & Guess • Player experience

Use the host session from Part 1. Every player inherits the host language for the whole phone interface without any language control. Original design scene IDs are retained below. Navigate by title in the included index.html. Shared joining and recovery follow Part 1.

## 13 • Draw & Guess settings

Open Settings on the TV while joining stays available. Apply broadcasts the entire validated configuration. Cancel preserves the previous settings. Show a read-only summary on phones. Keep game language visible on the lobby for both games.

| Option | Default | Behavior |
| --- | --- | --- |
| Rounds | 4 | One drawing turn per round. Proposed range 1–24. Show match length and any fairness warning before Start. |
| Letter hints | Off | Hide all word structure by default. Scenes 6–8 illustrate the optional enabled mode. |
| Category | Mixed | Nouns, verbs, adjectives or phrases. Apply the selected category exclusively. |
| Difficulty | Mixed | Easy, medium or hard. Hard includes concepts and multiword phrases such as French Revolution. |
| Explicit words 18+ | Off | Separate adults-only deck. Never mix it into family play. |

Shuffle the roster at the start of each cycle. Give each available player one turn before repeating. Avoid an immediate repeat across cycles. Four rounds with two players gives each two turns. With eight players show “Some players won’t draw” and offer to raise the count to eight. Never silently change the selected count.

**18+ selection.** Mark the lobby visibly before anyone joins. Require each player to privately confirm they are 18+ and agree before Start. This is self-declaration, not age verification. Keep Start blocked while pending. A decline restores family mode for everyone without singling anyone out. Reset confirmation on roster changes. Reset to family on leaving the game or starting a new room. No explicit samples in public previews, logs or shared catalogs.

## 14 • Private word selection

1. At the beginning of each turn the server selects a matching prompt. Only the artist sees the word, its difficulty and category, Accept word and Another word. The TV and other phones show who is choosing. No hints, keyboard or running clock yet.
2. Another word replaces the offer privately without costing points or time. Skip as often as needed. Use a shuffled deck per filter combination and defer repeats until exhausted. Reshuffle without an immediate repeat. If fewer than two prompts match, block Start and suggest widening filters. Never substitute another rating or language.
3. Accept locks exactly the current offer. Ignore stale acceptance and duplicate taps. Disable swaps, show a three-second countdown, then open the canvas and start 90 seconds at Go. Restore the same offer on reconnect before acceptance. If choosing stalls, let the host return to lobby without scoring.

## 06–08 and 15 • Drawing and guessing

**Hints off by default, scene 15.** The TV shows the drawing and clock without blanks, spaces, word count or length. The guesser sees one plain input and Guess. Submit with Guess or keyboard Enter. Never auto-submit at the hidden length. Keep the keyboard open after a miss and clear the rejected answer. Do not set a secret-dependent input limit or return short/long feedback.

**Hints on, scenes 6–8.** Show one blank per letter and gaps at word boundaries. No letters are revealed. Compute the mask from the room language. TABLE has five slots and STÓŁ has four. The example below uses English and hints on.

| Moment | TV | Mia • artist | Leo • guesser |
| --- | --- | --- | --- |
| Go | Blank square board, five blanks, Mia’s name, 01:30 | Draw TABLE, blank canvas, black pen selected | Five slots, text input. Offer Tap to type when keyboard activation requires a gesture. |
| 01:12 | Show the drawing as it happens. Keep all blanks empty. | Immediate ink beneath the finger | TAB is local and editable. Other players see no letters. |
| CHAIR submitted | No visible change | Continue drawing | On rejection clear all five slots immediately, show Try again briefly and retain keyboard focus. |
| TABLE accepted | Freeze the last stroke. Show Leo got it!, TABLE and both point awards. | Stop input and show reveal | Dismiss keyboard and show reveal. Other guessers see the same result. |
| Timeout instead | Reveal word and board with Time’s up. No points. | Lock board | Close keyboard. Ignore stale replies. |

**Artist controls.** Keep word and clock above the square surface. Show black, red, blue and green swatches with a selection ring and check. Pen applies the current width. Erase removes marks. Undo reverses one completed operation. Clear asks for confirmation and can itself be undone. Disable Undo on an empty history. Use Thin and Thick previews. The TV and phone share a square coordinate system. Preserve strokes on resize or rotation. Reuse existing gesture handling and keep drawing tools outside the canvas.

**Guesser controls, hints on.** Use one native input visually mapped to the slots. Normalize case and trim surrounding spaces. Allow backspace before completion. Submit exactly once when the final letter is committed, including valid paste. Wait for composition to finish. Reject oversized or invalid input without truncating it. Allow one pending attempt. Match each response to its round and attempt. Never expose the solution or word list to guessers or the TV before reveal. The first correct server-accepted guess before the deadline scores one point each for artist and guesser.

**Answer matching in both modes.** Normalize NFC, locale case, repeated spaces and apostrophe variants. Preserve Polish diacritics by default. Compare only to the selected localized answer. With hints on, group slots and supply fixed spaces and punctuation automatically. Count grapheme clusters, never raw bytes. A paste containing the full phrase must match its word boundaries. Wrap long phrases across lines without shrinking controls. Only the artist gets the text before reveal.

**After reveal.** Keep the drawing for six seconds, announce the next artist and reset canvas, text and tools before the next private preview. After the last turn show the team’s solved count for two players or ranked scores with shared ties for larger groups.

## Recovery, results and handoff

| Event | Required response |
| --- | --- |
| Draw & Guess loses an extra guesser | Continue if the artist and at least one guesser remain. Restore private state on return. |
| Display, artist, last guesser  drops | Pause the timer and input. Show who is reconnecting. Restore the same seat and permitted view. Allow 60 seconds, then resume with a short countdown if recovered in time. |
| Recovery expires | If display is gone, close the room. For drawing, void the interrupted turn and return to lobby.  |
| Play again | Keep phones connected, reset match scores, reshuffle and restart. |
| Lobby / Games | Lobby reopens joining. Games returns to the shelf with players still connected. Use a separate confirmed End session action to release the group. |
| Server restart | Explain that the session ended. Offer a fresh lobby on the display and rescan on phones. |

**Implementation checks.** Exercise 2, 7 and 8 seats, late joins and a reconnect at capacity. Verify no prompt leaks, simultaneous correct answers score once, a wrong guess preserves the keyboard, and a stale reply cannot clear a new attempt. Run on a small phone with the keyboard visible and a wide TV. Use safe-area insets and at least 44 CSS px touch targets. Compress decorative spacing before shrinking controls. Reference frames use 390 × 844 phones and 1440 × 810 TV layouts. Preserve the tested swipe behavior and verify no change in gesture ownership.