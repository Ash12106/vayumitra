"""VayuMitra training pipeline.

Member 1 regression, Member 2 classification + anomaly, Member 3 clustering.
Dataset: UCI Air Quality (historical sensor observations, Italy 2004-2005).
Target pollutant: CO(GT) mg/m3. Category thresholds documented below.
"""
import json
import pickle
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.ensemble import IsolationForest, RandomForestClassifier, RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).parent
FEATURES = ["PT08.S1(CO)", "C6H6(GT)", "PT08.S2(NMHC)", "NOx(GT)",
            "PT08.S3(NOx)", "NO2(GT)", "PT08.S4(NO2)", "PT08.S5(O3)", "T", "RH", "AH"]
TARGET = "CO(GT)"


def category(co):
    """Documented CO category thresholds in mg/m3, adapted from WHO/EPA bands."""
    if co <= 2:
        return "Good"
    if co <= 4:
        return "Moderate"
    if co <= 10:
        return "Poor"
    return "Severe"


def load():
    df = pd.read_csv(ROOT / "data/AirQualityUCI.csv", sep=";", decimal=",")
    df = df.dropna(axis=1, how="all")
    df["datetime"] = pd.to_datetime(df["Date"] + " " + df["Time"], format="%d/%m/%Y %H.%M.%S", errors="coerce")
    for col in FEATURES + [TARGET]:
        df[col] = pd.to_numeric(df[col], errors="coerce")
        df.loc[df[col] == -200, col] = np.nan
    before = len(df)
    df = df.dropna(subset=FEATURES + [TARGET]).sort_values("datetime").reset_index(drop=True)
    print(f"rows {before} -> clean {len(df)}")
    df["category"] = df[TARGET].apply(category)
    return df


def main():
    df = load()
    X, y = df[FEATURES], df[TARGET]
    Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, random_state=42)
    results = {"dataset": "UCI Air Quality, historical 2004-2005", "rows_clean": int(len(df)),
               "target": "CO(GT) mg/m3", "features": FEATURES}

    models = {
        "LinearRegression": make_pipeline(StandardScaler(), LinearRegression()),
        "RandomForest": RandomForestRegressor(n_estimators=120, max_depth=14, random_state=42, n_jobs=-1),
    }
    reg = {}
    for name, model in models.items():
        model.fit(Xtr, ytr)
        pred = model.predict(Xte)
        reg[name] = {"MAE": round(float(mean_absolute_error(yte, pred)), 4),
                     "RMSE": round(float(np.sqrt(mean_squared_error(yte, pred))), 4),
                     "R2": round(float(r2_score(yte, pred)), 4)}
        print(name, reg[name])
    results["regression"] = reg
    best = models["RandomForest"]
    with open(ROOT / "models/regression.pkl", "wb") as f:
        pickle.dump(best, f)
    results["feature_importance"] = sorted(
        zip(FEATURES, best.feature_importances_.round(4).tolist()), key=lambda x: -x[1])

    ycat = df["category"]
    Xtr, Xte, ytr, yte = train_test_split(X, ycat, test_size=0.2, random_state=42, stratify=ycat)
    clf = RandomForestClassifier(n_estimators=120, max_depth=14, random_state=42, n_jobs=-1, class_weight="balanced")
    clf.fit(Xtr, ytr)
    pred = clf.predict(Xte)
    labels = ["Good", "Moderate", "Poor", "Severe"]
    results["classification"] = {
        "accuracy": round(float(accuracy_score(yte, pred)), 4),
        "macro_F1": round(float(f1_score(yte, pred, average="macro")), 4),
        "labels": labels,
        "confusion_matrix": confusion_matrix(yte, pred, labels=labels).tolist(),
        "class_counts": df["category"].value_counts().reindex(labels).fillna(0).astype(int).to_dict(),
        "thresholds_mg_m3": {"Good": "<=2", "Moderate": "2-4", "Poor": "4-10", "Severe": ">10"},
    }
    print("classification", results["classification"]["accuracy"], results["classification"]["macro_F1"])
    with open(ROOT / "models/classifier.pkl", "wb") as f:
        pickle.dump(clf, f)

    scaler = StandardScaler()
    Xs = scaler.fit_transform(X)
    iso = IsolationForest(contamination=0.03, random_state=42, n_jobs=-1)
    df["anomaly"] = iso.fit_predict(Xs) == -1
    results["anomaly"] = {"count": int(df["anomaly"].sum()),
                          "pct": round(float(df["anomaly"].mean() * 100), 2),
                          "mean_CO_anomaly": round(float(df.loc[df.anomaly, TARGET].mean()), 3),
                          "mean_CO_normal": round(float(df.loc[~df.anomaly, TARGET].mean()), 3)}
    print("anomaly", results["anomaly"])
    with open(ROOT / "models/anomaly.pkl", "wb") as f:
        pickle.dump((scaler, iso), f)

    km = KMeans(n_clusters=4, random_state=42, n_init=10)
    df["cluster"] = km.fit_predict(Xs)
    profile = df.groupby("cluster").agg(n=(TARGET, "size"), CO=(TARGET, "mean"),
                                        NO2=("NO2(GT)", "mean"), T=("T", "mean"), RH=("RH", "mean")).round(3)
    order = profile.sort_values("CO").index.tolist()
    names = {order[0]: "Clean background", order[1]: "Moderate urban",
             order[2]: "High pollution", order[3]: "Severe episode"}
    df["profile"] = df["cluster"].map(names)
    results["clusters"] = [{"name": names[i], "n": int(profile.loc[i, "n"]),
                            "mean_CO": float(profile.loc[i, "CO"]), "mean_NO2": float(profile.loc[i, "NO2"]),
                            "mean_T": float(profile.loc[i, "T"]), "mean_RH": float(profile.loc[i, "RH"])}
                           for i in order]
    print("clusters", results["clusters"])
    with open(ROOT / "models/clustering.pkl", "wb") as f:
        pickle.dump((scaler, km, names), f)

    sample = df.tail(48)[["datetime", TARGET, "category", "anomaly", "profile"]].copy()
    sample["predicted_CO"] = best.predict(df.tail(48)[FEATURES]).round(3)
    sample["datetime"] = sample["datetime"].astype(str)
    results["recent_48h"] = sample.to_dict("records")
    results["latest"] = results["recent_48h"][-1]
    df.to_csv(ROOT / "outputs/cleaned_with_labels.csv", index=False)
    (ROOT / "outputs/metrics.json").write_text(json.dumps(results, indent=2))
    print("saved models + outputs/metrics.json")


if __name__ == "__main__":
    main()


def time_split_check():
    """Chronological split: train first 80% hours, test last 20%. No future leakage."""
    df = load()
    cut = int(len(df) * 0.8)
    tr, te = df.iloc[:cut], df.iloc[cut:]
    model = RandomForestRegressor(n_estimators=120, max_depth=14, random_state=42, n_jobs=-1)
    model.fit(tr[FEATURES], tr[TARGET])
    pred = model.predict(te[FEATURES])
    out = {"MAE": round(float(mean_absolute_error(te[TARGET], pred)), 4),
           "RMSE": round(float(np.sqrt(mean_squared_error(te[TARGET], pred))), 4),
           "R2": round(float(r2_score(te[TARGET], pred)), 4),
           "train_rows": int(len(tr)), "test_rows": int(len(te))}
    print("time_split", out)
    return out
