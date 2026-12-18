# Changelog

## v2.0.0 · 2026-12-18

First public release of [SiliconFlow](https://github.com/kimoumy-prog/SiliconFlow), licensed under Apache 2.0.

- Explore the synthetic semiconductor line in React with cinematic and lightweight modes, machine inspection, event replay and a guided presentation.
- Compare capital plans and export paired simulation evidence through FastAPI. The Streamlit dashboard remains available.
- Review the capacity model, finite-horizon results, enumeration and independent seed study in the [scientific audit](reports/SCIENTIFIC_AUDIT.md).
- Build the single-origin web distribution with Docker. CI covers Python regressions, TypeScript, the frontend build, replay consistency and distribution checks.
- Keep private caches, credentials and portable tools outside the release. Refresh dependency locks without changing the simulation or optimizer.
- Upgrade OR-Tools to 9.15.6755 and protobuf to 6.33.6 to resolve CVE-2026-0994. Add a numerical comparison against six reference CSVs and production workload limits.

The reference case uses synthetic inputs. The release makes no claim of plant calibration or financial return.
