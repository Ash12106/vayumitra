"""Member 4 Dheeraj: KMeans pollution-pattern clustering."""
import sys
sys.path.insert(0, "..")
from train import load, FEATURES, TARGET
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler
import pickle

df = load()
scaler = StandardScaler()
km = KMeans(n_clusters=4, random_state=42, n_init=10)
df["cluster"] = km.fit_predict(scaler.fit_transform(df[FEATURES]))
print(df.groupby("cluster").agg(n=(TARGET, "size"), mean_CO=(TARGET, "mean"),
      mean_NO2=("NO2(GT)", "mean")).round(3))
pickle.dump((scaler, km), open("../models/clustering.pkl", "wb"))
