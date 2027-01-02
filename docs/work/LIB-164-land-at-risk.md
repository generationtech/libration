# LIB-164 — Fire danger, drought, floods, and resting volcanoes

| Field | Value |
|-------|-------|
| ID | LIB-164 |
| Status | complete |
| Created | 2027-01-02 |

## Objective

The map shows what is happening: fires, eruptions, storms, earthquakes. The owner asked for what may happen and what is missing beside them: where a fire would spread easily, where it is too dry, where land is flooded, and the volcanoes that are quiet now.

## Scope

**In**

- Fire danger and Drought: two layers that color the land.
- Floods: a layer of marks, for now and for past times.
- Resting volcanoes: a choice within the Volcanoes layer.
- For each: off by default, a card on click, and settings.

**Out**

- The water itself. NASA's flood map has gaps of whole countries on most days.
- Drought as the points of GDACS: one point for an area as large as a continent.
- Forecasts of floods.
- How dangerous a volcano is.

## Approach

Three commits. Fire danger and drought first, on the archive that the sea uses. Then floods from GDACS, which the storms use, on the pattern of the volcanoes. Then the resting volcanoes, from a file made once from NOAA's list, as they do not change.

## Acceptance criteria

- Fire danger and Drought name the day of their map, and say why when there is none.
- Floods show those running at the time shown; a click says where, since when, and links to GDACS.
- A volcano that erupts is never drawn twice.
- With all four off, nothing is asked for and no other picture changes.
- The gate passes.

## Completion record

**Built.** The layers Fire danger, Drought, and Floods, and the choice Resting volcanoes within the layer Volcanoes, all off by default, with their settings and a card on click. Why the first two are as they are: [ADR 0065](../decisions/0065-copernicus-maps-of-fire-danger-and-drought.md). Cards of things on the map now share one form (`src/core/cardText.ts`), and one search for the nearest (`nearestWithin`). The card of an erupting volcano also has its form and height.

**Evidence, 2027-01-02**

- Gate after each of the three parts, run in its parts. Last: type-check clean; 4,104 tests in 454 files pass; build passes; 59 of 59 baselines match, four of them new (`fire-danger`, `drought`, `floods`, `volcanoes-resting`), so no other picture changed; frame budget 6 of 6.
- Fire danger and Drought live from Copernicus: now, the fire danger of 2 January 2027 (53 KB, then 156 KB) and the drought of the ten days from 1 December 2026, "31 days before the time shown". 7 January 2027 has that day's forecast. 20 January 2027 asks for nothing and says why. 15 August 2022 has drought, "Medium risk that drought harms crops" at Tarbes, and says that fire danger is known from January 2024 on.
- Floods live from GDACS: 5 now with one request of 2 KB; 17 on 12 July 2025; 16 on 28 July 2021, where the card says "Flood in India", its days, how badly people are hit, and links to GDACS. 1984 and 1 February 2027 ask for nothing and say why. At 1 day/s from June 2021, one request of 3 to 5 KB about every 10 seconds, with floods drawn all the time.
- All answers were 200, without errors.
- Resting volcanoes, in the scenario: Fujisan "Stratovolcano, 3,776 m high", "Last known eruption: 1700 to 1799", on the whole map and zoomed in; Etna "listed as erupting since 25 Oct 2026", with its form and height. They add about 1.5 ms of work to a frame. A test checks that one that erupts is left out of them.
- Looked at: the four scenarios, the live maps, Japan zoomed in, the cards, and the settings.

**Changed on the way**

- The reach of a click was too short for the small volcano marks when zoomed in. Now an erupting cone under the click counts first, and beside it the nearest mark of either kind.
- 49 volcanoes that NASA has seen erupt since 1980 had an older last eruption in NOAA's list, and were brought up to date in the file.

**Not verified**

- The layers on the wall display.
- Resting volcanoes together with live eruptions. Both parts were seen on their own, and with a recorded list.
- Single cells at the ice edge of Greenland have extreme fire danger in the source itself (ADR 0065). They are shown as they are.
- Before 1980 no list of eruptions is read, so a volcano that erupted then is drawn as resting.
