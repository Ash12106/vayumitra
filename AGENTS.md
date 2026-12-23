# Rules for AI agents pushing to this repo

Read CONTRIBUTING.md first. Hard rules:
- Never push to main. Branch yourname/model-name, open PR, Ash merges.
- Never commit secrets, .env, API keys, models/*.pkl, data/*.xlsx.
- Never invent metrics. Numbers come from outputs/metrics.json only.
- Never edit dashboard.html directly. Edit dashboard_template.html,
  regenerate, commit both.
- Run pytest test_smoke.py -q before PR. Paste result in PR.
- Historical UCI data is not live local data. Never claim live readings.
- Keep changes scoped to your member model. Do not rewrite train.py whole.
