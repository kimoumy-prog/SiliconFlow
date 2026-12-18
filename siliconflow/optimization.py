"""Two-stage mixed integer expansion planning."""
from copy import deepcopy
from fractions import Fraction
from math import ceil
import pandas as pd
from ortools.linear_solver import pywraplp
from .analytics import capacity
from .config import validate


def optimize(c: dict) -> tuple[dict, dict]:
    """Maximize feasible starts, then minimize horizon cost at that rate."""
    validate(c)
    solver = pywraplp.Solver.CreateSolver("SCIP")
    if solver is None:
        raise RuntimeError("SCIP backend unavailable")
    rows = c["stations"]
    extra = [solver.IntVar(0, c["max_add"], s["name"]) for s in rows]
    capital = solver.Sum(x * s["capital"] for x, s in zip(extra, rows))
    operating = solver.Sum((s["machines"] + x) * s["daily_cost"] for x, s in zip(extra, rows))
    solver.Add(capital <= c["budget"])
    rate = solver.NumVar(0, c["demand"], "starts")
    for s, x, effective in zip(rows, extra, capacity(c).effective):
        solver.Add(rate <= effective * (1 + x / s["machines"]))
    solver.Maximize(rate)
    if solver.Solve() != solver.OPTIMAL:
        raise RuntimeError("Capacity solve failed")
    # Convert the first integer solution to an exact rate. Each higher rate
    # requires one more tool at every binding station, even for tiny gaps.
    def rational(value: float) -> Fraction:
        return Fraction(str(value))

    hours = rational(c["hours"]) / (1 + rational(c["repair"]) / rational(c["mtbf"])
                                    + rational(c["pm_duration"]) / rational(c["pm_interval"]))
    units = [hours / rational(s["time"]) for s in rows]
    target = min(Fraction(c["demand"]), *(a * (s["machines"] + round(x.solution_value()))
                                         for a, s, x in zip(units, rows, extra)))
    minimum = [max(0, ceil(target / a) - s["machines"]) for a, s in zip(units, rows)]
    higher = [max(0, target // a + 1 - s["machines"]) for a, s in zip(units, rows)]

    def spend(counts: list[int]) -> Fraction:
        return sum(n * rational(s["capital"]) for n, s in zip(counts, rows))

    if spend(minimum) > rational(c["budget"]) or (
        target < c["demand"] and max(higher) <= c["max_add"]
        and spend(higher) <= rational(c["budget"])
    ):
        raise ArithmeticError("SCIP allocation failed exact feasibility or optimality check")
    for x, count in zip(extra, minimum):
        solver.Add(x >= count)
    solver.Minimize(capital + c["days"] * operating)
    if solver.Solve() != solver.OPTIMAL:
        raise RuntimeError("Cost solve failed")
    plan = deepcopy(c)
    for row, x, count in zip(plan["stations"], extra, minimum):
        if round(x.solution_value()) != count:
            raise ArithmeticError("Cost solution contains a redundant machine")
        row["machines"] += count
    target = float(target)
    return plan, dict(capital=capital.solution_value(), daily_cost=operating.solution_value(),
                      horizon_cost=solver.Objective().Value(), starts=target,
                      expected_good=target * c["yield_rate"])


def sensitivity(c: dict) -> pd.DataFrame:
    """Resolve across alternative capital limits."""
    return pd.DataFrame([dict(budget=b, **optimize(dict(c, budget=b))[1])
                         for b in sorted({0, c["budget"], 220, 400, 750, 1000})])
