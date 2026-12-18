# Security and release limits

## v2.0.0 review

The release review covered tracked file types, credential and local-path
patterns, dependency advisories, request validation, static file exposure
and CI permissions. Pattern matching cannot exclude every secret. No live
hosting or penetration testing was performed.

The revised release lock passed npm audit and the PyPI vulnerability metadata
check on 2026-12-17. The original protobuf pin was affected by
[GHSA-7gcm-g887-7qv7](https://github.com/advisories/GHSA-7gcm-g887-7qv7)
in 6.31.1. OR-Tools 9.14 required protobuf below 6.32. The new
OR-Tools 9.15.6755 supports protobuf >=6.33.1 and <6.34. We pinned
6.33.6, above the patched 6.33.5 threshold. The API accepts JSON settings
and provides no protobuf upload endpoint. Keep untrusted messages out of
the solver. Rebuild old environments before using the release.

The production wrapper accepts at most 12 POST attempts per rolling minute
across the instance, including malformed requests. Only one computation
can run at once. Excess requests return HTTP 429 with Retry-After.
POST requires JSON and a declared length up to 4096 bytes, with a five-second
body deadline. The product of days, daily releases and replications cannot
exceed 12,000 per fleet. Larger studies remain available locally.
The local development API does not enforce these production safeguards.

The limiter resets on restart and is shared by all visitors. It cannot
prevent one visitor exhausting the shared quota. It does not impose a
hard CPU deadline, limit GET traffic or replace upstream network controls.
Use a single worker. Never trust forwarded client addresses without a
verified proxy configuration.

Keep local servers on loopback. Follow the [deployment controls](docs/DEPLOYMENT.md)
before exposing the compute API. Free hosting does not provide an availability
guarantee. Keep browser profiles, credentials and machine-specific configuration
outside Git. Report security concerns privately to the maintainer and omit
credentials from screenshots, issues and logs.
