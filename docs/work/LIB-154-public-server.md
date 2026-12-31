# LIB-154 — A server fit for the public

| Field | Value |
|-------|-------|
| ID | LIB-154 |
| Status | complete |
| Created | 2026-12-30 |

## Objective

The owner means to put Libration on the open internet. Until now the relay for flights kept one set of keys for everyone who could open the app, and ran only inside Vite's development servers. Neither may face the public.

## Scope

**In**

- Each visitor's key belongs to that visitor's browser. The server stores no key, at home or in public.
- Limits per visitor, so that nobody can use up the site's allowance or use it to flood a provider.
- A production server for the built app and the relay, with security headers, in a container image that can be built and tried here.
- What the person who hosts it needs to know.

**Out** — putting it online, a domain, a hosting provider, and certificates, which are the owner's to choose. Accounts, a database, or anything else that is kept about visitors. Levels 2 and 3 of live aircraft.

## Approach

[ADR 0058](../decisions/0058-the-public-server-keeps-nothing.md). The relay loses its key file and becomes stateless; the same relay runs in the development server, the preview, and the production server.

## Acceptance criteria

- Two visitors with different keys never use each other's, and one without a key uses neither.
- The page cannot read a key back, and the server writes none to disk or to its output.
- A visitor without a key gets a daily share of the site's lookups and is told how to go on. Many visitors who watch one flight cost one lookup a minute at most.
- Requests from other sites are refused, and so are too many from one visitor.
- Only files of the built app are served. Every live layer works under the content security policy.
- The image runs as an ordinary user on a read-only file system.

## Completion record

_Not yet complete._

## Completion record

**Delivered**

- The relay stores nothing. A key is in a cookie of the visitor's browser that scripts cannot read. The key file and its mount are gone.
- For a public site: 25 lookups a day for each visitor without a key (adjustable, 0 to require one), answers shared for a minute, 60 requests a minute, 20 questions to providers at once, the site's own origin only.
- `tools/server/`, `deploy/Containerfile`, `./dev site`, [ADR 0058](../decisions/0058-the-public-server-keeps-nothing.md), and [`HOSTING.md`](../HOSTING.md).

**Verified**

- Full gate: 3689 tests, 46 of 46 baselines, frame budget 5 of 5. New tests cover visitors with different keys, shares, floods, forged addresses, paths outside the app, and that the policy names every live host in `src/lifecycle/`.
- Headless Chromium against the public server, with clouds, rain, aurora, earthquakes, volcanoes, and the ISS on: all arrived, and no message about the policy. A real flight was found without a key. A made-up key reached adsb.lol, was refused, was not visible to the page, and was not sent after its removal.
- The image: user 1000, read-only, 90 MB of memory after 1494 requests under a limit of 512 MB, no key or address in its output, the 61st request in a minute refused although each came with another forged address.

**Not verified**

- A real key, and whether adsb.lol counts the allowance of each key apart when many come from one server.
- A real host, HTTPS, or a proxy; headers of a proxy were imitated. Safari and Firefox. Docker instead of Podman.
- Past cloud pictures and infrared under the policy: their hosts are in it and in the test, but they were not opened in the browser.

**Found, not done**

- Five bundled fonts have no clear licence, or say all rights reserved. The owner has to decide.
- The app has no page with sources, licences, and a link to its source code.
- The terms of the other live sources were not read with a mass audience in mind.
