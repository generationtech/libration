# Time zone grid

`time-zone-grid.bin` says which IANA time zone each 0.02° cell of the world is in. `src/core/timeZoneGrid.ts` reads it and describes its format.

| | |
|---|---|
| Source | [timezone-boundary-builder](https://github.com/evansiroky/timezone-boundary-builder), release 2026f, `timezones.geojson.zip` |
| SHA-256 of that file | `2d160501c844d382233f30b0cd0db2533fe17f93a118a3d38959fe73e3ac20c3` |
| Contains | Data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) |
| Licence | [Open Database License 1.0](LICENSE.txt). This grid is an adapted database and is offered under the same licence. The rest of Libration is not. |

The credit is shown wherever a time from the grid is. Keep it.

`time-zone-map.bin` holds the borders between those zones as lines, for drawing. `src/core/timeZoneMap.ts` reads it. It is made from the grid and is under the same licence.

To rebuild from a newer release, download and unzip the file, then:

```bash
./dev npm run timezones:prep -- 2026f path/to/combined.json
./dev npm run timezones:map
```

The second command makes the map of lines from the grid. Run it whenever the grid or `src/core/dateLine.ts` changes.

Update the release and checksum above. The archive and `combined.json` are not committed.
