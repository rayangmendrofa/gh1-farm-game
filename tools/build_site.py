"""Copy the Python package and the PLC program into site/py/ for the browser demo (Pyodide), then build the
language catalogs (tools/i18n_build.py: site/py/i18n/<lang>.json and site/i18n/ui.<lang>.js).

    python tools/build_site.py
"""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FILES = ["farmsim/__init__.py", "farmsim/i18n.py", "farmsim/i18n_schema.py", "farmsim/stvm.py", "farmsim/tags.py", "farmsim/weather.py", "farmsim/plant.py",
         "farmsim/bench.py", "farmsim/faults.py", "farmsim/diagnose.py", "farmsim/crops.py", "farmsim/webdemo.py", "farmsim/progress.py", "farmsim/decor.py", "farmsim/ranch.py",
         "farmsim/mushroom.py", "farmsim/story.py", "farmsim/machines.py", "farmsim/endeavours.py", "farmsim/vehicles.py", "farmsim/projects.py", "farmsim/dialogue.py", "farmsim/talkdata.py", "farmsim/talk_neighbours.py", "farmsim/talk_elders.py", "farmsim/talk_market.py", "farmsim/talk_road.py", "farmsim/talk_faith.py", "farmsim/talk_outsiders.py", "farmsim/cutscenes.py",
         "plc/greenhouse.st"]
FILES[-1:-1] = sorted(p.relative_to(ROOT).as_posix() for p in (ROOT / "farmsim").glob("cuts_*.py"))   # the cutscene writers' modules

if __name__ == "__main__":
    out = ROOT / "site" / "py"
    shutil.rmtree(out, ignore_errors=True)
    for f in FILES:
        (out / f).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(ROOT / f, out / f)
    (out / "files.txt").write_text("\n".join(FILES) + "\n", newline="\n")
    print(f"copied {len(FILES)} files to {out.relative_to(ROOT)}")
    import i18n_build                                   # tools/ is on the path: this script lives there
    i18n_build.build()
