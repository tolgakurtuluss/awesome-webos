# Changelog

All notable changes to Awesome App Store (formerly the Awesome webOS TV app). The release workflow takes each version's notes from this file.

## 1.2.6 (2027-01-02)

- Fixed: on an app's page, the Screenshots row broke in two. The project's QR code card stood alone on the first line and the screenshots moved to a second line, so moving along the row slid the pictures sideways and the last one was cut off at the screen's edge. The QR card now sits in the same row as the screenshots, on every screen size.

## 1.2.5 (2027-01-02)

- Fixed: the Install from phone page could leave a second web server running on the TV. When the page was asked to start twice in quick succession, two servers started on ports 8905 and 8906, and turning the page off closed only one of them. Both requests now share one server, and turning the page off while it is still starting closes it too ([#119](https://github.com/tolgakurtuluss/awesome-webos/issues/119), fixed by [@kirangitlabs](https://github.com/kirangitlabs) in [#120](https://github.com/tolgakurtuluss/awesome-webos/pull/120)).

## 1.2.4 (2026-12-30)

- New: **Larger code** button on every QR code window (an app's project page and Install from phone). It shows the code about twice as large and keeps it sharp, for 720p TVs and phone cameras that can't read the normal size ([#104](https://github.com/tolgakurtuluss/awesome-webos/issues/104)). The choice stays until the app is closed.
- Fixed: app pages showed only the QR code where the project's README has screenshots. The catalog skipped every picture kept in a project's own repository, because GitHub gives those as relative paths. Screenshots now come back with the next catalog build, also on the website; no app update is needed for that part.

## 1.2.3 (2026-12-29)

- Fixed: on some TVs without root (reported on webOS 6.5.3), apps downloaded but then failed to install. When Homebrew Channel takes a job but its install fails, the app now tries its own installer once for that app, and keeps using it if that works.
- Changed: the app's own installer tries more ways before it gives up: through its own service and through the TV's `luna-send-pub` tool, first with the package in `/media/developer/temp` and then with a copy in `/tmp`. The package file is made readable for the TV's installer.
- Changed: when an install fails, the message shows the TV's error text from both Homebrew Channel and the app's own installer, so it can be reported as it is.
- Not yet tried on a webOS 6 TV.

## 1.2.2 (2026-12-29)

- Changed: the "New and updated" shelf and the New and Updated labels now cover the last 3 days instead of 14, so they show what actually just changed. The catalog is now built every day, so a new release reaches the shelf within a day.

## 1.2.1 (2026-12-29)

- New: **start page** in Settings. Pick whether the app opens on Discover, Apps or Library; Back from the other pages returns there ([#95](https://github.com/tolgakurtuluss/awesome-webos/issues/95)).

## 1.2.0 (2026-12-29)

- New: **installs without Homebrew Channel.** When Homebrew Channel isn't on the TV, or the TV refuses calls to it (seen on webOS 26 without root, `Denied method call "install"`), the app's own service downloads the `.ipk`, checks its SHA-256 against the catalog and hands it to the TV's installer (`appInstallService/dev/install`), the same way `ares-install` does. Removing apps works the same way. Homebrew Channel is still tried first, and Settings shows which one installs (press OK there to try Homebrew Channel again).
- Changed: Install from phone no longer needs Homebrew Channel.
- Not yet tried on a webOS 26 TV without root.

## 1.1.2 (2026-12-28)

- Fixed: Install from phone kept asking for the PIN after it was typed correctly ([#92](https://github.com/tolgakurtuluss/awesome-webos/issues/92)). The page's login cookie was marked SameSite=Strict, and phone browsers leave such a cookie off when the page was opened from the camera or a typed address. It's SameSite=Lax now, and the page moves on after the PIN instead of reloading.

## 1.1.1 (2026-12-28)

- Fixed: on webOS 26 (11.x) every install failed with `Denied method call "install" for category "/"`. The app declared a short `requiredACG` list, and on 11.x a developer app then holds only those groups, which left out Homebrew Channel 0.8.0's `lunabus.query`. The declaration is removed, like in Homebrew Channel's own app.

## 1.1.0 (2026-12-28)

- New: **Install from phone.** The phone button left of the gear shows a QR code, address and PIN. A phone on the same network sends one `.ipk` (up to 300 MB); the TV shows the package, version and size and installs only after you press Install, through Homebrew Channel with a SHA-256 check. The page runs only while that window is open.
- New: the bottom line shows the TV's webOS version and firmware next to the app version and free space.
- New: twelve emoji slogans that say "awesome" in many ways; TVs without colour emoji fonts show them without the emoji.
- New: an app page's picture strip opens with a QR code for the project's GitHub page.
- Changed: README badges, buttons and icons no longer show up as screenshots.
- Changed: Awesome App Store itself is never marked New or Updated.
- Fixed: "Homebrew Channel is needed" appeared on some rooted TVs where Homebrew Channel was installed and working. A refused check no longer blocks installs, and the dialog shows the TV's own error.

## 1.0.1 (2026-12-27)

- Fixed: pages no longer show through the top bar when they scroll.
- Fixed: the tour's last card was laid out in a single line.
- Fixed: the language dialog now has three languages per row at equal widths.
- README: new screenshots from a TV running 1.0.

## 1.0.0 (2026-12-27)

- Renamed to **Awesome App Store**.
- New layout: Discover, Apps and Library tabs, with Settings as a gear at the top right; the Library tab counts waiting updates. Search is on the Apps page behind a magnifier, and updates are managed at the top of Library.
- The red, green, yellow and blue keys go to Discover, Apps, Library and Settings.
- The bottom line shows the version and free space on the left and a slogan on the right, read from GitHub so it can change without an update.
- First run: a welcome screen with a language choice, safety notes (unofficial apps, used at your own risk), an optional four-screen tour that can be skipped, and a closing card on reaching developers and supporting the project.
- Six languages: English, Turkish, German, Spanish, French and Portuguese.
- Settings regrouped into five sections, with a QR code for sending feedback on GitHub.
- Older TVs (webOS 3 and 4) get a lighter look so moving around stays smooth.

## 0.3.1 (2026-12-26)

- Fixed: in the OLED black theme, settings rows and update rows showed no focus ring.
- README: screenshots and a feature overview.

## 0.3.0 (2026-12-26)

- Faster start: icons load only for what is on screen, a few at a time, and the Apps and Library grids add rows as you move down.
- Fixed: the focus jumped back to the top of a page when the page refreshed in the background (for example Settings while a source was loading).
- Fixed: the filter bar's edges and the key legend overlapping the cards.

## 0.2.2 (2026-12-26)

- The sort, order, root and source filters sit in one tidy bar, separated from the categories.
- A clear yellow focus ring for remotes without a pointer, and the Magic Remote's pointer moves the focus only while it's really in use.

## 0.2.1 (2026-12-26)

- Each app is shown once, from the highest-ranked source: Awesome webOS first, then Homebrew Channel's repository, then other sources.

## 0.2.0 (2026-12-26)

- The catalog browser becomes an app store: install, update and remove apps through Homebrew Channel's service, with progress, update checks and Update all.
- Discover page with a spotlight and shelves; app cards with downloads, GitHub stars and state; app pages with stats, screenshots, release notes and the full description.
- Library, search, and sorting by downloads, stars, update date, name or size.
- More sources: Homebrew Channel's official repository, itsRealM12C's repository and any address in Homebrew Channel's format.

## 0.1.0 (2026-12-21)

- First version: a catalog browser for LG webOS TVs (webOS 3 and later) with categories, filters, search, download counts and descriptions. Installing is left to Homebrew Channel, which it opens with the catalog address filled in.
