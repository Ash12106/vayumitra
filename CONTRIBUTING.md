# Contributing - do not break main

1. Never push directly to main. Create branch: yourname/model-name
2. Run before PR: python train.py, python mlops.py, pytest test_smoke.py -q
3. Do not commit models/*.pkl, data/*.xlsx, secrets, .env
4. Do not edit dashboard.html directly. Edit dashboard_template.html,
   regenerate dashboard.html, commit both.
5. Metrics change? Update outputs/metrics.json and README results together.
6. PR needs Ash review before merge.
