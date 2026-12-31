# ADR 0058 — The public server keeps nothing, and each visitor's browser holds their key

Status: accepted (2026-12-30). Replaces how [ADR 0056](0056-a-relay-on-the-users-computer.md) stores keys and its rule that the relay must stay off the open internet. The rest of ADR 0056 stands.

## Context

The owner means to open Libration to the public. The relay of ADR 0056 could not go there: it had one set of keys for everyone who could reach it, no limits, and it ran only inside Vite's development servers, which are not made to face strangers.

The cleanest answer would be no relay at all. That needs the data provider to allow other sites' pages, and adsb.lol did not when checked on 2026-12-30.

Accounts of our own would tie keys to people, but then the project would hold a database of strangers' credentials, which the owner does not want and the feature does not need.

## Decision

- **A visitor's key lives in that visitor's browser**, in a cookie that scripts cannot read (`HttpOnly`), that other sites cannot cause to be sent (`SameSite=Strict`), and that goes only to `/relay` and, on a public site, only over HTTPS. The relay reads it from each request, passes it to its own provider, and forgets it. It writes keys nowhere.
- **The same relay runs at home and in public.** There is no key file any more.
- **An answer got with a key is given to that key only.** Answers got without one are shared.
- **A public site limits each visitor**: a share per day of the lookups the provider gives the site without a key (25 unless the host says otherwise; 0 means a key is needed), 60 requests a minute, and 20 questions to providers at once for all visitors. Shared answers are kept for a minute, so any number of people can watch one flight for one lookup a minute.
- **Visitors are told apart by address**, in memory, for a day at most. Of the header that proxies write, only the part added by the host's own proxies is believed.
- **A production server of its own** (`tools/server/`) serves the built files that exist when it starts, and the relay, and nothing else. It uses no packages. A content security policy names the few places the page may talk to. HTTPS is left to a proxy in front of it.
- **The container image** holds the built app and that one file, and runs as an ordinary user on a read-only file system.

## Consequences

- There is nothing to steal from the server but the keys passing through it at that moment. Whoever runs a site can still read them if they change the code, so visitors have to trust the site as they would any other. The panel says that the server passes the key on.
- A key belongs to one browser. In a house with several screens each needs its key entered, where one was enough before.
- People behind one address, as in an office, share one share. Someone with many addresses can use up the site's lookups for the day; those with their own keys do not notice.
- Several server processes would each count for themselves. One is enough for a long time, as the pictures and feeds do not pass through it.
- A new live source must be added to the policy in `tools/server/securityHeaders.ts`; a test compares the two.
- If a provider comes to allow other sites' pages, the page can ask it directly and the relay for it can go.
