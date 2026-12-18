"""SiliconFlow navigation, configuration and study orchestration."""
import streamlit as st
import yaml
from siliconflow.config import ROOT, load, validate
from siliconflow.study import compare
from siliconflow.views import PAGES, exports

st.set_page_config(page_title="SiliconFlow · Manufacturing", page_icon="◈", layout="wide")
assets = ROOT / "assets"
st.html(assets / "style.css")
logo = (assets / "mark.svg").read_text(encoding="utf8")
icon, wordmark = st.sidebar.columns([1, 3], gap="small")
icon.image(logo, width=46)
wordmark.html('<div class="brand"><div>SiliconFlow<small>Manufacturing lab</small></div></div>')


@st.cache_data(max_entries=6, show_spinner=False)
def run(factory: dict) -> dict:
    """Only recompute a study when its parameters change."""
    return compare(factory)


def preset() -> None:
    """Clear stale form values when switching scenarios."""
    for key in list(st.session_state):
        if key.startswith("input_"):
            del st.session_state[key]


try:
    defaults = load()
except (ValueError, TypeError, KeyError, OSError, yaml.YAMLError) as error:
    st.error(f"Check config/factory_config.yaml and reload. {error}")
    st.stop()

page = st.sidebar.radio("Workspace", list(PAGES), key="page")
demos = {"Reference": {}, "No expansion": {"budget": 0},
         "Tight budget": {"budget": 220}, "Extended horizon": {"days": 90}}
demo = st.sidebar.radio("Starting scenario", list(demos), key="demo", on_change=preset,
                        help="Changing scenario resets custom inputs and runs the new study.")
defaults.update(demos[demo])
with st.sidebar.expander("Factory inputs", expanded=page == "Factory Configuration"):
    with st.form("settings"):
        st.caption("Edit inputs, then apply before navigating.")
        c = defaults.copy()
        for field, label, low, high in [
            ("demand", "Released lots / day", 1, 100),
            ("days", "Operating days", 1, 120),
            ("budget", "Capital limit (CU)", 0, 10000),
            ("replications", "Replications", 2, 50),
            ("seed", "Random seed", 0, 999999),
            ("yield_rate", "Final pass probability", .01, 1.0),
            ("cv", "Process time variation (CV)", 0., 1.),
            ("mtbf", "Mean hours between failures", 1, 10000),
            ("repair", "Repair hours", 0, 48),
            ("pm_interval", "Hours between services", 1, 1000),
            ("pm_duration", "Service hours", 0, 48),
        ]:
            kind = int if field in ("days", "demand", "replications", "seed") else float
            value = kind(c[field])
            c[field] = st.number_input(label, min(kind(low), value), max(kind(high), value), value, key="input_"+field)
        with st.expander("Machine counts and lot times"):
            c["stations"] = []
            for row in defaults["stations"]:
                st.write(row["name"])
                left, right = st.columns(2)
                count = left.number_input("Tools", 1, 30, row["machines"], key="input_m"+row["name"])
                duration = right.number_input("Hours", .1, 48., float(row["time"]), key="input_t"+row["name"])
                c["stations"].append(dict(row, machines=count, time=duration))
        st.form_submit_button("Run comparison", type="primary", width="stretch")
st.html(f'<div class="eyebrow">SiliconFlow &nbsp; / &nbsp; Study {list(PAGES).index(page)+1:02d} &nbsp; / &nbsp; Synthetic data</div>')
st.title(page)
st.caption(f'{c["days"]} operating days · {c["demand"]} releases/day · {c["replications"]} paired runs · Seed {c["seed"]} · {c["budget"]:,.2f} CU limit')
try:
    with st.spinner("Solving the capacity plan and simulating both designs…", show_time=True):
        result = run(validate(c))
except (ArithmeticError, ValueError, RuntimeError, TypeError) as error:
    st.error(f"Study could not finish. Review durations, counts and budget in Factory inputs. {error}")
    st.stop()
if (result["summary"].n < c["replications"]).any():
    st.warning("Some runs had no completions. Cycle, waiting and yield use defined runs only. "
               "Changes use complete pairs. Increase the horizon to observe more completions.")
PAGES[page](c, result)
st.divider()
exports(result)
st.caption("SiliconFlow  /  Synthetic study  ·  CU = synthetic cost units  ·  Time in operating hours")
