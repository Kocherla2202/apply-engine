# GrantScout

The file to share is **`GRANT_SCOUT_COWORK.md`**. It contains the playbook, a funding primer, the eligibility rules and the full engine source code. Give it to Claude Cowork and say "Run GrantScout for me". Claude then interviews the student, researches 75 to 100 opportunities they're eligible for, and hands back a shareable PDF.

## Editing

- The engine lives in `src/grant_scout.py`. It needs Python 3.9+ and `reportlab`.
- The document text lives in `handoff_template.md`.
- After changing either file, run `python build_handoff.py` to regenerate `GRANT_SCOUT_COWORK.md`.

## Local test

```bash
python src/grant_scout.py template > profile.json   # fill it in
python src/grant_scout.py seed --out library.json
python src/grant_scout.py queries --profile profile.json
python src/grant_scout.py build --profile profile.json --records found.json --library library.json --out-dir out
```

`build` exits with code 3 when fewer than `min_results` eligible results exist. Its report lists which location rings need more research.
