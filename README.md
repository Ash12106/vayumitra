# Project VayuMitra

Smart Air Pollution Prediction and Environmental Risk Analysis.

## Run
pip install pandas numpy scikit-learn
python train.py
Open dashboard.html in a browser.

## Data
UCI Air Quality dataset, historical hourly sensor observations 2004-2005.
Clean rows after removing -200 missing markers: see outputs/metrics.json.
Historical results are not live local readings. OpenAQ is the live-data path.

## Members
1. Pollutant prediction: Linear Regression vs Random Forest, MAE/RMSE/R2.
2. Classification (documented CO thresholds) + IsolationForest anomaly detection.
3. KMeans clustering, 4 pollution profiles interpreted by mean CO/NO2.
4. Dashboard integration: dashboard.html, actual vs predicted, explanation, limitations.

## Deliverables
data/ raw UCI files, outputs/cleaned_with_labels.csv, outputs/metrics.json,
models/*.pkl saved models, train.py, dashboard.html.
