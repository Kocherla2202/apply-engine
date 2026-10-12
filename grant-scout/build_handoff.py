#!/usr/bin/env python3
"""Build the shareable outputs from src/ + handoff_template.md:
  GRANT_SCOUT_COWORK.md  - the single file (playbook + engine) to attach in any Cowork chat
  grant-scout-skill.zip  - installable Cowork skill (SKILL.md + playbook + engine)
"""
import pathlib
import re
import shutil
import zipfile

here = pathlib.Path(__file__).parent
engine = (here / "src" / "grant_scout.py").read_text().rstrip("\n")
template = (here / "handoff_template.md").read_text()
doc = template.replace("{{ENGINE}}", engine)
(here / "GRANT_SCOUT_COWORK.md").write_text(doc)

skill = here / "skill" / "grant-scout"
(skill / "scripts").mkdir(parents=True, exist_ok=True)
(skill / "references").mkdir(parents=True, exist_ok=True)
shutil.copy(here / "src" / "grant_scout.py", skill / "scripts" / "grant_scout.py")
playbook = re.sub(r"## PART E: Engine source code.*?<!-- END ENGINE -->\n",
                  "## PART E: Engine\n\nThe engine is bundled at `scripts/grant_scout.py`. Run it from the skill folder.\n",
                  template, flags=re.S)
playbook = playbook.replace("Save Part E's code block as `grant_scout.py` in the working folder. Write it exactly as it appears between the `BEGIN ENGINE` and `END ENGINE` markers.",
                            "Copy `scripts/grant_scout.py` from this skill into the working folder.")
(skill / "references" / "playbook.md").write_text(playbook)

with zipfile.ZipFile(here / "grant-scout-skill.zip", "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(skill.rglob("*")):
        if f.is_file():
            z.write(f, f.relative_to(skill.parent))
print("wrote GRANT_SCOUT_COWORK.md and grant-scout-skill.zip")
