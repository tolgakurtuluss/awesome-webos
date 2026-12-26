# Awesome webOS TV app

An app store for LG webOS TVs. It shows the [Awesome webOS app catalog](https://tolgakurtuluss.github.io/awesome-webos/), and any other Homebrew Channel repository you add, and installs, updates and removes apps through [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel)'s own service.

## What it does

- **Discover:** a rotating spotlight, then shelves: updates for this TV, new and updated apps, most downloaded, most starred on GitHub, apps that need no root, one shelf for each other source, and one for each category.
- **App cards:** download count, GitHub stars, and whether the app is new, installed or has an update. A card that stays in focus for a moment opens a preview with its description, version, size, root requirement and installed version.
- **App page:** install, update, open and remove buttons with download progress; downloads, stars, version (installed and latest), size, last update and root requirement; screenshots from the project's README; the latest release notes; the full description; and a QR code for the project page.
- **Updates:** compares each installed app with the catalog's version and updates one or all of them, one after another.
- **Library:** the catalog's apps that are on this TV, sortable like the rest.
- **Sorting:** by downloads, GitHub stars, last update, name or size, high to low or low to high, with root and source filters.
- **Search:** names, descriptions, categories and project names.
- **App sources:** Awesome webOS is always on. Homebrew Channel's official repository and itsRealM12C's repository are added already, and you can add any other address in Homebrew Channel's format under Settings. An app in more than one source shows once.
- **Status bar:** clock, free space for apps, and whether the TV is rooted.
- **Settings:** dark or OLED black, previews on or off, adding the catalog to Homebrew Channel, refresh.

It keeps the last catalog it loaded, so it still opens without internet.

## Remote

| Key | Action |
|---|---|
| Arrows | Move. Up from the top row goes to the tabs, and left and right there switch pages |
| OK | Open, or press |
| Back | Close the app page or dialog, go back to the tabs, then to Discover, then exit |
| Red | Updates |
| Green | Change the sort order |
| Yellow | Search |
| Blue | Refresh the catalog and check the apps on the TV |

The Magic Remote's pointer and wheel work too.

## Install

Download `com.tk.awesomewebos_<version>_all.ipk` from this repository's releases, then:

- **Developer Mode:** `ares-install -d <your tv> com.tk.awesomewebos_<version>_all.ipk`, or webOS Dev Manager.
- **Rooted TV:** webOS Dev Manager, or copy the file to `/tmp` and install it with `luna-send` and `appInstallService/dev/install`.

Installing and updating apps from the TV app needs Homebrew Channel on the TV. Without it you can still browse.

## How it works

- Installs, updates and removals go through Homebrew Channel's service (`org.webosbrew.hbchannel.service`: `install`, `uninstall`, `getAppInfo`), the same calls Homebrew Channel's own screens make. The service downloads the `.ipk`, checks its SHA-256 against the catalog and installs it.
- Installed versions come from the application manager's `listApps`, or one app at a time from `getAppInfo` where that isn't allowed.
- Free space comes from `df` through Homebrew Channel's `exec`.
- Stars, release notes and screenshots come from `store.json`, which the catalog build writes. Without it those parts are hidden.

## Compatibility

The app is plain ES5 with no build step and no CSS variables or grid, so it runs on old TV browsers (Chromium 38 on webOS 3) as well as current ones. It declares the `application.launcher` and `application.query` access groups that webOS 26 asks for.

## Licences

`qrcode.min.js` is [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4 by Kazuhiko Arase, MIT licence.

## Build

```
npm install -g @webos-tools/cli
ares-package --no-minify tv-app/app -o dist
```

The **Build TV app** workflow does the same on every change under `tv-app/`. On `main`, when the version in `tv-app/app/appinfo.json` has no release yet, it publishes one tagged `tv-app-v<version>` with the `.ipk`.
