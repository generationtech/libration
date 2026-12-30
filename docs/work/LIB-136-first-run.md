# LIB-136 — A first-run welcome

| Field | Value |
|-------|-------|
| ID | LIB-136 |
| Status | active |
| Created | 2026-12-30 |
| Completed | |

## Objective

Someone who opens Libration for the first time sees a world map with a clock for a city that is not theirs, and nothing that says what can be done. A short welcome sets the few things that depend on the person and names the keys.

## Scope

**In** — a card shown once, over the working map: city, hour format, and a starting preset, each applied at once; the main keys; a way to see it again.

**Out** — a tour; accounts; asking the browser for its position.

## Approach

The city is guessed from the browser's time zone, which needs no permission. The card is not modal, and closing it keeps whatever was chosen. It is not shown to anyone who already has settings, in a DEV scenario, or after it was closed once.

## Verification

- Unit tests for the guess and for when the card is shown; a component test for the choices.
- Captures at desktop, phone, and wall sizes.
