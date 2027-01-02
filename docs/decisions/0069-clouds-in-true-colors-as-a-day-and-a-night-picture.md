# ADR 0069 — Clouds in true colors are a picture of the day and one of the night

Status: accepted (2027-01-02, [LIB-168](../work/LIB-168-clouds-in-true-colors.md)).

## Context

The infrared Clouds layer shows cold clouds as a veil over any map. What the eye would see from space is another thing: it has its own land and sea, it exists only where the sun shines, and it comes from satellites whose pictures differ in kind. No open service was found that gives it for the whole world and for any recent time.

Five satellites above the equator see most of the world every 10 or 15 minutes. Two of NOAA (through NASA GIBS) and one of EUMETSAT come in the same true colors, with clouds and lights by night. The one over the Indian Ocean has only false colors. That of Japan has true colors by day, in tiles of Mercator, from the service of the Japan Meteorological Agency, for some five days. Satellites that pass over the poles give one picture a day of everything that had daylight.

## Decision

- It is a layer of its own, off by default. The infrared layer keeps its contract ([ADR 0023](0023-observational-composites-heterogeneous-observation-times.md)) and its use over other maps.
- The layer is **two pictures**. The picture of the day lies under the shading of day and night, like a base map. The picture of the night has only clouds and no ground, and lies above the shading, which would else hide it. The sun's height at each place and time decides how much of each there is. The render plan gets two ordinary images; no backend knows of this.
- Each satellite serves the part of the world that it sees best, and neighbors go over into each other within 5° to both sides of a fixed joint. Each keeps the time of its own picture, and the status line gives the first and the last.
- What a satellite sees too much from the side, and where it has no data, is filled by the picture of the last whole day, by daylight only.
- False colors are turned into true ones by a fixed formula, found by comparing two satellites where both look at the same place.
- Lights of cities are taken out of the night pictures. The app draws its own, which fit the time shown and do not change from satellite to satellite.
- The pictures of the moment are kept by the services for about three months. Older times, and playback faster than 10 min/s, use the pictures of whole days. Nothing is shown faster than 6 h/s.
- The present is read through the archive, as [ADR 0055](0055-rain-and-snow-from-one-archive.md) does for rain.
- Pictures are joined in a worker at 4096 pixels around the world, or 2048 for a quick one. They are kept as WebP.

## Consequences

- The app asks one more host, `www.jma.go.jp`. Its terms are the Public Data License 1.0, which allows use with credit and asks to say that the picture was edited.
- By day the layer hides the base map and the layers in color under it. The settings say so.
- A new picture costs a browser some 6 MB, and the layer makes one every 10 minutes while it is on.
- The looks of the parts still differ a little. They are pictures by different instruments, and no more is done to them than the joints need.
- If the service of Japan changes or ends, the gray picture from NASA takes its place by a change of one line in `trueColorCloudsSources.ts`.
