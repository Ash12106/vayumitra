# VayuMitra Demo Script (60 seconds)

Air pollution data is noisy and hard to act on. VayuMitra cleans 6,941 hourly
UCI sensor observations, predicts CO with Random Forest (R2 0.9257, MAE 0.2328),
classifies air quality at 88.9% accuracy, flags 209 anomalous episodes with
Isolation Forest, and groups 4 pollution profiles with KMeans. The dashboard
shows predicted CO, category, anomaly status and a health advisory. Time-split
validation R2 0.8323 proves it generalises to future hours. Limitation:
historical Italy data, not live Mysuru readings. OpenAQ is the live path.

# Viva, one line each
Ash regression: Random Forest beats Linear, MAE 0.2328 vs 0.2584.
Afnan classification: thresholds documented, macro F1 0.65, Severe rare.
Chiranjeevi anomaly: flagged mean CO 5.195 vs normal 2.089.
Dheeraj clustering: profiles ordered Clean to Severe by mean CO.
MLOps: registry v1.0.0, PSI drift on NOx/NO2/T/RH, retrain trigger.
Leakage: time-split train past, test future, R2 0.8323.
