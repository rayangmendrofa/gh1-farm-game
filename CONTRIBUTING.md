# Contributing to GH-1 Farm

Thank you for your interest. Bug reports, fixes, new content and translations are all welcome.

Start with these:

- [docs/DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md): set up, run the game locally, project conventions
- [docs/TESTING.md](docs/TESTING.md): the test suite and the checks to run
- [docs/DEPLOY.md](docs/DEPLOY.md): how a release reaches the live site

This repository holds only the browser game. The PLC engineering project it grew from (the OpenPLC
runtime project, electrical drawings and commissioning documents) lives in
[horticulture-farm-plc](https://github.com/rayangmendrofa/horticulture-farm-plc). Changes to
`plc/greenhouse.st` are welcome here when the game needs them, but keep the program a faithful,
working PLC program: the FAT in `tests/` must still pass, in strict mode too.

## How to propose a change

1. **Open an issue first** for anything bigger than a small fix (a new crop, a new system, a change
   to the PLC program). Say what you want to change and why, so we can agree on the approach before
   you spend time on it.
2. **Fork the repository** and create a branch for your change.
3. **Keep the change focused.** One pull request per topic is easier to review than a mix.
4. **Run the checks** below.
5. **Open a pull request** that says what changed, why, and how you tested it. For visible changes,
   a screenshot helps.

For a bug report, include what you did, what you expected, what happened, your browser and device,
and any errors from the browser console.

## Style

### Python (`farmsim/`, `tools/`, `tests/`)

- Python 3.10 or newer, standard library only at run time (the game runs inside Pyodide).
- Follow the style of the file you are editing: short functions, data in module-level tables,
  comments that explain *why*.
- Player-facing text is English in the source and wrapped for translation: `tr(...)` / `trn(...)`,
  or `localize(...)` plus a schema entry for tables. See
  [Add or change a string](docs/DEVELOPER_GUIDE.md#add-or-change-a-string).
- A new module the browser needs must be added to `FILES` in `tools/build_site.py`
  (`farmsim/cuts_*.py` are found automatically).

### JavaScript (`site/`)

- Plain classic scripts that share globals. No modules, frameworks, bundlers or npm packages.
- Wrap visible text in `t(...)` or `tn(...)`.
- A new script needs a `<script>` tag in `site/index.html` and an entry in `SHELL` in `site/sw.js`.
- Art is drawn in code in the existing pixel style; match the look of what is already there.

### Commits

Write commit messages in plain English that say what changed and why. Use a name and email you
are happy to have public.

## Tests to run

Before you open a pull request:

| Check | Command | When |
|---|---|---|
| Test suite | `pytest` | Always |
| Slow and strict run | `FARMSIM_STRICT=1 pytest --runslow` | If you touched `plc/greenhouse.st`, `farmsim/stvm.py`, `farmsim/softplc.py` or the plant model |
| JavaScript syntax | `node --check site/<file>.js` | If you changed a `site/*.js` file |
| Translations | `py tools/i18n_check.py` | If you added or changed player-facing text or a translation |
| Cutscenes | `py -m farmsim.cutscenes` | If you added or changed a cutscene |
| Troubleshooting guide | `py tools/gen_troubleshooting.py` | If you edited `farmsim/faults.py` |
| Play it | `py tools/build_site.py`, then `py -m http.server 8000 --directory site` | For any gameplay or visual change |

CI runs the test suite on every push and pull request (see [docs/TESTING.md](docs/TESTING.md#continuous-integration)).
New features should come with tests; look at a test file close to your change for the pattern.

## Translations

Translations are very welcome. The game ships in English, Bahasa Indonesia, Bahasa Melayu and
Filipino; Thai is prepared but hidden until it is translated.

- Translator files are `i18n/<lang>/<chunk>.json`. Fill in the `tr` field only; never edit `en`.
- Read [i18n/glossary.md](i18n/glossary.md) first. It explains how an entry reads, the voices of
  the characters, the terms to keep, and the rules every language follows.
- Terms in `i18n/dnt.txt` must appear in the translation exactly as in the English.
- Keep every `{placeholder}` and markup tag, and stay within an entry's `max` length.
- Check your file: `py tools/i18n_check.py --lang <lang> --chunk <chunk>` (no errors allowed).
- To start a new language, open an issue first. A new language code has to be added in several
  places (`LANGS` in `tools/i18n_extract.py` and `farmsim/i18n.py`, `LANGS` and `LOCALE` in
  `site/i18n.js`, `SHELL` in `site/sw.js`); then `py tools/i18n_extract.py --init <lang>` creates its
  empty files. The full steps are in [docs/I18N.md](docs/I18N.md#a-brand-new-language).

An empty or stale translation is simply shown in English, so partial work is fine to send.

## Licence

This project is released under the MIT License; see [LICENSE](LICENSE). By contributing, you agree
that your contribution is released under the same licence. Third-party work the project builds on
is listed in [CREDITS.md](CREDITS.md). Only contribute code, art, music or text that you wrote
yourself or that has a licence compatible with MIT, and say where anything you did not write
comes from.
