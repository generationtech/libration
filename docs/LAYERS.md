# Map layers

The one inventory of Libration's map layers: what each built layer does and still lacks, and which layers could be added, with what they would show and where the data would come from.

**Direction** (owner, 2027-01-01): list everything that is reasonably possible, and build as much of it as is possible. The [suggested order](#suggested-order) is a proposal; work becomes real as a work item ([`WORKFLOW.md`](WORKFLOW.md)).

- How the built layers work: [`implementation/scene-and-layers.md`](implementation/scene-and-layers.md), [`implementation/dynamic-data.md`](implementation/dynamic-data.md), [`implementation/maps.md`](implementation/maps.md).
- Long research on [aircraft](FUTURE_FEATURES.md#live-aircraft), [ships](FUTURE_FEATURES.md#ships), and [storms](FUTURE_FEATURES.md#tropical-storms) stays in [`FUTURE_FEATURES.md`](FUTURE_FEATURES.md). Where another list differs from this one, this one wins.
- When a layer or feature ships, move it here in the same change.

## How to read it

| Mark | Meaning |
|------|---------|
| **Ready** | The source answered when called and its terms allow this use, or no outside data is needed |
| **Ask** | The terms are unclear or were not read: the owner decides first ([`AGENTS.md`](../AGENTS.md)) |
| **Check** | The source itself is not yet checked |
| **None** | No usable source found |
| S | Uses kinds of data and drawing that exist |
| M | Needs a new reader, a route through the relay, or a new panel |
| L | Needs a new kind of data or drawing |

Sources were called on 2027-01-01 unless a date is given. "Open" means that it answered without a key and lets a browser on another site read it. "Relay" means that it does not, so Libration's own relay must fetch it ([ADR 0058](decisions/0058-the-public-server-keeps-nothing.md)). Every source also needs its entry in the licence register ([ADR 0059](decisions/0059-every-third-party-thing-is-in-one-register.md)).

What every layer must keep to: off by default if it is live or dense; follows the time shown, with a past where the source has one; says how old it is; says so when it has nothing to show; quiet enough to live with on a wall.

## Shared by all layers

Features that belong to no single layer. Each is built once and then used by many.

| Feature | What it would do | Size |
|---------|------------------|------|
| **Details on click** | A small card for the thing clicked: what, where, when, how strong, source. Aircraft have one; earthquakes, volcanoes, fires, storms, and spacecraft do not | M |
| **Fading by age** | Older events grow fainter, so that the newest stand out. Earthquakes and fires first | S |
| **Legends** | A small key on the map for every layer that uses a color scale or sizes | M |
| **Alerts** | A notice on the map, with a sound if wanted, for what the user chose: a strong earthquake, a new eruption, a storm near a pin, an aurora likely at a pin, the ISS coming over. Quiet hours. Never offered as a safety warning | L |
| **Near my pins** | Limits alerts, lists, and passes to a chosen distance from the user's pins | M |
| **Recent events list** | The latest earthquakes, eruptions, storms, and launches in a panel; a click goes there | M |
| **Setups that take turns** | Presets that change after a time, or by the time of day | M |
| **Wall screen schedule** | Dims or blanks the screen at set hours, or after the local sunset; keeps the screen awake otherwise | M |
| **Control from a phone** | The phone changes layers and presets on the wall screen, over the home network | L |
| **Guided tour** | Setups with a few words on what to look for: seasons, Moon, eclipses, storms | M |
| **Large print** | One switch for larger names, marks, and lines. The "Large text" preset covers part of it | S |
| **Opacity for every layer** | Clouds, rain and snow, eclipses, and planet figures have it; the other layers do not | S |
| **Layer names that keep clear** | Names of different layers must not cover each other (in the queue, [`STATE.md`](STATE.md)) | M |

## Base maps

**Built:** ten families: three Blue Marble versions that change by month, a plain Blue Marble, political, geology, sea floor, land cover, climate zones, and population. Brightness, contrast, gamma, and saturation for each; sharper tiles for the default map when zoomed in.

| To add | What it would show | Source and finding | State |
|--------|--------------------|--------------------|-------|
| Average temperature | The normal temperature of each month | [CHELSA](https://www.chelsa-climate.org/datasets/chelsa_climatologies), CC0 (read 2026-12-30). WorldClim needs permission | Ready, M |
| Average rain and snowfall | The same for what falls | CHELSA | Ready, M |
| Light pollution | How bright the night sky is, place by place | The [GFZ world atlas](https://doi.org/10.5880/GFZ.1.4.2016.001) is CC BY-NC 4.0 and given on request, so its file cannot be in the repository. We could compute a simpler one from the city lights we have | Ready if computed, M |
| Black and white | Any map in greys. Saturation at 0 does it today; a named choice would be found more easily | Our own | Ready, S |
| Dark and quiet; high contrast; paper | Backgrounds made for overlays, for weak sight, and for looks | Made from Natural Earth and ETOPO, which are in the app | Ready, M |
| Relief only | Mountains and sea floor without colors | ETOPO 2022, in the app | Ready, S |
| Living world | Ecological regions; leaf cover by month | Ecological regions: not checked. Leaf cover: NASA GIBS `VIIRS_NOAA20_L3_NDVI_16Day`, open | Check; Ready, M |
| One month held fixed | A monthly map kept at, say, July | Our own | Ready, S |
| Maps that take turns | Another map after a time the user sets | See [Shared by all layers](#shared-by-all-layers) | Ready, S |

Any family could also be laid over another with its own opacity, population first. More ideas for single maps: [candidate families](FUTURE_FEATURES.md#candidate-curated-map-families).

## Day, night, and seasons

**Built**

| Layer | Does now | Could still do |
|-------|----------|----------------|
| Day, night, and twilight | Shades by the Sun's true height, with all three twilights in one smooth change; city lights of adjustable strength; moonlight off, natural, enhanced, or illustrative; the dimming of a solar eclipse | Thin lines where each twilight ends (S). How dark the night is, as a setting (S). A softer or harder edge (S) |
| Sun overhead, year figure | The place under the Sun; its figure over a year, for the time shown or a fixed hour | – |
| Climate bands | Equator, tropics, and polar circles, with a tint and names | – |
| Solar noon and midnight | Both meridians, with names | – |

| To add | What it would show | State |
|--------|--------------------|-------|
| Equinox and solstice lines | Where day and night meet on the four turning days, beside today's line | Ready, S. Computed |
| Length of day | Bands of equal daylight for the date; where the Sun does not rise or set | Ready, S. Computed |
| Sunshine on solar panels | How strong the sunlight is at each place for the Sun's height, clouds left out | Ready, S. Computed |

## Moon and eclipses

**Built**

| Layer | Does now | Could still do |
|-------|----------|----------------|
| Moon overhead | The Moon as it looks, with phase, tilt, libration, size | The phase also in a fixed place on the screen (S) |
| Moon's path, month figure | Path before and after; the monthly figure with its nodes | The limits of the 18.6-year cycle (S) |
| Moonrise and moonset line | Where the Moon is rising or setting; where it lights a dark sky | Lines of equal Moon height or moonlight (S) |
| Solar and lunar eclipses | Live shadow, forecast path, beam, visibility, and times for the reference city | See [Eclipse System](FUTURE_FEATURES.md#eclipse-system) |

| To add | What it would show | State |
|--------|--------------------|-------|
| The pull of the tide | The two bulges that Sun and Moon raise, and spring and neap tides as they line up. This is the force, not the water at a coast | Ready, S. Computed |

Tides at real coasts are under [Sea](#sea).

## Planets and stars

**Built**

| Layer | Does now | Could still do |
|-------|----------|----------------|
| Planets | Where Mercury to Pluto are overhead; tracks; daily figures | Where each can be seen now (S) |
| Milky Way | The band overhead, its center, where the center is high enough, the best hours for the reference city | Where it can be seen well now: dark, no Moon, no clouds (M) |

| To add | What it would show | State |
|--------|--------------------|-------|
| Meteor showers | For each yearly shower, the side of the Earth that faces it, and where it is dark | Ready, M. Computed from a short table of showers, whose source is to be chosen |
| Bright stars overhead | The stars once used to navigate, each above its place on Earth | Ready, S. Computed; positions as facts |
| Where comets are | A bright comet's place overhead and path, when there is one | Check |

## Places and routes

**Built**

| Layer | Does now | Could still do |
|-------|----------|----------------|
| City names | Cities by zoom, capitals marked | Weather or air quality beside each (see below) |
| Your pins | Places added from the map, with size, name, time, and date | Groups of pins with their own color (M). Notes on a pin (S). Places read from a file (M) |
| Your routes | Great circles from pin to pin, with lengths | – |
| Opposite points | The far side of the Earth from each pin | – |
| Shipping lanes | Shortest ways by sea between 42 ports, with straits and canals | The lanes as ships really take them (see [Ships](#ships-and-aircraft)) |
| Flight routes | Airports and the routes between them in 2019 | – |

| To add | What it would show | Source and finding | State |
|--------|--------------------|--------------------|-------|
| Distance rings | Circles of equal distance around a pin | Computed | Ready, S |
| Undersea cables | The cables that carry the internet, with names and landing places | The best-known map sells its data, and copies of it elsewhere are not ours to use. OpenStreetMap has some, under ODbL; how complete is not checked | Check, M |
| Power plants | By fuel and size: coal, gas, nuclear, water, wind, sun | [WRI Global Power Plant Database](https://datasets.wri.org/dataset/globalpowerplantdatabase), CC BY by its catalog. Some years old. Global Energy Monitor says its trackers are CC BY 4.0 and is newer | Ready, M |
| Gas pipelines and terminals | Main pipelines and the ports for liquid gas | [Global Gas Infrastructure Tracker](https://globalenergymonitor.org/projects/global-gas-infrastructure-tracker/). Its download page names no licence | Ask, M |
| Dams | Large dams and their lakes | NASA GIBS `GRanD_Dams`, open, old. Shown as a picture only | Ready, S |
| World heritage, parks, wonders | Places worth knowing, by name | Not checked | Check |

## Earth

**Built:** tectonic plates with what happens at each edge; the yearly mean ocean currents, warm and cold; country borders, disputed ones dashed.

| To add | What it would show | Source and finding | State |
|--------|--------------------|--------------------|-------|
| Resting volcanoes | Every volcano of recent ages, small and quiet, under the erupting ones; last eruption on click | NOAA NCEI [volcano locations](https://www.ngdc.noaa.gov/hazel/view/hazards/volcano/loc-search), open: 1,612 with name, height, type, and a class for the last eruption | Ready, S |
| Great earthquakes of the past | The strongest since records began, by size and depth | USGS catalogue, used already | Ready, S |
| Plate motion | Arrows for how fast each plate moves | To be computed from published rotations; which ones is not checked | Check, M |
| Snow on the ground | Snow cover, day by day | NASA GIBS `MODIS_Aqua_L3_NDSI_Snow_Cover_Daily`, open. Clouds and polar night leave gaps. Snow depth from the weather model has none | Ready, S |
| Leaf cover | The green of the land as it comes and goes with the seasons | NASA GIBS, 8 or 16 days, open | Ready, S |
| Wet and dry soil | Water in the top of the soil | NASA GIBS `SMAP_L4_Analyzed_Surface_Soil_Moisture`, open | Ready, S |
| Night lights as seen last night | City lights, fishing fleets, and power cuts | NASA GIBS `VIIRS_NOAA21_GapFilled_BRDF_Corrected_DayNightBand_Radiance`, open | Ready, S |

## Time

**Built:** time zones with their offset or time; dates and the date line; time scale, time zone letters, and clocks around the map.

Could still do: the date line as it was before 1995 and 2011 (S); coming clock changes, marked some days before (S); where it is now working hours, or a good hour to call (S); public holidays by country (source not checked, M).

## Live: the ground

**Built**

| Layer | Does now | Could still do |
|-------|----------|----------------|
| Earthquakes | The last day from USGS, by smallest magnitude and oldest age; names, also on hover; the past, for any time shown | **Longer than a day:** a week or a month (USGS has both, open; 428 of 4.5 and up in the last 30 days) (S). Fading by age (S). Color by depth or by size (S). On click: depth, how many felt it, shaking, tsunami flag, all in the same feed (M). The newest few in a list (M). A ring that spreads from a new one (S) |
| Volcanoes | Those that NASA lists as erupting, now and back to 1980 | The resting ones (above). Details on click (M) |
| Wildfires | Fires of the last 24 hours, sized by strength, now and back to July 2002 | Color by age (S). Telling gas flares and volcanoes from fires (M, in the queue). Smoke (below) |

| To add | What it would show | Source and finding | State |
|--------|--------------------|--------------------|-------|
| Fire danger | Where it is hot, dry, and windy enough for fires to spread, today and some days ahead | [GWIS](https://gwis.jrc.ec.europa.eu/) `ecmwf.fwi`, CC BY 4.0, open. A full world picture came back at once. It needs our colors | Ready, S |
| Floods | Large floods now | GDACS, which the storms use: 13 floods listed. NASA GIBS `VIIRS_Combined_Flood_3-Day` shows the water itself, but is mostly missing data at world scale: only for a near view | Ready, S |
| Drought | Long droughts now | GDACS: 7 listed. A full world index is not checked; the US Drought Monitor is open but only for the United States | Ready, S |
| Tsunami messages | Warnings and the waves' travel | NOAA `tsunami.gov`, relay. Only with a plain note that it is no warning service | Ask, M |
| Icebergs | The large named ones | NASA EONET, used already: 2 now | Ready, S |

## Live: the sky

**Built**

| Layer | Does now | Could still do |
|-------|----------|----------------|
| Clouds | Infrared from four satellites and a world mosaic, now and back to June 2021; opacity | **True colors by day, city lights and cloud by night** (M): NASA GIBS `GOES-East_ABI_GeoColor` and `GOES-West_ABI_GeoColor`, and EUMETSAT `mtg_fd:rgb_geocolour` came back as pictures. Together they reach from the western Pacific to western Asia; for the rest the same kind of picture was not found. Height of the cloud tops in color (S). A loop of the last hours (S) |
| Rain and snow | Half-hourly from satellites, 5 to 8 hours old, back to 1998; opacity | Radar for what falls now (below). Totals over a day or week (M) |
| Tropical storms | Strength, path, forecast, reach of the wind, 51 possible paths and how likely each place is; every storm since 1980 | A map of where storms have passed (S, the file is there). Areas being watched (M, relay). Details on click (M) |
| Aurora | Forecast 30 to 90 minutes ahead | The Kp index beside it, now and for the next days (S). Past auroras, by a model run on the past Kp index (L) |

### Weather from one model

Most of the weather can come from **one source**: the [open forecasts of ECMWF](https://www.ecmwf.int/en/forecasts/datasets/open-data), CC BY 4.0, already used for the possible paths of storms. It is open, covers the whole world every 0.25°, and lets one field be fetched alone (0.3 to 0.7 MB each). It needs two things built once: a reader for the GRIB format (M), and a kind of layer for a field of numbers, with arrows or moving lines for wind (L). Then each row below is small.

| To add | What it would show |
|--------|--------------------|
| Temperature | The air near the ground in colors, and in numbers at cities and pins |
| Feels like | The same with wind and damp counted in; computed by us |
| Wind | Moving lines or arrows; speed in color; gusts |
| Jet stream | The fast winds at the height of airliners |
| Air pressure | Lines of equal pressure, with the highs and lows marked |
| Damp air | Water in the whole air above: the "rivers" that bring heavy rain |
| Rain and snow to come | The next days, after the satellite record ends |
| Cloud to come | The same for cloud cover |
| Thunder likely | Energy in the air for storms |
| Snow depth | Without the gaps of the satellites |
| Hotter or colder than usual | Today against the normal of the month; needs the average temperature map above |

State: **Ready**. NOAA's GFS ([open on AWS](https://registry.opendata.aws/noaa-gfs-bdp-pds/)) is the second choice, and has visibility, which the ECMWF list does not.

### More of the sky

| To add | What it would show | Source and finding | State |
|--------|--------------------|--------------------|-------|
| Lightning | Flashes of the last minutes, fading | Europe, Africa, the Atlantic, eastern South America: EUMETSAT `mtg_fd:li_afa`, open, came back as a picture. The Americas: NOAA GOES files every 20 seconds, open, in a format that needs a reader (M). Asia and Australia: none found | Ready, M |
| Rain radar | What falls now, sharper than the satellites, with the recent past in motion | [RainViewer](https://www.rainviewer.com/api.html), open, personal and educational use only, credit asked; about 2 hours back. Large parts of the world have no radar | Ready for personal use, M |
| Weather fronts | Cold and warm fronts, as on a weather map | NOAA's coded analysis, relay; North America and nearby seas only. None found for the world | Ready, M |
| Fog and visibility | Where one cannot see far | GFS; EUMETSAT `rgb_fog` for Europe and Africa | Ready, after the weather field kind |
| Official weather warnings | Areas under a severe warning, by kind and level | United States: NWS, open; 69 of 168 had a shape. World: WMO [Severe Weather](https://severeweather.wmo.int/), relay; 2,643 listed by the name of the area, not its shape. Terms on reuse not read. Needs a design for safety first | Ask, L |
| Weather at a place | Now and the next days for a pin or the reference city | The weather field, or [Open-Meteo](https://open-meteo.com/en/terms), open, non-commercial, CC BY 4.0, below 10,000 calls a day | Ready, M |

### Air

| To add | What it would show | Source and finding | State |
|--------|--------------------|--------------------|-------|
| Air quality at places | An index at cities and pins, in color, with the reason | Open-Meteo, open, non-commercial; points, not a world picture | Ready, S |
| Air quality of the world | Fine and coarse dust, ozone, nitrogen dioxide, sulfur dioxide, carbon monoxide: one at a time, or as one index | NASA [GEOS-CF](https://gmao.gsfc.nasa.gov/gmao-products/geos-cf/data-access_geos-cf), open on AWS, every 0.25°, by the hour, 5 days. No terms found; NASA asks to be cited. One field is some 435 small files, so our relay or a daily job should join them | Ask, L |
| Smoke and desert dust | Smoke from fires, dust off the Sahara and Gobi | The same model. Satellite pictures (GIBS aerosol layers) have large gaps | Ask, after the row above |
| Sulfur from volcanoes | The plume of an eruption | NASA GIBS `OMPS_NOAA20_SO2_*`, open, daily | Ready, S |

Ammonia and pollen have no open world source that we found.

## Sea

| To add | What it would show | Source and finding | State |
|--------|--------------------|--------------------|-------|
| Sea temperature | Warm and cold water, day by day | NASA GIBS `GHRSST_L4_MUR_Sea_Surface_Temperature`, open, daily, complete | Ready, S |
| Warmer or colder than usual | El Niño and marine heat waves | The same, `_Anomalies` | Ready, S |
| Sea ice | The ice around both poles, growing and shrinking | NASA GIBS `GHRSST_L4_MUR_Sea_Ice_Concentration`, open, daily | Ready, S |
| Waves | Height, direction, and time between waves; swell crossing an ocean | ECMWF waves, open, CC BY 4.0; 0.4 MB for the height | Ready, after the weather field kind |
| Currents today | The flow now, with its eddies, beside the yearly mean we have | NOAA [CoastWatch](https://coastwatch.noaa.gov/erddap/griddap/noaacwBLENDEDNRTcurrentsDaily.html), daily, free to use and pass on, relay; or ECMWF's surface currents | Ready, after the weather field kind |
| Tides | High and low water moving around the oceans; the next ones at a pin | [EOT20](https://doi.org/10.17882/79489), CC BY 4.0: 17 tides on a grid of 0.125°, to be made small and put in the app. Good at sea, rough at a coast | Ready, M |
| Sea level | Higher and lower water than the mean | ECMWF | Ready, after the weather field kind |
| Life in the sea | The green of plankton | NASA GIBS `VIIRS_NOAA20_Chlorophyll_a`, open, with gaps | Ready, S |
| Buoys | Wind, waves, and water temperature as measured | NOAA NDBC, relay; terms not read | Ask, M |

## In space

**Built:** the ISS: where it is, its track before and after, name, symbol, colors, and sizes; the past back to 1998; the map can follow it.

Could still do: the circle from which it can be seen (S); height, speed, and whether it is in sunlight (S); its next passes over a pin, with those one can see (M); the view from its camera in a panel, where there is a stream (M; which stream and its rules are not checked).

All rows below but the last three use the same kind of data and the same source as the ISS: [CelesTrak](https://celestrak.org/usage-policy.php), open. It asks that each group be fetched at most once per two-hour update.

| To add | What it would show | Finding | State |
|--------|--------------------|---------|-------|
| Tiangong | China's space station, as the ISS is shown | In the group of stations | Ready, S |
| Hubble | The telescope, the same way | Number 20580 | Ready, S |
| Spacecraft at the stations | Crew and cargo ships in flight | 18 objects in the group, with station parts to leave out | Ready, S |
| Bright satellites | Those one can see without a telescope | 156 | Ready, S |
| Navigation satellites | GPS, and the European, Russian, and Chinese ones, with how many are overhead | GPS 32 | Ready, S |
| Weather satellites | The ones that take our own pictures, named | 74 | Ready, S |
| Newly launched | What went up in the last 30 days | 211 | Ready, S |
| Everything in orbit | Internet satellites and debris as a fine swarm, by group or height | Thousands: needs the drawing of the aircraft layer, and its own care for speed | Ready, M |
| Any satellite by name | The user picks one and follows it | By number | Ready, M |
| Launches | Launch sites, the next launches with a countdown, and the last ones | [Launch Library 2](https://thespacedevs.com/llapi), open, 15 requests an hour without a key. No licence on its page | Ask, M |
| Space weather | Kp index, solar flares, solar wind, and NOAA's storm levels, in a small readout | NOAA SWPC, open, public domain | Ready, M |
| Messages to deep space | Which of NASA's three great dishes is talking to which probe | Not checked | Check |

## Ships and aircraft

**Built**

| Layer | Does now | Could still do |
|-------|----------|----------------|
| One flight | Looked up by its number; track, and following it | Airport of arrival, if a source allows it. An alert when it lands (S, after alerts) |
| All aircraft | Every aircraft that OpenSky hears, with the user's own account; shape by kind, color by height, call sign on click | Show only one airline, country, kind, or height (S). Oceans, from [airplanes.live](FUTURE_FEATURES.md#planned-airplaneslive) with the user's own key (M). Only those near a pin (S) |

| To add | What it would show | Source and finding | State |
|--------|--------------------|--------------------|-------|
| Ships on the oceans | Ships that send weather reports, with tracks | NOAA OSMC, CC0, filled about once a day; newest hours from NDBC. See [Ships](FUTURE_FEATURES.md#ships) | Waits for the owner |
| Ships near coasts | By name and kind | Pelyr, with the user's own key | Waits for the owner |
| Where ships go | Traffic as a glow: the lanes as they really are | Global Fishing Watch, the user's own key, non-commercial, 4 days old | Waits for the owner |
| Warships | – | No open source for positions; they would be guesses | None |

## Radio

For those who listen or transmit by shortwave. A set of its own, off by default.

| To add | What it would show | Source and finding | State |
|--------|--------------------|--------------------|-------|
| Shortwave blackouts | Where a solar flare swallows shortwave, by frequency | NOAA SWPC `drap_global_frequencies.txt`, open, public domain, 42 KB: a grid like the aurora's | Ready, S |
| The electric layer of the air | How many free electrons are overhead, which bends radio and GPS | NOAA SWPC GloTEC, open, public domain | Ready, M |
| Highest usable frequency | Up to which frequency shortwave comes back down | Stations measured by [KC2G](https://prop.kc2g.com/about/), relay; no terms stated | Ask, M |
| Who hears whom | Lines between weak-signal stations of the last minutes, by band | [WSPR Live](https://wspr.live/), open, non-commercial, 20 requests a minute; 30,014 reports in 10 minutes, so only a part can be drawn | Ready for personal use, M |
| Other digital modes | The same for FT8 and others | PSK Reporter, by a live stream; no terms found | Ask, L |
| Stations in parks and on summits | Amateurs on the air outdoors, with frequency and park or peak | Parks: open, 211 at the time; no terms for programs found. Summits: a new interface whose terms must be read | Ask, M |
| Locator grid | The letters and numbers that radio amateurs use for places | Computed | Ready, S |
| Radio zones and call sign areas | The zones used in contests; the first letters of call signs by country | Outlines not checked | Check |
| Amateur satellites | Satellites that relay amateur radio, with their circles | CelesTrak: 97 | Ready, S |
| Own station and log | Lines to the stations in a log file that stays on the user's computer | The user's own file | Ready, M |
| Gray line | Where the Sun rises and sets, when far shortwave is at its best | Computed: the twilight lines above | Ready, S |

## For fun

| To add | What it would show | State |
|--------|--------------------|-------|
| A sleigh on 24 December | It goes from midnight to midnight around the world, by the time zones we have | Ready, S. Computed |
| New Year around the world | Fireworks where the year has just begun | Ready, S. Computed |
| Birthdays and own dates | A mark at a pin on its day | Ready, S |

## Suggested order

Most gain for the least work first. Each line is about one work item.

1. **Earthquakes, fuller:** a week or month, fading by age, color by depth, details on click. The card on click is then there for the others.
2. **More spacecraft:** Tiangong, Hubble, and the groups, with the circle from which each can be seen.
3. **The sea in color:** temperature, warmer or colder than usual, and ice. One build for three layers.
4. **Fire danger, floods, droughts, resting volcanoes:** each small, from sources we have or that are clear.
5. **The weather field:** the GRIB reader and the new kind of layer, first with temperature and pressure; then wind, jet stream, waves, and currents. The largest build, and the one that opens the most.
6. **Clouds in true colors, and lightning.**
7. **Alerts and setups that take turns,** for the wall screen.
8. **Computed lines:** equinox and solstice, length of day, twilight lines, tide pull, locator grid.
9. **Air quality,** at places first.
10. **Radio,** blackouts first.

Everything marked **Ask** waits for the owner's word on its source, whatever its place here.
