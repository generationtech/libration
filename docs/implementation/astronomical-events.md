# Astronomical events

Seasons, supermoons, and planetary conjunctions, beside the eclipses in [`eclipses.md`](eclipses.md). What counts as each is decided in [ADR 0049](../decisions/0049-seasons-supermoons-and-conjunctions-defined.md).

## Where events come from

`src/core/astronomicalEvents/astronomicalEvents.ts` works out one UTC calendar year at a time and keeps it (`astronomicalEventsInYear`). `nextAstronomicalEvent` and `previousAstronomicalEvent` walk from year to year until one is wanted. An event is a single instant with a stable id, a title, and one sentence of detail; it has no duration.

Conjunctions are found by sampling five planets every two days, then narrowing each least separation to half a minute. That is most of the 30 ms a year costs. It runs on the main thread, so nothing may ask for many years in one go.

## The event browser

`src/core/skyEvents/skyEvents.ts` puts these and the eclipse catalog in one list per calendar year of a zone, which asks for the UTC years on both sides as well. An eclipse plays from end to end at ten minutes a second; a moment plays with half a day either side at an hour a second. The [panel](configuration-and-ui.md) hands that to `seekClock`, whose `untilMs` returns the clock to real speed at the end ([time](time.md)).

## Lines above the clock

`astronomicalEventNotices` announces an event from a day before it until six hours after, at the time shown. They join the eclipse and Milky Way lines in `collectProductEventNotices`, which shows two: what is under way, then what is to come by start time, then what has passed. **Announce events** (`chrome.layout.eventNoticesVisible`, on by default) covers all three kinds; eclipses and the Milky Way keep their own settings.

## Playback

Each kind is a source of event playback, ranked after eclipses and Milky Way windows when two start together. `EventPlaybackLookupQuery.astronomicalKinds` lists the kinds that are on. The rest is in [event playback](configuration-and-ui.md#event-playback).
