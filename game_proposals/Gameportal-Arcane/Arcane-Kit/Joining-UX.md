# How a group joins Gameportal

A host opens [gameportal.hereme.no](https://gameportal.hereme.no) on the TV. Anyone can join before the group picks a game. The portal holds the invitation, and the players float over the treeline. One room survives trips between the shelf, lobby, match and results.

The interaction targets below are proposed for review. The mobile controllers and tested swipes stay as they are.

## 1 · The TV opens a room

![TV layout](Wireframes/02-Layout.png)

1. Restore the display’s session or create a new one. Show the shelf immediately. Show the manual code the moment the invitation is valid. Light the portal as its artwork loads.
2. Put the host’s **EN / PL** selector at the upper left. At the upper right show the occupied seat count and settings. The count opens the roster with full names and connection states. The gear opens **Settings**. Put **Show plain QR code** first, then **Join another room**, **Reset code** and **End session**. Keep the last two actions behind confirmation.
3. Give the first game focus. A single mint outline identifies the focused game. Left and right move between cards. Down reaches Join. Up returns to the last game. Enter, click or tap selects the whole card or portal. Back closes an enlarged invitation before leaving the screen. A new player never takes focus.
4. Offer the same invitation from the shared game lobby. Keep the host language, players, code and positions across game changes. A selected game can limit the number of new seats. Never drop an existing player to fit.

### Composition at 1920 × 1080

Keep a single centered row above the portal. Use approximately 300 × 218 px cards, 20 px gaps, rounded corners and equal caption space for localized titles. One game stays the same size as two. At five games keep the same geometry. Once the row is full, scroll it with the existing navigation. Show only registered games.

Aim for the wordmark at 6% of screen height, the shelf heading at 12%, cards between 16% and 36%, and the portal center near 65%. Keep the gate about half the height of the screen. Preserve its proportions on ultrawide TVs. The small **Join · 483 729** action sits on the steps, inside the TV safe area. Leave the landscape free of a permanent instruction panel and empty player slots.

At 720p, reduce decorative gaps before reducing text. On a narrow display show fewer cards at once and use the roster for long names. Keep the portal square aligned to the image and never stretch it to fill unused width. On tall screens put the shelf above the portal and retain the enlarged view.

## 2 · Turn on the portal

![Activation sequence](Wireframes/03-Portal-fade.png)

The first impression should be a glowing blue gate. Only as it settles should the eye notice the patterned spiral. Use the room’s current invitation throughout. The steps, shelf and player positions remain fixed. The developer sets the timing and opacity for each deployment. These are proposed starting values for the first TV trial.

| Time | What the group sees |
| --- | --- |
| 0 s | The stones are dim. The center shows a clean swirl with no invitation. The small code is already usable if the room is ready. |
| 0–3 s | The existing cyan rim brightens gently. The top crystal catches the light first. Avoid a flash, zoom, shock wave or spinning camera. |
| 1 s | Start fading in the Arcane pattern if the correct image is ready. Otherwise hold the swirl and start the fade when the image arrives. |
| 3 s | The rim has reached its normal brightness. On the proposed schedule the QR has reached 42.5%, halfway to the target. |
| 5 s | Hold the pattern at 85%. Only a slow variation in the outer glow and a few distant stars remain. The center is still. |

Ease in and out symmetrically. The whole QR changes opacity together, with no rotation or changes in scale. The rim and the phone-readable area are separate. Fade between the clean swirl and the Arcane version in precisely the same position. Changing opacity must leave the rest of the screen untouched.

**Keep Arcane visible while the room is open.** Because the invitation is concealed, there is no need to close it after an arrival. Keep it steady for the next player. Reopening the lobby, reconnecting and changing games do not restart the fade. If a full room reopens, restore the same valid invitation at its settled opacity.

### Developer configuration for deployment

Keep the following values together in the deployment configuration. The developer adjusts them between trial builds. They apply to every room on that deployment. Leave them out of the TV and phone interfaces, user profiles, room preferences and local browser storage.

| Parameter | Initial trial | Behavior |
| --- | --- | --- |
| Final Arcane opacity | 85% | Blend the QR artwork over the clean swirl, then hold. Compare 70%, 85% and the original 100% at the same display size. |
| Delay before the QR appears | 1 second | Measure from activation. If the image arrives later, start when the current invitation is ready. |
| QR fade duration | 4 seconds | Compare 2, 4 and 6 seconds at the same opacity. Zero shows the final image as soon as the delay and loading are complete. |
| Rim light-up duration | 3 seconds | Change independently after choosing the QR fade. Zero gives the rim its final brightness immediately. |

The default illustration reaches its settled appearance five seconds after activation if the image is ready in time. Reduced motion goes straight to the final image. The clean 0% swirl contains no invitation and is suitable only for the initial or closed state. The plain QR always appears immediately at full contrast.

The [QR generator](QR/README.md) accepts the desired strength as a fraction. The 85% proposal corresponds to 0.85. Generate the finished image once per invitation and use the clean swirl for the initial state. The sample generator itself defaults to 100% so its reference output stays reproducible. The proposed fade and its timing belong to the future display design.

## 3 · Give the host a direct plain QR option

![TV settings with Show plain QR code focused](Wireframes/04-Host-settings.png)

**Home or shared lobby → gear → Show plain QR code.** Put this action first and focus it when the menu opens while joining is available. Selecting it opens the [large black-and-white code](Wireframes/06-Plain-fallback.png) directly. It works even while the decorative portal is still loading or fading. No extra submenu or confirmation is needed.

**Portal or steps → enlarged Arcane → Show plain QR code.** This second path keeps the [expanded artwork](Wireframes/05-Enlarge.png) available to a host who wants a closer view. Both paths use the current invitation and display the same manual address and six digits.

- Show one code at a time. Keep the plain image steady with an intact white margin. Keep the address and number outside the image. If rendering fails, leave manual entry and Retry visible.
- Stay open through individual joins until the host presses Back or admission closes. Back from the gear shortcut returns to Home or the lobby with focus on the gear. Back from the enlarged view returns there with focus on the plain QR action.
- This is a temporary view. Opening or dismissing it does not change the default artwork, replay the portal fade, replace the invitation or affect players.
- If the room fills, play begins or the session ends, close the view and remove the invitation immediately. Hide the shortcut while joining is closed. If admission reopens, restore Arcane and the shortcut. Keep the plain view closed until requested.
- If the host resets the invitation, remove both old codes and the old digits together. Show only the replacement associated with the active room. If there is no valid room, show Retry and no digits.

### Keep one invitation per room

Use a new invitation for each room. A proposed link consists of the public join address and a short, opaque player invitation. Never include host control, a player’s resume secret, a nickname or the secret word. Generate the artwork once when the invitation changes. Drop any late image belonging to an older invitation.

The supplied images show the generic join address only. Use the full image files for physical checks. The circular home composition is an art reference. Confirm the actual square, including the surrounding space, fits the final aperture at the chosen screen size. Adjust its inset or enlarge it if necessary. Keep player artwork and motion outside that region.

## 4 · The phone joins

![Manual entry, character choice and waiting](Wireframes/07-Phone-join.png)

**Scan.** Resolve the invitation directly. A valid scan skips code entry. **Manual.** Open [gameportal.hereme.no/join](https://gameportal.hereme.no/join), enter six digits and continue. Allow spaces and leading zeroes. A visitor with no known room sees a short bilingual label. Neither phone route creates a host session.

1. Resolve the room and its language before showing the name form. Display a full, ended or expired state early if required.
2. Enter a nickname and choose a Ludek. Show a compact grid with one collection at a time. Keep the chosen character and name draft while browsing. Use the existing swipe behavior and visible previous and next buttons. Mark occupied portraits with the owner’s name. A proposed first pass allows 1–16 visible characters per nickname and one owner per avatar.
3. On **Join**, prevent duplicate submissions. Assign one available seat only after confirmation. If two players choose the same character, keep the second name draft and offer another available character. If the last seat has just filled, show Room full.
4. Show the player’s character and a personal confirmation. The TV now shows their arrival. Let them change character, tap it to identify themselves on TV or explicitly leave. Changing an avatar preserves the seat.
5. Selecting a game replaces the waiting message with the game and its settings. Starting the match opens the correct phone controls. Results and game changes never ask the group to scan again.

The [Ludek sheet](References/Ludek.png) reads left to right across six columns. The first eight characters are animals. The next four are fantasy and adventure characters, followed by four each for Halloween, New Year and Christmas. Allow the name field, next action and current selection to remain readable above the mobile keyboard.

## 5 · Show a player arriving

![Arrival frames](Wireframes/08-Player-arrival.png)

| After admission | TV and phone |
| --- | --- |
| 0–100 ms | Confirm the seat on the phone and illuminate one small point on the matching side of the rim. |
| 100–180 ms | Reveal the Ludek from behind the outer edge at about 88% size. Keep the center open for other cameras. |
| 180–720 ms | Glide to the assigned spot on a shallow curve. Grow gently to full size. At most two small points of light fade behind the avatar. |
| 720–850 ms | Ease to rest without a bounce. Let the name become readable near landing. |
| Resting | Float within ±2 px over 6–8 seconds at 1080p. Stagger phases. Keep names steady. A deliberate tap gives just that character one small lift. |

Fill alternating left and right positions. Suggested face centers as percentages of screen width and height are (26,55), (74,55), (12,49), (88,49), (17,68), (83,68), (6,64) and (94,64). Keep the same positions after departures. A new arrival can use a vacant spot. Check the bounds of both names and faces at every size. Shorten the display label only where necessary, with the full nickname available in the roster.

Stagger arrivals to the same side by about 100 ms. Update seat counts immediately. A fast switch cancels any unfinished flight and places the avatar at its destination. Existing players stay still. A returning player brightens in their old position. A departure fades out in roughly 200 ms. With reduced motion, reveal the avatar in its final place without travel or idle movement.

## 6 · Share a lobby and switch games

The [shared lobby](Wireframes/10-Shared-lobby.png) replaces the shelf with one compact strip for the selected game, brief rules, settings summary and Start. The world, portal and people remain anchored. Start is unavailable until the minimum group and any required confirmations are present. Show the reason beside it.

- **Draw & Guess** uses 2–8 phones. Start with four rounds, letter hints off and family prompts. [Game and controller brief](Games/Draw-and-Guess.md).
- **Don’t Press It!** uses exactly two phones for its first version. Mark it unavailable above two players. A host can choose a different game without ejecting anyone. [Practice round](Games/Dont-Press-It.md).

When play starts, remove invitations, freeze the game language and switch each phone to its role. At results, replay starts a fresh match. Lobby returns the group to setup. Games returns everyone to the shelf. Leaving an active match asks for confirmation before discarding progress. Never carry prompts or scores into another game.

## 7 · Full rooms and interruptions

| Event | Display and phone response |
| --- | --- |
| Capacity reached | Return to the blue swirl and show Room full. Hide QR and digits, including any enlarged copy. At eight players, maintain four characters per side. |
| Temporary disconnect | Reserve the seat for a proposed 60 seconds. Dim the avatar and mark it reconnecting. A valid return restores the same position, including at capacity. |
| Seat expires or player leaves | Free the character and seat. Restore the same invitation if admission is allowed. Others keep their positions. |
| Invalid code or expired scan | Keep the manual route and clear recovery action. Retain any name draft. Never silently enter a new room. |
| Reset code | Confirm first. Remove the old invitation immediately and issue a new matching QR and number. Keep the group and language. |
| Join another room | Confirm the effect on a hosted room before switching to the player route. Cancel leaves the room intact. |
| End session or room lost | Confirm an intentional end. Retire every admission route and tell phones the session ended. Offer a fresh room on TV and Join another room on phones. |

See the [full room](Wireframes/09-Eight-players.png) and [phone recovery states](Wireframes/13-Recovery.png).

## 8 · Language belongs to the room

The host chooses English or Polish on the TV between games. Update the entire connected experience together, including phones partway through joining. Preserve draft input, seat IDs, focus and character choice. Names are never translated. The phone has no override. The player’s native keyboard remains under device control.

Source all visible copy, accessibility labels, settings, instructions, errors and game content from matching language catalogs. Both languages are required for every game. Keep text out of cover illustrations. The following wording is a design reference.

| English | Polski |
| --- | --- |
| Choose a game | Wybierz grę |
| Join | Dołącz |
| Room code | Kod pokoju |
| Pick your Ludek | Wybierz ludzika |
| Watch the TV | Spójrz na telewizor |
| Room full | Brak miejsc |
| Settings | Ustawienia |
| Show plain QR code | Pokaż zwykły kod QR |
| Large black-and-white code | Duży czarno-biały kod |
| Back | Wróć |
| Join another room | Dołącz do innego pokoju |
| Reconnecting… | Ponowne łączenie… |
| Reset code | Zmień kod |
| End session | Zakończ sesję |
