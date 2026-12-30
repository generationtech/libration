# LIB-125 — A slim top band

| Field | Value |
|-------|-------|
| ID | LIB-125 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

The owner found the top band well equipped but too big and dominant, and asked for its parts to be merged into something quieter that keeps the essence of what they say, with settings for how much space it takes.

## Scope

**In** — a slim band as the default, its size setting, the full band as a choice, and a Top band topic in the panel.

**Out** — changes to the full band.

## Approach

[ADR 0047](../decisions/0047-slim-top-band-by-default.md) has the design, the three that were turned down, and why. [`rendering-and-chrome.md`](../implementation/rendering-and-chrome.md#vertical-layout-the-slim-band) says how it is drawn.

## Acceptance criteria

- The band takes about a third of its former height, and hours, needle, day and night, date change, and zone letters can still be read.
- The full band can be chosen and looks exactly as before.
- Settings that do nothing for the slim band are not offered with it.
- It reads on a phone, on a wall-sized screen, over white maps, and in every hour format.

## Completion record

**Summary.** 32 px of 1080 instead of 94. Size runs from half to double.

**Verification** (2026-12-30). Type-check and build clean; 3199 of 3199 tests; baselines 30 of 30 after updating all of them for the taller map and adding `full-top-band`; frame budget 5 of 5. With the full style chosen, the `baseline` scenario matches its previous committed screenshot in every pixel. Tests about the full band's rows and styling now ask for it by name.

**Visual.** 1920×1080, 1280×720 zoomed, 390×844, and 3840×2160; 12-hour, 24-hour, and UTC; a needle between two hours; the pure white climate map.

**Known limits**

- On a phone the date at midnight does not fit, so 12 is shown.
- The hours and letters name the columns of the whole map. They do not follow the camera, in either style.
- The overview pictures in the README are from June and show an older look.

**Not verified.** A real wall display or phone.
