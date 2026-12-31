# ADR 0059 — Everything third-party is in one checked register, and what we may not pass on people add themselves

Status: accepted (2026-12-31)

## Context

The owner means to open Libration to the public and wants full compliance with every licence, without people losing anything they could have.

An audit found five fonts without a licence to pass them on, a map whose author was not credited, icons that were another project's logo, no licence texts in the build, and no credits in the app. All of these had come in unnoticed: provenance was written in several documents, by hand, and nothing compared them with the files.

## Decision

- **One register**, `src/licensing/register.ts`, names every file, font, dataset, and live source by others: author, licence, source, and what we changed. It is code, so the app, the notices, and the tests read the same list. The documents under `docs/maps/` still tell how each asset was made.
- **The gate compares it with reality.** A file in an asset folder, a font whose own data says something else, or a live host in the code without an entry fails the tests. The build looks at the packages it really holds and stops at a licence off the allowed list.
- **Only what we may pass on is in the repository from now on**: public domain, CC0, CC BY, ODbL, ODC-By, and OFL for assets; permissive licences for packages. "Free for personal use" and "no licence found" are not enough.
- **Credits are in the app**, under About, one click from the first screen, and the full texts are in the build.
- **What we may not pass on has an open stand-in and a place of its own**, Extras. A person gets the original from its author, under the author's terms, and drops the file there. It stays in their browser and takes the place of the stand-in under the same id. Extras also holds keys and accounts with data providers. Neither is ever part of the settings, so they cannot be passed on by accident in an exported file.
- **We link to where the author offers a thing and never fetch it for the person**, so that they see the terms.

## Consequences

- A new asset, package, or live source needs its entry in the same change, and one without a clear licence cannot be added at all.
- The three original fonts look different until a person adds them. For Computer we found no place that offers it with a licence, so only those who have a copy already can.
- Fonts added in one browser are not in another.
- The register says what we found by reading. It is not legal advice, and terms of live sources can change; [`HOSTING.md`](../HOSTING.md) has the date they were read.
- Old versions in the git history still hold the files that were replaced. Taking them out rewrites published history, which is the owner's decision.
- The desktop shell also bundles Rust packages. Their notices have to be made before a desktop release.
