# SiliconFlow scientific and software audit

15 December 2026 · Python 3.12.10 · Six-stage synthetic reference factory

## Decision

Retain the **400 CU** plan for the stated two-stage planning objective. Add one
machine each at fabrication, bumping and packaging. The selected fleet is the
unique least-cost design attaining the demand-capped gross planning rate.
The 30-day simulation supports a large improvement over baseline. It does
**not** establish maximum 30-day deliveries, a positive financial return or
full demand coverage. An additional tester delivered slightly more output
in the independent experiment.

## Findings and implemented corrections

| Finding | Consequence | Correction and check |
|---|---|---|
| The cost solve allowed a rate reduction of 1e-7 and reported the first solve's rate. | Near ties could misstate the rate actually purchased. | Reconstruct the feasible rate using rational inputs, certify the next improvement is infeasible and enforce exact minimum counts. Verify the second solution against those counts. |
| Unfinished WIP was a residual. Its test added that residual back. | The identity could pass with incorrect inventory accounting. | Track active birth times directly. Check lot counts and integrated inventory against completed durations plus unfinished ages on every run. |
| Zero service starts produced a reported zero wait. | Unreached stations appeared congestion-free. | Return missing wait, retain start counts and explicitly label incomplete observations. |
| Missing completion metrics were silently omitted in summaries. | Readers could infer all runs contributed or compare unpaired means. | Export valid n and standard error by metric, warn on missing observations, show N/A and calculate changes on complete pairs. |
| Fractional release totals could round up through the release loop. | Fulfillment could use a different denominator from actual releases. | Restrict days and daily lot counts to positive integers. Continuous durations remain configurable. |
| Dashboard mixed planning and startup concepts. | Optimized could be read as maximum observed deliveries. | Label the objective and startup window, flag overload, distinguish percentage points and export costs. Accept decimal outage durations. |
| Failure and service totals were inaccessible. | Availability was difficult to verify. | Export event counts, clipped hours, gross rate and scrap. Check a controlled event trace and availability accounting. |

The original 16 tests passed before changes. The regenerated 24 reference
observations matched every original common metric exactly after CSV loading,
except unfinished WIP, whose largest absolute difference was 2.03 × 10⁻¹⁴
lots or less. The reference allocation and principal numerical conclusions
survived the corrections.

## Independent optimization certificate

For a productive hour, expected repair burden is 4/120 hours and preventive
burden is 2/168 hours. Under continuous loading and nonoverlapping outages,
the long-run productive fraction is 420/439. Nominal gross station rates in
route order are 18, 16, 24, 28.8, 16 and 24 lots/day. Bumping and packaging
share the nominal limit. Each requires 125% nominal load at 20 starts/day.
The baseline effective ceiling is 15.3075 gross lots/day. The selected fleet
has physical headroom above 20 and a release cap of 20. Multiplying by the
common final pass probability gives 19.4 expected good lots/day at that cap.

For target r, productive fraction A, hours H and service time tᵢ, each station
requires at least ceil(r tᵢ / (A H)) machines. With strictly positive costs
and no removals, the componentwise minimum feasible fleet uniquely minimizes
cost for that target. A strictly higher rate requires at least
floor(r tᵢ / (A H)) + 1 machines everywhere. The code checks that vector
against the machine and capital limits unless demand already binds.
This argument depends on separability, identical parallel tools and constant
yield. The rate represents sustainable gross flow, while actual simulation
releases stay fixed at demand even during overload.

Independent Cartesian enumeration checked all 6⁶ = 46,656 possible additions,
using exact fractions separately from the production capacity function.
[All 254 feasible plans](enumeration.csv) include four attaining 20. Pytest
also compares SCIP with the enumeration at budgets 0, 219, 220, 399, 400 and 500.

| Fleet in route order | Capital CU | 30-day cost CU | Mean simulated good lots/day, new seeds |
|---|---:|---:|---:|
| 4, 3, 2, 3, 3, 2 | 400 | 2,410 | 18.8750 |
| 4, 3, 2, 3, 3, 3 | 480 | 2,550 | 18.8935 |
| 4, 3, 3, 3, 3, 2 | 490 | 2,590 | 18.8917 |
| 4, 3, 2, 3, 4, 2 | 500 | 2,600 | 18.8852 |

The 480 CU design costs 140 CU more over this horizon and delivered an
estimated 0.56 extra good lots over 30 days. Its paired advantage was
0.01852 lots/day. The Bonferroni-adjusted interval across three alternatives
was [0.00379, 0.03324]. The extra probing and packaging intervals were
[0.00192, 0.03141] and [−0.00351, 0.02388]. These are approximate familywise
95% intervals. The differences are small, discrete and frequently tied.
Only the four highest planning-rate designs and baseline were simulated.
No stochastic global optimum or return on investment follows from this exercise.

## Replication and uncertainty

The [reference experiment](runs.csv) averages 12 independent empty-start
replications per design. NumPy generators use the root seed, replication
index and station/tool coordinates. Final inspection has a separate stream.
A machine draws failure and service variates sequentially from its stream.
Across designs pairing aligns tool indices and inspection order, without
guaranteeing identical lot assignments. Within-run lots are correlated.
The replication is the sampling unit. For each paired comparison use the
sample standard deviation of within-pair differences divided by √n and
Student quantiles with n−1 degrees of freedom. A separate SciPy paired
test reproduced the missing-data interval in the regression suite.

The reference gain is 4.622 [4.552, 4.692] good lots/day. The
[holdout runs](seed_audit.csv) use seeds 1001–1036, replication index zero,
without retuning the allocation. The gain was positive in **36 of 36**
pairs and averaged 4.626 [4.574, 4.677] good lots/day. The two-sided
exact sign test gives p = 2.91 × 10⁻¹¹ under independent equiprobable signs.
[Paired evidence](paired_audit.csv) uses alternative minus selected, so
the baseline row reverses the gain's sign.

Ordinary intervals are pointwise, approximate for nonnormal replication
means, and conditional on fixed synthetic inputs. Twelve runs cannot
establish nominal coverage or rare-event behavior. No interval is given
for fewer than two defined values. Cycle, waiting and yield estimates
condition on runs with completions. Paired changes condition on both runs
being defined. The mean run yield weights runs equally. It can differ from
a pooled lot yield. Seeds test sampling variation only.

## Transients, overload and capacity reconciliation

Using the same seed, rerun the identical empty-start path to day 90.
Subtract the first 30 days of counts and integrated WIP to measure the
next 60 days without resetting queues or machine clocks. The windows
within each path are dependent. Values are means across the 36 seeds.

| Measure | Baseline days 1–30 | Baseline days 31–90 | Selected days 1–30 | Selected days 31–90 |
|---|---:|---:|---:|---:|
| Gross exits/day | 14.724 | 15.212 | 19.486 | 19.994 |
| Good exits/day | 14.249 | 14.761 | 18.875 | 19.406 |
| Time-average WIP | 85.255 | 302.615 | 16.131 | 16.371 |
| Closing WIP | 158.278 | 445.583 | 15.417 | 15.750 |

The late gross rates approach the analytical ceilings. Startup filling,
random downtime and starvation between equal bottlenecks explain why
finite samples need not attain them. The baseline accumulates inventory.
No finite warm-up cures a sustained release rate above capacity. Its
cycle and waiting means depend on horizon and omit unfinished work.
The selected line shows much smaller inventory changes, but two windows
cannot establish convergence. For the specified empty-start 30-day decision
retain the entire horizon. For a steady-state study of the selected line,
inspect replicated time series, check several deletion lengths and run
longer until precision and stabilization criteria are met. The 30-day
split here is a sensitivity check, not a validated warm-up duration.

## Event logic and accounting

- Parallel FIFO servers draw lognormal productive durations with arithmetic
  mean t and configured CV. Exponential operating-hour failure clocks
  stop during idle and repair. Preventive work follows cumulative productive
  time, does not reset the failure clock and pauses during repair. Service
  resumes with remaining work. Completion at a maintenance boundary is
  credited before maintenance. Events exactly at closing are excluded.
- A scripted test with five productive hours per lot, failure at productive
  hour one, two hours of repair and one hour of service every three productive
  hours produced exits at hours 8 and 19. It checked three services, idle
  clock suspension, 10/24 utilization, 19/24 availability and one pass out
  of two at a strict 0.5 threshold. A separate service spanning closing
  contributed only one observed hour. Yield is independent final inspection
  with no rework. Reference pass fractions were 0.9706 and 0.9702.
- Deterministic low load gave a 16.5-hour cycle and zero wait. At saturation,
  final exits at 16.5 + 3k and 17.7 + 3k before 720 hours gave 470 completions.
  The filling delay explains the difference from 480 nominal slots.
- Throughput counts good exits per day. Cycle includes queue, productive
  time and interruptions for all gross exits. Queue time ends at service
  start. Station means cover service starts and may include lots still in
  process. Summing them does not yield the completed-cohort queue mean.
  Utilization divides productive hours by installed scheduled hours.
  Availability deducts clipped outages. The OEE proxy uses productive
  share of available time as performance. No ideal-speed benchmark exists.
- For an empty start, T × mean WIP equals completed residence hours plus
  unfinished ages. Equivalently, multiply gross exits per hour by completed
  mean cycle time and add unfinished ages divided by T. At baseline the
  reference contributions are 63.676 and 21.017 lots, totaling 84.694
  before rounding. Using good throughput discards scrapped lots. Ignoring
  unfinished ages understates inventory. Steady-state Little's Law requires
  stable flow and compatible populations. The finite accounting identity
  remains valid under overload. A window with initial WIP needs its own
  boundary accounting.

## Software verification and reproducibility

The [README](../README.md) lists the environment and commands. The locked
Windows environment passed pip dependency checks. The expanded suite passed
22 tests. Three SWIG import deprecation warnings remain. CPython line
monitoring recorded 307/317 executable lines across the dashboard and
model package, including 101/101 dashboard lines. The ten uncovered lines
were exceptional validation, solver failure and accounting guards. This is
line coverage only. The denominator excludes report generation, audit
utilities, tests and dependencies. Both report and audit scripts were
executed separately.

Streamlit AppTest exercised default metrics, a zero budget, OEE selection,
a no-completion window, warning and missing value rendering and six export
controls. Browser layout, accessibility, actual file transfers and load
under concurrent users remain unverified. Caching is per configuration.
Large interactive studies can be slow. The audit uses the reference YAML
and a fixed comparison window. Restore [the reference inputs](inputs.yaml)
before reproduction if the live configuration has changed.

The project remains a synthetic sequential model. Machine independence,
exponential reliability, final-only scrap, infinite buffers, absence of
shared repair crews and full capital charging within 30 days need validation
before plant use. The [engineering study](TECHNICAL_REPORT.md) and the
[station data](stations.csv) provide the full reference context.
