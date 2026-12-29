# Awesome App Store

The app store for LG webOS homebrew. **More than 300 apps** in one place on your TV: the [Awesome webOS catalog](https://tolgakurtuluss.github.io/awesome-webos/), Homebrew Channel's official repository and other community repositories, with downloads, GitHub stars, screenshots and release notes. It installs, updates and removes apps through [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel)'s own service, so it works as a friendlier front end to it rather than a replacement. Where Homebrew Channel is missing or the TV refuses it, the app installs by itself.

![Discover page with the spotlight and the updates shelf](screenshots/discover.png)

## What it does

### Find apps

- **Discover:** a rotating spotlight, then shelves: updates for this TV, apps that are new or updated in the last three days, most downloaded, most starred on GitHub, apps that need no root, one shelf for each other source, and one for each category.
- **Apps:** every app in a grid with categories and a filter bar. The magnifier at the start of the bar opens the search (names, descriptions, categories and developers, typed with the TV's keyboard); the other boxes sort by downloads, GitHub stars, last update, name or size, in either order, and filter by root requirement and source.
- **App cards:** download count, GitHub stars, and whether the app is new, updated, installed or has an update waiting. A card that stays in focus for a moment opens a preview.

| All apps | Search |
|---|---|
| ![All apps with the filter bar and categories](screenshots/apps.png) | ![Search open on the Apps page with one result](screenshots/search.png) |

### Install, update and remove

- **App page:** install, update, open and remove, with download progress on the button; downloads, stars, version (installed and latest), size, last update and root requirement; a strip that opens with a QR code for the project's GitHub page, where the app's developer can be reached, followed by screenshots from the project's README (badges, buttons and icons are left out); the latest release notes; and the full description.
- **Installs go through Homebrew Channel's own service**, which downloads the `.ipk` and checks its SHA-256 against the catalog before installing it. When Homebrew Channel isn't on the TV or the TV refuses it (webOS 26 without root), the app's own service does the same itself. Removing an app asks first.
- **Install from phone:** the phone button left of the gear shows a QR code. Scan it with a phone on the same network, pick an `.ipk` file and send it; the TV shows the package name, version and size and installs it only after you press Install. The page also opens by address with a 4-digit PIN, it's only on while that window is open, and the install gets a SHA-256 check like any other app.
- **Library:** the apps on this TV. The number on the Library tab counts waiting updates; at the top of Library you see what changed and update one app or all of them, one after another.

| App page | Installing |
|---|---|
| ![App page with stats and release notes](screenshots/app-page.png) | ![Install in progress on the app page](screenshots/installing.png) |

| Installed | Update available |
|---|---|
| ![The TV's own notice after an install, with Open and Remove](screenshots/installed.png) | ![App page with an update from v0.2.0 to v0.3.0](screenshots/update-available.png) |

![Library with an update waiting and Update all](screenshots/library.png)

### Sources, settings and languages

- **App sources:** Awesome webOS comes first, then Homebrew Channel's official repository, then other sources. itsRealM12C's repository is added already, and any other address in Homebrew Channel's format can be added. An app that a higher source already has isn't shown again from a lower one.
- **Settings** (the gear at the top right) has five short sections: look and language (with the page the app opens on: Discover, Apps or Library), Homebrew Channel, app sources, help (the tour and the safety notes again) and feedback, with a QR code that opens a new issue on GitHub.
- **Languages:** English, Türkçe, Deutsch, Español, Français and Português, picked on the welcome screen and changeable in Settings.
- **Bottom line:** the app's version, the TV's free space, and its webOS version and firmware on the left; a slogan on the right, read from [`slogans.txt`](slogans.txt) on GitHub so it changes without an app update.
- **First run:** a welcome screen with the language choice, safety notes (these are unofficial community apps, used at your own risk), and an optional four-screen tour that can be skipped.
- **Footer:** the app's version and the free space on the TV on the left, and a slogan on the right. Slogans come from [`slogans.txt`](slogans.txt), which the app reads from GitHub when it starts, so editing that file changes them on every TV without an update.

| Welcome and language | Safety notes |
|---|---|
| ![Welcome screen with the language choice, here in Turkish](screenshots/welcome.png) | ![Safety notes before the first use](screenshots/safety.png) |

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

Awesome App Store installs apps through Homebrew Channel when it's on the TV and answers. Without it, or when Homebrew Channel's install fails, the app installs them itself through the TV's own installer, which works in Developer Mode or on a rooted TV. Apps that need root still need a rooted TV. The app id stays `com.tk.awesomewebos`, so earlier versions update in place.

## Support

Every app in the store is made by its own developer; for questions, problems or thanks, reach them on the app's GitHub page. If you'd like to support Awesome App Store, the most important thing you can do is donate to a charity you feel close to. A star for [this repository](https://github.com/tolgakurtuluss/awesome-webos) is all we ask beyond that. Problems with the app itself go to [the issues](https://github.com/tolgakurtuluss/awesome-webos/issues/new/choose).

## How it works

- Installs, updates and removals go through Homebrew Channel's service (`org.webosbrew.hbchannel.service`: `install`, `uninstall`, `getAppInfo`), the same calls Homebrew Channel's own screens make. The service downloads the `.ipk`, checks its SHA-256 against the catalog and installs it.
- When Homebrew Channel is missing or its service refuses the call, the app's own service (`com.tk.awesomewebos.service`, methods `install` and `remove`) downloads the `.ipk` to `/media/developer/temp` or `/tmp`, checks its SHA-256 and calls `com.webos.appInstallService/dev/install` (or `dev/remove`) itself, like `ares-install`. On an old TV whose Node.js doesn't know a site's certificate, the download is retried without the certificate check; the SHA-256 from the catalog still decides whether the file is installed. `node tv-app/tests/installer-test.js <some.ipk>` tests it on a computer.
- Installed versions come from the application manager's `listApps`, or one app at a time from `getAppInfo` where that isn't allowed.
- Free space comes from `df` through Homebrew Channel's `exec`. The webOS version comes from the system service's `osInfo/query` and the firmware from `getSystemInfo`.
- Install from phone runs in the app's own small service (`service/`, `com.tk.awesomewebos.service`, plain ES5 for Node.js 0.10 and later). While the window is open it serves a page on port 8905 (or the next free one) that needs the key in the QR code or the PIN; it accepts one file at a time up to 300 MB, only if it's an `.ipk` with a package name, and keeps it in `/media/developer/temp` or `/tmp`. Homebrew Channel then fetches it from `127.0.0.1` (the only address it's served on) with its SHA-256, exactly as it installs catalog apps. Closing the window turns the page off and deletes a file that wasn't installed. `node tv-app/tests/phone-test.js <some.ipk>` tests it on a computer.
- Stars, release notes and screenshots come from `store.json`, which the catalog build writes. Without it those parts are hidden.
- Translations are in `app/i18n.js`: each language maps the English text to its own. A missing line shows in English.

## Compatibility

The app is plain ES5 with no build step and no CSS variables or grid, so it runs on old TV browsers (Chromium 38 on webOS 3) as well as current ones. It declares no `requiredACG`, like Homebrew Channel's own app. On webOS 26 (11.x) a developer app that declares `requiredACG` gets only the groups it lists, and Homebrew Channel 0.8.0 puts its methods in `lunabus.query`, so a short list makes every install fail with `Denied method call "install"`. Without the declaration the app holds all the groups the system allows a developer app.

## Licences

`qrcode.min.js` is [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4 by Kazuhiko Arase, MIT licence.

## Changes

Each version's changes are in [CHANGELOG.md](CHANGELOG.md); a release's notes are taken from it.

## Build

```
npm install -g @webos-tools/cli
ares-package --no-minify tv-app/app tv-app/service -o dist
```

The **Build TV app** workflow does the same on every change under `tv-app/`. On `main`, when the version in `tv-app/app/appinfo.json` has no release yet, it publishes one tagged `tv-app-v<version>` with the `.ipk`.
