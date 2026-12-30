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
