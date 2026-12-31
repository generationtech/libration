# ADR 0056 — Flight data comes through a relay on the user's own computer

Status: accepted (2026-12-30); how keys are stored, and that the relay must stay off the open internet, superseded by [ADR 0058](0058-the-public-server-keeps-nothing.md). Extends [ADR 0006](0006-browser-first-spa-with-non-load-bearing-tauri-shell.md).

## Context

Until now every live source could be read by the page itself. The providers of live aircraft do not allow that: they send no CORS headers. The better ones also need an account. The owner set three levels: no account, the user's own free account, and the user's own paid plan. Each is between the user and the provider. The project runs no service, takes no money, and no user may ever use another's account.

## Decision

- A **relay** runs wherever the app is served from: inside the development server and inside the preview of the production build, under `/relay/`. It is plain Node code in `tools/relay/` with no dependency on Vite, so another server or a desktop shell can carry it later.
- The relay offers named questions ("where is this flight"), not a general proxy. Addresses of providers are fixed in the code.
- Page and relay share a format that names no provider (`src/relay/relayApi.ts`). What a provider calls things ends in its adapter.
- The relay chooses the best provider that is ready, and its answers say which one it was.
- Keys are written to `~/.config/libration/provider-keys.json`, readable by the user only. The page can set and remove a key and can ask whether there is one. It can never read it. Keys are not settings: they are not in the saved settings, an exported file, or a link.
- A request must carry the header `x-libration`, and its `Origin`, when there is one, must be the address the app is served from. Another website open in the same browser can therefore not use the relay.
- The app works without a relay. Served as plain files, it says that flights need the helper, and everything else is unchanged.

## Consequences

- Libration stays browser-first, but one feature now needs its own server. A public web version would have no flights until it has an answer for this.
- Whoever can open the app on the network can use the relay, spend the quota, and replace a key, but not read it. That fits a home network. It does not fit the open internet, and the relay must not be put there as it is.
- Everyone behind one internet connection shares the quota of a provider without a key.
- The container has its own home directory, so `./dev up` and `./dev preview` mount the host's `~/.config/libration`. Tests, captures, and scripts run without it and cannot see keys.
