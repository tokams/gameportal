# Gameportal · Arcane

Open **[Arcane-Design.pdf](Arcane-Design.pdf)** for the 14-page visual walkthrough. The TV creates a room before a game is chosen. Players use their phones, and the host can switch games without asking anyone to join again.

![A four-player home with the invitation inside the portal](Wireframes/01-Home.png)

## Two ways to display the invitation

Arcane is the default. The TV host can open **Settings → Show plain QR code** directly from Home or the lobby. The enlarged portal offers the same shortcut. Both codes lead to the same room.

The developer sets Arcane opacity and timing during deployment. The initial trial uses 85% opacity, a one-second delay, a four-second fade and a three-second rim light-up. The black-and-white code bypasses all animation and always appears at full contrast.

## Three ways to review the design

- **Review the experience.** [Joining-UX.md](Joining-UX.md) covers screen states, timing, the gear menu and recovery. The numbered [Wireframes](Wireframes/) are stills from the guide. Pages 3, 4, 6 and 8 show the fade, gear menu, plain code and a new arrival. Page 14 is the developer’s deployment trial sheet.
- **Try the pictures on a TV.** Open [100.png](Scan-samples/100.png) first. At the same size and distance, try [085.png](Scan-samples/085.png), then [070.png](Scan-samples/070.png). Use [Plain.png](Scan-samples/Plain.png) if the artwork is hard to read. The original 100% picture worked on one iPhone 17 Pro. The lower strengths and compact layout still need physical testing.
- **Plan the work.** [Design-issues.md](Design-issues.md) splits the design into small reviews. The two game briefs cover [Draw & Guess](Games/Draw-and-Guess.md) and [Don’t Press It!](Games/Dont-Press-It.md). The [References](References/) folder holds the clean scene, game covers, wordmark and avatar sheet.

## What the examples do

**483 729 is an illustrative number.** The scan examples target [gameportal.hereme.no/join](https://gameportal.hereme.no/join). They have no session attached. The clean 0% swirl carries no invitation. The intermediate 42.5% picture represents the middle of the proposed fade.

The TV, phone screens, menu and motion are design proposals. The only executable material is the optional [QR image generator and its checks](QR/README.md). It makes static PNGs from a supplied URL and lets you compare opacity levels. Nothing needs to be installed to review the artwork. No site changes or deployment are included.
