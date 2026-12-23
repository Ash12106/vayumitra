# Model Card - VayuMitra CO Predictor

Model: Random Forest Regressor, Linear Regression baseline.
Data: UCI Air Quality historical 2004-2005, 6,941 clean hourly rows.
Metrics: see outputs/metrics.json. Time-split validation included.
Limits: historical Italy sensor data, not live local readings, sensor drift,
Severe category only 5 rows, category thresholds documented in train.py.
MLOps: outputs/model_registry.json version + data hash,
outputs/drift_report.json PSI drift check, retrain with python train.py.
