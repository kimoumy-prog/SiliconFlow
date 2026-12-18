# Security and release limits

## v2.0.0 review

The release review covered tracked file types, credential and local-path
patterns, dependency advisories, request validation, static file exposure
and CI permissions. Pattern matching cannot exclude every secret. No live
hosting or penetration testing was performed.

The release lock passed npm audit. PyPI reported
[GHSA-7gcm-g887-7qv7](https://github.com/advisories/GHSA-7gcm-g887-7qv7)
for protobuf 6.31.1. OR-Tools 9.14.6206 requires protobuf >=6.31.1 and
<6.32. The patched 6.33.5 falls outside that range. The API accepts
bounded JSON settings and provides no protobuf upload endpoint. Keep
untrusted protobuf messages out of the solver. Upgrade OR-Tools and
revalidate the numerical baseline before changing this constraint.

Keep local servers on loopback. Follow the [deployment controls](docs/DEPLOYMENT.md)
before exposing the compute API. Free hosting does not provide an availability
guarantee. Keep browser profiles, credentials and machine-specific configuration
outside Git. Report security concerns privately to the maintainer and omit
credentials from screenshots, issues and logs.
