"""Exercise the real Streamlit script without opening a browser."""
from pathlib import Path
from streamlit.testing.v1 import AppTest


def test_dashboard():
    app = AppTest.from_file(str(Path(__file__).parents[1] / "app.py"), default_timeout=90).run()
    assert not app.exception
    assert len(app.metric) == 4
    app.sidebar.number_input[2].set_value(0)
    app.sidebar.button[0].click().run()
    assert not app.exception
    assert float(app.metric[0].delta) == 0
    app.selectbox[0].select("oee").run()
    assert not app.exception
    app.sidebar.number_input[1].set_value(1)
    app.sidebar.number_input[12].set_value(48.0)
    app.sidebar.button[0].click().run()
    assert not app.exception
    assert app.warning and app.metric[2].value == "N/A"
    assert len(app.get("download_button")) == 6
