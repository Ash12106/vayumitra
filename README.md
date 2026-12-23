# VayuMitra

Live dashboard: https://vayumitra-4hgh.onrender.com/
Smart Air Pollution Prediction and Environmental Risk Analysis.


## Results
- 6,941 clean hourly observations, UCI Air Quality historical dataset
- CO prediction Random Forest: R2 0.9257, MAE 0.2328 mg/m3
- Time-split validation: R2 0.8323, no future leakage
- Classification accuracy 88.9%, macro F1 0.65
- 209 anomalies flagged, mean CO 5.195 vs normal 2.089
- 4 KMeans pollution profiles, Clean to Severe
- Hyperparameter tuning CV R2 0.9201, permutation importance included

## Models, one per member
Ash Random Forest Regressor, Afnan Random Forest Classifier,
Chiranjeevi Isolation Forest, Dheeraj KMeans. See CONTRIBUTORS.md.

## MLOps
Model registry, PSI drift report, model card, smoke tests.
Run: pip install -r requirements.txt, python train.py, python mlops.py,
open dashboard.html. Demo and viva: DEMO_AND_VIVA.md.

## Honest limits
Historical Italy sensor data 2004-2005, not live local readings.
OpenAQ is the live-data path. Severe category has only 5 rows.
