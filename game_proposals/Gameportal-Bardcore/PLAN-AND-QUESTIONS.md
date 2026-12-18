# Gameportal Bardcore — implementation plan and questions

Reviewed 17 December 2026 against local `main` at `c6b0264`. Planning only.

**The brief is clear enough to start.** One soundtrack follows the shared display from the catalog through a match and back. The host controls the mix. Phones stay silent. A correct reveal can make a sound, but nothing the artist does in private can be heard. Gameplay must work even when every audio file fails.

## Questions for you

The release decision is **Q1**. We can build and test the service with an empty library while you decide. For Q2–Q7, the recommendations are proposed defaults. You can answer by number or edit the lines below.

### Q1. Which recordings may go on the public site?

The brief and [music README](music/README.md) describe an empty MP3 folder. The actual folder contains ten numbered M4As. Visitors can retrieve any files we serve, and including them in a release also puts them in the project history.

Choose **all approved recordings**, **only these numbers**, or **effects only**. Please include any required credits or restrictions. If these files are for local audition only, I would leave them out of Git and production.

**Your answer** —

### Q2. Is track 7 missing, or should we omit it?

`6.m4a` and `7.m4a` have identical SHA-256 hashes. I recommend including 6 once and reserving 7 for a replacement. Keeping both would give the same recording two turns in each shuffle.

**Your answer** —

### Q3. What should the host see under “Now playing”?

I suggest a small title and artist mapping keyed by stable track ID. Until titles are supplied, show “Track 01” or “Utwór 01”. If you have original names or credits, a numbered list is enough.

**Your answer** —

### Q4. Should Draw & Guess use the whole library or a subset?

I recommend all approved tracks for the catalog, lobby and Draw & Guess initially. Keep the current song playing and reduce music to 55% of the chosen level during the game, including results. If you want a different mood, list the track numbers for Draw & Guess. The three example MP3s appear to illustrate the format only.

**Your answer** —

### Q5. Where should sound controls go during play?

The brief refers to a host menu that has since been removed. I recommend a speaker beside the flags in the catalog and lobby, and the same speaker beside the room code during play. Open a compact panel without pausing play. Leave the code and red Exit game button accessible. Keep the current host language and avoid adding another menu.

**Your answer** —

### Q6. What should happen during a pause, exit confirmation or replay?

I recommend keeping the song running at game volume during an artist disconnect, a short connection loss or an exit confirmation. Cancel resumes without a sound. Confirm plays Back once and restores lobby volume. Replay keeps the track and queue, with no second portal sound. A fresh start from the lobby gets the portal cue.

**Your answer** —

### Q7. Which device and speakers should determine the final mix?

I suggest TV Bro on Chromecast with your normal TV or soundbar, plus two phones. I would try the supplied M4As unchanged first. If that setup cannot play them reliably, do you have original masters or MP3 exports? The proposed 25% music and 55% effects levels are starting points for a listening test.

**Your answer** —

## What I verified

- Read [the brief](START-HERE.md), [cue sheet](cues.json), [playlist example](playlists.example.json) and A01–A05. The supplied checker passed for 22 paired English and Polish messages.
- Triggered all seven cues in the [offline preview](preview.html) with output muted. Its embedded cues, WAVs and translations match the files on disk. The WAVs are mono, 48 kHz, 16-bit PCM. The existing portal sky image matches this kit exactly.
- All ten music files started and decoded in desktop Chrome. There are nine distinct file hashes. This does not establish TV compatibility, loudness, clipping or perceived synchronization.
- The preview demonstrates the sounds and motions using one music player and a local file picker. Production needs two streams, persistent settings and confirmed session transitions. Only Draw & Guess is registered today.

## Build order and acceptance

### 1. [A01](issues/A01.md) — display ownership and controls

Create one display audio service from [app.js](../../public/app.js) above the replaceable views in [platform.js](../../public/platform.js). Keep the panel outside the HTML replaced on each room update. Register `audio` as a shared translation namespace in [catalog.ts](../../server/catalog.ts) without imposing game title and rules requirements.

Expose typed commands for enable, mute, volume changes and skipping. Render the service's current state. Persist mute and both sliders on this display. Track actual playback readiness separately. A blocked browser gets an Enable sound action on the TV. Never block session creation or game input on media.

**Pass when** a muted reload stays muted, a real TV action unlocks blocked playback, the panel survives roster updates and returns focus on close, and `/join` loads no audio service, manifest, recordings or effects.

### 2. [A02](issues/A02.md) — library and delivery

Build a manifest from one approved directory with stable filename IDs, optional display titles and per-game lists. Keep the proposal and audition files outside the release. Validate duplicate content, ID collisions, cue files and missing references before shipping. Omitted lists inherit all tracks, empty lists stay silent and an unplayable nonempty selection tries the remaining library once.

[main.ts](../../server/main.ts) currently reads recognized top-level assets into memory. The container has a 128 MB limit. Serve manifest-listed media from disk with correct types, HEAD and byte ranges. Include the approved assets in the clean Docker build and verify delivery through the public route.

**Pass when** zero, one and several tracks behave as specified. Shuffle without replacement, avoid immediate repeats and bound stalled or corrupt loads. After exhaustion, stop retrying, show the failure and leave effects and play available.

### 3. [A03](issues/A03.md) — transitions and recovery

Use two streaming elements, one audio clock and independent music, effects and master gains. Preload only the likely next track. Derive the scene from accepted room views. Preserve shared tracks and their timestamps. Ramp scene gain over 600 ms. For a disjoint set, wait for playable media before a 1.8 s crossfade. Cancel superseded work from the current gains. Fade out over 400 ms on session end and release resources.

**Pass when** the A/B/C example works, rapid switches never leave a stale stream, temporary loss preserves selection and reconnect never replays previous cues. Test distinct playlists even if the first release uses one shared set.

### 4. [A04](issues/A04.md) — synchronized motion and effects

Drive sound and motion from one accepted event using the supplied offsets and cooldowns. Use stable player IDs for joins and match ID plus round for a confirmed `result` with a winner. Establish a silent baseline on initial load and reconnect. Group simultaneous joins, suppress restored focus and prioritize transitions and results within the two-effect limit. Duck music by 3 dB only for portal and solve, restoring it over 450 ms.

**Pass when** eight joins make one sound and eight animations, duplicate reveals chime once, timeouts and private actions stay silent, and muted feedback still animates. Reduced motion uses 90 ms opacity and zero offset. Keep the repair cue ready for the future 2/2 transition in Don’t Press It. That game is outside this release.

### 5. [A05](issues/A05.md) — release checks

Run type, catalog, server, browser and Docker checks. Cover both languages, gesture and keyboard stability, focus with a TV remote, mid-song mute, pause, replay, exit and failed playback. Record the actual TV, browser, audio output, speech clarity, sync and clipping during a two-phone match. Update the ADR, README, release checks and changelog with the agreed behavior. Verify a clean build includes only approved media and that the previous release can still be restored.
