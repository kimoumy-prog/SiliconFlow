"""Regenerate all quantitative exhibits from the reference configuration."""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
import yaml
from siliconflow.config import ROOT, load
from siliconflow.study import compare


def generate() -> None:
    """Export raw observations, charts and a self-contained interpretation."""
    c = load()
    out = ROOT / "reports"
    out.mkdir(exist_ok=True)
    result = compare(c)
    (out / "inputs.yaml").write_text(yaml.safe_dump(c, sort_keys=False))
    for key, frame in result.items():
        if isinstance(frame, pd.DataFrame):
            frame.to_csv(out / f"{key}.csv")
    summary = result["summary"]
    design = result["design"]
    costs = result["costs"]
    pd.DataFrame([costs]).to_csv(out / "costs.csv", index=False)
    colors = ["#38598a", "#00836b"]
    plt.rcParams.update({"axes.spines.top": False, "axes.spines.right": False,
                         "axes.titleweight": "bold", "text.color": "#18334a"})
    for field, source, label in [
        ("effective", design, "Effective capacity (gross lots per day)"),
        ("wait_hours", result["stations"], "Mean queue delay (hours per service start)"),
    ]:
        fig, ax = plt.subplots(figsize=(9, 4.5), layout="constrained")
        source[field].unstack("scenario").reindex(design.loc["Baseline"].index).plot.barh(
            ax=ax, color=colors, width=.74)
        ax.invert_yaxis()
        ax.set(title=label, ylabel="")
        if field == "effective":
            ax.axvline(c["demand"], color="#b04d20", linestyle="--", label="Releases")
        ax.legend(frameon=False, loc="upper center", bbox_to_anchor=(.5, -.08), ncol=3)
        fig.savefig(out / f"{field}.png", dpi=160)
        plt.close(fig)

    def estimate(scenario: str, field: str) -> str:
        row = summary.loc[(scenario, field)]
        if not row.n:
            return "N/A"
        if row.n == 1:
            return f"{row['mean']:.3f} (n=1)"
        return f"{row['mean']:.3f} [{row.lower:.3f}, {row.upper:.3f}]"

    def table(frame: pd.DataFrame) -> str:
        return "\n".join(["| " + " | ".join(frame.columns) + " |",
                          "|" + "---|" * len(frame.columns)] +
                         ["| " + " | ".join(map(str, row)) + " |"
                          for row in frame.itertuples(index=False, name=None)])

    fields = {"throughput": "Good lots/day", "cycle": "Cycle (h)", "wait": "Queue (h)",
              "wip": "Mean WIP", "end_wip": "Closing WIP", "yield_rate": "Pass fraction",
              "fulfillment": "Demand filled", "completed_wip": "Exited cohort WIP",
              "unfinished_wip": "Unfinished cohort WIP"}
    stats = pd.DataFrame({"Measure": fields.values(), **{
        name: [estimate(name, k) for k in fields] for name in ["Baseline", "Optimized", "Change"]}})
    base = design.loc["Baseline"]
    allocation = base[["machines", "nominal", "required_load", "coverage"]].copy()
    allocation["planned machines"] = design.loc["Optimized"].machines
    limits = " and ".join(base.index[base.constraint])
    baseline_cost = (base.daily_cost * base.machines).sum() * c["days"]
    changes = allocation["planned machines"] - allocation.machines
    additions = ", ".join(f"{name} (+{int(x)})" for name, x in changes.items() if x) or "none"
    text = f"""# SiliconFlow | Engineering study

## Decision

Under a capital ceiling of {c['budget']} cost units (CU), the model selects {additions}.
Capital is {costs['capital']:.2f} CU. Total modeled cost goes from {baseline_cost:.2f} to
{costs['horizon_cost']:.0f} CU over {c['days']} days. The paired change in daily good output is
{estimate('Change', 'throughput')} lots. Brackets give 95% confidence intervals for means.

## Flow constraints

{table(allocation.round(3).reset_index())}

Nominal capacity is machines times operating hours divided by mean lot hours.
Required load is releases divided by nominal capacity. Coverage is its reciprocal.
The baseline gross line limit is {base.nominal.min():.2f} lots/day at {limits}.
Following the Theory of Constraints, protect these stations from starvation, coordinate
releases with their sustainable rate, and reassess the minimum after each investment.
A downstream constraint may show little queueing when an upstream one restricts supply.

![Capacity](effective.png)

## Simulation evidence

{table(stats)}

![Queues](wait_hours.png)

Each scenario uses {c['replications']} independent replications from seed {c['seed']}.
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

For station i, integer additions x_i lie between zero and {c['max_add']}.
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

The selected steady planning rate is {costs['expected_good']:.3f} good lots/day.
The simulation includes startup, failures and queues. It evaluates the chosen
allocation without claiming that it maximizes transient output.

{table(result['frontier'].round(3))}

## Recommendation and limits

Review the smallest budget achieving the desired planning rate before committing
capital. With starts capped at demand, scrap alone prevents full expected coverage
when yield is below one. Examine yield improvement and controlled additional starts
before sizing further expansion. Validate process distributions, machine logs,
costs and routings against plant observations first. These synthetic results
omit reentrant flows, batching, setups, rework, finite buffers and shared labor.
They do not establish financial returns or sustained performance at a real plant.
"""
    (out / "TECHNICAL_REPORT.md").write_text(text, encoding="utf-8")


if __name__ == "__main__":
    generate()
