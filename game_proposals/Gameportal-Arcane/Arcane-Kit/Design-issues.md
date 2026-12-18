# Review order

Each item is a small, independently reviewable design issue. The TV and phone views are static references. Keep the existing swipe handling and use physical phones to check the result of later work.

## 01 · Restore the shelf and language choice

Compare [Home](Wireframes/01-Home.png) with the [layout](Wireframes/02-Layout.png). Remove the large join card, double focus outline and empty player circles. Check one, two and five games at 720p and 1080p. Switch English and Polish. A long title must fit without moving the portal. The TV alone changes the room language. Leave room for the roster and settings.

**Review when** the shelf can take focus, Join is easy to find, and switching languages preserves both the selected game and every nickname draft.

## 02 · Confirm one invitation from the sofa

Open [100%](Scan-samples/100.png), [85%](Scan-samples/085.png) and [70%](Scan-samples/070.png) separately on the TV. Use the [trial sheet](Wireframes/14-Scan-trial.png). Include the [plain fallback](Scan-samples/Plain.png). Keep the screen size and distance fixed for each comparison. Test the rear camera of the iPhone 17 Pro first, then another phone. Open the camera banner and verify the destination.

**Review when** the developer has chosen a static starting opacity and measured the difference between the compact portal and [enlarged view](Wireframes/05-Enlarge.png). Aim for nine correct recognitions in ten attempts within two seconds at the intended distance. Record misses as well. Repeat with different live invitations when available. If needed, open the enlarged view first or move up in opacity.

## 03 · Offer a direct plain QR shortcut and test the fade at deployment

**Host flow.** On Home and in a game lobby, open the [gear menu](Wireframes/04-Host-settings.png). Confirm **Show plain QR code** is the first action. It opens the [plain invitation](Wireframes/06-Plain-fallback.png) immediately with no intermediate view. Try the same action from the enlarged portal. Check the Polish label **Pokaż zwykły kod QR** and the placement of Back. Neither route should expose visual tuning controls.

**Developer trial.** Review the [four snapshots](Wireframes/03-Portal-fade.png). Compare deployment configurations with 2, 4 and 6 second fades at a fixed opacity. Measure the first successful scan from the start of the fade, then repeat with the settled image. Change rim timing independently. Record each build’s values in the [trial sheet](Wireframes/14-Scan-trial.png) notes.

**Review when** the plain QR works during the slow reveal, still targets the current room, and never fades. Back restores the previous context without changing the invitation. Confirm reset invalidates the old link, reaching capacity removes the code, and reduced motion shows the settled portal immediately.

## 04 · Join from a phone

Review [manual entry and avatar choice](Wireframes/07-Phone-join.png). Start with a Polish TV and an English phone, then swap. Test QR entry, manual entry with a leading zero, a taken nickname, a taken character and two attempts at the last seat. Repeat with a phone keyboard open.

**Review when** one confirmed player gets one seat and one arrival. A scan skips code entry. Errors preserve recoverable input. No joined phone has its own language setting.

## 05 · Place players without moving the room

Review [arrival timing](Wireframes/08-Player-arrival.png) and the [eight-player layout](Wireframes/09-Eight-players.png). Check zero, one, four and eight players. Try multiple simultaneous arrivals, a long nickname, disconnect, return and leave. Test the [recovery states](Wireframes/13-Recovery.png).

**Review when** no name or avatar crosses the scan area. Returning players restore quietly in place. At capacity the digits and invitation disappear. A freed seat restores the invitation if the game allows it.

## 06 · Switch games with the same people

Review [the lobby](Wireframes/10-Shared-lobby.png) with two phones. Enter Draw & Guess, return to Games, pick Don’t Press It! and go back again. Add a third person and verify the two-player game is unavailable. Reset the code, then end the room in a separate trial.

**Review when** names, seats, language and invitation survive game changes. Reset retires both old entry routes while keeping admitted players. End closes the room for everyone.

## 07 · Prioritize the drawing game

Review [Draw & Guess](Games/Draw-and-Guess.md) first, including private word selection and the no-hints path. Check the [phone controls](Wireframes/11-Draw-and-Guess.png) with the keyboard visible. Then review [Don’t Press It!](Games/Dont-Press-It.md) as one [short cooperative exercise](Wireframes/12-Dont-Press-It.png). Keep game-specific choices inside their own lobbies.

**Review when** the shared TV never reveals a private prompt and all visible controller labels and content match the host language.
