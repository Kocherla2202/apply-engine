#!/usr/bin/env python3
"""Embed src/grant_scout.py into handoff_template.md -> GRANT_SCOUT_COWORK.md (the one file to share)."""
import pathlib

here = pathlib.Path(__file__).parent
engine = (here / "src" / "grant_scout.py").read_text().rstrip("\n")
doc = (here / "handoff_template.md").read_text().replace("{{ENGINE}}", engine)
(here / "GRANT_SCOUT_COWORK.md").write_text(doc)
print(f"wrote GRANT_SCOUT_COWORK.md ({len(doc.splitlines())} lines)")
