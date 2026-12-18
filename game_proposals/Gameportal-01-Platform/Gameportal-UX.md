# Shared UX • From TV launch to switching games

Open index.html for static visual references. The QR and 483 729 are examples. Only the display host chooses English or Polski. All joined phones inherit it. Follow ARCHITECTURE.md and LANGUAGE.md. Preserve tested phone gestures.

| Trigger | TV | Phone |
| --- | --- | --- |
| Open homepage | Create or restore a session. Show the QR, six-digit code, join URL and roster beside the shelf. | Scan directly or enter the code at gameportal.hereme.no/join. |
| Session resolved | Keep browsing. | Use the host language immediately. Enter nickname, choose avatar, join. |
| Seat confirmed | Pop the avatar into a stable position. | Show name, avatar and Choosing a game. |
| Select game | Open shared lobby with the same invitation, settings, instructions and eight fixed seats. | Update in place with the selected title, rules and waiting state. Never request another scan. |
| Start | Check capacity and lock admission. Fade the lobby for 180 ms and use a short portal transition. | Load role-specific controls. No inputs before Go. |
| Change game | Return to catalog. Keep roster, language and code. Confirm before abandoning live play. | Drop old controls, preserve identity, return to waiting. |
| End session | Confirm separately. Invalidate invitations. | Show localized session ended. |

## Layout

Use 280–300 px cover cards, 16–24 px gaps, horizontal scrolling and a fixed join rail. Keep the selected title in focus. Compress decorative gaps on narrow displays and stack joining above the shelf. Maintain eight compact avatar positions on the home rail, wrapping four across when needed. The mock shows two. Keep the portal clear. In the lobby use a single eight-seat row on TV and two rows of four at narrow widths. Truncate long names visually. Disable Start below the game minimum. Hide QR and code when full, restore on vacancy. Real codes always come from session state.

## 12 • Pick your Ludek

After scanning or entering the code, enter a nickname and accept the suggested free animal or open the character picker. Show Animals, Characters, Halloween, New Year and Christmas. Use the existing eight animal portraits and the 16 new concept portraits in assets/ludek.png. These are original archetypes. Add recognizable licensed characters only with supplied, cleared artwork. Keep selection available all year. Localize theme names and accessible avatar names.

Tap a portrait to preview. Join commits nickname and avatar atomically. On the phone waiting screen tap the portrait to change it, then Save or Cancel. Reserve the current avatar until Save succeeds. Show unavailable avatars dimmed with a taken label. If two people pick the same avatar, the first accepted reservation wins. The other keeps the entered name and sees free alternatives. Update the correct TV seat in place. Preserve identity across reconnect, games and replay. Lock edits while playing.

