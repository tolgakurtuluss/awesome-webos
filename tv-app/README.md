# Awesome webOS TV app

An app store for LG webOS TVs. It shows the [Awesome webOS app catalog](https://tolgakurtuluss.github.io/awesome-webos/), and any other Homebrew Channel repository you add, and installs, updates and removes apps through [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel)'s own service.

![Discover page with the spotlight and the updates shelf](screenshots/discover.png)

## What it does

### Find apps

- **Discover:** a rotating spotlight, then shelves: updates for this TV, new and updated apps, most downloaded, most starred on GitHub, apps that need no root, one shelf for each other source, and one for each category.
- **Apps:** every app in a grid, with categories and a filter bar: sort by downloads, GitHub stars, last update, name or size, in either order, and filter by root requirement and source.
- **App cards:** download count, GitHub stars, and whether the app is new, updated, installed or has an update waiting. A card that stays in focus for a moment opens a preview.
- **Search:** names, descriptions, categories and project names, with the TV's own keyboard.

| All apps | Search |
|---|---|
| ![All apps with the filter bar and categories](screenshots/apps.png) | ![Search results while typing](screenshots/search.png) |

### Install, update and remove

- **App page:** install, update, open and remove, with download progress on the button; downloads, stars, version (installed and latest), size, last update and root requirement; screenshots from the project's README; the latest release notes; the full description; and a QR code for the project page.
- **Installs go through Homebrew Channel's own service**, which downloads the `.ipk` and checks its SHA-256 against the catalog before installing it. Removing an app asks first.
- **Updates:** compares each installed app with the catalog's version, shows what's new, and updates one or all of them, one after another.
- **Library:** the catalog's apps that are on this TV, with the same filter bar.

| App page | Installing an update |
|---|---|
| ![App page with stats and release notes](screenshots/app-page.png) | ![Update in progress on the app page](screenshots/updating.png) |

| Update available | Removing an app |
|---|---|
| ![App page with an update waiting](screenshots/update-available.png) | ![Confirmation before removing an app](screenshots/remove.png) |

| Updates | Library |
|---|---|
| ![Updates page with Update all](screenshots/updates.png) | ![Library of installed apps](screenshots/library.png) |

![The TV's own notice after an install](screenshots/installed.png)

### App sources and settings

- **App sources:** Awesome webOS comes first, then Homebrew Channel's official repository, then other sources. itsRealM12C's repository is added already, and you can add any other address in Homebrew Channel's format. An app that a higher source already has isn't shown again from a lower one.
- **Status bar:** clock, free space for apps, and whether the TV is rooted.
- **Settings:** dark or OLED black, previews on or off, adding the catalog to Homebrew Channel, opening Homebrew Channel, and refreshing the catalog.

![Settings with the app sources](screenshots/settings.png)

### Made for the remote

- Arrow keys move a clear yellow focus ring; the Magic Remote's pointer and wheel work too, and only take over while the pointer is actually in use.
- Icons load only for what is on screen, a few at a time, and long lists are built as you scroll, so the app opens quickly even with hundreds of apps.
- It keeps the last catalog it loaded, so it still opens without internet.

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
