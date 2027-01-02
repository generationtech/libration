# Maps of Earth

Lines that do not change, for layers of the map. `src/core/earthMap.ts` reads these files and describes their format; the tools in `tools/earth/` make them. The sources are not committed. [ADR 0053](../../../docs/decisions/0053-bundled-maps-of-earth.md) says why they are bundled.

## `cities.bin`

| | |
|---|---|
| Source | [Natural Earth](https://www.naturalearthdata.com/) 5.1.2, `geojson/ne_10m_populated_places.geojson` in [nvkelso/natural-earth-vector](https://github.com/nvkelso/natural-earth-vector) |
| SHA-256 of that file | `9b8e3de09048ef00dfc70357dbb9fa324493f214b5e0ae4daf1aa79a8d10116b` |
| Licence | Public domain. No credit is needed |

All 7342 places, with the zoom at which each should first be named. Capitals are those the source marks, corrected in `tools/earth/prepareCities.ts` where the seat has moved since or an official one is left out.

```bash
./dev npm run earth:cities -- path/to/ne_10m_populated_places.geojson
```

## `country-borders.bin`

| | |
|---|---|
| Source | [Natural Earth](https://www.naturalearthdata.com/) 5.2.0-pre, `geojson/ne_10m_admin_0_boundary_lines_land.geojson` in [nvkelso/natural-earth-vector](https://github.com/nvkelso/natural-earth-vector) |
| SHA-256 of that file | `74d9c16229c095fde65943a9919e337682f044bcebccb120764f38edf3b70f4a` |
| Licence | Public domain. No credit is needed |

Borders are as Natural Earth draws them: who holds the land, not who claims it. Those it marks as disputed, indefinite, a line of control, or unrecognized are kept apart. Leases and overlays are left out.

```bash
./dev npm run earth:borders -- path/to/ne_10m_admin_0_boundary_lines_land.geojson
```

## `tectonic-plates.bin`

| | |
|---|---|
| Source | `GeoJSON/PB2002_steps.json` and `PB2002_plates.json` in [fraxen/tectonicplates](https://github.com/fraxen/tectonicplates), from P. Bird, "An updated digital model of plate boundaries", *Geochemistry, Geophysics, Geosystems* 4 (3), 2003 |
| SHA-256 | Steps `528fdeb1d57eb3d4c6e730951eabc6fd7da9dbc5fc7038b9f19100c52b986c9a`, plates `922918f970baf7e645821a4a728b945dbb5eeac1337d71d087fba021bcc79e21` |
| Licence | [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/). Credit Hugo Ahlenius, Nordpil, and Peter Bird; the layer draws it on the map |

Kinds of line follow the step classes: `spreading` (OSR, CRB), `transform` (OTF, CTF), `subduction` (SUB), and `collision` (OCB, CCB). A line of subduction has the plate that stays up on its left. Names stand where their plate is widest.

```bash
./dev npm run earth:plates -- path/to/PB2002_steps.json path/to/PB2002_plates.json
```

## `ocean-currents.bin`

| | |
|---|---|
| Source | Variables `U`, `V`, `SST`, and `N` of [`drifter_annualmeans`](https://erddap.aoml.noaa.gov/gdp/erddap/griddap/drifter_annualmeans.html), one NetCDF file each, data through 28 February 2023. L. C. Laurindo, A. J. Mariano, and R. Lumpkin, "An improved near-surface velocity climatology for the global ocean from drifter observations", *Deep-Sea Research I* 124, 2017, [doi:10.1016/j.dsr.2017.04.009](https://doi.org/10.1016/j.dsr.2017.04.009) |
| SHA-256 | `U.nc` `d85621d07001fcd04a943175300fec16c160e195253608fa180a12e34432049f`, `V.nc` `9ef42292e18b439bea1d978e51379fc9630c94051147a01b512ab261568df3b7`, `SST.nc` `8b71a55fa3090c58dcce4d79191046d93badca685eed7b75ab16fd8221e08b4b`, `N.nc` `83f8f84f9431384fabc6b60f4d46e101d1c41352fbe521b700038f0c61987195` |
| Licence | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit the NOAA Global Drifter Program; the layer draws it on the map |

The file is made from the data, not a copy of it: the flow is smoothed, and traced as evenly spaced lines that run the way the water does. Kinds are `warm`, `cold`, and `even`, by how the water compares with the mean of the sea at its latitude, with `Strong` added from 25 cm/s. Flow below 3.5 cm/s is left out. Names are ours (`tools/earth/oceanCurrentNames.ts`).

```bash
./dev npm run earth:currents -- path/to/folder
```

## `shipping-lanes.bin`

| | |
|---|---|
| Source | `ne_10m_land` of [Natural Earth](https://www.naturalearthdata.com/) 5.1.2, for the coasts. Ports, trades, straits, and canals are ours (`tools/earth/shippingTrades.ts`) |
| SHA-256 | `1ac90796408bc6ad6911d69448485d3c4dbf2190370080368a09976e1c9f7416` |
| Licence | Public domain |

The lanes are computed, not recorded. Each is the shortest way by sea between two ports that trade much with each other, over a grid of 0.25 degrees in which a cell with any land is land. Straits and canals narrower than that are given by hand, as are the approaches to some ports. Kinds are `main`, `middle`, and `small`, by how many of the 144 listed trades go along a lane: not by ships or cargo. Real ships also keep to traffic schemes and around weather, ice, and danger.

A strait that the grid closes sends a lane the long way round. After a change of the list, compare the lengths with those on a finer grid (`CELL_DEG`): on one of 0.15 degrees, none is now more than 8 % shorter.

```bash
./dev npm run earth:lanes -- path/to/ne_10m_land.geojson
```

## `flight-routes.bin`

| | |
|---|---|
| Source | The file of origin-destination pairs of R. Teoh, Z. Engberg, M. Shapiro, L. Dray, and M. Stettler, "The high-resolution Global Aviation emissions Inventory based on ADS-B (GAIA) for 2019 - 2021: Origin-destination statistics", version 1.0.0, 2023, [doi:10.5281/zenodo.8369564](https://doi.org/10.5281/zenodo.8369564). Places and cities of airports from `airports.csv` of [OurAirports](https://ourairports.com/data/), December 2026 |
| SHA-256 | Pairs `824ec12140bf2a26edcd03cfc78c5747743c7e9308e9410888b8c9fc6356f169`, airports `23576b3d9fd9b5de36615d2e9f59ffeeeadf98846a4f3a6327134a654c9c391f` |
| Licence | Pairs [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): credit the authors; the layer draws it on the map. Airports are in the public domain |

The source has the pairs of airports with 50 flights or more in 2019, and not how many each had. So the file has 180 airports, those with the most routes to others, where an airport near a better one counts for less, and one within 80 km of a better one is left out. Without that, nearly all would be in Europe, North America, and China. It has every pair among them as its two ends, of the kind `few`, `normal`, or `many` by the lower placed of the two. The lines on the map are the shortest ways, not the tracks flown, and some routes have since begun or ended. Names are of the city that an airport serves, some of them ours (`tools/earth/flightRoutesCities.ts`).

```bash
./dev npm run earth:flights -- path/to/pairs.csv path/to/airports.csv
```

## `tropical-storms.bin`

| | |
|---|---|
| Source | `ibtracs.since1980.list.v04r01.csv` of the [International Best Track Archive for Climate Stewardship](https://www.ncei.noaa.gov/products/international-best-track-archive) (IBTrACS), NOAA National Centers for Environmental Information, read on 1 January 2027 |
| SHA-256 | `aff81905546db64b2fc25f18dbeafe2e0804f5a0fb65b94a41fcf1ea4c12d50e` |
| Licence | Public domain: the columns used are the work of U.S. agencies |

NOAA puts no limit on use and asks for two citations: K. R. Knapp, M. C. Kruk, D. H. Levinson, H. J. Diamond, and C. J. Neumann, 2010, [doi:10.1175/2009BAMS2755.1](https://doi.org/10.1175/2009BAMS2755.1); and J. Gahtan, K. R. Knapp, C. J. Schreck, H. J. Diamond, J. P. Kossin, and M. C. Kruk, 2024, IBTrACS version 4r01, [doi:10.25921/82ty-9e16](https://doi.org/10.25921/82ty-9e16). It gives no warranty for the data.

The source joins what many countries' weather services say of each storm. The file has only the `USA_` columns, from the National Hurricane Center, the Central Pacific Hurricane Center, and the Joint Typhoon Warning Center, since the others have terms of their own. Those cover about nine storms in ten. It has the 3,995 storms that began from 1980 to 2025 and reached 34 knots, every six hours while they were tropical, with the wind as a mean over one minute. The newest years may still be revised.

```bash
./dev npm run earth:storms -- path/to/ibtracs.since1980.list.v04r01.csv
```

## `volcanoes.bin`

| | |
|---|---|
| Source | The [Global Volcano Locations Database](https://catalog.data.gov/dataset/global-volcano-locations-database) of NOAA's National Centers for Environmental Information, which has it from *Volcanoes of the World* by the Smithsonian Institution's Global Volcanism Program: nine pages of 200 from `https://www.ngdc.noaa.gov/hazel/hazard-service/api/v1/volcanolocs?itemsPerPage=200&page=1` on. The volcanic eruptions since 1980 of [NASA EONET](https://eonet.gsfc.nasa.gov/): `https://eonet.gsfc.nasa.gov/api/v3/events?category=volcanoes&status=all&start=1980-01-01`. Both read on 1 and 2 January 2027 |
| SHA-256 | The nine pages one after another `e66c48a4ee7193aac40814c6f5c314b42518fb5f38e7d8aba5520e641dd610a9`, eruptions `ceb45086c95a4edc7134778f25ae7e1bde28cba1bc9e19094f1a834c6936e838` |
| Licence | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), by NOAA's entry in the catalogue of U.S. government data. We name NOAA and the Smithsonian all the same |

The file has 1,610 of the 1,612 volcanoes in the source: its number at the Smithsonian where it has one, name, place, height, form, and a class for its last eruption. Left out are one that is no volcano and one that throws mud. Names are put in their usual order, such as "Nevado del Ruiz". The list of NOAA is older than that of NASA, so 49 volcanoes that NASA has seen erupt since 1980 are set to "1964 or later".

```bash
./dev npm run earth:volcanoes -- path/to/folder-of-pages path/to/eruptions.json
```
