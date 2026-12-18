# One session, one language

The authenticated display host alone chooses English or Polski on the TV homepage or between games. The server stores one sessionLocale, en or pl. Every associated screen uses this value for the entire experience. There is no separate player UI locale, language selector, stored phone override or phone language mutation action. A phone acting as the TV display and a phone joining as a player are different roles.

- Initialize the display from its last host choice, otherwise browser preference, otherwise English. Keep the selected value visible. Only an authenticated host may apply changes while browsing or in a lobby. Freeze language from launch through results. Back to Games unlocks it.
- A generic code-entry page has no session yet. Use a six-digit field and a neutral bilingual label “Room code / Kod pokoju” plus a continue arrow. Invalid code feedback before resolution is bilingual. Do not ask for language. A QR resolves the session directly. After resolution, load the host language **before** nickname entry. Keep it through disconnection and the session-ended message.
- Apply to menus, joining, avatar names, status, waiting, errors, accessibility text, tooltips, instructions, controls, content, answers, keyboard hints and scores. Names remain verbatim. The phone OS controls its native keyboard layout. Match HTML lang and game content to the session.
- Host changes increment the settings revision. Refresh every connected or joining client, preserving nickname drafts, seats, avatar choices and focus. Invalidate stale offers and block Start until catalogs are ready. Reconnect by authoritative snapshot. Reject client locale overrides, stale updates and mid-round changes. A new host session is independent.

## Required mapping contract

Use locales/{namespace}.{locale}.json. Part 1 owns shared. Games add draw and reactor. Included catalogs are starter mappings. Inventory missing copy as part of implementation. Register stable game IDs, localized title and instruction keys and required namespaces. Use one translator bound to sessionLocale for all UI and game keys. No text literals in game logic, markup, canvas drawing, button names, placeholders, accessible labels or production art. Render whole messages with typed ICU arguments. Do not concatenate translated fragments. Escape nicknames. Translate stable event codes at the client. Use Intl formatting and Polish plural forms.

For a dial command send action ID, label ID and value. Resolve reactor.label.banana and interpolate into reactor.dial. In PL every phone sees Banan and the call reads “Ustaw „Banan” na 7!”. In EN every phone sees Banana. For drawing the server chooses only the session-language prompt and never accepts the other language as a fallback.

Require complete paired EN/PL public catalogs and content for every released game. CI should parse ICU, compare keys and parameters, lint literals, test overflow and reject invalid modules. The included checker verifies starter data and sample plural categories. Do not silently present English controls in a Polish session on missing data. Keep the last complete view, display a localized retry and block launch.

## Acceptance

| TV choice | Phone system | Join | Artist action | Answer | Reactor |
| --- | --- | --- | --- | --- | --- |
| EN | Polish | Join | Accept word | TABLE | Banana |
| PL | English | Dołącz | Akceptuję hasło | STÓŁ | Banan |

Repeat for matching system languages. Change host language with two phones waiting and one on the name form. All three update without rejoining. Attempt forged phone update, refresh, switch games and reconnect. Verify no phone selector or override anywhere. Check counts 1, 2, 5, 12 and 22 and characters ąćęłńóśźż.
