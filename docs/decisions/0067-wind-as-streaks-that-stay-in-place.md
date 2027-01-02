# ADR 0067 — Wind is shown by arrows that run along paths with a fixed place

Status: accepted (2027-01-02, [LIB-166](../work/LIB-166-wind-and-jet-stream.md)).

## Context

Wind has a direction and a speed at every place, and it changes with the time shown. The map runs at real speed on a wall and at a day each second in playback, in both cases for hours.

The usual picture of moving wind lets thousands of points drift through the field and leaves a fading trail behind each. Every frame then depends on all frames before it. A jump in time has to start over, a still picture shows only trails without a direction, and no two captures are alike. Barbs, as on weather charts, are exact and say nothing to most people.

[ADR 0066](0066-weather-from-fields-of-numbers.md) gives the field as numbers, in the browser.

## Decision

- An arrow belongs to a place, which never changes. Through it runs a short path along the wind, half before it and half after it, longer where the wind is stronger. The arrow grows out of the start of its path, runs along it in 3.4 seconds, and is gone at its end. So a stronger wind is a longer and a faster arrow, in another color.
- When the wind changes, a path bends or stretches where it is. Nothing is carried from one frame to the next: a frame is made from the field, the view, and one clock.
- The places lie in the cells of a grid, each off the middle by chance, but always by the same chance. A closer view takes a finer grid, which keeps the places of the coarser one.
- That clock, `motionMs` in `TimeContext`, is the time of the device and serves only for movement. It is not a time of the map: nothing that is shown *about* a time may read it. The map keeps one UTC instant for each frame. It goes on while the time shown stands still, as wind blows at that moment too, and does not race when a day passes each second.
- Where the device asks for less motion, or the user switches movement off, the clock is absent. An arrow then lies in the middle of its path, and its head still says where the wind goes. Scenarios hold the clock at zero, so a capture is the same each time.
- The jet stream is the same layer with other numbers: the wind at 250 hPa, some 10 km up, left out below 110 km/h (30 m/s). That limit is the usual one for a jet stream.
- Arrows are a new form of `path2d` in the `RenderPlan`: many closed shapes with the same number of corners, all in one list of numbers. Each item holds at most 24 arrows. One path with all of them took the canvas 375 ms a frame; short ones take a few.

## Consequences

- Movement costs work in each frame, where other map layers only draw again what they have: about 11 ms with the whole Earth in view, without a graphics card. The frame budget has a check for it.
- Paths are worked out once for each field and part of the map, and let go with the field.
- Each time needs two fields, eastward and northward, so twice the data of temperature. Gusts are a third field. They are read only while a map stands for an hour or less: nobody reads them off a card while the days fly by.
- ERA5 keeps all 37 heights of an hour in one file of 118 MB. Its blocks are packed one by one, so the table at its start is enough to read only those of one height, some 3.6 MB.
- Waves and sea currents can use the same arrows; they need only their field.
- Paths are equally long on the map, not on the Earth. Near the poles, where the map is stretched, arrows are closer together than the wind's distance would have them, and beyond 88° there are none.
