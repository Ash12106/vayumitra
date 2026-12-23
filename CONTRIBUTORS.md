# Team VayuMitra

Equal split. Every member owns one ML model:

| Member | Name | ML model | Contribution |
|---|---|---|---|
| 1 | Ash (Aashish A. Shirahatti) | Random Forest Regressor (+ Linear Regression baseline) | CO prediction, MAE/RMSE/R2, time-split validation |
| 2 | Afnan | Random Forest Classifier | Air-quality category classification, accuracy/macro F1 |
| 2 | Chiranjeevi | Isolation Forest | Anomaly detection, unusual pollution episodes |
| 3 | Dheeraj | KMeans Clustering | Pollution-pattern profiles and interpretation |
| 4 | All members | Dashboard integration | Predicted value, category, anomaly status, explanation |

Faculty note: each member notebook in notebooks/ runs that member's model.
Shared pipeline: train.py. Shared outputs: outputs/metrics.json, dashboard.html.
