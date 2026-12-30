# LIB-136 — A first-run welcome

| Field | Value |
|-------|-------|
| ID | LIB-136 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

Someone who opens Libration for the first time sees a world map with a clock for a city that is not theirs, and nothing that says what can be done. A short welcome sets the few things that depend on the person and names the keys.

## Scope

**In** — a card shown once, over the working map: city, hour format, and a starting preset, each applied at once; the main keys; a way to see it again.

**Out** — a tour; accounts; asking the browser for its position.

## Approach

The place and hour format are guessed from the browser's time zone and language, which need no permission. A place far from every reference city is the time zone itself. The card is not modal, and closing it keeps whatever was chosen. It is not shown to anyone who already has settings, in a DEV scenario, or after it was closed once.

## Verification

- Unit tests for the guess and for when the card is shown; a component test for the choices.
- Captures at desktop, phone, and wall sizes.

## Completion record

## Completion record

- A first visit starts at the reference city that keeps the browser's time zone, or at the time zone itself when none does, and in the hour format of the browser's language. When Knoxville, the city the product comes with, already keeps that time, it stays.
- A card over the running map sets the place, the hours, and a built-in preset, each applied at once and undoable, and names the main keys. It is shown until closed, and again from the General tab. Anyone with stored settings never sees it unasked.
- It leaves after 90 seconds without input, so an unattended screen shows only the map, and returns with the pointer.

**Evidence** — type-check and build clean; 3304 tests pass; 30 of 30 baselines match, none changed (scenarios never show the card). Frame budget 5 of 5. In browsers set to Paris, New York, Tokyo, London, and the old name for the Indian zone, the place and hour format were right; captured at 1600×900, 1280×720, 390×844, and 3840×2160, and inspected.

**Not verified** — a real phone; Safari and Firefox; the fade after 90 seconds, in a browser.

**Found** — there are only ten reference cities, so for most people the Sky panel has no city to show. Recorded in `docs/FUTURE_FEATURES.md`.
