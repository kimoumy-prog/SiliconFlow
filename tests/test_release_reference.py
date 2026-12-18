"""Guard the numerical exhibits when upgrading solver dependencies."""
import pandas as pd

from siliconflow.config import ROOT, load
from siliconflow.study import compare


def test_release_exhibits():
    for name, result in compare(load()).items():
        reference = pd.read_csv(ROOT / "reports" / f"{name}.csv")
        if name == "costs":
            actual = pd.DataFrame([result])
        else:
            actual = result.reset_index().rename(columns={"index": "Unnamed: 0"})
        pd.testing.assert_frame_equal(
            reference, actual, check_dtype=False, rtol=1e-10, atol=1e-10
        )
