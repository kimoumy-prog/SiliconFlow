"""Presentation only. All estimates come from the active study or reference artifacts."""
from html import escape
import re

import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st
import yaml
from .config import ROOT
from .observations import observe

COLORS = ["#375e99", "#008577"]
AMBER = "#b85213"
RUN = {
    "throughput": "Good lots per operating day",
    "fulfillment": "Good deliveries divided by requested lots",
    "cycle": "Release to final inspection, hours per completed lot",
    "wip": "Time-average number of lots in the line",
    "wait": "Total queue hours per completed lot, excluding interruptions",
    "yield_rate": "Fraction of inspected lots passing final test",
    "arrivals": "Lots released during the study",
    "completed": "All inspected lots, including rejects",
    "good": "Lots passing inspection",
    "scrap": "Lots rejected at inspection",
    "gross_rate": "Inspected lots per operating day",
    "end_wip": "Lots remaining at closing",
    "completed_wip": "Completed lot residence hours divided by horizon hours",
    "unfinished_wip": "Unfinished lot ages at closing divided by horizon hours",
}
STATION = {
    "effective": "Gross lots/day allowing for repairs and service under full load",
    "nominal": "Gross lots/day at uninterrupted production",
    "required_load": "Releases divided by nominal capacity",
    "coverage": "Nominal capacity divided by releases",
    "utilization": "Productive time divided by scheduled machine time",
    "wait_hours": "Mean queue hours per service start",
    "queue_end": "Lots still waiting at closing",
    "availability": "Fraction of scheduled hours outside repair and service",
    "oee": "OEE proxy: availability × performance × quality, assuming unit speed while busy",
    "performance": "Productive share of available hours, including starvation as a loss",
    "quality": "Fraction accepted, with inspection only at final testing",
    "starts": "Services started during a run",
    "failures": "Breakdowns during a run",
    "services": "Preventive maintenance events during a run",
    "repair_hours": "Repair machine-hours inside the observation window",
    "pm_hours": "Preventive maintenance machine-hours inside the observation window",
}
cache_observe = st.cache_data(max_entries=8, show_spinner="Reading the selected run…")(observe)


def chart(fig: go.Figure, key: str, height: int = 345) -> None:
    """Use shared axes, legends and accessible hover text."""
    fig.update_layout(template="plotly_white", height=height, font_color="#25435a",
                      paper_bgcolor="white", plot_bgcolor="white",
                      legend=dict(orientation="h", y=1.03, yanchor="bottom", title_text=""),
                      margin=dict(t=45, b=25, l=20, r=38), hoverlabel=dict(namelength=-1))
    fig.update_yaxes(gridcolor="#e7edf1")
    st.plotly_chart(fig, key=key, width="stretch", theme=None,
                    config={"displaylogo": False, "responsive": True})


def exports(r: dict) -> None:
    """Expose each original study table on every screen."""
    with st.expander("Experiment data  ·  Six CSV downloads"):
        tabs = st.tabs([k.title() for k in r])
        for tab, (key, frame) in zip(tabs, r.items()):
            with tab:
                if key == "costs":
                    frame = pd.DataFrame([frame])
                st.download_button(f"Download {key}.csv", frame.to_csv(), key+".csv",
                                   "text/csv", key="save"+key, on_click="ignore")
                st.dataframe(frame, width="stretch")


def allocation(r: dict) -> pd.DataFrame:
    """Keep physical route order across comparison tables."""
    design = r["design"]
    table = design.machines.unstack("scenario").reindex(design.loc["Baseline"].index)
    table["Add"] = table.Optimized - table.Baseline
    return table


def station_chart(c: dict, r: dict, default: str = "effective") -> None:
    """Compare a chosen design or simulation measure."""
    labels = list(STATION)
    metric = st.selectbox("Station measure", labels, index=labels.index(default))
    source = r["design"] if metric in r["design"] else r["stations"]
    st.caption(STATION[metric])
    fig = px.bar(source.reset_index(), y="station", x=metric, color="scenario", barmode="group",
                 orientation="h", color_discrete_sequence=COLORS, labels={"station": "", metric: metric.replace("_"," ").title()})
    fig.update_yaxes(autorange="reversed")
    if metric in ("effective", "nominal"):
        fig.add_vline(x=c["demand"], line_dash="dot", line_color=AMBER, annotation_text="Releases",
                      annotation_position="top left")
    chart(fig, "stations", 405)


def overview(c: dict, r: dict) -> None:
    """Lead with the decision and its measured consequences."""
    means = r["summary"]["mean"].unstack("scenario")
    table = allocation(r)
    changes = ", ".join(f"{escape(str(name))} +{n}" for name, n in table.Add.items() if n)
    spend = r["costs"]["capital"]
    st.html(f'<div class="brief"><div><span>Least-cost fleet at maximum planned rate</span>'
            f'<strong>{changes or "Keep the current fleet"}</strong>'
            f'<span>Simulated delivery gain {means.loc["throughput","Change"]:+.2f} good lots/day</span>'
            f'</div><b>{spend:,.2f} CU</b></div>')
    st.subheader("Planned fleet · simulated outcomes")
    st.caption("Changes compare paired runs against baseline. pp = percentage points. Hover over a measure for its definition.")
    for col, (field, title, fmt, color) in zip(st.columns(4), [
        ("throughput", "Good lots / day", ".2f", "normal"),
        ("fulfillment", "Demand filled", ".1%", "normal"),
        ("cycle", "Cycle time (h)", ".1f", "inverse"),
        ("wip", "Average WIP (lots)", ".1f", "inverse"),
    ]):
        row = means.loc[field]
        delta = None if pd.isna(row.Change) else format(row.Change, "+" + fmt)
        if field == "fulfillment":
            delta = f"{100 * row.Change:+.1f} pp"
        col.metric(title, "N/A" if pd.isna(row.Optimized) else format(row.Optimized, fmt),
                   delta, delta_color=color, help=RUN[field])
    if r["design"].loc["Baseline"].effective.min() <= c["demand"]:
        st.info("Baseline releases meet or exceed effective capacity. Backlog can grow beyond this window. "
                "Cycle time excludes lots still in progress.")
    left, right = st.columns([1.2, 1])
    with left:
        st.subheader("Station comparison")
        station_chart(c, r)
    with right:
        st.subheader("Output variability")
        st.caption("Each point represents one replication, starting with an empty line.")
        fig = px.box(r["runs"].reset_index(), x="scenario", y="throughput", color="scenario",
                     points="all", color_discrete_sequence=COLORS,
                     labels={"throughput": "Good lots / day", "scenario": ""})
        fig.add_hline(y=c["demand"], line_dash="dot", annotation_text="Demand", annotation_position="top left")
        chart(fig, "output", 405)
    st.caption("The solver maximizes sustainable gross capacity up to demand, then minimizes cost. "
               "A different fleet may deliver more during startup.")


def configuration(c: dict, r: dict) -> None:
    """Show the actual inputs sent to the engine."""
    st.info("Use Factory inputs in the sidebar, then Run comparison. Changing the starting scenario resets edits.")
    st.subheader("Current production route")
    st.dataframe(pd.DataFrame(c["stations"]).rename(columns={
        "name":"Station", "machines":"Tools", "time":"Hours / lot",
        "capital":"CU / new tool", "daily_cost":"CU / tool-day"}), hide_index=True, width="stretch")
    st.caption(f'{c["hours"]} hours/day · At most {c["max_add"]} additional tools per station. '
               "Edit the YAML file to change cost assumptions and these structural limits.")
    st.subheader("Operating assumptions")
    st.write(f'Lognormal process times have a coefficient of variation of {c["cv"]:.2f}. '
             f'Failures occur after {c["mtbf"]:g} productive hours on average and take {c["repair"]:g} hours to repair. '
             f'Service takes {c["pm_duration"]:g} hours every {c["pm_interval"]:g} productive hours. '
             f'Final pass probability is {c["yield_rate"]:.1%}.')
    st.download_button("Save applied YAML", yaml.safe_dump(c, sort_keys=False), "factory_config.yaml",
                       "application/yaml", on_click="ignore")


def process(c: dict, r: dict) -> None:
    """Interactive route with selectable station details and visible capacity constraints."""
    scenario = st.radio("Fleet", ["Baseline", "Optimized"], horizontal=True)
    frame = r["design"].loc[scenario]
    names = frame.index.tolist()
    st.caption("Follow the numbered route from release to inspection. Orange diamonds mark minimum capacity. Select a station below to inspect it.")
    y = list(range(len(frame), 0, -1))
    fig = go.Figure(go.Scatter(x=[0]*len(frame), y=y, mode="lines+markers+text",
        line=dict(color="#a5c2cc", width=3), textposition="middle right",
        marker=dict(size=20, color=[AMBER if b else COLORS[1] for b in frame.constraint],
                    symbol=["diamond" if b else "circle" for b in frame.constraint]),
        text=[f"{i:02d}   {name}" for i, name in enumerate(names, 1)],
        customdata=frame[["machines","time","effective"]].values,
        hovertemplate="%{text}<br>%{customdata[0]} tools · %{customdata[1]} h/lot<br>%{customdata[2]:.2f} gross lots/day<extra></extra>"))
    fig.update_xaxes(visible=False, range=[-.09, 1])
    fig.update_yaxes(visible=False)
    left, right = st.columns(2)
    with left:
        chart(fig, "route", max(320, 57*len(frame)))
    with right:
        name = st.selectbox("Inspect station", names, index=names.index(frame.effective.idxmin()))
        row = frame.loc[name]
        stats = r["stations"].loc[(scenario,name)]
        st.subheader(name)
        st.caption("Minimum capacity" if row.constraint else "Upstream or downstream of the constraint")
        st.write(f'{int(row.machines)} machines · {row.time:g} h/lot · {row.effective:.2f} effective lots/day')
        st.progress(float(stats.utilization.clip(0,1)), text=f"Productive utilization {stats.utilization:.1%}")
        st.write(f"Mean closing queue **{stats.queue_end:.1f} lots**")
        st.caption("All lots follow this sequence. Only final inspection can reject a lot.")


def simulation(c: dict, r: dict) -> None:
    """Display actual events from one selected pair, without averaging days across runs."""
    index = st.select_slider("Replication number", options=list(range(1,c["replications"]+1)))
    daily, waits = cache_observe(c, allocation(r).Optimized.tolist(), index-1)
    st.caption("One paired replay. Closing WIP counts outstanding lots immediately before each day boundary. Output counts passes during the day.")
    for field, label in [("wip","Closing WIP (lots)"), ("good","Daily good output (lots)")]:
        fig = px.line(daily, x="day", y=field, color="scenario", markers=c["days"] <= 35,
                      color_discrete_sequence=COLORS, labels={field:label,"day":"Operating day"})
        fig.update_layout(hovermode="x unified")
        chart(fig, field)
    st.subheader("Queue time per completed lot")
    if waits.empty:
        st.info("No completed lots in this pair. Extend the horizon to see wait distributions.")
    else:
        chart(px.histogram(waits, x="hours", color="scenario", barmode="overlay",
                           opacity=.75, color_discrete_sequence=COLORS,
                           labels={"hours":"Total queue time (h)"}), "distribution")
    for name, frame in [("daily", daily), ("waits", waits)]:
        st.download_button(f"Download {name} · run {index}", frame.to_csv(index=False),
                           f"{name}_{index}.csv", "text/csv", on_click="ignore")


def bottlenecks(c: dict, r: dict) -> None:
    """Distinguish capacity constraints from observed queueing."""
    for col, scenario in zip(st.columns(2), ["Baseline","Optimized"]):
        frame = r["design"].loc[scenario]
        with col.container(border=True):
            st.caption(f"{scenario} · minimum effective capacity")
            st.subheader(" · ".join(frame.index[frame.constraint]))
            st.write(f"{frame.effective.min():.2f} gross lots/day")
    st.subheader("Machine utilization by station")
    matrix = r["stations"].utilization.unstack("scenario").reindex(allocation(r).index)
    fig = px.imshow(matrix, text_auto=".1%", aspect="auto", zmin=0, zmax=1,
                    color_continuous_scale=["#edf5fa","#71cabb","#004c54"])
    fig.update_layout(coloraxis_showscale=False)
    chart(fig, "heatmap")
    st.caption("Each cell averages the productive share of scheduled machine time. Upstream starvation can hide a downstream constraint.")
    station_chart(c, r, "wait_hours")
    st.dataframe(r["stations"].round(4), width="stretch")


def capacity_page(c: dict, r: dict) -> None:
    """Contrast nominal capacity with failure-adjusted planning rates."""
    st.write("Nominal capacity assumes continuous production. Effective capacity allows for repair and preventive service under full load.")
    station_chart(c, r)
    for scenario in ("Baseline", "Optimized"):
        frame = r["design"].loc[scenario]
        margin = frame.effective.min() - c["demand"]
        st.subheader(f"{scenario} · {margin:+.2f} gross lots/day of headroom")
        st.dataframe(frame[["machines","nominal","effective","required_load","coverage"]].round(3),
                     width="stretch")
    st.caption("Load and coverage are reciprocal ratios using nominal capacity. Headroom uses effective capacity before yield losses.")


def investment(c: dict, r: dict) -> None:
    """Separate the budget ceiling, actual spending and projected production."""
    costs = r["costs"]
    st.subheader(f'Capital used · {costs["capital"]:,.2f} of {c["budget"]:,.2f} CU')
    st.write(f'Daily operating cost {costs["daily_cost"]:,.2f} CU · Total horizon cost {costs["horizon_cost"]:,.2f} CU')
    st.dataframe(allocation(r), width="stretch")
    st.subheader("Budget sensitivity")
    fig = px.scatter(r["frontier"], x="budget", y="expected_good", hover_data=["capital","starts","horizon_cost"],
                     labels={"budget":"Capital limit (CU)", "expected_good":"Planned good lots/day"})
    fig.update_traces(marker=dict(size=13, color=COLORS[1]))
    fig.add_vline(x=c["budget"], line_dash="dot", annotation_text="Active limit")
    chart(fig, "budget")
    st.caption("Each point is a new solve. Hover for actual capital. The planning rate excludes startup and queue effects. All capital is charged within the horizon.")
    st.dataframe(r["frontier"].round(3), hide_index=True, width="stretch")


def comparison(c: dict, r: dict) -> None:
    """Compare cohorts without conflating continuous-time and closing inventory."""
    means = r["summary"]["mean"].unstack("scenario")
    times = means.loc[["cycle","wait"],["Baseline","Optimized"]].T
    times["Processing and interruptions"] = times.pop("cycle") - times.wait
    if times.notna().any().any():
        chart(px.bar(times.rename(columns={"wait":"Queue"}), color_discrete_sequence=COLORS,
                     labels={"value":"Hours per completed lot","variable":"","scenario":""}), "time")
    st.subheader("Replication means")
    st.caption("Change is optimized minus baseline within each valid pair. Fractions are shown on a 0–1 scale.")
    table = means[["Baseline","Optimized","Change"]].round(4)
    table["Definition"] = table.index.map(RUN)
    st.dataframe(table, width="stretch", height=555)
    st.dataframe(allocation(r), width="stretch")


def validation(c: dict, r: dict) -> None:
    """Display uncertainty for both levels and the paired difference."""
    field = st.selectbox("Outcome", list(RUN), format_func=RUN.get)
    rows = r["summary"].xs(field, level="metric")
    groups = rows.loc[["Baseline","Optimized"]]
    if groups["mean"].notna().any():
        fig = go.Figure(go.Scatter(x=groups["mean"], y=groups.index, mode="markers",
            marker=dict(size=14, color=COLORS),
            error_x=dict(type="data", array=groups.upper-groups["mean"], color="#425a70")))
        fig.update_xaxes(title=RUN[field])
        chart(fig, "intervals", 255)
    delta = rows.loc["Change"]
    if delta.n >= 2:
        st.subheader(f'Paired change {delta["mean"]:+.3f} · 95% CI [{delta.lower:+.3f}, {delta.upper:+.3f}]')
    else:
        st.info("At least two complete pairs are needed for a change interval.")
    st.dataframe(rows.round(5), width="stretch")
    st.caption("n counts defined runs or complete pairs. se is the standard error. Pointwise Student intervals describe simulation uncertainty conditional on synthetic inputs.")
    st.write("An empty start affects early throughput. Under overload, a longer run can increase waiting time. Average WIP includes the unfinished cohort, even when there are no exits.")


def reports(c: dict, r: dict) -> None:
    """Serve the published evidence separately from session-specific outputs."""
    st.info("These documents describe the published reference configuration. Custom runs only change the experiment downloads.")
    with st.expander("Industrial KPI glossary", expanded=True):
        st.dataframe(pd.Series({**RUN, **STATION}, name="Definition"), width="stretch")
    for file, label in [("SCIENTIFIC_AUDIT","Scientific audit"), ("TECHNICAL_REPORT","Engineering study")]:
        with st.expander(label):
            body = (ROOT / "reports" / (file+".md")).read_text(encoding="utf8")
            st.download_button("Download "+label, body, file+".md", "text/markdown", on_click="ignore")
            # Keep local Markdown links in the downloaded file, not in browser routes.
            st.markdown(re.sub(r"!?\[([^\]]+)\]\([^)]+\)", r"\1", body))
            if file == "TECHNICAL_REPORT":
                for name in ("effective","wait_hours"):
                    st.image(str(ROOT / "reports" / (name+".png")))


PAGES = {
    "Executive Overview": overview,
    "Factory Configuration": configuration,
    "Manufacturing Process Flow": process,
    "Discrete-Event Simulation": simulation,
    "Bottleneck Analysis": bottlenecks,
    "Capacity Planning": capacity_page,
    "Investment Optimization": investment,
    "Scenario Comparison": comparison,
    "Statistical Validation": validation,
    "Scientific Reports and Documentation": reports,
}
