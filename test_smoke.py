import json
from pathlib import Path

ROOT = Path(__file__).parent


def test_metrics_exist():
    m = json.loads((ROOT / "outputs/metrics.json").read_text())
    assert m["rows_clean"] > 1000
    assert m["regression"]["RandomForest"]["R2"] > 0.8
    assert m["classification"]["accuracy"] > 0.8


def test_dashboard_exists():
    assert (ROOT / "dashboard.html").stat().st_size > 5000
