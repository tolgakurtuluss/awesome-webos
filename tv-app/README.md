# Awesome App Store

The app store for LG webOS homebrew. **More than 300 apps** in one place on your TV: the [Awesome webOS catalog](https://tolgakurtuluss.github.io/awesome-webos/), Homebrew Channel's official repository and other community repositories, with downloads, GitHub stars, screenshots and release notes. It installs, updates and removes apps through [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel)'s own service, so it works as a friendlier front end to it rather than a replacement.

![Discover page with the spotlight and the updates shelf](screenshots/discover.png)

> [!NOTE]
> The screenshots are from version 0.3. Version 1.0 has the same pages with a simpler top bar (Discover, Apps, Library and a gear for Settings), search on the Apps page and updates inside Library.

## What it does

### Find apps

- **Discover:** a rotating spotlight, then shelves: updates for this TV, new and updated apps, most downloaded, most starred on GitHub, apps that need no root, one shelf for each other source, and one for each category.
- **Apps:** every app in a grid with categories and a filter bar. The magnifier at the start of the bar opens the search (names, descriptions, categories and developers, typed with the TV's keyboard); the other boxes sort by downloads, GitHub stars, last update, name or size, in either order, and filter by root requirement and source.
- **App cards:** download count, GitHub stars, and whether the app is new, updated, installed or has an update waiting. A card that stays in focus for a moment opens a preview.

| All apps | Search |
|---|---|
| ![All apps with the filter bar and categories](screenshots/apps.png) | ![Search results while typing](screenshots/search.png) |

### Install, update and remove

- **App page:** install, update, open and remove, with download progress on the button; downloads, stars, version (installed and latest), size, last update and root requirement; screenshots from the project's README; the latest release notes; the full description; and a QR code for the project page, where the app's developer can be reached.
- **Installs go through Homebrew Channel's own service**, which downloads the `.ipk` and checks its SHA-256 against the catalog before installing it. Removing an app asks first.
- **Library:** the apps on this TV. The number on the Library tab counts waiting updates; at the top of Library you see what changed and update one app or all of them, one after another.

| App page | Installing an update |
|---|---|
| ![App page with stats and release notes](screenshots/app-page.png) | ![Update in progress on the app page](screenshots/updating.png) |

| Update available | Removing an app |
|---|---|
| ![App page with an update waiting](screenshots/update-available.png) | ![Confirmation before removing an app](screenshots/remove.png) |

| Updates | Library |
|---|---|
| ![Updates with Update all](screenshots/updates.png) | ![Library of installed apps](screenshots/library.png) |

![The TV's own notice after an install](screenshots/installed.png)

### Sources, settings and languages

- **App sources:** Awesome webOS comes first, then Homebrew Channel's official repository, then other sources. itsRealM12C's repository is added already, and any other address in Homebrew Channel's format can be added. An app that a higher source already has isn't shown again from a lower one.
- **Settings** (the gear at the top right) has five short sections: look and language, Homebrew Channel, app sources, help (the tour and the safety notes again) and feedback, with a QR code that opens a new issue on GitHub.
- **Languages:** English, Türkçe, Deutsch, Español, Français and Português, picked on the welcome screen and changeable in Settings.
- **First run:** a welcome screen with the language choice, safety notes (these are unofficial community apps, used at your own risk), and an optional four-screen tour that can be skipped.
- **Footer:** the app's version and the free space on the TV on the left, and a slogan on the right. Slogans come from [`slogans.txt`](slogans.txt), which the app reads from GitHub when it starts, so editing that file changes them on every TV without an update.

![Settings](screenshots/settings.png)

### Made for the remote and for older TVs

- Arrow keys move a clear yellow focus ring; the Magic Remote's pointer and wheel work too, and only take over while the pointer is actually in use.
- Icons load only for what is on screen, a few at a time, and long lists are built as you move, so the app opens quickly even with hundreds of apps.
- On older TVs (webOS 3 and 4) the app switches to a lighter look without blur and heavy shadows, so moving around stays smooth.
- It keeps the last catalog it loaded, so it still opens without internet.

## Remote

| Key | Action |
|---|---|
| Arrows | Move. Up from the top row goes to the top bar; left and right there switch between Discover, Apps, Library and Settings |
| OK | Open, or press |
| Back | Close the app page, dialog or search, go back to the top bar, then to Discover, then exit |
| Red | Discover |
| Green | Apps |
| Yellow | Library |
| Blue | Settings |

## Install

Download `com.tk.awesomewebos_<version>_all.ipk` from this repository's releases, then:

- **Developer Mode:** `ares-install -d <your tv> com.tk.awesomewebos_<version>_all.ipk`, or webOS Dev Manager.
- **Rooted TV:** webOS Dev Manager, or copy the file to `/tmp` and install it with `luna-send` and `appInstallService/dev/install`.

Installing and updating apps from Awesome App Store needs Homebrew Channel on the TV. Without it you can still browse. The app id stays `com.tk.awesomewebos`, so earlier versions update in place.

## Support

Every app in the store is made by its own developer; for questions, problems or thanks, reach them on the app's GitHub page. If you'd like to support Awesome App Store, the most important thing you can do is donate to a charity you feel close to. A star for [this repository](https://github.com/tolgakurtuluss/awesome-webos) is all we ask beyond that. Problems with the app itself go to [the issues](https://github.com/tolgakurtuluss/awesome-webos/issues/new/choose).

## How it works

- Installs, updates and removals go through Homebrew Channel's service (`org.webosbrew.hbchannel.service`: `install`, `uninstall`, `getAppInfo`), the same calls Homebrew Channel's own screens make. The service downloads the `.ipk`, checks its SHA-256 against the catalog and installs it.
- Installed versions come from the application manager's `listApps`, or one app at a time from `getAppInfo` where that isn't allowed.
- Free space comes from `df` through Homebrew Channel's `exec`.
- Stars, release notes and screenshots come from `store.json`, which the catalog build writes. Without it those parts are hidden.
- Translations are in `app/i18n.js`: each language maps the English text to its own. A missing line shows in English.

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
