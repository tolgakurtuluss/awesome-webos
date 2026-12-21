# Awesome webOS TV app

A small app for LG webOS TVs that shows the [Awesome webOS app catalog](https://tolgakurtuluss.github.io/awesome-webos/) on the TV and leaves installing to [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel).

## What it does

- Lists the catalog's apps with categories, a "New and updated" section, a root filter, search, and sorting by name, downloads or newest.
- Shows each app's version, size, root requirement, download count and full description.
- **Add catalog to Homebrew Channel** opens Homebrew Channel with the catalog address filled in, so you only press **Add repository** there.
- **Install with Homebrew Channel** opens Homebrew Channel and tells you which app to pick. Homebrew Channel can't open a single app's page from another app yet.
- Says so when Homebrew Channel isn't installed, and keeps the last catalog it loaded so it still opens without internet.

## Remote

| Key | Action |
|---|---|
| Arrows | Move |
| OK | Open an app |
| Back | Close the app page, clear the search or filters, then exit |
| Red | Root filter |
| Green | Sort |
| Yellow | Search |
| Blue | Add the catalog to Homebrew Channel |

## Install

Download `com.tk.awesomewebos_<version>_all.ipk` from this repository's releases, then:

- **Developer Mode:** `ares-install -d <your tv> com.tk.awesomewebos_<version>_all.ipk`, or webOS Dev Manager.
- **Rooted TV:** webOS Dev Manager, or copy the file to `/tmp` and install it with `luna-send` and `appInstallService/dev/install`.

## Compatibility

The app is plain ES5 with no build step, so it runs on old TV browsers (Chromium 38 on webOS 3) as well as current ones. It declares the `application.launcher` and `application.query` access groups that webOS 26 asks for. Only the catalog website's public files are read: `apps.json`, `stats.json` and `history.json`.

## Build

```
npm install -g @webos-tools/cli
ares-package --no-minify tv-app/app -o dist
```

The **Build TV app** workflow does the same on every change under `tv-app/`. On `main`, when the version in `tv-app/app/appinfo.json` has no release yet, it publishes one tagged `tv-app-v<version>` with the `.ipk`.
