# Deploying

GH-1 Farm is a **static site**. There is no server-side code: the simulation runs in the player's
browser (Pyodide in a Web Worker). Deploying means building `site/` and copying it to any static
web host.

The live game is at <https://gelastinta.com/projects/gh1-greenhouse/play/>.

See also: [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md) for the build and release checklist,
[TESTING.md](TESTING.md) for the checks to run first.

## 1. Build

```bash
py tools/build_site.py
```

This fills `site/py/` (the `farmsim` modules listed in `FILES`, the `cuts_*.py` modules,
`plc/greenhouse.st` and `files.txt`) and builds the language files into `site/py/i18n/` and
`site/i18n/`. Those folders are generated and ignored by git, so **always build before you
copy**: a `site/` without `site/py/` cannot start the game, and one without `site/i18n/` breaks the
service worker's install (it caches the `ui.<lang>.js` files up front).

## 2. Bump the cache version

Open `site/sw.js` and raise the version in

```js
const CACHE = "gh1-farm-v12";
```

for example to `gh1-farm-v13`. Do this for **every** release. The game's own files are fetched
network first, so an online player already gets new files, but the cached copies are what an offline
player runs. Changing the cache name makes the new service worker install, re-download everything in
`SHELL` and delete the old caches, so the offline copy matches the release.

Pyodide (from the jsDelivr CDN) and the web fonts are cached separately and are not affected by
`CACHE`; their URLs carry their own version.

## 3. Copy `site/` to a static host

Upload the whole `site/` folder, including `site/py/` and `site/i18n/`, to any host that serves
static files: Netlify, GitHub Pages, Cloudflare Pages, an S3 bucket, or a plain web server.

Requirements for the host:

- **HTTPS** (or `localhost`). Service workers and installation as an app need a secure origin.
- **Any path works.** All paths in the client are relative, so the game can live in a sub-folder
  (as it does on the live site).
- No special headers or rewrites are needed.

### The live setup

The live game is served as part of a larger static website that deploys when it is pushed. The steps are:

1. Build (`py tools/build_site.py`) and bump `CACHE` in `site/sw.js`.
2. Copy the contents of `site/` into the website project's static folder, at the path that
   becomes `/projects/gh1-greenhouse/play/`.
3. Commit and push the website project.
4. The host builds and deploys the website on push.

Any static host with deploy-on-push works the same way.

## 4. Check the live version

After the deploy, confirm the new service worker is live:

```bash
curl -s https://gelastinta.com/projects/gh1-greenhouse/play/sw.js | head -n 3
```

The `const CACHE = "gh1-farm-v..."` line should show the version you just set. If it still shows
the old one, the host has not finished deploying, or a CDN in front of it is still serving the old
file.

In the browser, open the game, then the developer tools (Application > Service workers): the active
worker should be the new one, and Cache Storage should hold only the new `gh1-farm-v...` cache.
A player who already had the game open gets the new version on their next load.

## Troubleshooting a deploy

| Symptom | Likely cause |
|---|---|
| The game never finishes booting; the console shows 404s for `py/...` | `site/py/` was not built or not uploaded |
| The service worker fails to install | A file listed in `SHELL` in `sw.js` is missing on the host (often `i18n/ui.<lang>.js`) |
| Players still see the old version offline | `CACHE` in `sw.js` was not bumped, so the old cache was kept |
| Works locally, fails live | The host is serving over plain HTTP, or the upload missed a folder |
