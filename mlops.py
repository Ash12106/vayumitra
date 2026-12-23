"""MLOps layer: model registry, drift check, health report."""
import hashlib
import json
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).parent


def registry():
    metrics = json.loads((ROOT / "outputs/metrics.json").read_text())
    entry = {
        "model": "RandomForestRegressor",
        "version": "1.0.0",
        "target": metrics["target"],
        "rows_clean": metrics["rows_clean"],
        "metrics": metrics["regression"]["RandomForest"],
        "time_split": metrics.get("time_split_regression"),
        "tuning": metrics.get("tuning"),
        "data_hash": hashlib.sha256((ROOT / "data/AirQualityUCI.csv").read_bytes()).hexdigest()[:16],
    }
    (ROOT / "outputs/model_registry.json").write_text(json.dumps(entry, indent=2))
    print(json.dumps(entry, indent=2))
    return entry


def drift():
    """PSI drift: first half vs second half per feature. PSI>0.25 significant."""
    df = pd.read_csv(ROOT / "outputs/cleaned_with_labels.csv")
    feats = ["PT08.S1(CO)", "C6H6(GT)", "PT08.S2(NMHC)", "NOx(GT)", "NO2(GT)", "T", "RH"]
    half = len(df) // 2
    out = {}
    for f in feats:
        a, b = df[f].iloc[:half], df[f].iloc[half:]
        bins = np.quantile(a, np.linspace(0, 1, 11))
        bins[0], bins[-1] = -np.inf, np.inf
        pa = np.histogram(a, bins)[0] / len(a) + 1e-6
        pb = np.histogram(b, bins)[0] / len(b) + 1e-6
        out[f] = round(float(np.sum((pb - pa) * np.log(pb / pa))), 4)
    report = {"psi_first_vs_second_half": out,
              "drifted_features": [k for k, v in out.items() if v > 0.25]}
    (ROOT / "outputs/drift_report.json").write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))
    return report


if __name__ == "__main__":
    registry()
    drift()
