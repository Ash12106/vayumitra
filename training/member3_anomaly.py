"""Member 3 Chiranjeevi: anomaly detection training."""
import sys
sys.path.insert(0, "..")
from train import load, FEATURES
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
import pickle

df = load()
scaler = StandardScaler()
iso = IsolationForest(contamination=0.03, random_state=42, n_jobs=-1)
df["anomaly"] = iso.fit_predict(scaler.fit_transform(df[FEATURES])) == -1
print("Anomalies", int(df.anomaly.sum()), "of", len(df))
print("Mean CO anomaly", round(df.loc[df.anomaly, "CO(GT)"].mean(), 3),
      "normal", round(df.loc[~df.anomaly, "CO(GT)"].mean(), 3))
pickle.dump((scaler, iso), open("../models/anomaly.pkl", "wb"))
