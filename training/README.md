# Model training code, one file per member
Run from training/ folder:
python member1_regression.py
python member2_classification_anomaly.py
python member3_clustering.py
Each prints metrics and saves model to ../models/.
Shared data loading and cleaning: ../train.py load()
