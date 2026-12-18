# SiliconFlow control center

## Cinematic experience 2.0

The optional opening moves from darkness through a close view of the procedural
die pattern to the SiliconFlow title. Use **Pause intro** to hold a frame, **Skip
intro** to open the overview directly, or **Enter Control Center** for a camera
approach. The title waits for study results before advancing. With reduced
motion enabled, the introduction waits for an explicit choice.

The command scene and replay selector use the chosen fleet. The comparison
strip always identifies the optimized means against baseline. Select a
station in the list for exact queue counts, utilization and the current tool
states. The camera inspection preset moves to that selection. Clicking a
floating label moves directly to its workstation. The orbit control starts
an automatic sweep. The camera pause and skip actions are separate from
the production clock. Use the fullscreen control to expand the 3D canvas.
Analytics below the scene expand independently.

### Graphics controls

| Preset | Rendering |
| --- | --- |
| Performance | Lower-detail cylindrical geometry, simpler corners and no shadow maps or environmental reflections |
| Balanced | Rounded enclosures, environment reflections and filtered directional shadows |
| Cinematic Ultra | Larger shadow map and a multisampled depth composite for ambient shading, highlight bloom and selective focus during camera sequences on compatible WebGL2 devices |

The renderer adapts pixel density from observed frame times. The scene
uses shared instanced geometry by finish. Both investment scenes use the
performance preset. Lite mode bypasses WebGL entirely. The factory route,
equipment, handler positions, motion along the overhead track and architectural
details are schematic. Processing, failure, maintenance, queue and inspection
changes originate in the selected SimPy run. This is a synthetic study with
no live plant connection.

### Presenting the study

Choose **Present** after the study finishes. The seven chapters cover the
title, reference fleet, constraints, purchase decision, optimized fleet,
paired comparison and final summary. Figures come from the active inputs.
Use the arrow keys or onscreen controls to navigate and Escape to exit.
The presentation holds the final summary. Reduced motion opens the
presentation paused. The comparative factory shots illustrate fleet
configurations and exclude the replay clock.

[Return to the project](../README.md) · [Model formulation](ARCHITECTURE.md) · [Scientific audit](../reports/SCIENTIFIC_AUDIT.md)

![Wafer introduction](web/landing.png)

## Running on Windows

Run `.\Launch-SiliconFlow.cmd` from the project root after installing the
dependencies described in the README. The launcher uses the project Python
environment, a portable Node binary if present, and otherwise the system
Node installation. It waits for both local ports and opens a browser.
Use `.\Launch-SiliconFlow.cmd --no-browser` for a terminal-only session.
Keep the terminal open. Ctrl+C stops the development servers.

For separate terminals, use `.\.venv\Scripts\python.exe -m uvicorn api:app --host 127.0.0.1 --port 8000`
and run `npm run dev` inside `frontend` with Node on PATH. Check
http://127.0.0.1:8000/docs for the API contract. The frontend proxies /api
to the backend on the loopback interface. This development setup is intended
for a local workstation. Do not expose the development servers to the public internet.

## Decision workflow

1. Choose **Enter Control Center** or **Skip intro**. The wafer and particles
   are procedural art. Use the logo to return to the introduction.
2. **Command** compares optimized means against baseline across paired runs.
   Changes are calculated from complete pairs. A dash marks an undefined
   outcome. CU denotes synthetic cost units and pp means percentage points.
   The blue series is baseline and green is optimized.
3. **Factory** opens paused at 24 operating hours, or at closing for a
   one-day run. Drag to orbit and use the wheel to zoom. Station buttons
   offer keyboard selection. Change fleet or replication, scrub the timeline,
   or select a playback speed in simulated hours per second. Lite mode
   replaces WebGL with a tool map. Motion reduces transitions and suppresses
   illustrative transfer markers. The reduced-motion system preference is
   respected on startup.
4. **Simulation** shows the recorded processing, idle, repair and service
   intervals for each tool at the selected station. The window spans up to
   48 hours. Click an interval to seek to its start. Previous and next
   interruption search the full line. Each event has a simulation timestamp.
5. **Investment** opens both fleet layouts and the sampled capital sweep.
   Try a ceiling of 220 CU, then 500 CU. Compare actual spend, machine counts,
   effective capacity and paired throughput gains. A larger ceiling need
   not lead to additional spending.
6. **Evidence** contains paired Student intervals and a JSON download of the
   active study. Use Configure to edit inputs. The published reports describe
   the fixed reference inputs and are not overwritten by live experiments.

![Paired run comparison](web/command.png)

![Recorded factory states](web/factory.png)

![Machine timeline at a recorded repair](web/simulation.png)

![Investment comparison with a 220 CU budget in Lite mode](web/investment.png)

## Measurement boundaries

A simulation lot is released at a deterministic time. Its one-based identifier
comes from that release order. A machine's state changes at the original
SimPy event times. The optional recorder adds no simulation events or random
draws. A repair pauses the operation and a resume continues it. Service can
also start immediately after a completed lot. A repair or service event can
refer to the last completed lot even if the tool is empty.

At the cursor, all transitions at or before the displayed instant are
processed. The simulator excludes events exactly at closing. Daily chart
values count events strictly before each boundary. A release at a day
boundary therefore appears in the next day's chart totals. The daily WIP
curve displays closing counts, while the summary card reports time-average
inventory. WIP and daily good deliveries share a plot with different units.
The chart shows the full selected run, including the period after the cursor.

Tool lights and the selected machine list follow recorded events. Deck
bars represent productive utilization averaged over the full study. The
orange minimum-capacity markers are analytical, including ties. Queue
stacks are capped at five visible markers. The station list reports the
uncapped count. Transfers consume zero model time. The visual interpolation
between stations is illustrative and overlapping movement does not imply
extra lots. In the investment view the static fleet shows allocation and
utilization only. Its lights do not represent a replay.

## API and implementation

| Route | Behavior |
| --- | --- |
| GET /api/config | Read validated factory YAML |
| POST /api/study | Solve both planning stages, simulate paired replications and return six study tables and applied inputs |
| POST /api/replay | Replay one scenario and return an ordered event stream, final good output and closing inventory |

Both POST routes accept the five numeric properties below. The replay query
uses `optimized=true` or `false` and a zero-based `replication` index.
The UI counts runs starting at one.

```json
{"budget":500,"days":30,"demand":20,"replications":12,"seed":42}
```

Event tuples contain operating hour, transition, zero-based station, zero-based
machine and one-based lot number. Queue entries use machine index −1. The
browser reconstructs state in recorded order. Replay cost grows with event
count. For a long horizon, smaller studies and Lite mode reduce display work.
The API serializes solves and caches six study configurations. Refresh after
editing YAML. The 3D layout assumes the six-stage reference route.

## Checks

- Run `npm run build` inside frontend for TypeScript checking and production bundling.
- Run `node --experimental-strip-types tests/replay-check.mjs` from the
  repository root on Node 22.19 with the local Python environment. It
  reconciles browser-side daily totals, queues and closing WIP against
  SimPy for the reference baseline and selected fleets.
- Run `.\.venv\Scripts\python.exe -m pytest -q` from the root for Python,
  API, reference parity and Streamlit regression checks.
- With Microsoft Edge installed, run `.\Launch-SiliconFlow.cmd --smoke-test`
  using the reference YAML. Playwright launches headless Edge, exercises the
  local application and replaces the screenshot files under docs/web. The
  final narrow-screen image uses the edited demonstration scenario. Automated
  tests use separate loopback ports 18741 and 18742 to avoid disturbing a
  running user session.
- Streamlit remains independently available with
  `.\.venv\Scripts\python.exe -m streamlit run app.py`.

The production bundle loads Three.js on demand. Fonts are bundled locally
through Fontsource. The Manrope and IBM Plex Mono distributions include OFL
license text. The wafer, SVG geometry and factory equipment are original
procedural artwork. No external image or AI service is used.

On the prepared workstation, the project-local npm executable can also be
invoked from the root without changing the system installation.

```powershell
$env:PATH = "$PWD\.cache\node;$env:PATH"
Set-Location frontend
node ..\.cache\node\node_modules\npm\bin\npm-cli.js run build
```

The local runtime and package cache are excluded from Git. Fresh clones
require their own Node.js installation. Preserve the local .cache/node
directory if this is the only Node runtime installed.
