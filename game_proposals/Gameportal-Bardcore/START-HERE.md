# Medieval Bardcore edition

Replace the seven matching WAVs in sfx/. Keep the existing cues.json offsets. The brief resonant tails continue after motion settles. All sounds are original syntheses, using paired lute strings, harp, wooden taps, frame drum and a breathy pipe. Preview order is focus, select, back, join, portal, solve, repair. No music tracks are replaced.


Companion to Part 1. Start A01 after the shared design tokens and language mapping are available. Add A02–A03 to the shell as it is built, then wire A04 to game events and run A05 before shipping. No changes to phone gestures, game authority or scoring.

**Audition first.** Open preview.html in a browser. Tap a cue or Play sequence. Add your own local files to test the mix. The volume sliders are independent. Stop pauses the sequence and music. The language selector represents the host. No uploads occur. The demo animates a sample tile, plays the seven WAVs and shuffles the selected files. Production routing, transitions, cooldowns and persistence are specified below for implementation.

## Library and formats

Keep lossless WAV or FLAC masters outside the public site. Export MP3 stereo at 192–256 kbps for long music, at the original 44.1 or 48 kHz rate. Use existing MP3s directly. Do not re-encode a compressed file just to raise the bitrate. Short cues are mono 48 kHz 16-bit PCM WAV. Check track loudness by ear on the TV, match perceived levels before export and allow headroom. No user music is included. Anything shipped in the browser music folder is retrievable by visitors.

Store one copy of each track under music/. At build time scan supported files, assign stable IDs from unique filenames and emit a public manifest. The default playlist includes every available ID once. playlists.example.json illustrates the generated inventory and game overrides. Replace the example IDs with actual tracks. A game lists IDs, never copies or URLs. An omitted list inherits all. An explicit empty list means intentional silence. A nonempty list with no playable entries falls back to the library. Missing IDs are build warnings during authoring and must be fixed before release. Empty library means silent music, working effects and uninterrupted gameplay.

## One player for the entire display session

Mount one audio service above routing. Only the shared display initializes it. Keep two streaming media elements for crossfades, a small pool of decoded one-shot buffers, independent music and effects gains and one master mute. Use Web Audio gain ramps and one audio clock. Avoid decoding entire music files. Cache the next likely track only. No new server timing or replicated audio state required.

| Event | Soundtrack | Effect and motion |
| --- | --- | --- |
| TV opens | Honor saved mute. Start if allowed. Otherwise show a small Enable sound control. Retry from a genuine TV click, tap or key activation. | Starfield and portal idle in silence. Joining from a phone cannot unlock the TV audio. |
| Browse and lobby | Same default queue at normal level. | A settled focus lifts once. Confirm compresses a button. Use one cue for the accepted action. |
| Start accepted | Resolve the game selection once. Ramp to its gain over 600 ms. | Portal glow and one rising tone. Start is not delayed by loading. |
| Practice, rounds and replay | Keep queue and playback position. Draw at 55% of music setting, reactor at 45%. | Keep gameplay quiet. No trigger on each state update. |
| Results | Keep game music until leaving. | Use a single success cue if appropriate. No duplicate results sting. |
| Back to lobby or Games | Return to default queue. Keep a shared track at its current timestamp. | One soft back sound. Cancel outstanding match cues. |
| Disconnect or reconnect | Keep current selection through temporary loss. On resume reconcile once. | Never replay past cues from snapshots. |
| End session | Fade out over 400 ms, release resources. | Silent reset. |

Shuffle each distinct track set without replacement. When refilling, avoid the last ID if the set has alternatives. One track loops. Switching to an overlapping list keeps the current track playing and marks it consumed in the new cycle. Otherwise start the next song at zero gain, wait until playable and crossfade for 1.8 seconds. Keep the outgoing track until ready. During rapid switches invalidate stale loads and ramps. Start the latest transition from current gains. Never leave more than two streams audible. Skip broken tracks once per cycle and stop retrying after all fail. Duck music by 3 dB for the portal or solve cue only, then return smoothly in 450 ms. Do not overwrite the chosen slider value.

**Example.** Home has A, B, C. Draw has A, B. Reactor has B, C. Starting Draw while B plays keeps B. Returning to the catalog and starting Reactor while B is still playing keeps B throughout. If A is playing instead, Reactor fades to B or C. Merely highlighting a different game never changes the soundtrack.

## Host controls

Put a small speaker icon next to the host language selector. Use a mint indicator for enabled sound and a crossed speaker for muted. Open a compact overlay with Now playing, Next track, Music, Effects and Mute all. Start at 25% music and 55% effects as audition values. Persist on this display. Mute is immediate and does not move either slider. Close restores focus. Keep the QR code, room code and game actions available. During play use the existing host menu. No player phone audio or audio settings. All production copy comes from locales/audio.en.json or audio.pl.json via sessionLocale.

## Cue sheet

The offsets below are measured from animation start. The machine-readable pairing is in cues.json.

| Event | Motion | Sound onset | Minimum interval |
| --- | --- | ---: | ---: |
| focus | Lift 6 px over 140 ms on settled navigation | 0 ms | 160 ms |
| select | Compress to 96% then return over 180 ms | 28 ms | 220 ms |
| back | Slide back 10 px over 200 ms | 0 ms | 250 ms |
| join | Avatar scales from 86% through 108% to rest in 330 ms | 85 ms | 400 ms |
| portal | Glow swells and settles over 720 ms | 90 ms | 1500 ms |
| solve | Frozen picture gains a mint reveal frame for 420 ms | 35 ms | 1200 ms |
| repair | Status light brightens over 190 ms | 40 ms | 350 ms |

One semantic event drives both outputs. Reserve a start time, schedule audio at its offset and animate on the corresponding frame. Do not attach independent click and route sounds to one action. Suppress focus during rapid swiping, on initial render and on programmatic focus restoration. Group simultaneous joins into one cue while animating every avatar. Allow at most two simultaneous effects. Result and transition cues take priority over menu ticks. Skip late or unavailable sounds. With reduced motion use a 90 ms opacity change, no travel and zero offset. With sound muted keep all visual feedback. Decorative movement must never alter hit boxes, capture input or stall game state.

**Draw & Guess.** Only a server-confirmed correct reveal plays solve, once per round. No sounds for private word selection, swaps, pen strokes, tool changes, typing, wrong guesses, timer ticks or expiry. Animate mistakes locally on the guessing phone. No private information should be inferable from TV sound.

**Don’t Press It!** The simple prototype gets one repair sound on reaching 2/2. No sirens, per-dial ticks, machine drone or additional gameplay.

Browser references: [MDN audio formats](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Audio_codecs) and [autoplay](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay).
