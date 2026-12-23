"""Member 2 Afnan classification, Chiranjeevi anomaly detection."""
import sys
sys.path.insert(0, "..")
from train import load, FEATURES
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
import pickle

df = load()
X, y = df[FEATURES], df["category"]
Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
clf = RandomForestClassifier(n_estimators=120, max_depth=14, random_state=42, n_jobs=-1, class_weight="balanced")
clf.fit(Xtr, ytr)
print("Accuracy", round(accuracy_score(yte, clf.predict(Xte)), 4))
print(classification_report(yte, clf.predict(Xte), zero_division=0))
pickle.dump(clf, open("../models/classifier.pkl", "wb"))

scaler = StandardScaler()
iso = IsolationForest(contamination=0.03, random_state=42, n_jobs=-1)
df["anomaly"] = iso.fit_predict(scaler.fit_transform(X)) == -1
print("Anomalies", int(df.anomaly.sum()), "mean CO anomaly", round(df.loc[df.anomaly, "CO(GT)"].mean(), 3))
pickle.dump((scaler, iso), open("../models/anomaly.pkl", "wb"))
