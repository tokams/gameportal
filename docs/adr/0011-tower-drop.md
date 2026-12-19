# 0011. Tower Drop uses a shared server simulation

Implemented locally on 19 December 2026. Extends [display sessions](0004-display-sessions.md) and [shared simulation](0009-race-rooms.md).

## Decision

Use one room match and one Rapier world for all builders. The server owns the seat ring, shape order, marked support, release instant, contacts, cuts and score ledger. The controller sends one drop intent with fresh turn and input identifiers. A TV samples the same analytic swing from the server clock. It renders pose frames during motion and the full settled state after each turn. Phones receive transitions without the motion stream. Ordinary room navigation, confirmation, TV linking and voice stay in the portal.

The room now accepts validated settings from a game lobby. A roster change can move an enabled height goal into the legal range before the host starts. The current match keeps its own configuration. A rematch rotates the previous starting order if the same seats remain. A fresh seed chooses mixed shapes per round.

Move Rapier warm-up into the shared server entry point. Tower Drop uses the initialized main-thread runtime. Unlike a continuing vehicle race, an idle crane requires no physics work. Limit each advance to twelve fixed steps, resolve within 360 steps and free the world on completion or teardown. The existing Race worker admission rule is unchanged. Recheck simultaneous usage under the relay memory and CPU limits before release.

## Recovery

The room's exit confirmation freezes match time. A separate presence pause holds the same swing for a missing host, fewer than two available builders or an absent active player before release. Only this game opts into expiring offline seats after 60 seconds during play. Their future turns disappear from the ring and their earlier scores leave the ranking. An accepted load stays with its original builder. Return to setup below two remaining seats. Host expiration still ends the session.

A numbered motion gap requests a full room snapshot. Snapshots include the current body widths and impact tick. A recovering TV can show the remaining lifetime of a fragment without replaying an old cue. Simulation failure returns to setup with a localized notice.

See [Tower Drop](../tower-drop.md) for tuning and verification.
