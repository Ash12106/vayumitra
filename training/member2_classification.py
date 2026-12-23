"""Member 2 Afnan: air-quality classification training."""
import sys
sys.path.insert(0, "..")
from train import load, FEATURES
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
import pickle

df = load()
X, y = df[FEATURES], df["category"]
Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
clf = RandomForestClassifier(n_estimators=120, max_depth=14, random_state=42, n_jobs=-1, class_weight="balanced")
clf.fit(Xtr, ytr)
pred = clf.predict(Xte)
print("Accuracy", round(accuracy_score(yte, pred), 4))
print(classification_report(yte, pred, zero_division=0))
print("Confusion matrix\n", confusion_matrix(yte, pred))
pickle.dump(clf, open("../models/classifier.pkl", "wb"))
