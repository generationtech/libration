# Astronomical events

Seasons, supermoons, and planetary conjunctions, beside the eclipses in [`eclipses.md`](eclipses.md). What counts as each is decided in [ADR 0049](../decisions/0049-seasons-supermoons-and-conjunctions-defined.md).

## Where events come from

`src/core/astronomicalEvents/astronomicalEvents.ts` works out one UTC calendar year at a time and keeps it (`astronomicalEventsInYear`). `nextAstronomicalEvent` and `previousAstronomicalEvent` walk from year to year until one is wanted. An event is a single instant with a stable id, a title, and one sentence of detail; it has no duration.

Conjunctions are found by sampling five planets every two days, then narrowing each least separation to half a minute. That is most of the 30 ms a year costs. It runs on the main thread, so nothing may ask for many years in one go.

## Playback

Each kind is a source of event playback, ranked after eclipses and Milky Way windows when two start together. `EventPlaybackLookupQuery.astronomicalKinds` lists the kinds that are on. The rest is in [event playback](configuration-and-ui.md#event-playback).
