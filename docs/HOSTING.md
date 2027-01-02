# Putting Libration online

How to run Libration as a public website. Why it works this way: [ADR 0058](decisions/0058-the-public-server-keeps-nothing.md).

**Never put `./dev up` or `./dev preview` on the open internet.** They are development servers for your own network.

## What you need

- A computer that is always on and runs containers (Podman or Docker). 512 MB of memory is enough.
- A domain name.
- Something in front that speaks HTTPS: a proxy such as Caddy, or the hosting provider's own.

## Try it here first

```bash
./dev site         # builds the image and runs it as in public, for this computer only: http://localhost:8080
./dev site-down
```

## Run it

```bash
podman build -t libration -f deploy/Containerfile .
podman run -d --name libration --restart=always \
  --read-only --cap-drop=all --security-opt=no-new-privileges \
  -p 127.0.0.1:8080:8080 \
  -e LIBRATION_ORIGIN=https://map.example.org \
  -e LIBRATION_PROXIES=1 \
  libration
```

With Caddy in front, this is the whole `Caddyfile`; Caddy gets the certificate itself:

```
map.example.org {
	reverse_proxy 127.0.0.1:8080
}
```

To update, build again and replace the container. There is nothing to back up.

## Settings

| Variable | Meaning | If not set |
|----------|---------|------------|
| `LIBRATION_ORIGIN` | The address in the visitors' address bar, without a path | The server does not start |
| `LIBRATION_PROXIES` | How many proxies stand in front. Each must add the address it was called from to `X-Forwarded-For` | 0 |
| `LIBRATION_LOOKUPS_WITHOUT_KEY` | Flight lookups a day for each visitor without a key. 0: a key is needed | 25 |
| `LIBRATION_OPENSKY` | `on` lets visitors see all aircraft with their own OpenSky accounts. Ask OpenSky first, as below | `off` |
| `PORT`, `HOST` | Where the server listens | 8080, every interface |

`LIBRATION_PROXIES` has to be right. Too low, and all visitors count as one and share 25 lookups; the server warns once when it notices. Too high, and a visitor can pretend to be many.

## Before you open it

- **If you changed the code, say where yours is.** The AGPL gives every visitor a right to the source code of what they use. The app links to it under About; build with `--build-arg VITE_SOURCE_URL=https://…` to make that your copy. Unchanged, it links to ours, and that is enough.
- Ask adsb.lol, as below, and write a privacy notice.
- If you give the container image itself to others, it also holds Node.js and parts of Debian, whose licences are inside it under `/usr/local/LICENSE` and `/usr/share/doc`. Running it for visitors is not giving it to them.

## The terms of the live sources

Checked on 2026-12-31. Careful reading, not legal advice; the app credits each under About.

| Source | What it allows | What we do about it |
|--------|----------------|---------------------|
| NASA (clouds, also in true colors, and rain), NOAA (aurora, clouds, lightning), USGS (earthquakes) | Free use, with credit asked for | Credited |
| EUMETSAT (clouds) | CC BY 4.0. Its world picture also has images from NOAA and Japan's JMA | Credited |
| Japan Meteorological Agency (clouds in true colors, East Asia to the western Pacific) | Public Data License 1.0: free use with credit, also for business, and edited pictures must be called edited | Credited under Weather and About, as edited. Clouds in true colors cost a browser some 6 MB for each new picture, every 10 minutes while the layer is on |
| NASA EONET (volcanoes) | NASA's list is free. It gathers from the Smithsonian's Global Volcanism Program, whose own site seems to limit use to what is not commercial; we could not confirm the exact wording | Credited. A site that earns money should ask them |
| NASA GIBS (wildfires) | Free, with credit | Credited under About. About 55 MB a day for each browser that leaves the layer on |
| GDACS (tropical storms, floods) | Its terms name no licence, and neither allow nor forbid showing the data; its own guide calls the data free | Credited on the map, with a line that the layer is no warning service. Ask them before you open the site |
| ECMWF (weather, waves, sea currents, possible paths of storms) | CC BY 4.0, with its disclaimer | Credited on the map and under About. It costs a browser 1 to 4 MB for each weather layer and time |
| Copernicus Climate Change Service, ERA5 (weather and waves before March 2024) | CC BY 4.0, with its disclaimer | Credited under Weather, Sea, and About |
| Copernicus Marine Service, GLORYS12, in the copy that OGS makes and Amazon keeps (sea currents 1993 to 2023) | CC BY 4.0 | Credited under Sea and About. 5 MB for each day shown |
| Open-Meteo (air quality), from the Copernicus Atmosphere Monitoring Service | Data CC BY 4.0, with a link beside them. The free service is **for non-commercial use only**, up to 600 calls a minute and 10,000 a day for an address; a browser that leaves the layer on makes some 900 a day | Credited under Weather and About. A site that earns money needs their paid plan, or must leave the layer out |
| CelesTrak (space station, satellites) | Free, but not more than one request in two hours for each file | The app keeps to it, in each browser. A group of satellites is read every 6 hours while it is on, 3 to 23 KB |
| wheretheiss.at (space station, second choice) | No terms found | Asked rarely. The space station's orbit is itself public |
| OpenSky (all aircraft) | Research and non-commercial use, with each person's own account | Off on a public site; each person accepts OpenSky's terms. Credited on the map, and its paper under About. See below |
| adsb.lol (flights) | ODbL: free, with credit and the same licence for databases made from it | Credited where flights show. See below |

## Flights

adsb.lol gives a server 500 lookups a day without a key. All visitors who have no key share them, each up to the limit above. With so few left the app asks every 10 minutes, so watching one flight for an hour takes about 6, and people who watch the same flight can share them. When they run out, the panel tells people to use a key of their own; the simplest kind is free and needs no account.

**Ask adsb.lol before you open the site** (info@adsb.lol):

1. May a public website use the allowance without a key for its visitors? Their pages do not say. Until they agree, `LIBRATION_LOOKUPS_WITHOUT_KEY=0` is the careful choice.
2. Is the allowance of a visitor's key counted for that key alone when many come from one server?
3. Would they let browsers ask them directly (the `Access-Control-Allow-Origin` header)? Then no server would stand in between at all.

A site that earns money needs a sponsorship with them.

## All aircraft

The layer with every aircraft in the world uses each visitor's own free account at OpenSky ([ADR 0060](decisions/0060-all-aircraft-with-the-users-own-account.md)). It is off on a public site.

OpenSky gives its data for research and non-commercial use. Its pages do not say whether a public website may pass the data on to people who have accounts of their own. **Ask OpenSky before you turn this on**, at the contact address on [opensky-network.org](https://opensky-network.org), and tell them that your server asks for each visitor with that visitor's account. A site that earns money needs an agreement with them in any case. Then set `LIBRATION_OPENSKY=on`.

OpenSky says that it may block servers at Amazon and other large cloud providers. Try it before you promise it.

## What is kept about visitors

The server writes down nothing: no addresses, no flights asked for, no keys. It counts lookups by address in memory until midnight UTC, and holds the half-hour passes that OpenSky gives out for visitors' accounts. A visitor's key and settings are in their own browser. The proxy in front may keep logs of its own; that is set there.

Visitors' browsers get clouds, also in true colors, rain, lightning, temperature, air pressure, air quality, wind, the jet stream, maps of the sea, waves, sea currents, fire danger, drought, aurora, earthquakes, volcanoes, floods, tropical storms, wildfires, the space station, and satellites straight from NASA, NOAA, USGS, EUMETSAT, the Japan Meteorological Agency, Copernicus, GDACS, Google (which holds the files of ECMWF and ERA5), Amazon (which holds those of past sea currents), CelesTrak, wheretheiss.at, and Open-Meteo, which see their addresses. Open-Meteo also gets the places of a visitor's pins, to a tenth of a degree, while air quality is on, and keeps them in its logs for up to 90 days. These layers are off until someone turns them on. A privacy notice should say so.
