# SiliconFlow | Engineering study

## Decision

Under a capital ceiling of 500 cost units (CU), the model selects Wafer Fabrication (+1), Wafer Bumping (+1), Packaging (+1).
Capital is 400.00 CU. Total modeled cost goes from 1620.00 to
2410 CU over 30 days. The paired change in daily good output is
4.622 [4.552, 4.692] lots. Brackets give 95% confidence intervals for means.

## Flow constraints

| station | machines | nominal | required_load | coverage | planned machines |
|---|---|---|---|---|---|
| Wafer Fabrication | 3 | 18.0 | 1.111 | 0.9 | 4 |
| Wafer Bumping | 2 | 16.0 | 1.25 | 0.8 | 3 |
| Wafer Probing | 2 | 24.0 | 0.833 | 1.2 | 2 |
| Dicing & Assembly | 3 | 28.8 | 0.694 | 1.44 | 3 |
| Packaging | 2 | 16.0 | 1.25 | 0.8 | 3 |
| Final Testing | 2 | 24.0 | 0.833 | 1.2 | 2 |

Nominal capacity is machines times operating hours divided by mean lot hours.
Required load is releases divided by nominal capacity. Coverage is its reciprocal.
The baseline gross line limit is 16.00 lots/day at Wafer Bumping and Packaging.
Following the Theory of Constraints, protect these stations from starvation, coordinate
releases with their sustainable rate, and reassess the minimum after each investment.
A downstream constraint may show little queueing when an upstream one restricts supply.

![Capacity](effective.png)

## Simulation evidence

| Measure | Baseline | Optimized | Change |
|---|---|---|---|
| Good lots/day | 14.292 [14.181, 14.402] | 18.914 [18.815, 19.013] | 4.622 [4.552, 4.692] |
| Cycle (h) | 103.808 [101.610, 106.006] | 19.476 [19.302, 19.651] | -84.332 [-86.561, -82.103] |
| Queue (h) | 86.569 [84.385, 88.752] | 2.270 [2.122, 2.418] | -84.299 [-86.520, -82.078] |
| Mean WIP | 84.694 [83.081, 86.306] | 16.027 [15.886, 16.169] | -68.666 [-70.302, -67.030] |
| Closing WIP | 158.250 [155.446, 161.054] | 15.167 [14.458, 15.875] | -143.083 [-145.529, -140.638] |
| Pass fraction | 0.971 [0.965, 0.976] | 0.970 [0.965, 0.975] | -0.000 [-0.004, 0.003] |
| Demand filled | 0.715 [0.709, 0.720] | 0.946 [0.941, 0.951] | 0.231 [0.228, 0.235] |
| Exited cohort WIP | 63.676 [62.583, 64.770] | 15.820 [15.668, 15.973] | -47.856 [-48.987, -46.725] |
| Unfinished cohort WIP | 21.017 [20.274, 21.760] | 0.207 [0.188, 0.226] | -20.810 [-21.542, -20.079] |

![Queues](wait_hours.png)

Each scenario uses 12 independent replications from seed 42.
Matching machine indices and final inspection share random streams across scenarios.
Change is optimized minus baseline within each pair. SciPy Student t intervals use
sample standard deviation divided by the square root of valid replication count.
Intervals are approximate, pointwise and conditional on defined outcomes.
See [counts and standard errors](summary.csv) for each measure and paired change.
They describe simulation noise conditional on inputs. They exclude parameter uncertainty.
A run with no completions has undefined cycle, wait and yield.

The system starts empty and admits one lot every H/D hours starting at zero.
Events exactly at the end are excluded. SimPy FIFO stores feed parallel machine
processes. Lognormal service has arithmetic mean t and configured coefficient of
variation. Independent exponential failure intervals and periodic preventive service
use productive hours. Both stop production for fixed durations and work resumes
without loss. Clocks pause during downtime and idle time. Only final inspection
scraps lots, independently. Throughput counts passes. Fulfillment divides passes
by demand over the horizon. Cycle and total queue time include all inspected lots.
Station waits average service starts within runs, excluding lots still waiting at close.
Runs without service starts have undefined station waits. Completed lots can
underrepresent long delays. This is a startup study with no warm-up deletion.

**Little's Law check.** The completed cohort contributes gross exit rate times
mean cycle time to time-average WIP. Add the ages of unfinished lots divided by
horizon hours to obtain the exact finite-window value. Integrating arrivals minus
exits gives the same total. With growing backlog, interpreting the completed
cohort alone as steady-state inventory would underestimate congestion.

**OEE convention.** Scheduled time includes maintenance. Availability excludes
repair and service. Utilization is productive time divided by scheduled time.
Performance is productive time divided by available time, including starvation as
a loss and assuming unit speed while busy. Quality is one upstream and observed
yield at inspection. OEE is their A × P × Q product, a proxy without ideal-speed data.
See [station observations](stations.csv) for utilization, queue and OEE values.

## Expansion model

For station i, integer additions x_i lie between zero and 5.
The installed fleet m_i stays in place. Let H be daily hours, D daily releases,
t_i mean service, a_i capital per addition and b_i daily cost per installed tool.
The productive fraction under continuous load is
A = 1 / (1 + repair / MTBF + service duration / service interval).

1. OR-Tools SCIP maximizes gross daily starts r subject to 0 ≤ r ≤ D,
   r ≤ A H (m_i + x_i) / t_i at every station and Σ a_i x_i ≤ budget.
   Constant positive final yield makes this equivalent to maximizing good output.
2. For the certified maximum r, impose x_i ≥ ceil(r t_i / (A H)) − m_i and minimize
   Σ [a_i x_i + days × b_i (m_i + x_i)]. This includes fixed production
   expense and charges all capital to this horizon. Variable lot costs are omitted.
   Exact rational arithmetic checks that a strictly higher rate would violate
   demand, a machine limit or the capital ceiling. Positive marginal costs
   make the componentwise minimum sufficient fleet uniquely cheapest.

The selected steady planning rate is 19.400 good lots/day.
The simulation includes startup, failures and queues. It evaluates the chosen
allocation without claiming that it maximizes transient output.

| budget | capital | daily_cost | horizon_cost | starts | expected_good |
|---|---|---|---|---|---|
| 0 | 0.0 | 54.0 | 1620.0 | 15.308 | 14.848 |
| 220 | 220.0 | 61.0 | 2050.0 | 17.221 | 16.704 |
| 400 | 400.0 | 67.0 | 2410.0 | 20.0 | 19.4 |
| 500 | 400.0 | 67.0 | 2410.0 | 20.0 | 19.4 |
| 750 | 400.0 | 67.0 | 2410.0 | 20.0 | 19.4 |
| 1000 | 400.0 | 67.0 | 2410.0 | 20.0 | 19.4 |

## Recommendation and limits

Review the smallest budget achieving the desired planning rate before committing
capital. With starts capped at demand, scrap alone prevents full expected coverage
when yield is below one. Examine yield improvement and controlled additional starts
before sizing further expansion. Validate process distributions, machine logs,
costs and routings against plant observations first. These synthetic results
omit reentrant flows, batching, setups, rework, finite buffers and shared labor.
They do not establish financial returns or sustained performance at a real plant.
