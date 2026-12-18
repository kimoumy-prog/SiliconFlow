# Architecture and mathematical contract

```mermaid
flowchart TD
  YAML["Factory YAML"] --> V["Configuration validation"]
  UI["Streamlit inputs and demo scenarios"] --> V
  V --> S["Paired study"]
  React["React / TypeScript / Vite"] --> API["FastAPI · local study and replay"]
  API --> V
  I --> API
  E -->|Ordered transitions| API
  API -->|JSON| Web["Three.js factory, tool timeline and uPlot charts"]
  S --> A["Capacity analysis"]
  A --> M["SCIP expansion planning"]
  M --> P["Selected fleet and budget sweep"]
  P --> E["SimPy event simulation"]
  S -->|Baseline| E
  E --> I["Paired estimates and Student intervals"]
  E -->|Optional replay| T["Daily counts and lot waits"]
  I --> D["Ten dashboard views and CSV exports"]
  T --> D
  P --> D
  I --> R["Engineering report and figures"]
  V --> X["Independent enumeration and seed checks"]
  X --> Q["Audit evidence"]
  R --> D
  Q --> D
```

## Cinematic frontend

The React command center, factory inspection and timeline share the same
ordered event tuples. The replay reducer computes tool state, lot counts
and queues at the cursor. Station queue curves use cumulative queue entries
less service starts strictly before each operating-day boundary. These daily
samples are distinct from integrated line WIP. Camera time, presentation
progress and simulation time have independent controls.

The 3D view is loaded on demand. The cleanroom builder groups repeated parts
by geometry and finish into instanced meshes. Orbit controls and presets share
a perspective camera. HTML annotations are projected from station coordinates.
The optional Ultra composite samples color and depth before tone mapping.
The 2D map and machine timeline use the same study and event data as the
3D view. See the [operating guide](CONTROL_CENTER.md) for rendering options.

## Boundaries

The dashboard passes an applied configuration to `study.compare`. The six
study tables are cached together. Page changes reuse the study. The event
page replays just one pair using the same seed, replication index and
fleet. The optional trace copies existing arrays after SimPy stops.
It consumes no random numbers and schedules no events. Closing WIP at
each daily boundary counts arrivals minus gross exits strictly before
that boundary. Daily good output differences cumulative accepted counts.
The first displayed run maps to replication index zero in the raw CSV.

The technical report and audit are reference artifacts. Interactive edits
stay in the session. The downloadable YAML can reproduce the applied
inputs. The reference audit and regression fixtures assume the published
factory file. Keep it unchanged when comparing against the published study.

## Optimization

Let $m_i$ be installed tools, $x_i$ integer additions, $t_i$ processing
hours per lot, $H$ operating hours per day, $D$ daily releases, $A$ the
fully loaded productive fraction, $B$ the budget and $N$ operating days.
Use $a_i$ for purchase cost and $b_i$ for daily cost per tool.

$$
A = (1 + R/F + P/I)^{-1}
$$

Here $R$ and $P$ are fixed repair and preventive durations. $F$ is mean
productive time between failures and $I$ the preventive interval.

$$
\max r \quad
0 \le r \le D,\qquad
r t_i \le AH(m_i+x_i),\qquad
\sum_i a_i x_i \le B,\qquad
x_i \in \{0,\ldots,K\}
$$

At the maximum feasible rate $r^*$, impose
$x_i \ge \lceil r^* t_i/(AH)\rceil - m_i$ and solve

$$
\min \sum_i (a_i x_i + N b_i (m_i+x_i)).
$$

Positive costs make unnecessary machines strictly more expensive.
The exact rational certificate checks feasibility and excludes a higher
rate. Expected good flow is $r^*$ times final yield. Simulation still
releases at $D$, so backlog is possible. The objective does not maximize
finite-window deliveries or discounted financial return.

## Measurement

Run-level changes use optimized minus baseline within each pair.
Intervals use the sample standard deviation of defined paired differences
divided by the square root of their count and a two-sided Student critical
value. They measure simulation noise conditional on fixed inputs.
Cycle time and wait cover inspected lots. Time-average WIP includes
unfinished ages, while daily closing WIP is an instantaneous count.
See the [audit](../reports/SCIENTIFIC_AUDIT.md) for transient effects,
the OEE convention and the independent optimization certificate.
