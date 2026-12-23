"""Member 1 Ash: CO prediction regression training."""
import sys
sys.path.insert(0, "..")
from train import load, FEATURES, TARGET
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
import numpy as np, pickle

df = load()
X, y = df[FEATURES], df[TARGET]
Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, random_state=42)
for name, model in [("LinearRegression", LinearRegression()),
                    ("RandomForest", RandomForestRegressor(n_estimators=120, max_depth=14, random_state=42, n_jobs=-1))]:
    model.fit(Xtr, ytr)
    pred = model.predict(Xte)
    print(name, "MAE", round(mean_absolute_error(yte, pred), 4),
          "RMSE", round(float(np.sqrt(mean_squared_error(yte, pred))), 4),
          "R2", round(r2_score(yte, pred), 4))
    pickle.dump(model, open(f"../models/{name}.pkl", "wb"))
