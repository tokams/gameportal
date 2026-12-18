# The TV owns a session, each game owns a match

## Lifetimes

1. Loading the display at gameportal.hereme.no creates or resumes one session immediately. A separate display tab creates a different session. A reload with a valid display resume credential restores it. Do not let duplicated tabs silently assume ownership. The join route never creates a host.
2. Keep session ID, display capability, join invitation, six-digit code, sessionLocale, seat map, connection state and current selection in the platform. Retain these through catalog → lobby → play → results → catalog. Only a confirmed End session, expiry or server loss ends the group.
3. Store game ID, match ID, configuration snapshot, role assignment, timers, scores, private prompts and progress in one disposable match. Keep optional per-game settings separately for the current session. Clear explicit mode on game exit. Do not transfer one game’s scores or private state to another.

## Joining

Show QR and a random, unique, six-digit numeric code together on the home screen and open lobby. Format 483 729 for display, preserve leading zeros. The QR contains an opaque invitation to /join. Manual players visit gameportal.hereme.no/join and type the code. Both routes resolve the same session, locale and capacity, then show the same character form. A code grants only a request to join. Exchange it for a separate player credential after atomic seat allocation. Keep host credentials out of links and QR. Bound attempts per device, source and session. Use generic invalid-code feedback and avoid logging invitations.

Keep codes stable across game switches. Allow new seats in browsing and lobby only. Hide invitations at capacity or during play. Never let late joins bypass the roster lock. Resume credentials work while joining is closed. Rotate the invitation and code on explicit host reset, preserving admitted players. Invalidate on session end. Test two simultaneous requests for the final seat.

## Session events

Display actions choose language, select game, update settings, start, return to games and end session. Player actions join, change avatar, reconnect, leave and submit role-bound game input. The server checks role, session, phase, match ID and event order. Each accepted change produces a versioned snapshot or delta. A session-scoped connection outlives game components. Never reconnect sockets just to switch games.

Each module declares limits, catalog namespace and localized content. Implement createMatch, publicView, playerView, handleAction and dispose. The platform supplies clock, roster, locale and validated transport. The server constructs separate views. No private data in a shared payload hidden by CSS. Tear down timers, subscriptions, sound, keyboard focus and transient input on exit. Reject late packets tagged with a retired match. A failed load returns everyone to the same lobby.

## Switching

From lobby or results select Games. Send everyone to browsing, keep seats and sync the phone waiting screen. On a new selection prefetch the next controller and translations, then publish the lobby to all devices as one revision. A direct change uses the same transition. During an active match require confirmation before discarding progress. If over capacity, label that game unavailable and keep everyone. If below minimum, allow selection but disable Start. The simplified reactor supports exactly two players. An eight-seat platform session may hold two players while this prototype is selected. Pause new admission at its limit. Back in the catalog restore the eight-seat limit.

## Recovery and deployment

Pause on display loss. Allow 60 seconds for authenticated return. After expiry close the session and notify phones. Reserve disconnected player seats for 60 seconds, then release them according to game rules. Keep initial state in memory. Explain loss after server restart and offer a fresh host session. Preserve existing routing, readiness, isolation, deployment and rollback procedures. No changes to the existing tested gestures are required.
