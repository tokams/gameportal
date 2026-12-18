# Draw & Guess • production checklist

Use the session and host language from Part 1. Never create a second room, connection or language selector. Session language in game settings is a summary. The display host changes it through the shared lobby controls. In the gallery the private offer and no-hints game are independent examples. For a mixed deck Mia can skip French Revolution and accept TABLE.

## Input and feedback

- Default off means no hint about answer length or structure. Submit only via Guess or Enter. Show the pending state inside the existing button. On rejection clear only that attempt and announce retry. Keep keyboard focus. On transport error retain the text and offer retry. On successful reveal close the keyboard.
- With hints on derive visible letter groups from localized graphemes. Insert spaces and punctuation in the mask. Wait for completed input composition. Match a pasted phrase against the same boundaries. No second submit from the return key. Allow scrolling of a long mask inside the controller while keeping the active input visible.
- Render ink immediately on the artist screen. Batch existing strokes to the TV, preserve aspect ratio and stroke width. Keep Undo disabled until a completed action exists. Never erase on a cancelled Clear. Keep the final picture visible throughout reveal.
- For strict matching trim, normalize NFC, fold case with the session locale, collapse whitespace and normalize curly apostrophes. Explicitly test STÓŁ vs stół (accept), stol (reject by default), TABLE in Polish (reject for stół), French   Revolution (accept in EN), rewolucja francuska (accept in PL). The category describes the concept. Translations may differ in word count.
- Maintain one server deadline. Reject guesses before Go and after resolution. Tie-break by server acceptance order. Reconnect restores the permitted role view, remaining time and latest board, never a new word.

## Data and tests

server-only/family.json has 341 concepts. server-only/adult.json has 48 explicit prompts. Every ID has EN and PL text. Do not expose these through the public static directory. Review vocabulary with native speakers before launch. Small adult filter intersections may repeat after four words. Make exhaustion clear and reshuffle without immediate repetition. Adult self-confirmation is a product proposal, not verification of age.

Playtest all combinations of EN/PL and hints on/off. Include a rotated phone, a short viewport with keyboard, two concurrent correct answers, artist disconnect before acceptance, eight seats with four rounds, a rematch and a game switch. Confirm that the controlled TV session code and avatars survive the switch and no drawing data carries over.
