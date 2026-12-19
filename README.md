<img src="assets/mark.svg" alt="SiliconFlow circuit mark" width="64">

# SiliconFlow 2.0.0

**[Launch the live 3D demo](https://kimoumy-prog.github.io/SiliconFlow/)** · [Skip the introduction](https://kimoumy-prog.github.io/SiliconFlow/#control)

[![Regression tests](https://github.com/kimoumy-prog/SiliconFlow/actions/workflows/test.yml/badge.svg)](https://github.com/kimoumy-prog/SiliconFlow/actions/workflows/test.yml)
[Release v2.0.0](https://github.com/kimoumy-prog/SiliconFlow/releases/tag/v2.0.0) · [Apache License 2.0](LICENSE) · [Maintainer](https://github.com/kimoumy-prog)

![Cinematic wafer introduction](docs/web/landing.png)

**Which machines should a factory add with a limited capital budget?**
Explore a semiconductor line, follow individual lots through a 3D replay and
compare a proposed fleet with the baseline under paired random conditions.

[Quick start](#launch-the-control-center-on-windows) · [Architecture](docs/ARCHITECTURE.md) · [Scientific audit](reports/SCIENTIFIC_AUDIT.md) · [Deployment](docs/DEPLOYMENT.md) · [Release notes](CHANGELOG.md)

| Synthetic 30-day study · 12 pairs | Baseline | Selected fleet |
|---|---:|---:|
| Good lots per operating day | 14.29 | 18.91 |
| Mean WIP (lots) | 84.69 | 16.03 |
| Mean cycle time (hours) | 103.81 | 19.48 |

The paired mean gain was **4.62 good lots/day** (95% interval 4.55–4.69).
The model maximizes demand-capped gross capacity, then minimizes horizon
cost. That objective does not guarantee the most good deliveries in a
finite run. Empty starts and unfinished lots affect this comparison.
See the [replications](reports/runs.csv) and [summary](reports/summary.csv).

![Factory floor](docs/web/factory.png)

| Simulation replay | Fleet investment |
|---|---|
| ![Simulation](docs/web/simulation.png) | ![Investment](docs/web/investment.png) |

## System architecture

```mermaid
flowchart LR
  A[React · TypeScript · Three.js] --> B[FastAPI]
  B --> C[Python study]
  D[Streamlit] --> C
  E[YAML factory] --> C
  C --> F[OR-Tools / SCIP]
  F --> G[SimPy paired runs]
  G --> H[pandas / SciPy estimates]
  G --> I[Event replay]
```

**Semiconductor Manufacturing Intelligence · Cinematic Experience 2.0**

The React control center and the Streamlit application share the audited
Python simulation and investment model. All manufacturing inputs are synthetic.
No hosted services or API keys are required.

## Explore the standalone demo

GitHub Pages serves the cinematic introduction, interactive 3D factory,
presentation mode, timeline and downloadable study without a running API.
Select **Baseline** or **Optimized** and switch among 12 paired replications
to inspect the recorded machine states and interruptions.

The [Pages workflow](.github/workflows/pages.yml) runs the Python model at
build time. It compares the reference tables with the published CSVs and
checks all 24 event traces against their good output and closing inventory.
The demo uses synthetic inputs, a 30-day horizon, seed 42 and a 500 CU ceiling.

**Run locally** to change inputs, simulate new seeds, solve another investment
budget or use Streamlit. These operations require Python. The hosted demo
does not submit simulation requests to a remote server.

## Launch the control center on Windows

On the prepared workstation, double-click **Launch-SiliconFlow.cmd** or run
`.\Launch-SiliconFlow.cmd` in PowerShell. The launcher opens the interface at
http://127.0.0.1:5173 and starts FastAPI on port 8000. Keep the terminal open.
Press Ctrl+C to stop. Use http://127.0.0.1:5173/#control to bypass the intro.

For a fresh checkout use Python 3.12.10 and Node.js 22.19.0 with npm.

Clone the repository with `git clone https://github.com/kimoumy-prog/SiliconFlow.git`
and open PowerShell in the resulting `SiliconFlow` directory.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-lock.txt -r requirements-api.txt
Set-Location frontend
npm ci
npm run build
Set-Location ..
.\Launch-SiliconFlow.cmd
```

Use **Configure** to change release rate, horizon, seed, budget or pair count.
Inspect a baseline or optimized replay, compare the two fleets under Investment
and download the current study from Evidence. Lite mode replaces the 3D floor
with an interactive station map. Use the motion control to reduce transitions.
Balanced is the default. Choose Performance for lighter graphics or Cinematic
Ultra for selective focus and depth effects on compatible hardware. Choose
**Present** to show the current study in seven chapters. The presentation
supports pause, manual navigation and Escape to exit.

See [web controls, API and playback semantics](docs/CONTROL_CENTER.md).


[Command center](docs/web/command.png) · [3D factory](docs/web/factory.png) · [Mobile view](docs/web/mobile.png)

![Cleanroom inspection](docs/web/inspection.png)

[Presentation capture](docs/web/presentation.png) · [Cinematic Ultra](docs/web/ultra.png)

The six station designs and camera sequences are visual interpretations.
Tool state, completed lots and queue counts come from recorded SimPy events.
No real-time factory connection or calibrated equipment geometry is implied.

## Streamlit fallback

Python 3.12.10 · Streamlit · SimPy · OR-Tools / SCIP · SciPy · Plotly

**Which tools should a semiconductor line add under a fixed capital budget?**
SiliconFlow compares an existing six-stage line with a capacity expansion plan.
It connects a mixed-integer planning model to a stochastic SimPy experiment
so the reader can compare planned output with completed good lots.

[Engineering study](reports/TECHNICAL_REPORT.md) · [Factory inputs](config/factory_config.yaml) · [Replication data](reports/runs.csv)

[Scientific audit](reports/SCIENTIFIC_AUDIT.md) · [Exact enumeration](reports/enumeration.csv) · [Independent seeds](reports/seed_audit.csv)

[Architecture diagram and mathematical formulation](docs/ARCHITECTURE.md)

![Executive overview of the reference study](docs/overview.png)

[View the narrow-screen layout](docs/mobile.png)

The selected plan minimizes modeled cost among maximum sustainable-rate designs.
Some more expensive plans delivered slightly higher simulated startup output.

In the reference 30-day study, adding one machine each at fabrication, bumping
and packaging increased mean good output from 14.29 to 18.91 lots/day.
Mean cycle time fell from 103.81 to 19.48 hours. The plan used 400 of 500
synthetic capital units. The line still fell short of 20 good lots/day.

![Effective station capacity under both designs](reports/effective.png)

### Run Streamlit locally

Use 64-bit Python 3.12.10. From the project root in Windows PowerShell,
create the environment only on a fresh checkout.

```powershell
python -m venv .venv
```

Install and launch with the environment interpreter. Activation is optional.
Include the API dependencies for the complete regression suite.

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt -r requirements-api.txt
.\.venv\Scripts\python.exe -m streamlit run app.py
```

Open http://localhost:8501 and select a page in **Workspace**. Expand
**Factory inputs** and choose **Run comparison** before navigating away.
**Experiment data** offers all six study tables in CSV format. Factory
Configuration exports applied YAML and Discrete-Event Simulation exports
daily production and lot waits for a selected pair.
The application needs no account, API key, database or external solver service.
Git is optional for local execution.
For the tested Windows environment, install from `requirements-lock.txt` and `requirements-api.txt`
in place of `requirements.txt`.

## Reproducible walkthrough

Use the checked-in YAML with seed 42 and 12 pairs. Selecting a new starting
scenario clears form edits. Use a different preset and return to Reference
to restore the published configuration.

| Sidebar preset | Change from reference | What to examine |
|---|---|---|
| Reference | 30 days, 500 CU | Executive Overview and Investment Optimization show the selected fleet and spending. |
| No expansion | 0 CU | Scenario Comparison should show identical paired results. |
| Tight budget | 220 CU | In Capacity Planning, inspect how adding bumping and packaging tools moves the constraint. |
| Extended horizon | 90 days | In Discrete-Event Simulation, compare closing WIP over time using the same replication. |

Use Manufacturing Process Flow to inspect each stage and Bottleneck Analysis
to check utilization. Statistical Validation shows paired uncertainty.
Scientific Reports and Documentation opens the reference audit and study.
Those documents stay fixed when you change the live factory.

## Evidence and scope

The independent audit enumerated 46,656 candidate fleets and identified
254 feasible under the reference budget. Across 36 fresh seeds the selected
plan improved daily good output in every pair. The baseline is overloaded,
so a warm-up alone cannot stabilize its WIP. An extra tester slightly
improved transient output at higher cost. The planning objective and
conditional simulation intervals cannot establish an investment return.

## Reproduce the analysis

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe report.py
.\.venv\Scripts\python.exe audit.py
.\.venv\Scripts\python.exe check_coverage.py
```

The second command regenerates the reference study in `reports/` using YAML,
independently of any dashboard overrides. It overwrites the previous exhibits.
The input snapshot, individual runs, station averages, confidence intervals,
costs, capacity table and budget sweep are included for auditability.
The third command reruns the reference audit experiments and updates three CSV files.
The audit narrative is a dated interpretation of the reference study. The last
command runs pytest with CPython 3.12 line monitoring. Use whole days and whole
lots per day for the release schedule.

| Module | Responsibility |
| --- | --- |
| `siliconflow/config.py` | Read and validate synthetic parameters |
| `siliconflow/analytics.py` | Compute capacity, load and Student intervals |
| `siliconflow/simulation.py` | Schedule releases, parallel machines, failures and inspection |
| `siliconflow/optimization.py` | Solve the throughput and cost objectives using SCIP |
| `siliconflow/study.py` | Pair baseline and expansion experiments |
| `app.py` and `siliconflow/views.py` | Configure a session and render ten decision views |
| `siliconflow/observations.py` | Derive daily closing inventory and output from a selected replay |
| `report.py` and `audit.py` | Reproduce static exhibits and independent validation evidence |
| `tests/` | Check analytical benchmarks, conservation, solver and dashboard behavior |

## Repository checks

See [security and release limits](SECURITY.md) before hosting. Run
`npm ci` and `npm run build` in `frontend`, then use the activated
Python environment at the repository root to run `python -m tests_release`
and `node --experimental-strip-types tests/replay-check.mjs python`.

The Windows workflow in [.github/workflows/test.yml](.github/workflows/test.yml)
installs locked dependencies, checks package consistency and runs pytest on
pushes and pull requests. Keep the reference YAML and published CSV fixtures
together. Run the suite before updating the exhibits. Keep virtual environments,
local credentials, browser profiles and temporary caches out of version control.

## Experiment guide

- **Units.** Time is measured in operating hours. Releases are lots per operating
  day. All costs are synthetic CU. Capital is per new machine and daily cost
  applies to the entire installed fleet.
- **Reliability.** MTBF and preventive intervals use productive hours. Set
  repair and service durations to zero, CV to zero and yield to one for an
  idealized benchmark. Set at least two replications for confidence intervals.
- **Interpretation.** Design coverage measures gross processing capability.
  Fulfillment measures observed good deliveries. Early backlog and lots still
  in process can separate the two substantially. Replication intervals describe
  uncertainty in the estimated mean.
- **Scope.** This independent industrial engineering exercise uses a sequential
  synthetic route. It is unsuitable for plant investment decisions without
  observed data, calibration, validation and a financial evaluation.
