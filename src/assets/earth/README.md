# Maps of Earth

Lines that do not change, for layers of the map. `src/core/earthMap.ts` reads these files and describes their format; the tools in `tools/earth/` make them. The sources are not committed. [ADR 0053](../../../docs/decisions/0053-bundled-maps-of-earth.md) says why they are bundled.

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
