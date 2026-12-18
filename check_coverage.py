"""Run pytest with CPython line events for first-party model and dashboard files."""
from pathlib import Path
import sys
import trace
import pytest


def run() -> int:
    """Measure line hits including Streamlit script threads on CPython 3.12."""
    root = Path(__file__).resolve().parent
    files = [root / "app.py", *sorted((root / "siliconflow").glob("*.py"))]
    hits = {str(path): set() for path in files}
    monitor = sys.monitoring
    key = monitor.COVERAGE_ID
    monitor.use_tool_id(key, "siliconflow")

    def start(code, offset):
        if code.co_filename in hits:
            monitor.set_local_events(key, code, monitor.events.LINE)
        return monitor.DISABLE

    def line(code, number):
        hits[code.co_filename].add(number)
        return monitor.DISABLE

    monitor.register_callback(key, monitor.events.PY_START, start)
    monitor.register_callback(key, monitor.events.LINE, line)
    monitor.set_events(key, monitor.events.PY_START)
    status = pytest.main(["-q"])
    monitor.set_events(key, 0)
    monitor.free_tool_id(key)
    for path in files:
        executable = set(trace._find_executable_linenos(str(path))) - {0}
        missing = executable - hits[str(path)]
        print(path.name, len(executable) - len(missing), "/", len(executable), "missing", sorted(missing))
    return status


if __name__ == "__main__":
    raise SystemExit(run())
