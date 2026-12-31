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
| `PORT`, `HOST` | Where the server listens | 8080, every interface |

`LIBRATION_PROXIES` has to be right. Too low, and all visitors count as one and share 25 lookups; the server warns once when it notices. Too high, and a visitor can pretend to be many.

## Before you open it

- **Five fonts for the hour markers may not be ours to hand out**: Computer ("© 1994 Miles Inc. All rights reserved"), Flip Clock ("All Rights Reserved"), Kremlin (Vic Fieger, no licence in the file), Zeroes One, and Zeroes Two (Typodermic, whose licence is not included). Replace or remove them, or get permission. The others are under the SIL Open Font License.
- **The app has no page that names its sources and licences** or links to its source code. The README does; visitors of a website do not see it.
- Ask adsb.lol, as below, and write a privacy notice.

## Flights

adsb.lol gives a server 500 lookups a day without a key. All visitors who have no key share them, each up to the limit above. With so few left the app asks every 10 minutes, so watching one flight for an hour takes about 6, and people who watch the same flight can share them. When they run out, the panel tells people to use a key of their own; the simplest kind is free and needs no account.

**Ask adsb.lol before you open the site** (info@adsb.lol):

1. May a public website use the allowance without a key for its visitors? Their pages do not say. Until they agree, `LIBRATION_LOOKUPS_WITHOUT_KEY=0` is the careful choice.
2. Is the allowance of a visitor's key counted for that key alone when many come from one server?
3. Would they let browsers ask them directly (the `Access-Control-Allow-Origin` header)? Then no server would stand in between at all.

A site that earns money needs a sponsorship with them.

## What is kept about visitors

The server writes down nothing: no addresses, no flights asked for, no keys. It counts lookups by address in memory until midnight UTC. A visitor's key and settings are in their own browser. The proxy in front may keep logs of its own; that is set there.

Visitors' browsers get clouds, rain, aurora, earthquakes, volcanoes, and the space station straight from NASA, NOAA, USGS, EUMETSAT, CelesTrak, and wheretheiss.at, which see their addresses. These layers are off until someone turns them on. A privacy notice should say so.
