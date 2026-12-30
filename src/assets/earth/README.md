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
